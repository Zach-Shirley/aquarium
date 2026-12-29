// Drawing: fish, plants, decor and the tank background. Canvas 2D only.
import { SPECIES_BY_ID, VARIANTS } from "./data.js";

export function fishColors(spId, v, t = 0) {
  const sp = SPECIES_BY_ID[spId], vr = VARIANTS[v];
  const hue = v === 5 ? (t * 60 + sp.hue) % 360 : (sp.hue + vr.hue) % 360;
  const sat = Math.min(95, 62 + vr.sat), lit = 50 + vr.lit;
  return { body: `hsl(${hue} ${sat}% ${lit}%)`, belly: `hsl(${hue} ${sat - 15}% ${Math.min(88, lit + 22)}%)`, fin: `hsl(${sp.finHue === undefined ? (hue + 14) % 360 : (sp.finHue + (v === 5 ? t * 60 : vr.hue)) % 360} ${sat}% ${lit - 12}% / .78)`, dark: `hsl(${hue} ${sat}% ${lit - 28}%)`, accent: `hsl(${(hue + 160) % 360} 85% 70%)`, hue };
}

/** Draw one fish facing right, centred at the origin; the caller flips and positions it. */
export function drawFish(c, spId, v, len, t, health = 1, wiggle = 0) {
  const sp = SPECIES_BY_ID[spId], sh = sp.shape;
  const col = fishColors(spId, v, t);
  const L = len, Hh = L / sh.len * 0.62;
  const sway = Math.sin(wiggle) * L * 0.07;
  if (health < 0.5) c.globalAlpha *= 0.6 + health;
  if (sh.tail === "curl") return drawSeahorse(c, col, L, t, sp);
  // tail
  c.fillStyle = col.fin;
  c.beginPath();
  const tx = -L * 0.42;
  if (sh.tail === "fork") { c.moveTo(tx, 0); c.lineTo(tx - L * 0.34, -Hh * 0.9 + sway); c.lineTo(tx - L * 0.22, sway * 0.5); c.lineTo(tx - L * 0.34, Hh * 0.9 + sway); }
  else if (sh.tail === "round") { c.moveTo(tx, 0); c.quadraticCurveTo(tx - L * 0.2, -Hh * 0.9 + sway, tx - L * 0.36, sway); c.quadraticCurveTo(tx - L * 0.2, Hh * 0.9 + sway, tx, 0); }
  else if (sh.tail === "ribbon") { c.moveTo(tx, 0); c.bezierCurveTo(tx - L * 0.2, -Hh * 1.1 + sway, tx - L * 0.5, -Hh * 0.2 + sway * 2, tx - L * 0.6, Hh * 0.4 + sway * 2); c.bezierCurveTo(tx - L * 0.4, Hh * 1.0 + sway, tx - L * 0.2, Hh * 0.6, tx, 0); }
  else { c.moveTo(tx, 0); c.lineTo(tx - L * 0.3, -Hh * 0.8 + sway); c.quadraticCurveTo(tx - L * 0.2, sway, tx - L * 0.3, Hh * 0.8 + sway); }
  c.fill();
  // dorsal
  if (sh.dorsal) {
    c.beginPath();
    if (sh.dorsal === 1) { c.moveTo(-L * 0.2, -Hh * 0.5); c.quadraticCurveTo(0, -Hh * 1.1, L * 0.15, -Hh * 0.5); }
    else if (sh.dorsal === 2) { c.moveTo(-L * 0.25, -Hh * 0.45); c.lineTo(-L * 0.05, -Hh * 1.7); c.lineTo(L * 0.2, -Hh * 0.45); c.moveTo(-L * 0.2, Hh * 0.45); c.lineTo(-L * 0.05, Hh * 1.6); c.lineTo(L * 0.12, Hh * 0.45); }
    else { for (let i = 0; i < 6; i++) { const x = -L * 0.3 + i * L * 0.1; c.moveTo(x, -Hh * 0.5); c.lineTo(x + L * 0.02, -Hh * (1.2 + (i % 2) * 0.3)); c.lineTo(x + L * 0.07, -Hh * 0.5); } }
    c.fill();
  }
  // body
  const g = c.createLinearGradient(0, -Hh, 0, Hh);
  g.addColorStop(0, col.body); g.addColorStop(0.6, col.body); g.addColorStop(1, col.belly);
  c.fillStyle = g;
  c.beginPath(); c.ellipse(0, 0, L * 0.5, Hh, 0, 0, 7); c.fill();
  // pattern
  c.save(); c.beginPath(); c.ellipse(0, 0, L * 0.5, Hh, 0, 0, 7); c.clip();
  if (sh.pattern === "stripe") { c.fillStyle = col.dark; c.fillRect(-L * 0.5, -Hh * 0.12, L, Hh * 0.28); }
  else if (sh.pattern === "bars") { c.fillStyle = col.dark; for (let i = 0; i < 3; i++) c.fillRect(-L * 0.22 + i * L * 0.22, -Hh, L * 0.07, Hh * 2); }
  else if (sh.pattern === "spot") { c.fillStyle = col.dark; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-L * 0.3 + i * L * 0.16, ((i * 7) % 3 - 1) * Hh * 0.35, Hh * 0.18, 0, 7); c.fill(); } }
  else if (sh.pattern === "neon") { c.fillStyle = "#4df3ff"; c.fillRect(-L * 0.4, -Hh * 0.18, L * 0.8, Hh * 0.22); c.fillStyle = "#ff4d6a"; c.fillRect(-L * 0.5, Hh * 0.15, L * 0.4, Hh * 0.28); }
  else if (sh.pattern === "band") { c.fillStyle = col.accent; c.fillRect(-L * 0.12, -Hh, L * 0.14, Hh * 2); }
  c.restore();
  // glow dots for deep-sea fish
  if (sp.glow) {
    c.fillStyle = `rgba(150,255,235,${0.55 + 0.3 * Math.sin(t * 3 + L)})`;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-L * 0.3 + i * L * 0.15, Hh * 0.55, Math.max(1.4, L * 0.025), 0, 7); c.fill(); }
  }
  if (sp.lure) {
    const tipX = L * 0.62, tipY = -Hh * 1.9;
    c.strokeStyle = col.dark; c.lineWidth = 2; c.beginPath(); c.moveTo(L * 0.3, -Hh * 0.8); c.quadraticCurveTo(L * 0.55, -Hh * 2.1, tipX, tipY); c.stroke();
    const gl = c.createRadialGradient(tipX, tipY, 0, tipX, tipY, L * 0.28);
    gl.addColorStop(0, "rgba(255,255,190,.95)"); gl.addColorStop(1, "rgba(255,255,190,0)");
    c.fillStyle = gl; c.beginPath(); c.arc(tipX, tipY, L * 0.28, 0, 7); c.fill();
  }
  // eye
  c.fillStyle = "#fff"; c.beginPath(); c.arc(L * 0.28, -Hh * 0.15, Math.max(2, Hh * 0.28), 0, 7); c.fill();
  c.fillStyle = "#101828"; c.beginPath(); c.arc(L * 0.3, -Hh * 0.15, Math.max(1, Hh * 0.15), 0, 7); c.fill();
  if (sp.id === "viper" || sp.id === "angler") { c.strokeStyle = "#e9f2ff"; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(L * (0.34 + i * 0.03), Hh * 0.25); c.lineTo(L * (0.34 + i * 0.03), Hh * 0.55); } c.stroke(); }
}

function drawSeahorse(c, col, L, t, sp) {
  c.fillStyle = col.body; c.strokeStyle = col.dark; c.lineWidth = 1;
  c.beginPath(); c.ellipse(0, 0, L * 0.18, L * 0.34, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(L * 0.14, -L * 0.34, L * 0.15, L * 0.1, 0.4, 0, 7); c.fill();
  c.beginPath(); c.moveTo(L * 0.2, -L * 0.36); c.lineTo(L * 0.42, -L * 0.3); c.lineTo(L * 0.2, -L * 0.3); c.fill();
  c.strokeStyle = col.body; c.lineWidth = L * 0.1; c.lineCap = "round";
  c.beginPath(); c.moveTo(-L * 0.05, L * 0.3); c.bezierCurveTo(-L * 0.3, L * 0.5, -L * 0.2 + Math.sin(t * 2) * 4, L * 0.7, -L * 0.1, L * 0.55); c.stroke(); c.lineCap = "butt";
  c.fillStyle = col.fin; c.beginPath(); c.ellipse(-L * 0.16, -L * 0.02, L * 0.08, L * 0.13, 0.4, 0, 7); c.fill();
  c.fillStyle = "#fff"; c.beginPath(); c.arc(L * 0.16, -L * 0.36, L * 0.045, 0, 7); c.fill();
  c.fillStyle = "#101828"; c.beginPath(); c.arc(L * 0.17, -L * 0.36, L * 0.022, 0, 7); c.fill();
}

/** The nest: a ring of stones with eggs that wobble more as they get close to hatching. */
export function drawNest(c, x, y, eggs, done, t) {
  c.save(); c.translate(x, y);
  c.fillStyle = "rgba(0,0,0,.18)"; c.beginPath(); c.ellipse(0, 7, 40, 9, 0, 0, 7); c.fill();
  const stone = (a, front) => { const sx = Math.cos(a) * 34, sy = Math.sin(a) * 8 + 3; c.fillStyle = front ? "#8f9aa6" : "#6d7884"; c.beginPath(); c.ellipse(sx, sy, 8, 6, 0, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.22)"; c.beginPath(); c.ellipse(sx - 2, sy - 2, 3, 2, 0, 0, 7); c.fill(); };
  for (let i = 0; i < 5; i++) stone(Math.PI + (i + 0.5) * Math.PI / 5, false);
  eggs.forEach((col, i) => {
    const wob = Math.sin(t * (6 + done * 16) + i * 2) * 0.16 * Math.max(0, done - 0.35), ex = (i - (eggs.length - 1) / 2) * 25;
    c.save(); c.translate(ex, 2); c.rotate(wob);
    c.fillStyle = col.belly; c.beginPath(); c.ellipse(0, -12, 11, 14, 0, 0, 7); c.fill();
    c.fillStyle = col.body; for (const [dx, dy, r] of [[-4, -16, 3], [4, -10, 3.4], [-2, -5, 2.4], [3, -20, 2]]) { c.beginPath(); c.arc(dx, dy, r, 0, 7); c.fill(); }
    c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.ellipse(-4, -18, 2.4, 4, 0.4, 0, 7); c.fill();
    c.restore();
  });
  for (let i = 0; i < 5; i++) stone((i + 0.5) * Math.PI / 5, true);
  c.fillStyle = "rgba(0,20,40,.55)"; c.fillRect(-28, 17, 56, 5); c.fillStyle = "#ff8fb1"; c.fillRect(-28, 17, 56 * done, 5);
  c.restore();
}

/** A small picture of a fish, cached as an image address for lists. */
const iconCache = new Map();
export function fishIcon(spId, v) {
  const key = spId + ":" + v;
  if (iconCache.has(key)) return iconCache.get(key);
  const cv = document.createElement("canvas"); cv.width = 96; cv.height = 56;
  const c = cv.getContext("2d");
  c.translate(52, 28);
  const sp = SPECIES_BY_ID[spId];
  const len = sp.shape.tail === "curl" ? 52 : Math.min(66, 38 + sp.shape.len * 8);
  drawFish(c, spId, v, len, v === 5 ? 1.2 : 0, 1, 0);
  const url = cv.toDataURL();
  iconCache.set(key, url);
  return url;
}

// ---------- plants and decor ----------
const rng = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export function drawPlant(c, id, x, y, scale, t, i) {
  const sway = (k) => Math.sin(t * 1.3 + i * 1.7 + k) * 7 * scale;
  c.save(); c.translate(x, y);
  const blades = (n, h, w, hue, spread = 28) => {
    for (let k = 0; k < n; k++) {
      const a = (k - (n - 1) / 2) * (spread / n) * scale, hh = h * scale * (0.75 + 0.25 * rng(i * 9 + k));
      c.fillStyle = `hsl(${hue + k * 3} 55% ${34 + k * 3}%)`;
      c.beginPath(); c.moveTo(a - w * scale, 0); c.quadraticCurveTo(a + sway(k) * 0.5, -hh * 0.5, a + sway(k), -hh); c.quadraticCurveTo(a + sway(k) * 0.5 + w * scale, -hh * 0.5, a + w * scale, 0); c.fill();
    }
  };
  if (id === "fern") blades(7, 54, 4, 120);
  else if (id === "anubias") blades(5, 44, 9, 135, 36);
  else if (id === "sword") blades(6, 90, 8, 110, 40);
  else if (id === "vallis") blades(9, 130, 3, 100, 46);
  else if (id === "ludwig") blades(8, 110, 5, 350, 40);
  else if (id === "fan") { c.strokeStyle = "#ff7aa8"; c.lineWidth = 2; for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(k * 9 * scale + sway(k) * 0.3, -86 * scale + Math.abs(k) * 4); c.stroke(); } c.beginPath(); c.arc(0, -52 * scale, 36 * scale, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  else if (id === "staghorn") { c.strokeStyle = "#ffb04a"; c.lineWidth = 7 * scale; c.lineCap = "round"; const br = (x0, y0, a, l, d) => { if (d > 3) return; const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); br(x1, y1, a - 0.5, l * 0.7, d + 1); br(x1, y1, a + 0.45, l * 0.7, d + 1); }; br(0, 0, -Math.PI / 2, 34 * scale, 0); c.lineCap = "butt"; }
  else if (id === "brain") { c.fillStyle = "#d7a66b"; c.beginPath(); c.ellipse(0, -18 * scale, 44 * scale, 30 * scale, 0, Math.PI, 0); c.fill(); c.strokeStyle = "#a9773f"; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(0, -18 * scale, (12 + k * 9) * scale, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } }
  else if (id === "anemone") { c.strokeStyle = "#ff6fd8"; c.lineWidth = 5 * scale; c.lineCap = "round"; for (let k = -7; k <= 7; k++) { c.beginPath(); c.moveTo(k * 3 * scale, 0); c.quadraticCurveTo(k * 6 * scale + sway(k), -34 * scale, k * 7 * scale + sway(k) * 1.6, -62 * scale); c.stroke(); } c.lineCap = "butt"; c.fillStyle = "#b8369a"; c.beginPath(); c.ellipse(0, 0, 26 * scale, 9 * scale, 0, 0, 7); c.fill(); }
  else if (id === "tube") { for (let k = 0; k < 5; k++) { const a = (k - 2) * 12 * scale, h = (70 + rng(i + k) * 40) * scale; c.fillStyle = "#e8ece8"; c.fillRect(a - 4 * scale, -h, 8 * scale, h); c.fillStyle = "#ff3a3a"; c.beginPath(); c.arc(a + sway(k) * 0.3, -h, 9 * scale, 0, 7); c.fill(); } }
  else if (id === "sponge") { c.fillStyle = "rgba(190,240,255,.55)"; c.beginPath(); c.moveTo(-14 * scale, 0); c.quadraticCurveTo(-34 * scale, -70 * scale, -22 * scale, -100 * scale); c.lineTo(22 * scale, -100 * scale); c.quadraticCurveTo(34 * scale, -70 * scale, 14 * scale, 0); c.fill(); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1.5; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-18 * scale, -k * 20 * scale); c.lineTo(18 * scale, -k * 20 * scale - 8); c.stroke(); } }
  else if (id === "vent") { c.fillStyle = "#2a1d22"; c.beginPath(); c.moveTo(-34 * scale, 0); c.lineTo(-10 * scale, -86 * scale); c.lineTo(10 * scale, -86 * scale); c.lineTo(34 * scale, 0); c.fill(); const g = c.createRadialGradient(0, -90 * scale, 0, 0, -90 * scale, 30 * scale); g.addColorStop(0, "rgba(255,120,40,.9)"); g.addColorStop(1, "rgba(255,120,40,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, -90 * scale, 30 * scale, 0, 7); c.fill(); }
  c.restore();
}

export function drawDecor(c, id, x, y, scale, t, i) {
  c.save(); c.translate(x, y);
  const S = scale;
  if (id === "pebbles") { c.fillStyle = "#8a8f9a"; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse((k - 3) * 11 * S, -(k % 2) * 4 * S, 9 * S, 6 * S, 0, 0, 7); c.fill(); } c.fillStyle = "rgba(255,255,255,.2)"; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse((k - 3) * 11 * S - 2, -(k % 2) * 4 * S - 2, 4 * S, 2 * S, 0, 0, 7); c.fill(); } }
  else if (id === "wood") { c.strokeStyle = "#6b4a2f"; c.lineWidth = 12 * S; c.lineCap = "round"; c.beginPath(); c.moveTo(-60 * S, -2); c.bezierCurveTo(-30 * S, -50 * S, 20 * S, -20 * S, 56 * S, -62 * S); c.stroke(); c.lineWidth = 6 * S; c.beginPath(); c.moveTo(-10 * S, -32 * S); c.lineTo(-18 * S, -64 * S); c.stroke(); c.lineCap = "butt"; }
  else if (id === "castle") { c.fillStyle = "#9aa3b8"; c.fillRect(-34 * S, -50 * S, 68 * S, 50 * S); for (const k of [-34, -6, 22]) c.fillRect(k * S, -62 * S, 12 * S, 12 * S); c.fillStyle = "#6c748a"; c.beginPath(); c.arc(0, 0, 13 * S, Math.PI, 0); c.fill(); c.fillStyle = "#d9534f"; c.beginPath(); c.moveTo(-6 * S, -62 * S); c.lineTo(0, -90 * S); c.lineTo(6 * S, -62 * S); c.fill(); }
  else if (id === "chest") { c.fillStyle = "#7a4a22"; c.fillRect(-28 * S, -32 * S, 56 * S, 32 * S); c.beginPath(); c.ellipse(0, -32 * S, 28 * S, 14 * S, 0, Math.PI, 0); c.fill(); c.fillStyle = "#ffd23f"; c.fillRect(-3 * S, -36 * S, 6 * S, 12 * S); c.fillRect(-28 * S, -22 * S, 56 * S, 3 * S); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc((k - 1) * 8 * S, -44 * S + Math.sin(t * 2 + k) * 2, 4 * S, 0, 7); c.fill(); } }
  else if (id === "arch") { c.strokeStyle = "#8d94a3"; c.lineWidth = 16 * S; c.beginPath(); c.arc(0, -4, 44 * S, Math.PI, 0); c.stroke(); c.fillStyle = "#8d94a3"; c.fillRect(-52 * S, -4, 16 * S, 4); c.fillRect(36 * S, -4, 16 * S, 4); }
  else if (id === "wreck") { c.fillStyle = "#5a3d28"; c.beginPath(); c.moveTo(-70 * S, -34 * S); c.lineTo(70 * S, -50 * S); c.lineTo(52 * S, 0); c.lineTo(-52 * S, 0); c.closePath(); c.fill(); c.fillStyle = "#3a2618"; c.fillRect(-4 * S, -110 * S, 6 * S, 70 * S); c.fillStyle = "rgba(200,190,170,.7)"; c.beginPath(); c.moveTo(2 * S, -108 * S); c.lineTo(40 * S, -84 * S); c.lineTo(2 * S, -60 * S); c.fill(); c.fillStyle = "#e2c88a"; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc((-40 + k * 26) * S, -22 * S, 4 * S, 0, 7); c.fill(); } }
  else if (id === "statue") { c.fillStyle = "#b9c6d6"; c.fillRect(-16 * S, -14 * S, 32 * S, 14 * S); c.fillRect(-8 * S, -70 * S, 16 * S, 56 * S); c.beginPath(); c.arc(0, -82 * S, 11 * S, 0, 7); c.fill(); c.fillRect(-26 * S, -62 * S, 52 * S, 8 * S); c.fillStyle = "rgba(80,200,150,.4)"; c.fillRect(-16 * S, -14 * S, 32 * S, 5 * S); }
  else if (id === "gate") { c.strokeStyle = "#ff8b5e"; c.lineWidth = 14 * S; c.lineCap = "round"; c.beginPath(); c.moveTo(-46 * S, 0); c.lineTo(-46 * S, -80 * S); c.arc(0, -80 * S, 46 * S, Math.PI, 0); c.lineTo(46 * S, 0); c.stroke(); c.strokeStyle = "#ffd0a8"; c.lineWidth = 4 * S; c.beginPath(); c.moveTo(-46 * S, -6); c.lineTo(-46 * S, -80 * S); c.arc(0, -80 * S, 46 * S, Math.PI, 0); c.lineTo(46 * S, -6); c.stroke(); c.lineCap = "butt"; }
  else if (id === "sub") { c.fillStyle = "#c8a23a"; c.beginPath(); c.ellipse(0, -30 * S, 62 * S, 26 * S, -0.08, 0, 7); c.fill(); c.fillRect(-8 * S, -76 * S, 18 * S, 26 * S); c.fillRect(2 * S, -86 * S, 22 * S, 6 * S); c.fillStyle = "#0b1d33"; for (const k of [-30, -6, 18]) { c.beginPath(); c.arc(k * S, -32 * S, 8 * S, 0, 7); c.fill(); } c.fillStyle = "rgba(255,240,170,.5)"; c.beginPath(); c.arc(18 * S, -32 * S, 8 * S, 0, 7); c.fill(); }
  else if (id === "ruins") { c.fillStyle = "#6f7b73"; for (const [k, h] of [[-50, 70], [-20, 96], [14, 58], [46, 84]]) { c.fillRect(k * S - 8 * S, -h * S, 16 * S, h * S); c.fillRect(k * S - 12 * S, -h * S - 6 * S, 24 * S, 8 * S); } c.fillStyle = "rgba(120,255,200,.25)"; c.fillRect(-60 * S, -6, 120 * S, 6); }
  else if (id === "idol") { c.fillStyle = "#3a4a52"; c.fillRect(-22 * S, -92 * S, 44 * S, 92 * S); const g = c.createRadialGradient(0, -60 * S, 0, 0, -60 * S, 60 * S); g.addColorStop(0, `rgba(120,255,220,${0.55 + 0.25 * Math.sin(t * 2)})`); g.addColorStop(1, "rgba(120,255,220,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, -60 * S, 60 * S, 0, 7); c.fill(); c.fillStyle = "#9ffff0"; c.fillRect(-12 * S, -72 * S, 8 * S, 10 * S); c.fillRect(4 * S, -72 * S, 8 * S, 10 * S); c.fillRect(-10 * S, -50 * S, 20 * S, 5 * S); }
  c.restore();
}

/** Water, light and sand, drawn first. */
export function drawBackground(c, type, W, H, t) {
  const pal = { fresh: ["#2d8fb5", "#0e4a75", "#cdb98a"], reef: ["#1fbcc4", "#0a5f8e", "#eadfb8"], deep: ["#0a1830", "#02050d", "#1a2230"] }[type];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (type !== "deep") {
    c.fillStyle = "rgba(255,255,255,.06)";
    for (let k = 0; k < 4; k++) {
      const x = ((k * 230 + t * 7) % (W + 200)) - 100;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x + 20 - 120, H); c.lineTo(x - 90 - 40, H); c.closePath(); c.fill();
    }
  } else {
    c.fillStyle = "rgba(160,200,255,.35)";
    for (let k = 0; k < 40; k++) { const x = (rng(k) * W + Math.sin(t * 0.4 + k) * 8), y = ((rng(k + 50) * H + t * (8 + (k % 5) * 3)) % H); c.fillRect(x, y, 1.6, 1.6); }
  }
  c.fillStyle = pal[2];
  c.beginPath(); c.moveTo(0, H); c.lineTo(0, H - 44); c.quadraticCurveTo(W * 0.25, H - 56, W * 0.5, H - 44); c.quadraticCurveTo(W * 0.75, H - 34, W, H - 48); c.lineTo(W, H); c.fill();
  c.fillStyle = "rgba(0,0,0,.12)";
  for (let k = 0; k < 26; k++) { c.beginPath(); c.ellipse(rng(k + 9) * W, H - 6 - rng(k) * 32, 3 + rng(k + 3) * 5, 2, 0, 0, 7); c.fill(); }
}
