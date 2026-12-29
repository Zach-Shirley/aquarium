// The whole economy and tank life, with no DOM: it runs headless for tests and for offline progress.
import { NEST, TANKS, SPECIES, SPECIES_BY_ID, VARIANTS, GEAR, PLANTS, DECOR, BIZ, ITEM_GROWTH, ROOM_TEMP, TYPE_TEMP, OFFLINE_HOURS, OFFLINE_EFF, ACHIEVEMENTS } from "./data.js";

export const SAVE_VERSION = 1;
export const RUSH_MULT = 2, RUSH_LEN = 40; // a tour group: visitors pay double for a short while
export const DISPLAY_RATE = 0.003; // coins per second per coin of fish value, before bonuses
let rand = Math.random;
export const setRng = (f) => { rand = f; };

const blankTank = (owned) => ({ owned, fish: [], plants: {}, decor: {}, gear: { filter: 0, heater: 0, chiller: 0, feeder: 0, aerator: 0, light: 0 }, dirt: 10, temp: ROOM_TEMP, setTemp: null, food: 60, cleanCd: 0, sellT: 0 });

export function newGame(now = Date.now()) {
  const s = {
    v: SAVE_VERSION, t: 0, coins: 40, nextId: 1, last: now,
    tanks: TANKS.map((_, i) => blankTank(i === 0)),
    biz: { visitor: 0, caretaker: 0, salt: 0, seller: 0, glass: 0 },
    dex: {}, hyb: {}, ach: [], locked: {}, tipsSeen: 0,
    stats: { born: 0, sold: 0, bought: 0, died: 0, earned: 0, rescued: 0, fed: 0, vips: 0 },
    settings: { keep: 2, autoSell: true },
    events: [], achT: 0, rush: 0, rushIn: 360,
  };
  for (let i = 0; i < 3; i++) addFish(s, 0, "guppy", 0, 0, false);
  return s;
}

// ---------- derived numbers ----------
export const gearLevel = (t, k) => t.gear[k] || 0;
export const gearValue = (t, k) => (t.gear[k] ? GEAR[k].effect[t.gear[k] - 1] : null);
export const isAdult = (f) => f.age >= SPECIES_BY_ID[f.sp].mature;
export const growth = (f) => Math.min(1, f.age / SPECIES_BY_ID[f.sp].mature);
export const fishUnits = (t) => t.fish.reduce((a, f) => a + SPECIES_BY_ID[f.sp].size, 0);
export const capacity = (s, ti) => Math.floor(TANKS[ti].cap * (1 + (gearValue(s.tanks[ti], "aerator") || 0) + 0.1 * s.biz.glass));
export const plantSlots = (ti) => 3 + Math.floor(TANKS[ti].cap / 6);
export const decorSlots = (ti) => 2 + Math.floor(TANKS[ti].cap / 8);
const count = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export const plantCount = (t) => count(t.plants);
export const decorCount = (t) => count(t.decor);

export function beautyPoints(t) {
  let p = 0;
  for (const it of PLANTS) p += (t.plants[it.id] || 0) * it.beauty;
  for (const it of DECOR) p += (t.decor[it.id] || 0) * it.beauty;
  return p;
}
// a full set of the best plants and decor roughly triples what visitors pay; lights add more
const beautyRef = (ti) => {
  const type = TANKS[ti].type;
  const best = (list) => Math.max(...list.filter((i) => i.types.includes(type)).map((i) => i.beauty));
  return plantSlots(ti) * best(PLANTS) + decorSlots(ti) * best(DECOR);
};
export const beautyMult = (t, ti) => 1 + 2 * Math.min(1, beautyPoints(t) / beautyRef(ti)) * (1 + (gearValue(t, "light") || 0));
export const dexBonus = (s) => {
  const n = Object.keys(s.dex).length;
  const full = SPECIES.filter((sp) => VARIANTS.every((_, v) => s.dex[sp.id + ":" + v])).length;
  return 1 + n * 0.01 + full * 0.1;
};
export const bizMult = (s) => 1 + 0.25 * s.biz.visitor;
export const mutationChance = (s, t) => 0.07 * (1 + (gearValue(t, "light") || 0) * 1.5 + s.biz.salt * 0.25);
export const breedSpeed = (s) => 1 + 0.25 * s.biz.salt;

/** Where a tank's temperature settles, given its gear and the temperature you ask for. */
export function targetTemp(t, type) {
  const want = t.setTemp ?? TYPE_TEMP[type];
  const heat = gearValue(t, "heater"), cool = gearValue(t, "chiller");
  if (want > ROOM_TEMP) return heat ? Math.min(want, heat) : ROOM_TEMP;
  if (want < ROOM_TEMP) return cool ? Math.max(want, cool) : ROOM_TEMP;
  return ROOM_TEMP;
}

export function cleanPower(t) {
  return (gearValue(t, "filter") || 0) + plantCount(t) * 0.015;
}
export const wasteRate = (t) => t.fish.reduce((a, f) => a + SPECIES_BY_ID[f.sp].size * 0.012, 0) + (t.food > 80 ? 0.04 : 0);

export const sellValue = (f) => {
  const sp = SPECIES_BY_ID[f.sp];
  return sp.value * VARIANTS[f.v].mult * (isAdult(f) ? 1 : 0.35);
};
const displayValue = (f) => SPECIES_BY_ID[f.sp].value * VARIANTS[f.v].mult * DISPLAY_RATE;

export function tankIncome(s, ti) {
  const t = s.tanks[ti];
  if (!t.owned) return 0;
  let sum = 0;
  for (const f of t.fish) if (isAdult(f)) sum += displayValue(f) * Math.max(0, f.health) ** 2;
  return sum * beautyMult(t, ti) * bizMult(s) * dexBonus(s) * (s.rush > 0 ? RUSH_MULT : 1);
}
export const totalIncome = (s) => s.tanks.reduce((a, _, i) => a + tankIncome(s, i), 0);

export const gearCost = (t, ti, k) => {
  const lvl = t.gear[k];
  return lvl >= GEAR[k].cost.length ? null : Math.round(GEAR[k].cost[lvl] * TANKS[ti].mult);
};
export const itemCost = (t, item, owned) => Math.round(item.cost * ITEM_GROWTH ** (owned || 0));
export const bizCost = (s, k) => (s.biz[k] >= BIZ[k].max ? null : BIZ[k].cost(s.biz[k]));
export const offlineCap = (s) => OFFLINE_HOURS[s.biz.caretaker] * 3600;
export const keepCount = (s) => (s.biz.seller >= 2 ? s.settings.keep : 2);

// ---------- actions (each returns true if it did something) ----------
const emit = (s, e) => { if (s.events.length < 80) s.events.push(e); };
function earn(s, n) { s.coins += n; s.stats.earned += n; }

function discover(s, sp, v, fromBirth) {
  if (SPECIES_BY_ID[sp].hybrid) {
    // a new hybrid draws a crowd: a few seconds' takings at once
    if (!s.hyb[sp]) { s.hyb[sp] = 1; const gain = Math.max(20, Math.round(totalIncome(s) * NEST.crowd)); earn(s, gain); emit(s, { type: "hybrid", sp, v, gain }); }
    return;
  }
  const key = sp + ":" + v;
  if (!s.dex[key]) { s.dex[key] = 1; emit(s, { type: "dex", sp, v }); }
}
function addFish(s, ti, sp, v, age, birth) {
  const f = { id: s.nextId++, sp, v, age, health: 1 };
  s.tanks[ti].fish.push(f);
  discover(s, sp, v);
  if (birth) { s.stats.born++; emit(s, { type: "born", ti, id: f.id }); }
  return f;
}

// ---------- the nest: the player picks both parents ----------
const nestUnits = (t) => (t.nest ? Math.max(SPECIES_BY_ID[t.nest.a.sp].size, SPECIES_BY_ID[t.nest.b.sp].size) * NEST.eggs : 0);
export const nestTime = (a, b) => Math.max(NEST.min, Math.min(NEST.max, (SPECIES_BY_ID[a.sp].breed + SPECIES_BY_ID[b.sp].breed) / 2));
/** What each egg could hatch: [{ sp, v, p }], likeliest first. Different kinds make a hybrid; the same kind can step up a colour. */
export function nestOdds(s, ti, a, b) {
  const out = {};
  const add = (sp, v, p) => { const k = sp + ":" + v; out[k] ||= { sp, v, p: 0 }; out[k].p += p; };
  if (a.sp !== b.sp) {
    for (const sp of [a.sp + "*" + b.sp, b.sp + "*" + a.sp]) for (const v of [a.v, b.v]) add(sp, v, 0.25);
  } else {
    const top = Math.max(a.v, b.v), slow = Math.min(3, Math.max(1, SPECIES_BY_ID[a.sp].breed / 100));
    const up = top >= VARIANTS.length - 1 ? 0 : Math.min(0.6, mutationChance(s, s.tanks[ti]) * (a.v === b.v ? NEST.up : NEST.up / 2) * slow * (top >= RARE_FROM ? 1.5 : 1));
    if (up) add(a.sp, top + 1, up);
    add(a.sp, a.v, (1 - up) / 2); add(a.sp, b.v, (1 - up) / 2);
  }
  return Object.values(out).sort((x, y) => y.p - x.p);
}
/** Why these two cannot nest now, or "" if they can. a and b are { sp, v }. */
export function nestBlock(s, ti, a, b) {
  const t = s.tanks[ti];
  if (!t.owned || t.nest) return "busy";
  if (!a || !b) return "pick";
  const pool = t.fish.filter((f) => isAdult(f) && !SPECIES_BY_ID[f.sp].hybrid);
  for (const q of [a, b]) { const i = pool.findIndex((f) => f.sp === q.sp && f.v === q.v); if (i < 0) return "parents"; pool.splice(i, 1); }
  const size = Math.max(SPECIES_BY_ID[a.sp].size, SPECIES_BY_ID[b.sp].size) * NEST.eggs;
  return fishUnits(t) + size > capacity(s, ti) ? "room" : "";
}
export function layEggs(s, ti, a, b) {
  if (nestBlock(s, ti, a, b)) return false;
  const total = nestTime(a, b);
  s.tanks[ti].nest = { a: { sp: a.sp, v: a.v }, b: { sp: b.sp, v: b.v }, left: total, total };
  s.stats.nests = (s.stats.nests || 0) + 1;
  emit(s, { type: "eggs", ti });
  return true;
}
function stepNest(s, ti, dt) {
  const t = s.tanks[ti], n = t.nest;
  if (!n || (n.left -= dt * breedSpeed(s)) > 0) return;
  t.nest = null;
  const odds = nestOdds(s, ti, n.a, n.b);
  for (let i = 0; i < NEST.eggs; i++) {
    let r = rand(), pick = odds[0];
    for (const o of odds) { r -= o.p; if (r <= 0) { pick = o; break; } }
    addFish(s, ti, pick.sp, pick.v, 0, true);
  }
  emit(s, { type: "hatched", ti });
}

export function canBuyFish(s, ti, spId) {
  const sp = SPECIES_BY_ID[spId], t = s.tanks[ti];
  return t.owned && sp.type === TANKS[ti].type && sp.tank <= ti && fishUnits(t) + nestUnits(t) + sp.size <= capacity(s, ti);
}
export function buyFish(s, ti, spId) {
  const sp = SPECIES_BY_ID[spId];
  if (!canBuyFish(s, ti, spId) || s.coins < sp.price) return false;
  s.coins -= sp.price; s.stats.bought++;
  addFish(s, ti, spId, 0, 0, false);
  emit(s, { type: "buy" });
  return true;
}
export function sellFish(s, ti, id) {
  const t = s.tanks[ti], i = t.fish.findIndex((f) => f.id === id);
  if (i < 0) return 0;
  const gain = Math.round(sellValue(t.fish[i]));
  t.fish.splice(i, 1);
  earn(s, gain); s.stats.sold++;
  emit(s, { type: "sold", ti, gain, id });
  return gain;
}
export function feed(s, ti) {
  const t = s.tanks[ti];
  if (!t.owned || t.food >= 98) return false;
  t.food = Math.min(100, t.food + 50); s.stats.fed++;
  emit(s, { type: "feed", ti });
  return true;
}
export function clean(s, ti) {
  const t = s.tanks[ti];
  if (!t.owned || t.cleanCd > 0 || t.dirt < 3) return false;
  t.dirt = Math.max(0, t.dirt - 65); t.cleanCd = 12;
  emit(s, { type: "clean", ti });
  return true;
}
/** The warmest and coolest the gear in a tank can hold. */
export function tempRange(t) {
  const heat = gearValue(t, "heater"), cool = gearValue(t, "chiller");
  return [cool ? Math.min(ROOM_TEMP, cool) : ROOM_TEMP, heat ? Math.max(ROOM_TEMP, heat) : ROOM_TEMP];
}
export function setTemp(s, ti, delta) {
  const t = s.tanks[ti];
  const cur = t.setTemp ?? TYPE_TEMP[TANKS[ti].type];
  const [lo, hi] = tempRange(t);
  const next = Math.max(lo, Math.min(hi, cur + delta));
  if (next === cur && (cur + delta > hi || cur + delta < lo)) return false;
  t.setTemp = next;
  return true;
}
export function buyGear(s, ti, k) {
  const t = s.tanks[ti], cost = t.owned ? gearCost(t, ti, k) : null;
  if (cost == null || s.coins < cost) return false;
  s.coins -= cost; t.gear[k]++;
  emit(s, { type: "buy" });
  return true;
}
export function buyPlant(s, ti, id) {
  const t = s.tanks[ti], it = PLANTS.find((p) => p.id === id);
  if (!t.owned || !it.types.includes(TANKS[ti].type) || plantCount(t) >= plantSlots(ti)) return false;
  const cost = itemCost(t, it, t.plants[id]);
  if (s.coins < cost) return false;
  s.coins -= cost; t.plants[id] = (t.plants[id] || 0) + 1;
  emit(s, { type: "buy" });
  return true;
}
export function buyDecor(s, ti, id) {
  const t = s.tanks[ti], it = DECOR.find((p) => p.id === id);
  if (!t.owned || !it.types.includes(TANKS[ti].type) || decorCount(t) >= decorSlots(ti) || (t.decor[id] || 0) >= 3) return false;
  const cost = itemCost(t, it, t.decor[id]);
  if (s.coins < cost) return false;
  s.coins -= cost; t.decor[id] = (t.decor[id] || 0) + 1;
  emit(s, { type: "buy" });
  return true;
}
export function buyBiz(s, k) {
  const cost = bizCost(s, k);
  if (cost == null || s.coins < cost) return false;
  s.coins -= cost; s.biz[k]++;
  emit(s, { type: "buy" });
  return true;
}
export function unlockTank(s, ti) {
  const t = s.tanks[ti];
  if (t.owned || !s.tanks[ti - 1]?.owned || s.coins < TANKS[ti].cost) return false;
  s.coins -= TANKS[ti].cost; t.owned = true; t.setTemp = null;
  emit(s, { type: "tank", ti });
  return true;
}
/** A VIP guest tips about a minute of what the whole aquarium earns (and never less than a few coins). */
export function vipTip(s) {
  const gain = Math.max(8, Math.round(totalIncome(s) * 60));
  earn(s, gain); s.stats.vips++;
  emit(s, { type: "vip", gain });
  return gain;
}
export function toggleLock(s, sp, v) {
  const k = sp + ":" + v;
  if (s.locked[k]) delete s.locked[k]; else s.locked[k] = 1;
}
export const setKeep = (s, n) => { s.settings.keep = Math.max(1, Math.min(6, n)); };

/** Sell every adult beyond `keep` of each colour, cheapest first. Returns the coins made. */
export function sellSurplus(s, ti, keep, untilFraction = 0) {
  const t = s.tanks[ti];
  let gain = 0;
  const groups = {};
  for (const f of t.fish) if (isAdult(f) && !s.locked[f.sp + ":" + f.v]) (groups[f.sp + ":" + f.v] ||= []).push(f);
  const spare = [];
  for (const g of Object.values(groups)) g.sort((a, b) => b.health - a.health).slice(keep).forEach((f) => spare.push(f));
  spare.sort((a, b) => sellValue(a) - sellValue(b));
  for (const f of spare) {
    if (untilFraction && fishUnits(t) <= capacity(s, ti) * untilFraction) break;
    gain += sellFish(s, ti, f.id);
  }
  return gain;
}

// ---------- the tick ----------
export function step(s, dt, offlineEff = 0) {
  const off = offlineEff > 0;
  s.t += dt;
  const mult = bizMult(s) * dexBonus(s);
  if (!off) {
    if (s.rush > 0) s.rush = Math.max(0, s.rush - dt);
    else if (s.tanks.some((t) => t.owned && t.fish.some(isAdult)) && (s.rushIn -= dt) <= 0) {
      s.rush = RUSH_LEN; s.rushIn = 420 + rand() * 240; emit(s, { type: "rush" });
    }
  }
  s.tanks.forEach((t, ti) => {
    if (!t.owned) return;
    const T = TANKS[ti];
    t.cleanCd = Math.max(0, t.cleanCd - dt);
    // temperature drifts toward what the gear can hold
    const target = targetTemp(t, T.type);
    const d = target - t.temp, mv = 0.05 * dt;
    t.temp += Math.abs(d) < mv ? d : Math.sign(d) * mv;
    const units = fishUnits(t);
    // food
    const feeder = gearValue(t, "feeder");
    t.food = Math.max(0, t.food - units * 0.03 * dt);
    if (feeder && units <= feeder && t.food < 35) t.food = Math.min(100, t.food + 50);
    // water
    t.dirt = Math.max(0, Math.min(100, t.dirt + (wasteRate(t) - cleanPower(t)) * dt));
    if (off) { t.food = Math.max(t.food, 40); t.dirt = Math.min(t.dirt, 55); }
    const starving = t.food <= 0;
    const dirtStress = t.dirt > 70 ? (t.dirt - 70) / 30 : 0;
    // life
    for (let i = t.fish.length - 1; i >= 0; i--) {
      const f = t.fish[i], sp = SPECIES_BY_ID[f.sp];
      f.age += dt;
      const [lo, hi] = sp.temp;
      const tempStress = t.temp < lo ? Math.min(2, (lo - t.temp) / 4) : t.temp > hi ? Math.min(2, (t.temp - hi) / 4) : 0;
      const stress = dirtStress + (starving ? 1 : 0) + tempStress * 0.5;
      if (stress > 0) f.health -= 0.005 * stress * dt;
      else f.health = Math.min(1, f.health + 0.012 * dt);
      if (off) f.health = Math.max(f.health, 0.5);
      if (f.health < 0.3) f.low = true;
      else if (f.low && f.health > 0.8) { f.low = false; s.stats.rescued++; }
      if (f.health <= 0) {
        t.fish.splice(i, 1); s.stats.died++;
        emit(s, { type: "died", ti, id: f.id, name: sp.name });
      }
    }
    // income from visitors
    const eff = off ? offlineEff : 1;
    const inc = tankIncome(s, ti) * dt * eff;
    if (inc) earn(s, inc);
    // breeding
    stepNest(s, ti, dt);
    breed(s, ti, dt, eff);
    // the auto-seller makes room when a tank is nearly full
    if (s.biz.seller > 0 && s.settings.autoSell) {
      t.sellT += dt;
      if (t.sellT >= 6) {
        t.sellT = 0;
        if (fishUnits(t) >= capacity(s, ti) * 0.9) sellSurplus(s, ti, keepCount(s), 0.8);
      }
    }
  });
  // never leave a player stuck with an empty aquarium and no money for fish
  if (!off && s.coins < 8 && s.tanks.every((t) => !t.fish.length)) {
    addFish(s, 0, "guppy", 0, 40, false); addFish(s, 0, "guppy", 0, 40, false);
    emit(s, { type: "gift" });
  }
  s.achT -= dt;
  if (s.achT <= 0) { s.achT = 2; checkAchievements(s); }
  if (!off) s.last = Date.now();
}

export const RARE_FROM = 3, RARE_BOOST = 2.5;

/** Kept (locked) colours are picked as parents far more often: that is how you breed a colour up. */
function pickParent(s, adults) {
  let total = 0;
  for (const f of adults) total += s.locked[f.sp + ":" + f.v] ? 5 : 1;
  let r = rand() * total;
  for (const f of adults) { r -= s.locked[f.sp + ":" + f.v] ? 5 : 1; if (r <= 0) return f; }
  return adults[adults.length - 1];
}

function breed(s, ti, dt, eff) {
  const t = s.tanks[ti];
  const bySp = {};
  for (const f of t.fish) if (isAdult(f) && f.health > 0.6) (bySp[f.sp] ||= []).push(f);
  const cap = capacity(s, ti) - nestUnits(t); // eggs in the nest have their places kept
  const mut = mutationChance(s, t);
  for (const [spId, adults] of Object.entries(bySp)) {
    const sp = SPECIES_BY_ID[spId];
    if (adults.length < 2 || sp.hybrid) continue;
    const pairs = Math.min(Math.floor(adults.length / 2), 5);
    let expect = (pairs / sp.breed) * breedSpeed(s) * dt * eff;
    let births = Math.floor(expect); if (rand() < expect - births) births++;
    for (let b = 0; b < births; b++) {
      if (eff < 1 && fishUnits(t) + sp.size > cap) {
        // away: a full tank still turns over. A spare adult of an unkept colour is sold to make room for the fry.
        const same = (f) => adults.filter((g) => g.v === f.v).length;
        // spare = an unkept colour, or more than three adults of a kept one
        const spare = adults.filter((f) => t.fish.includes(f) && (!s.locked[f.sp + ":" + f.v] || same(f) > 3));
        if (spare.length && adults.length > 2) {
          const g = spare.sort((a, b) => sellValue(a) - sellValue(b))[0];
          sellFish(s, ti, g.id); adults.splice(adults.indexOf(g), 1);
          if (adults.length < 2) break;
        }
      }
      if (fishUnits(t) + sp.size > cap || t.dirt > 85 || (t.food <= 0 && !eff)) break;
      const p = pickParent(s, adults), q = pickParent(s, adults);
      let v = rand() < 0.5 ? p.v : q.v;
      // two parents of one colour pass it on more steadily, and breed up more often
      const match = p.v === q.v;
      // the last steps (Mist/Bloom -> Bloom/Prism) are the long grind, so a matched pair of those breeds up more readily, 
      // slow breeders (over 100 s a pair) get fewer chances per hour, so each birth mutates more readily: capped at x3
      const slow = Math.min(3, Math.max(1, sp.breed / 100));
      const rare = match && p.v >= RARE_FROM;
      if (rand() < mut * (match ? 2 : 1) * slow * (rare ? RARE_BOOST : 1)) v = Math.max(0, Math.min(VARIANTS.length - 1, v + (rand() < (rare ? 0.9 : match ? 0.75 : 0.6) ? 1 : -1)));
      addFish(s, ti, spId, v, 0, true);
    }
  }
}

function checkAchievements(s) {
  for (const a of ACHIEVEMENTS) {
    if (s.ach.includes(a.id) || !a.test(s)) continue;
    s.ach.push(a.id);
    s.coins += a.reward;
    emit(s, { type: "ach", id: a.id });
  }
}

/** Catch up for time away: capped, at a reduced rate, and nothing dies. Returns a report. */
export function offline(s, seconds) {
  const cap = offlineCap(s);
  const secs = Math.max(0, Math.min(seconds, cap));
  s.rush = 0; // a tour group does not wait for you
  const eff = OFFLINE_EFF[s.biz.caretaker];
  const before = { coins: s.coins, born: s.stats.born, sold: s.stats.sold, dex: Object.keys(s.dex).length, ach: s.ach.length };
  const stepSize = 5;
  for (let t = 0; t < secs; t += stepSize) step(s, Math.min(stepSize, secs - t), eff);
  s.events.length = 0;
  return { away: seconds, counted: secs, capped: seconds > cap, eff, coins: s.coins - before.coins, born: s.stats.born - before.born, sold: s.stats.sold - before.sold, dex: Object.keys(s.dex).length - before.dex, ach: s.ach.length - before.ach };
}

// ---------- saving ----------
export function serialize(s) {
  const { events, ...rest } = s;
  return JSON.stringify(rest);
}
export function deserialize(text, now = Date.now()) {
  let o;
  try { o = JSON.parse(text); } catch { return null; }
  if (!o || typeof o !== "object" || !Array.isArray(o.tanks)) return null;
  // fill in anything a newer version added, so older saves keep loading
  const base = newGame(now);
  const s = { ...base, ...o, biz: { ...base.biz, ...o.biz }, stats: { ...base.stats, ...o.stats }, settings: { ...base.settings, ...o.settings }, dex: o.dex || {}, hyb: o.hyb || {}, ach: o.ach || [], locked: o.locked || {}, events: [] };
  s.tanks = TANKS.map((_, i) => {
    const src = o.tanks[i] || {}, b = blankTank(!!src.owned);
    if (src.nest && !(SPECIES_BY_ID[src.nest.a?.sp] && SPECIES_BY_ID[src.nest.b?.sp] && src.nest.left > 0)) src.nest = null;
    return { ...b, ...src, gear: { ...b.gear, ...src.gear }, plants: { ...src.plants }, decor: { ...src.decor }, fish: (src.fish || []).filter((f) => SPECIES_BY_ID[f.sp]).map((f) => ({ health: 1, v: 0, ...f })) };
  });
  if (!s.tanks[0].owned) s.tanks[0].owned = true;
  return s;
}
