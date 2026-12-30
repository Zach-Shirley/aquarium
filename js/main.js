import * as S from "./sim.js";
import { NEST, HYBRID_TOTAL, TANKS, TYPE_NAMES, SPECIES, SPECIES_BY_ID, VARIANTS, GEAR, GEAR_ORDER, PLANTS, DECOR, BIZ, ACHIEVEMENTS, ROOM_TEMP, TYPE_TEMP } from "./data.js";
import * as art from "./art.js";
import * as audio from "./audio.js";

const $ = (id) => document.getElementById(id);
const KEY = "aquarium.";
const canvas = $("tank"), ctx = canvas.getContext("2d");

// ---------- numbers ----------
const SUF = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
export function fmt(n) {
  if (!isFinite(n)) return "∞";
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
  let i = 0;
  while (n >= 999.5 && i < SUF.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0)) + SUF[i];
}
const dur = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? `${h} h ${m} min` : `${Math.max(1, m)} min`; };
const fishName = (sp, v) => (v || !SPECIES_BY_ID[sp].hybrid ? VARIANTS[v].name + " " : "") + SPECIES_BY_ID[sp].name;
const plural = (n) => (/(fish|s)$/i.test(n) ? n : n + "s");
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- game state ----------
let save = null;
try { save = localStorage.getItem(KEY + "save"); } catch { /* storage blocked */ }
let s = (save && S.deserialize(save)) || S.newGame();
const fresh = !save;
audio.setMuted(localStorage.getItem(KEY + "muted") === "1");
let paused = false, view = { ti: 0, tab: "fish" }, selected = null, dirty = true, lastPanel = 0, clock = 0;
let gone = false; // set by Start over, so closing the page does not save the old aquarium again
function persist() { if (gone) return; try { localStorage.setItem(KEY + "save", S.serialize(s)); } catch { /* ignore */ } }

function welcomeBack() {
  const gap = (Date.now() - s.last) / 1000;
  if (gap < 30) return;
  const had = new Set(Object.keys(s.dex));
  const r = S.offline(s, gap);
  s.last = Date.now();
  if (gap < 120 && !r.coins) return;
  const nice = (n) => {
    if (n < 1000) return String(n);
    const m = Math.pow(10, Math.floor(Math.log10(n)) - 1);
    return "about " + (Math.round(n / m) * m).toLocaleString("en-US");
  };
  const found = Object.keys(s.dex).filter((k) => !had.has(k)).map((k) => { const [sp, v] = k.split(":"); return `${VARIANTS[+v].name} ${SPECIES_BY_ID[sp].name}`; });
  const dexLine = found.length ? `<li>📖 <b>${found.length === 1 ? "New in the fishdex" : found.length + " new fishdex entries"}:</b> ${found.slice(0, 3).join(", ")}${found.length > 3 ? ` and ${found.length - 3} more` : ""}</li>` : "";
  $("welcomebody").innerHTML = `<p>You were away <b>${dur(r.away)}</b>${r.capped ? `, but only the first ${dur(r.counted)} count` : ""}.</p>
    <ul>${dexLine}<li>🪙 <b>+${fmt(r.coins)}</b> coins from visitors${r.sold ? " and sold spares" : ""}</li>${r.born ? `<li>🐟 Your tanks bred ${nice(r.born)} fry${r.sold ? `, and ${nice(r.sold)} spares were sold to make room` : ""}</li>` : ""}${r.ach ? `<li>🏆 ${r.ach} goal${r.ach > 1 ? "s" : ""} reached</li>` : ""}</ul>
    <p>Away time pays ${Math.round(r.eff * 100)}% and fish are looked after. ${s.biz.caretaker < 3 && (r.capped || r.away > 7200) && s.coins >= S.bizCost(s, "caretaker") ? "A night caretaker (Shop) would stretch this and pay more." : ""}</p>`;
  $("welcome").hidden = false; paused = true;
}
welcomeBack();
$("welcomeok").onclick = () => { $("welcome").hidden = true; paused = false; audio.unlock(); audio.sfx.coin(); };

// ---------- the tank (client-side life) ----------
let W = 640, H = 400, scale = 1, unit = 1.4; // world units: about 1.4 screen pixels each
const ents = new Map(); // fish id -> motion
let flakes = [], bubbles = [], pops = [], sparks = [], popT = 0, vip = null, vipT = 90;
const rnd = (a, b) => a + Math.random() * (b - a);
const tank = () => s.tanks[view.ti];

function resize() {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  unit = Math.max(1.4, Math.min(2.2, r.width / 480)); W = r.width / unit; H = r.height / unit; scale = canvas.width / W;
  for (const e of ents.values()) { e.x = Math.min(e.x, W - 30); e.y = Math.min(e.y, H - 70); }
}
window.addEventListener("resize", resize);
// the panel and tabs settle after load, which changes the tank's height without a window resize
if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(canvas);

function entFor(f, fresh) {
  let e = ents.get(f.id);
  if (!e) {
    const sp = SPECIES_BY_ID[f.sp];
    e = { x: rnd(60, W - 60), y: fresh ? 40 : rnd(60, H - 90), vx: rnd(-20, 20), vy: 0, tx: 0, ty: 0, next: 0, phase: rnd(0, 6), dir: 1, sp };
    ents.set(f.id, e);
  }
  return e;
}

function updateFish(dt) {
  const t = tank(), TY = TANKS[view.ti].type;
  const alive = new Set();
  const list = t.fish;
  for (const f of list) {
    alive.add(f.id);
    const e = entFor(f, false), sp = e.sp, size = 0.45 + 0.55 * S.growth(f);
    e.next -= dt;
    if (e.next <= 0) {
      e.next = rnd(2, 5);
      e.tx = rnd(60, W - 60);
      e.ty = Math.max(50, Math.min(H - 110, (sp.depth + rnd(-0.22, 0.22)) * H));
    }
    // hungry fish go for flakes
    let fx = null;
    if (flakes.length) { let bd = 1e9; for (const k of flakes) { const d = Math.hypot(k.x - e.x, k.y - e.y); if (d < bd) { bd = d; fx = k; } } if (bd < 12) { flakes.splice(flakes.indexOf(fx), 1); sparks.push({ x: fx.x, y: fx.y, life: 0 }); fx = null; } }
    let ax = 0, ay = 0;
    const gx = fx ? fx.x : e.tx, gy = fx ? fx.y : e.ty;
    ax += (gx - e.x) * 0.5; ay += (gy - e.y) * 0.5;
    if (sp.school > 0 && !fx) {
      let cx = 0, cy = 0, n = 0, vx = 0, vy = 0;
      for (const o of list) { if (o === f || o.sp !== f.sp) continue; const q = ents.get(o.id); if (!q) continue; const d = Math.hypot(q.x - e.x, q.y - e.y); if (d < 220) { cx += q.x; cy += q.y; vx += q.vx; vy += q.vy; n++; } }
      if (n) { ax += (cx / n - e.x) * sp.school * 0.9 + (vx / n - e.vx) * sp.school * 0.8; ay += (cy / n - e.y) * sp.school * 0.9 + (vy / n - e.vy) * sp.school * 0.8; }
    }
    for (const o of list) { if (o === f) continue; const q = ents.get(o.id); if (!q) continue; const dx = e.x - q.x, dy = e.y - q.y, d = Math.hypot(dx, dy); if (d < 34 && d > 0.1) { ax += (dx / d) * (34 - d) * 5; ay += (dy / d) * (34 - d) * 5; } }
    const max = (fx ? 120 : 55 + 18 / (sp.size + 0.5)) * (f.health < 0.5 ? 0.5 : 1);
    e.vx += ax * dt * 1.4; e.vy += ay * dt * 1.4;
    const sp2 = Math.hypot(e.vx, e.vy);
    if (sp2 > max) { e.vx *= max / sp2; e.vy *= max / sp2; }
    e.vx *= 1 - 0.8 * dt; e.vy *= 1 - 0.8 * dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
    e.x = Math.max(30, Math.min(W - 30, e.x)); e.y = Math.max(30, Math.min(H - 70, e.y));
    if (Math.abs(e.vx) > 6) e.dir = Math.sign(e.vx);
    e.phase += dt * (3 + sp2 * 0.06);
    e.size = size;
  }
  for (const id of ents.keys()) if (!alive.has(id)) ents.delete(id);
  for (const k of flakes) { k.y += 22 * dt; k.x += Math.sin(clock * 2 + k.y * 0.05) * 6 * dt; }
  flakes = flakes.filter((k) => k.y < H - 50);
  for (const q of sparks) q.life += dt;
  sparks = sparks.filter((q) => q.life < 0.3);
  // bubbles
  const pump = S.gearValue(t, "aerator") ? 1 + S.gearLevel(t, "aerator") : 0;
  if (Math.random() < dt * (0.8 + pump * 2.2)) bubbles.push({ x: rnd(80, W - 80), y: H - 52, r: rnd(2, 5), v: rnd(30, 60), ph: rnd(0, 6) });
  for (const b of bubbles) { b.y -= b.v * dt; b.x += Math.sin(clock * 3 + b.ph) * 8 * dt; }
  bubbles = bubbles.filter((b) => b.y > -10);
  for (const p of pops) p.life += dt;
  pops = pops.filter((p) => p.life < 1.4);
  // a VIP guest drifts across now and then; tap the star for a tip
  vipT -= dt;
  if (!vip && vipT <= 0) { vip = { x: -30, y: rnd(50, H * 0.5), life: 0, dir: 1 }; vipT = rnd(150, 240); }
  if (vip) { vip.life += dt; vip.x += 55 * dt; vip.y += Math.sin(vip.life * 2) * 18 * dt; if (vip.x > W + 40) vip = null; }
  // visitors paying: a coin pops out of a fish now and then
  popT -= dt;
  if (popT <= 0) {
    popT = 1.2;
    const adults = list.filter(S.isAdult);
    const inc = S.tankIncome(s, view.ti) * 1.2;
    if (adults.length && inc > 0) {
      const f = adults[Math.floor(Math.random() * adults.length)], e = ents.get(f.id);
      if (e) pops.push({ text: "+" + fmt(inc), x: e.x, y: e.y - 18, life: 0, color: "#ffd96a" });
    }
  }
}

function renderTank(t) {
  const T = tank(), TY = TANKS[view.ti].type;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  art.drawBackground(ctx, TY, W, H, t);
  // plants and decor along the bottom
  const items = [];
  PLANTS.forEach((it) => { for (let k = 0; k < (T.plants[it.id] || 0); k++) items.push({ kind: "p", it, k }); });
  DECOR.forEach((it) => { for (let k = 0; k < (T.decor[it.id] || 0); k++) items.push({ kind: "d", it, k }); });
  items.forEach((o, i) => {
    const x = 50 + ((i * 0.6180339 * 1000) % (W - 100));
    const y = H - 40 + (i % 3) * 5, sc = (0.9 + ((i * 7) % 4) * 0.1) * Math.min(1, H / 460);
    if (o.kind === "d") art.drawDecor(ctx, o.it.id, x, y, sc, t, i); else art.drawPlant(ctx, o.it.id, x, y, sc, t, i);
  });
  if (T.nest) art.drawNest(ctx, W * 0.5, H - 44, [art.fishColors(T.nest.a.sp, T.nest.a.v, t), art.fishColors(T.nest.b.sp, T.nest.b.v, t)], 1 - T.nest.left / T.nest.total, t);
  // fish: smaller ones behind
  const order = [...T.fish].sort((a, b) => (SPECIES_BY_ID[a.sp].size) - (SPECIES_BY_ID[b.sp].size));
  for (const f of order) {
    const e = ents.get(f.id); if (!e) continue;
    const sp = e.sp, len = (24 + sp.size * 6.5) * e.size * (sp.shape.tail === "curl" ? 1.15 : 1);
    ctx.save(); ctx.translate(e.x, e.y);
    const tilt = Math.max(-0.4, Math.min(0.4, e.vy * 0.01)) * e.dir;
    ctx.scale(e.dir, 1); ctx.rotate(tilt);
    if (f.health < 0.3) { ctx.rotate(0.3); }
    if (selected === f.id) { ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, len * 0.7, 0, 7); ctx.stroke(); }
    if (S.isAdult(f) === false) ctx.globalAlpha = 0.95;
    art.drawFish(ctx, f.sp, f.v, len, t, f.health, e.phase * 2);
    ctx.restore();
  }
  if (vip) {
    ctx.save(); ctx.translate(vip.x, vip.y); ctx.rotate(vip.life * 2);
    ctx.fillStyle = "#ffd23f"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 24, a = (i / 10) * Math.PI * 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "800 12px system-ui, sans-serif"; ctx.fillText("VIP", vip.x, vip.y + 32);
  }
  ctx.fillStyle = "rgba(255,255,255,.35)";
  for (const b of bubbles) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); }
  ctx.fillStyle = TY === "deep" ? "#ffd9a0" : "#d9a066";
  for (const k of flakes) { ctx.beginPath(); ctx.arc(k.x, k.y, 3, 0, 7); ctx.fill(); }
  for (const q of sparks) { ctx.strokeStyle = `rgba(255,255,255,${1 - q.life / 0.3})`; ctx.beginPath(); ctx.arc(q.x, q.y, 4 + q.life * 40, 0, 7); ctx.stroke(); }
  ctx.textAlign = "center"; ctx.font = "800 16px system-ui, sans-serif"; ctx.lineWidth = 4;
  for (const p of pops) {
    ctx.globalAlpha = Math.min(1, (1.4 - p.life) * 2);
    ctx.strokeStyle = "rgba(0,20,40,.8)"; ctx.strokeText(p.text, p.x, p.y - p.life * 34);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y - p.life * 34);
  }
  ctx.globalAlpha = 1;
  // a dim wash when the water is dirty
  if (T.dirt > 40) { ctx.fillStyle = `rgba(70,80,30,${Math.min(0.5, (T.dirt - 40) / 120)})`; ctx.fillRect(0, 0, W, H); }
}

// tapping the tank: a fish selects it, open water feeds
canvas.addEventListener("pointerdown", (e) => {
  audio.unlock();
  if (paused) return;
  const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
  if (vip && Math.hypot(vip.x - x, vip.y - y) < 40) { const g = S.vipTip(s); pops.push({ text: "+" + fmt(g) + " tip!", x: vip.x, y: vip.y, life: 0, color: "#ffd23f" }); audio.sfx.ach(); vip = null; return; }
  // a fingertip is wide: accept the nearest fish within ~30px of it (mouse ~20px), counting the fish's own length
  const reach = (e.pointerType === "mouse" ? 20 : 30) * (W / r.width);
  let hit = null, best = Infinity;
  for (const f of tank().fish) { const q = ents.get(f.id); if (!q) continue; const d = Math.hypot(q.x - x, q.y - y) - (24 + q.sp.size * 6.5) * q.size * 0.3; if (d < reach && d < best) { best = d; hit = f; } }
  if (hit) { selected = selected === hit.id ? null : hit.id; audio.sfx.click(); showCard(); return; }
  selected = null; showCard();
  doFeed(x);
});
function doFeed(x = W / 2) {
  if (S.feed(s, view.ti)) {
    for (let i = 0; i < 14; i++) flakes.push({ x: x + rnd(-40, 40), y: rnd(10, 40) });
    audio.sfx.feed(); dirty = true;
  } else toast("They're full right now", "");
}
function showCard() {
  const el = $("fishcard");
  const f = tank().fish.find((q) => q.id === selected);
  if (!f) { selected = null; el.hidden = true; return; }
  const sp = SPECIES_BY_ID[f.sp];
  const status = f.health < 0.5 ? "unwell" : S.isAdult(f) ? "adult" : `growing ${Math.floor(S.growth(f) * 100)}%`;
  el.hidden = false;
  el.innerHTML = `<img alt="" src="${art.fishIcon(f.sp, f.v)}"><div class="info"><b>${fishName(f.sp, f.v)}</b><br>${status} · worth ${fmt(Math.round(S.sellValue(f)))}</div><button class="btn sell" data-act="sellsel" type="button">Sell</button><button class="btn alt" data-act="closesel" type="button">✕</button>`;
}
$("fishcard").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  if (b.dataset.act === "sellsel" && selected) { const f = tank().fish.find((q) => q.id === selected); if (f) sellOne(f.id); selected = null; }
  else if (b.dataset.act === "closesel") selected = null;
  showCard();
});

// ---------- toasts and events ----------
let revealT = 0;
/** A new hybrid gets its own card over the tank. */
function reveal(e) {
  const sp = SPECIES_BY_ID[e.sp], [a, b] = sp.hybrid.map((x) => SPECIES_BY_ID[x].name), el = $("reveal");
  el.innerHTML = `<small>New hybrid!</small><img alt="" src="${art.fishIcon(e.sp, e.v)}"><b>${sp.name}</b><span>${a} shape, ${b} colours</span><em>+${fmt(e.gain)} from the crowd</em>`;
  el.hidden = true; void el.offsetWidth; el.hidden = false;
  clearTimeout(revealT); revealT = setTimeout(() => { el.hidden = true; }, 5000);
  audio.sfx.dex();
}
function toast(text, kind = "") {
  for (const old of $("toasts").children) if (old.textContent === text) return;
  const el = document.createElement("div");
  el.className = "toast " + kind; el.textContent = text;
  const box = $("toasts");
  while (box.children.length > 2) box.firstChild.remove();
  box.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}
function sellOne(id) {
  const q = ents.get(id);
  const gain = S.sellFish(s, view.ti, id);
  if (gain && q) pops.push({ text: "+" + fmt(gain), x: q.x, y: q.y, life: 0, color: "#7fe8c0" });
  dirty = true;
}
function handleEvents() {
  for (const e of s.events) {
    if (e.type === "born") { if (e.ti === view.ti) { const q = ents.get(e.id); sparks.push({ x: rnd(80, W - 80), y: rnd(80, H - 120), life: 0 }); } if (Math.random() < 0.4) audio.sfx.born(); }
    else if (e.type === "dex") { toast(`New in the fishdex: ${VARIANTS[e.v].name} ${SPECIES_BY_ID[e.sp].name}`, "gold"); audio.sfx.dex(); dirty = true; }
    else if (e.type === "hybrid") { reveal(e); dirty = true; }
    else if (e.type === "eggs") audio.sfx.buy();
    else if (e.type === "hatched") {
      if (e.ti === view.ti) { for (const f of tank().fish.slice(-NEST.eggs)) { const q = entFor(f, false); q.x = W * 0.5 + rnd(-14, 14); q.y = H - 62; q.vy = -40; q.next = 0; } for (let k = 0; k < 6; k++) pops.push({ text: "♥", x: W * 0.5 + rnd(-40, 40), y: H - 60 + rnd(-20, 10), life: rnd(0, 0.4), color: "#ff8fb1" }); }
      audio.sfx.born(); dirty = true;
    }
    else if (e.type === "rush") { toast("🚌 A tour group arrived: visitors pay ×2 for 40 seconds!", "gold"); audio.sfx.ach(); }
    else if (e.type === "ach") { const a = ACHIEVEMENTS.find((x) => x.id === e.id); toast(`🏆 ${a.name}: +${fmt(a.reward)} coins`, "gold"); audio.sfx.ach(); dirty = true; }
    else if (e.type === "died") { toast(`${e.ti === view.ti ? "" : TANKS[e.ti].name + ": "}a ${e.name} died. Check food, water and temperature.`, "bad"); audio.sfx.bad(); }
    else if (e.type === "gift") toast("Two new guppies moved in. Everyone starts again somewhere!", "good");
    else if (e.type === "tank") { toast(`${TANKS[e.ti].name} is yours!`, "good"); view.ti = e.ti; ents.clear(); audio.sfx.ach(); dirty = true; }
    else if (e.type === "buy") audio.sfx.buy();
    else if (e.type === "sold") audio.sfx.coin();
    else if (e.type === "clean") audio.sfx.clean();
  }
  s.events.length = 0;
}

// ---------- header, chips, actions ----------
function issues() {
  const t = tank(), T = TANKS[view.ti], out = [];
  if (t.food < 12) out.push(["bad", "The fish are hungry. Tap the water or press Feed."]);
  if (t.dirt > 70) out.push(["bad", "The water is dirty. Press Clean, and a filter will keep it that way."]);
  else if (t.dirt > 50) out.push(["warn", "The water is getting cloudy."]);
  const target = S.targetTemp(t, T.type);
  for (const f of t.fish) {
    const sp = SPECIES_BY_ID[f.sp];
    if (target < sp.temp[0] - 0.5) { out.push(["bad", `Too cold for ${plural(sp.name)} (they need ${sp.temp[0]}–${sp.temp[1]}°C). ${S.gearValue(t, "heater") ? "Raise the temperature." : "A heater would help."}`]); break; }
    if (target > sp.temp[1] + 0.5) { out.push([ "bad", `Too warm for ${plural(sp.name)} (they need ${sp.temp[0]}–${sp.temp[1]}°C). ${S.gearValue(t, "chiller") ? "Lower the temperature." : "Buy a chiller in Shop."}`]); break; }
  }
  return out;
}
function updateStatic() {
  const t = tank(), T = TANKS[view.ti];
  $("coins").textContent = fmt(Math.floor(s.coins));
  $("rate").textContent = fmt(S.totalIncome(s)) + (s.rush > 0 ? " ×2 🚌" : "");
  const units = S.fishUnits(t), cap = S.capacity(s, view.ti);
  const water = Math.max(0, 100 - t.dirt);
  const temps = t.fish.map((f) => SPECIES_BY_ID[f.sp].temp);
  const badTemp = temps.some(([lo, hi]) => t.temp < lo - 0.5 || t.temp > hi + 0.5);
  const chip = (label, pct, cls) => `<div class="chip ${cls}">${label}<i><u style="width:${Math.max(2, Math.min(100, pct))}%"></u></i></div>`;
  $("chips").innerHTML = chip(`💧 ${Math.round(water)}%`, water, t.dirt > 70 ? "bad" : t.dirt > 50 ? "warn" : "")
    + chip(`🌡 ${t.temp.toFixed(1)}°`, 100, badTemp ? "bad" : "")
    + chip(`🍤 ${Math.round(t.food)}%`, t.food, t.food < 12 ? "bad" : t.food < 30 ? "warn" : "")
    + chip(`🐟 ${Math.ceil(units)}/${cap}`, (units / cap) * 100, units >= cap ? "warn" : "");
  $("feed").disabled = t.food >= 98;
  $("feed").classList.toggle("pulse", s.stats.fed < 1 && view.ti === 0);
  $("clean").disabled = t.cleanCd > 0 || t.dirt < 3;
  $("clean").textContent = t.cleanCd > 0 ? `🧽 ${Math.ceil(t.cleanCd)}s` : "🧽 Clean";
  const want = t.setTemp ?? (S.gearValue(t, "heater") || S.gearValue(t, "chiller") || T.type === "deep" ? TYPE_TEMP[T.type] : ROOM_TEMP);
  $("tset").textContent = Math.round(want) + "°";
  const [tlo, thi] = S.tempRange(t);
  $("tup").disabled = want >= thi; $("tdown").disabled = want <= tlo;
  const tn = $("tnote");
  tn.hidden = !(Math.abs(t.temp - want) > 0.6);
  tn.textContent = Math.abs(t.temp - want) > 0.6 && S.targetTemp(t, T.type) !== want
    ? `Wants ${Math.round(want)}° but ${want > ROOM_TEMP ? "this tank has no heater strong enough" : "no chiller strong enough"}: it holds ${S.targetTemp(t, T.type).toFixed(0)}°.`
    : `Warming or cooling to ${Math.round(want)}°…`;
  const list = issues(), box = $("issue");
  if (list.length) {
    box.hidden = false; box.className = list[0][0] === "warn" ? "warn" : "";
    const need = /A heater would help/.test(list[0][1]) ? "heater" : /Buy a chiller/.test(list[0][1]) ? "chiller" : "";
    const html = need ? list[0][1].replace(/(A heater would help\.|Buy a chiller in Shop\.)/, "") + ` <button type="button" class="lnk" data-act="goshop" data-k="${need}">Open the Shop (${need})</button>` : null;
    if (need) { if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; } } else { box.dataset.h = ""; box.textContent = list[0][1]; }
  } else box.hidden = true;
  // tank tabs
  const next = s.tanks.findIndex((x) => !x.owned);
  const tabs = TANKS.map((tk, i) => {
    if (s.tanks[i].owned) return `<button type="button" role="tab" data-ti="${i}" aria-selected="${i === view.ti}">${tk.short}</button>`;
    if (i === next) return `<button type="button" class="locked" data-ti="${i}" data-buy="1">🔒 ${tk.short} · ${fmt(tk.cost)}</button>`;
    return "";
  }).join("");
  if (tabs !== tabsHtml) { tabsHtml = tabs; $("tanktabs").innerHTML = tabs; $("tanktabs").querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: "center", block: "nearest" }); }
  // coach
  const c = coach();
  $("coach").hidden = !c; if (c) $("coach").textContent = "➜ " + c;
}
// The hint stays on one suggestion until it is done or has clearly stopped applying (wide margins, so a tank that
// hovers around full cannot flip it back and forth). Urgent steps (feed, dirty water, an affordable tank) may cut in.
let coachId = null;
function coachSteps() {
  const t = s.tanks[0], cap = S.capacity(s, 0), units = S.fishUnits(t), fam = TANKS[1].cost;
  const plantsOnly = s.tanks.every((x, i) => i === 0 || !x.owned);
  return [
    { id: "feed", urgent: 1, on: () => s.stats.fed < 1, keep: () => s.stats.fed < 1, text: "Press Feed (or tap the water) to feed your guppies." },
    { id: "clean", urgent: 1, on: () => t.dirt > 40, keep: () => t.dirt > 25, text: "The water is getting cloudy: tap Clean." },
    { id: "buytank", urgent: 1, on: () => s.coins >= fam, keep: () => s.coins >= fam, text: `You can afford the Family Tank (${fmt(fam)} coins): tap its tab above to buy it.` },
    { id: "firstsell", on: () => s.stats.sold < 1 && units >= cap - 0.5, keep: () => s.stats.sold < 1 && units > cap - 2.5, text: `Full tank: open Fish and sell a spare guppy. Goal: ${fmt(fam)} coins for the Family Tank.` },
    { id: "nest", urgent: 1, on: () => !s.stats.nests && t.fish.filter(S.isAdult).length >= 2 && units <= cap - 2, keep: () => !s.stats.nests && units <= cap - 2, text: new Set(t.fish.map((f) => f.sp)).size > 1 ? "Open Nest and pick two parents. Two different kinds hatch a hybrid!" : "Open Nest and pick two parents. For a hybrid, buy a second kind of fish first." },
    { id: "grow", on: () => s.stats.sold < 1 && units < 5, keep: () => s.stats.sold < 1 && units < cap - 0.5, text: "Young fish grow up in about 40 seconds. Adults breed on their own." },
    { id: "sellspares", on: () => s.stats.sold >= 1 && units >= cap - 0.5, keep: () => units > cap - 2.5, text: () => `Tank full, so no new fry. Sell spares in the Fish tab: you have ${fmt(s.coins)} of the ${fmt(fam)} coins for the Family Tank.` },
    { id: "plant", on: () => S.plantCount(t) < 1 && plantsOnly, keep: () => S.plantCount(t) < 1 && plantsOnly, text: "Buy a plant in Shop. Pretty tanks earn more from visitors." },
    { id: "filter", on: () => t.gear.filter < 1 && plantsOnly, keep: () => t.gear.filter < 1 && plantsOnly, text: "Buy a filter in Shop so the water stays clean." },
    { id: "save", on: () => true, keep: () => true, text: () => `Save up ${fmt(fam)} coins for the Family Tank (tap its tab above).` },
  ];
}
function coach() {
  if (view.ti !== 0 || s.tanks[1].owned) { coachId = null; return null; }
  const steps = coachSteps();
  const cur = steps.find((x) => x.id === coachId);
  const urgent = steps.find((x) => x.urgent && x.on());
  let pick;
  if (urgent && (!cur || !cur.urgent || steps.indexOf(urgent) < steps.indexOf(cur))) pick = urgent;
  else if (cur && cur.keep() && !(cur.id === "save" )) pick = cur;
  else pick = steps.find((x) => x.on());
  coachId = pick.id;
  return typeof pick.text === "function" ? pick.text() : pick.text;
}
$("tanktabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-ti]"); if (!b) return;
  const ti = Number(b.dataset.ti);
  if (b.dataset.buy) { if (!S.unlockTank(s, ti)) { toast(`You need ${fmt(TANKS[ti].cost)} coins`, "bad"); audio.sfx.bad(); } return; }
  view.ti = ti; ents.clear(); flakes = []; selected = null; showCard(); dirty = true; audio.sfx.click();
});
$("feed").onclick = () => { audio.unlock(); doFeed(); };
$("clean").onclick = () => { audio.unlock(); S.clean(s, view.ti); dirty = true; };
function nudgeTemp(d) {
  if (S.setTemp(s, view.ti, d)) audio.sfx.click();
  else toast(d > 0 ? "A heater (Shop) is needed to go warmer, or a better one." : "A chiller (Shop) is needed to go cooler, or a better one.", "");
}
$("tup").onclick = () => nudgeTemp(1);
$("tdown").onclick = () => nudgeTemp(-1);

// ---------- panel ----------
const gearName = (k, lvl) => GEAR[k].name + (lvl ? ` ${"I".repeat(Math.min(lvl, 3)) === "I".repeat(lvl) ? "I".repeat(lvl) : lvl}` : "");
const pips = (n, max) => `<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;

const HOWTO = `<ol class="how"><li><b>Feed</b> the fish: tap the water or press Feed.</li><li>Adults <b>breed</b> on their own. When the tank is full, <b>sell spares</b> in the Fish tab.</li><li>Visitors pay you for every fish. Save up for the <b>next tank</b>, and keep the water clean (Clean button).</li><li>New colours hatch now and then: <b>Keep</b> one so it is never sold, then breed it up. The Fishdex shows what is missing.</li></ol>`;
function fishPanel() {
  const t = tank(), T = TANKS[view.ti], ti = view.ti;
  const units = S.fishUnits(t), cap = S.capacity(s, ti);
  let h = `<h3>${T.name}${T.name.toLowerCase().includes(TYPE_NAMES[T.type].toLowerCase().split(" ")[0]) ? "" : " · " + TYPE_NAMES[T.type]}</h3><div class="note">Room: ${Math.ceil(units)} of ${cap} fish units. Adults of a species breed on their own while there is room.</div><div class="bar"><u style="width:${Math.min(100, (units / cap) * 100)}%"></u></div>`;
  if (!s.tanks[1].owned) h += `<div class="note"><b>How it works</b>${HOWTO}</div>`;
  // what you own
  const groups = {};
  for (const f of t.fish) { const k = f.sp + ":" + f.v; (groups[k] ||= { sp: f.sp, v: f.v, n: 0, adults: 0, value: 0 }); groups[k].n++; if (S.isAdult(f)) groups[k].adults++; }
  const list = Object.values(groups).sort((a, b) => SPECIES_BY_ID[b.sp].value * VARIANTS[b.v].mult - SPECIES_BY_ID[a.sp].value * VARIANTS[a.v].mult);
  h += `<h3>Your fish (${t.fish.length})</h3>`;
  if (list.length) h += `<div class="note">Keep a colour to breed it up: it is never sold and is picked as a parent far more often.</div>`;
  if (!list.length) h += `<div class="note">The tank is empty. Buy some fish below.</div>`;
  const keep = S.keepCount(s);
  const spare = list.reduce((a, g) => a + (s.locked[g.sp + ":" + g.v] ? 0 : Math.max(0, g.adults - keep)), 0);
  if (spare) h += `<div class="row"><div class="txt"><b>Sell spares</b><small>Keeps ${keep} adults of each colour${spare ? `, sells ${spare}` : ""}</small></div><button class="btn sell" data-act="sellall">Sell ${spare}</button></div>`;
  for (const g of list) {
    const sp = SPECIES_BY_ID[g.sp];
    h += `<div class="row"><img alt="" src="${art.fishIcon(g.sp, g.v)}"><div class="txt"><b>${fishName(g.sp, g.v)}</b> ×${g.n}<small>${g.adults} adult · sells ${fmt(Math.round(sp.value * VARIANTS[g.v].mult))} each${s.locked[g.sp + ":" + g.v] ? " · kept safe" : ""}</small></div><div class="btns"><button class="btn alt" data-act="lock" data-sp="${g.sp}" data-v="${g.v}" aria-label="Keep this colour" title="Kept colours are never sold by Sell spares or the auto-seller">${s.locked[g.sp + ":" + g.v] ? "🔒 Kept" : "🔓 Keep"}</button><button class="btn sell" data-act="sell1" data-sp="${g.sp}" data-v="${g.v}">Sell 1</button></div></div>`;
  }
  if (s.biz.seller > 0) h += `<div class="row"><div class="txt"><b>Auto-seller</b><small>${s.settings.autoSell ? "On: sells spares when the tank is 90% full" : "Off"}${s.biz.seller >= 2 ? ` · keeps ${s.settings.keep}` : ""}</small></div><div class="btns"><button class="btn alt" data-act="autosell">${s.settings.autoSell ? "Turn off" : "Turn on"}</button>${s.biz.seller >= 2 ? `<button class="btn alt" data-act="keepdn">−</button><button class="btn alt" data-act="keepup">+</button>` : ""}</div></div>`;
  // what you can buy
  h += `<h3>Buy fish</h3>`;
  const target = S.targetTemp(t, T.type);
  for (const sp of SPECIES.filter((x) => x.type === T.type)) {
    const locked = sp.tank > ti;
    const can = S.canBuyFish(s, ti, sp.id);
    const badTemp = !locked && (target < sp.temp[0] - 0.5 || target > sp.temp[1] + 0.5);
    h += `<div class="row ${locked ? "locked" : ""}"><img alt="" src="${art.fishIcon(sp.id, 0)}"><div class="txt"><b>${sp.name}</b><small>${locked ? `Needs the ${TANKS[sp.tank].name}` : `Sells ${fmt(sp.value)} · ${sp.temp[0]}–${sp.temp[1]}°C · size ${sp.size}`}</small>${badTemp ? `<small class="warn">Not happy at ${target.toFixed(0)}°C: ${target < sp.temp[0] ? (S.gearValue(t, "heater") ? "raise the temperature (or a stronger heater)" : `<button type="button" class="lnk" data-act="goshop" data-k="heater">buy a heater in the Shop</button>`) : (S.gearValue(t, "chiller") ? "lower the temperature (or a stronger chiller)" : `<button type="button" class="lnk" data-act="goshop" data-k="chiller">buy a chiller in the Shop</button>`)}</small>` : ""}${!locked && !can && units + sp.size > cap ? `<small class="warn">No room</small>` : ""}</div><button class="btn" data-act="buyfish" data-sp="${sp.id}" ${!locked && can && !badTemp && s.coins >= sp.price ? "" : "disabled"}>${fmt(sp.price)}</button></div>`;
  }
  return h;
}

// ---------- the nest ----------
const pair = [null, null]; // the parents picked, as { sp, v }
const sameKind = (x, y) => x && y && x.sp === y.sp && x.v === y.v;
const fishPic = (q) => `<img alt="" src="${art.fishIcon(q.sp, q.v)}">`;
const kindName = (q) => (q.v ? VARIANTS[q.v].name + " " : "") + SPECIES_BY_ID[q.sp].name;
function nestPanel() {
  const t = tank(), ti = view.ti, n = t.nest;
  const kinds = {};
  for (const f of t.fish) if (S.isAdult(f) && !SPECIES_BY_ID[f.sp].hybrid) (kinds[f.sp + ":" + f.v] ||= { sp: f.sp, v: f.v, n: 0 }).n++;
  const list = Object.values(kinds).sort((a, b) => SPECIES_BY_ID[a.sp].value - SPECIES_BY_ID[b.sp].value || a.v - b.v);
  for (const i of [0, 1]) if (pair[i] && !kinds[pair[i].sp + ":" + pair[i].v]) pair[i] = null;
  if (sameKind(pair[0], pair[1]) && kinds[pair[0].sp + ":" + pair[0].v].n < 2) pair[1] = null;
  const [a, b] = n ? [n.a, n.b] : pair;
  const slot = (q, i) => `<button type="button" class="slot ${q ? "full" : ""}" ${n || !q ? "disabled" : `data-act="unpick" data-i="${i}" aria-label="Take out ${kindName(q)}"`}>${q ? fishPic(q) + `<small>${kindName(q)}</small>` : "<small>Parent</small>"}</button>`;
  const block = S.nestBlock(s, ti, a, b);
  let h = `<div class="nestbox"><div class="pair">${slot(a, 0)}<span class="heart">♥</span>${slot(b, 1)}</div>`;
  if (a && b) h += `<div class="odds">${S.nestOdds(s, ti, a, b).slice(0, 4).map((o) => { const hy = SPECIES_BY_ID[o.sp].hybrid, known = hy ? s.hyb[o.sp] : s.dex[o.sp + ":" + o.v]; return `<div class="${known ? "" : "new"}"><span class="${known ? "" : "shade"}">${fishPic(o)}</span><b>${Math.round(o.p * 100)}%</b><small>${known ? kindName(o) : "New!"}</small></div>`; }).join("")}</div>`;
  if (n) h += `<div class="bar pink"><u style="width:${(100 * (1 - n.left / n.total)).toFixed(0)}%"></u></div><div class="note mid">${NEST.eggs} eggs hatch in ${Math.ceil(n.left / S.breedSpeed(s))} s</div>`;
  else {
    h += `<button type="button" class="btn lay" data-act="lay" ${block ? "disabled" : ""}>${block === "room" ? "No room for 2 more" : "Lay eggs"}</button>`;
    if (block === "room") h += `<div class="note mid">Sell a fish in the Fish tab to make room.</div>`;
  }
  h += "</div>";
  if (!n) {
    h += `<h3>Pick two parents</h3>`;
    h += list.length ? `<div class="kinds">${list.map((q) => `<button type="button" class="kind ${pair.some((p) => sameKind(p, q)) ? "on" : ""}" data-act="pick" data-sp="${q.sp}" data-v="${q.v}">${fishPic(q)}<small>${kindName(q)} ×${q.n}</small></button>`).join("")}</div>` : `<div class="note">No grown fish here yet. Young fish take a little while to grow up.</div>`;
    h += `<div class="note"><b>Two different kinds</b> hatch a hybrid: the shape of one and the colours of the other, worth more than either. <b>Two of a kind</b> are your best chance of a new colour.</div>`;
  }
  const type = TANKS[ti].type, found = Object.keys(s.hyb).filter((k) => SPECIES_BY_ID[k]?.type === type);
  h += `<h3>${TYPE_NAMES[type]} hybrids ${found.length}/${HYBRID_TOTAL[type]}</h3>`;
  h += found.length ? `<div class="kinds">${found.map((k) => `<div class="kind"><img alt="" src="${art.fishIcon(k, 0)}"><small>${SPECIES_BY_ID[k].name}</small></div>`).join("")}</div>` : `<div class="note">None yet. ${list.some((q) => q.sp !== list[0].sp) ? "Pick two different kinds above." : "Buy a second kind of fish to try one."}</div>`;
  return h;
}

const shopOpen = { gear: true, looks: true, biz: true, tanks: true };
const grp = (id, title, body) => `<details class="grp" data-grp="${id}" ${shopOpen[id] ? "open" : ""}><summary>${title}</summary>${body}</details>`;
function shopPanel() {
  const t = tank(), T = TANKS[view.ti], ti = view.ti;
  let h = "", g1 = "", g2 = "", g3 = "", g4 = "";
  h = "";
  for (const k of GEAR_ORDER) {
    // warm tanks get heaters, the cold deep tank gets chillers; the other would do nothing
    if ((k === "heater" && T.type === "deep") || (k === "chiller" && T.type !== "deep")) continue;
    const g = GEAR[k], lvl = t.gear[k], cost = S.gearCost(t, ti, k);
    h += `<div class="row" id="gear-${k}"><div class="txt"><b>${g.name}</b>${pips(lvl, g.cost.length)}<small>${lvl ? "Now: " + g.desc(g.effect[lvl - 1]) : "Not installed"}${cost != null ? ` · next: ${g.desc(g.effect[lvl])}` : " · maxed"}</small></div><button class="btn" data-act="gear" data-k="${k}" ${cost != null && s.coins >= cost ? "" : "disabled"}>${cost == null ? "Max" : fmt(cost)}</button></div>`;
  }
  g1 = h; h = "";
  const slotsP = S.plantSlots(ti), slotsD = S.decorSlots(ti);
  h += `<h3>Plants (${S.plantCount(t)}/${slotsP})</h3>`;
  for (const it of PLANTS.filter((p) => p.types.includes(T.type))) {
    const n = t.plants[it.id] || 0, cost = S.itemCost(t, it, n);
    h += `<div class="row"><div class="txt"><b>${it.name}</b> ${n ? "×" + n : ""}<small>Looks +${it.beauty} · cleans a little</small></div><button class="btn" data-act="plant" data-id="${it.id}" ${s.coins >= cost && S.plantCount(t) < slotsP ? "" : "disabled"}>${fmt(cost)}</button></div>`;
  }
  h += `<h3>Decor (${S.decorCount(t)}/${slotsD})</h3>`;
  for (const it of DECOR.filter((p) => p.types.includes(T.type))) {
    const n = t.decor[it.id] || 0, cost = S.itemCost(t, it, n);
    h += `<div class="row"><div class="txt"><b>${it.name}</b> ${n ? "×" + n : ""}<small>Looks +${it.beauty}</small></div><button class="btn" data-act="decor" data-id="${it.id}" ${s.coins >= cost && S.decorCount(t) < slotsD && n < 3 ? "" : "disabled"}>${n >= 3 ? "Max 3" : fmt(cost)}</button></div>`;
  }
  h += `<div class="note">Looks multiply what visitors pay for this tank: now ×${S.beautyMult(t, ti).toFixed(2)}.</div>`;
  g2 = h; h = "";
  for (const [k, b] of Object.entries(BIZ)) {
    const lvl = s.biz[k], cost = S.bizCost(s, k);
    h += `<div class="row"><div class="txt"><b>${b.name}</b>${pips(lvl, b.max)}<small>${b.desc}</small><small>${cost != null ? "Next: " + b.effect(lvl + 1) : b.effect(lvl) + " · maxed"}</small></div><button class="btn" data-act="biz" data-k="${k}" ${cost != null && s.coins >= cost ? "" : "disabled"}>${cost == null ? "Max" : fmt(cost)}</button></div>`;
  }
  g3 = h; h = "";
  TANKS.forEach((tk, i) => {
    if (i === 0) return;
    const owned = s.tanks[i].owned, can = !owned && s.tanks[i - 1].owned && s.coins >= tk.cost;
    h += `<div class="row ${owned ? "" : !s.tanks[i - 1].owned ? "locked" : ""}"><div class="txt"><b>${tk.name}</b><small>${TYPE_NAMES[tk.type]} · room for ${tk.cap} · ${tk.blurb}</small></div><button class="btn" data-act="tank" data-i="${i}" ${can ? "" : "disabled"}>${owned ? "Owned" : fmt(tk.cost)}</button></div>`;
  });
  g4 = h;
  return (!s.tanks[1].owned ? grp("looks", "Plants and decor (make visitors pay more)", g2) + grp("gear", `${T.name} gear (keeps fish healthy, does not add coins)`, g1) : grp("gear", `${T.name} gear`, g1) + grp("looks", "Plants and decor", g2)) + grp("biz", "The whole aquarium", g3) + grp("tanks", "Tanks", g4);
}

/** What to do next for one species: the colour to breed, and where. */
function dexAdvice(sp) {
  const top = VARIANTS.reduce((m, _, v) => (s.dex[sp.id + ":" + v] ? v : m), -1);
  if (top < 0 || top >= VARIANTS.length - 1) return null;
  const nv = top + 1, from = VARIANTS[top].name;
  const holders = [];
  s.tanks.forEach((t, ti) => {
    if (!t.owned) return;
    const all = t.fish.filter((f) => f.sp === sp.id), adults = all.filter((f) => S.isAdult(f));
    if (all.length) holders.push({ ti, adults });
  });
  const name = (ti) => TANKS[ti].name;
  const good = holders.find((h) => h.adults.length >= 2 && h.adults.some((f) => f.v >= top));
  let where;
  if (good) where = `Breeding now in ${name(good.ti)}${s.locked[sp.id + ":" + top] ? "" : `. Tip: Keep a ${from} so it is never sold`}.`;
  else if (holders.length) where = `${name(holders[0].ti)} has no grown ${from} pair yet: keep a ${from}, feed them, and let them grow up and breed.`;
  else {
    const fit = s.tanks.map((t, ti) => ({ t, ti })).filter(({ t, ti }) => t.owned && TANKS[ti].type === sp.type && sp.tank <= ti)
      .map(({ ti }) => ({ ti, room: S.capacity(s, ti) - S.fishUnits(s.tanks[ti]) })).filter((x) => x.room >= sp.size * 2).sort((x, y) => y.room - x.room)[0];
    if (fit) where = `None in your tanks now. Buy two Wild ones in the Fish tab (${name(fit.ti)} has room, ${Math.floor(fit.room)} free), then breed them up to ${VARIANTS[nv].name}.`;
    else if (s.tanks.some((t, ti) => t.owned && TANKS[ti].type === sp.type && sp.tank <= ti)) where = "No tank has room: sell some spares in the Fish tab first.";
    else where = "You need a tank that fits it first.";
  }
  return { nv, text: `Next: ${VARIANTS[nv].name}. ${where}` };
}

function dexPanel() {
  const n = Object.keys(s.dex).length, total = SPECIES.length * VARIANTS.length;
  const advice = {};
  let open = 0, breeding = 0;
  for (const sp of SPECIES) { const a = dexAdvice(sp); if (a) { advice[sp.id] = a; open++; if (a.text.includes("Breeding now")) breeding++; } }
  let h = `<div class="note"><b>${n} of ${total}</b> found. Each entry adds 1% to what visitors pay, and a full set of six colours adds 10% more (now ×${S.dexBonus(s).toFixed(2)}). New colours come from breeding: a young fish sometimes hatches one colour step different from its parents.</div>`;
  if (open) h += `<div class="note"><b>${open}</b> species can still climb to a rarer colour; <b>${breeding}</b> ${breeding === 1 ? "is" : "are"} breeding one right now. Outlined boxes are the next colour for each species.</div>`;
  for (const type of ["fresh", "reef", "deep"]) {
    h += `<h3>${TYPE_NAMES[type]}</h3>`;
    for (const sp of SPECIES.filter((x) => x.type === type)) {
      const found = VARIANTS.filter((_, v) => s.dex[sp.id + ":" + v]).length;
      const seen = found > 0, ad = advice[sp.id];
      if (!seen) {
        const owned = s.tanks[sp.tank].owned;
        h += `<div class="dexname unseen"><div class="sil"><img alt="" src="${art.fishIcon(sp.id, 0)}"></div><div><b>???</b><small>${owned ? `Not in your tanks yet: look in the Fish tab (${TANKS[sp.tank].name} or later)` : `Lives in ${/^The /.test(TANKS[sp.tank].name) ? "" : "the "}${TANKS[sp.tank].name} or later (${fmt(TANKS[sp.tank].cost)} coins to unlock)`}</small></div></div>`;
        continue;
      }
      h += `<div class="dexname"><b>${seen ? sp.name : "???"}</b><span>${found === 6 ? "✓ complete" : found + "/6"}</span></div>${ad ? `<div class="note" style="margin:0 0 3px;font-size:12px">${ad.text}</div>` : ""}<div class="dexgrid">` + VARIANTS.map((vr, v) => s.dex[sp.id + ":" + v] ? `<div class="cell got" title="${vr.name}"><img alt="${vr.name} ${sp.name}" src="${art.fishIcon(sp.id, v)}"></div>` : `<div class="cell${ad && ad.nv === v ? " next" : ""}" title="${seen ? vr.name : "Not found yet"}">${seen ? vr.name : "?"}</div>`).join("") + `</div>`;
    }
  }
  return h;
}

function goalsPanel() {
  const done = s.ach.length;
  let h = `<div class="note"><b>${done} of ${ACHIEVEMENTS.length}</b> goals reached. Each pays coins.</div>`;
  for (const a of ACHIEVEMENTS) {
    const got = s.ach.includes(a.id);
    h += `<div class="row goal ${got ? "done" : ""}"><div class="ck">${got ? "✓" : "·"}</div><div class="txt"><b>${a.name}</b><small>${a.how}</small></div><div class="txt" style="flex:none;color:var(--acc)">+${fmt(a.reward)}</div></div>`;
  }
  h += `<h3>How to play</h3><div class="note">${HOWTO}</div><h3>Your aquarium</h3><div class="note">Played ${dur(s.t)} · fish hatched ${fmt(s.stats.born)} · sold ${fmt(s.stats.sold)} · coins earned ${fmt(s.stats.earned)}</div>`;
  return h;
}

let panelHtml = "", tabsHtml = "";
function renderPanel() {
  const el = $("content"), top = el.scrollTop;
  // only touch the page when something changed, or a tap in progress would be lost
  const html = view.tab + { fish: fishPanel, nest: nestPanel, shop: shopPanel, dex: dexPanel, goals: goalsPanel }[view.tab]();
  if (html !== panelHtml) { panelHtml = html; el.innerHTML = html.slice(view.tab.length); el.scrollTop = top; }
  document.querySelectorAll("#tabs [data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === view.tab)));
}
$("tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (!b) return; view.tab = b.dataset.tab; $("content").scrollTop = 0; audio.unlock(); audio.sfx.click(); renderPanel(); });
$("content").addEventListener("toggle", (e) => { const d = e.target; if (d.dataset && d.dataset.grp) shopOpen[d.dataset.grp] = d.open; }, true);
function goShop(k) {
  view.tab = "shop"; shopOpen.gear = true; $("content").scrollTop = 0; renderPanel();
  const row = document.getElementById("gear-" + k);
  if (row) { row.scrollIntoView({ block: "center", behavior: "smooth" }); row.classList.add("flash"); setTimeout(() => row.classList.remove("flash"), 2200); }
}
$("issue").addEventListener("click", (e) => { const b = e.target.closest('[data-act="goshop"]'); if (b) { audio.unlock(); audio.sfx.click(); goShop(b.dataset.k); } });
$("content").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  audio.unlock();
  const d = b.dataset, ti = view.ti;
  switch (d.act) {
    case "buyfish": S.buyFish(s, ti, d.sp); break;
    case "sell1": {
      const cand = tank().fish.filter((f) => f.sp === d.sp && f.v === Number(d.v)).sort((a, c) => Number(S.isAdult(c)) - Number(S.isAdult(a)) || a.health - c.health)[0];
      // spare the best one: sell the weakest adult first, and juveniles last
      const adults = tank().fish.filter((f) => f.sp === d.sp && f.v === Number(d.v) && S.isAdult(f)).sort((a, c) => a.health - c.health);
      sellOne((adults[0] || cand).id); break;
    }
    case "pick": { const q = { sp: d.sp, v: Number(d.v) }; const i = pair[0] ? 1 : 0; if (i && sameKind(pair[0], q) && tank().fish.filter((f) => f.sp === q.sp && f.v === q.v && S.isAdult(f)).length < 2) { toast("You need two grown ones for that"); break; } pair[i] = q; audio.sfx.click(); break; }
    case "unpick": pair[Number(d.i)] = null; audio.sfx.click(); break;
    case "lay": S.layEggs(s, ti, pair[0], pair[1]); break;
    case "lock": S.toggleLock(s, d.sp, Number(d.v)); break;
    case "sellall": { const g = S.sellSurplus(s, ti, S.keepCount(s)); if (g) toast(`Sold spares for ${fmt(g)} coins`, "good"); break; }
    case "autosell": s.settings.autoSell = !s.settings.autoSell; break;
    case "keepup": S.setKeep(s, s.settings.keep + 1); break;
    case "keepdn": S.setKeep(s, s.settings.keep - 1); break;
    case "gear": S.buyGear(s, ti, d.k); break;
    case "plant": S.buyPlant(s, ti, d.id); break;
    case "decor": S.buyDecor(s, ti, d.id); break;
    case "biz": S.buyBiz(s, d.k); break;
    case "tank": S.unlockTank(s, Number(d.i)); break;
    case "goshop": goShop(d.k); break;
  }
  handleEvents(); updateStatic(); renderPanel();
});

// ---------- buttons and modals ----------
function setPaused(p) { paused = p; $("paused").hidden = !p; if (!p) last = performance.now(); }
function syncMute() { const m = audio.isMuted(); $("mute").textContent = m ? "🔇" : "🔊"; $("mute").setAttribute("aria-label", m ? "Unmute sound" : "Mute sound"); $("menumute").textContent = m ? "Sound: off" : "Sound: on"; }
function toggleMute() { audio.unlock(); audio.setMuted(!audio.isMuted()); try { localStorage.setItem(KEY + "muted", audio.isMuted() ? "1" : "0"); } catch { /* ignore */ } syncMute(); }
$("pause").onclick = () => setPaused(true);
$("resume").onclick = () => setPaused(false);
$("mute").onclick = toggleMute; $("menumute").onclick = toggleMute;
$("reset").onclick = () => { if (confirm("Start over? This deletes your aquarium.")) { gone = true; try { localStorage.removeItem(KEY + "save"); } catch { /* ignore */ } location.reload(); } };
window.addEventListener("keydown", (e) => {
  if (e.key === "m") toggleMute();
  else if (e.key === "p" || e.key === "Escape") setPaused(!paused && $("welcome").hidden);
  else if (e.key === " " && !paused) { e.preventDefault(); doFeed(); }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { persist(); return; }
  // coming back after a while counts as time away
  welcomeBack(); last = performance.now(); dirty = true;
});
window.addEventListener("pagehide", persist);
setInterval(() => { if (!paused) persist(); }, 5000);

// ---------- loop ----------
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!paused) {
    clock += dt; acc += dt;
    while (acc >= 0.25) { S.step(s, 0.25); acc -= 0.25; handleEvents(); }
    updateFish(dt);
    if (now - lastPanel > 500) { lastPanel = now; updateStatic(); if (selected) showCard(); renderPanel(); dirty = false; }
  }
  renderTank(clock);
  requestAnimationFrame(frame);
}
resize(); syncMute();
if (fresh) setTimeout(() => toast("Press Feed to feed your guppies", "gold"), 150);
updateStatic(); renderPanel();
requestAnimationFrame(frame);

window.__aq = { get s() { return s; }, get sel() { return selected; }, get paused() { return paused; }, S, view, fmt, ents, setPaused, forceVip() { vip = { x: 40, y: 80, life: 0, dir: 1 }; }, vipPos() { return vip ? { x: vip.x, y: vip.y } : null; } };
