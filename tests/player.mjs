// A simulated player: plays the same actions the buttons do, to measure how long the arc takes.
import { TANKS, SPECIES, SPECIES_BY_ID, PLANTS, DECOR, GEAR, BIZ, VARIANTS } from "../js/data.js";
import * as S from "../js/sim.js";
import { ROOM_TEMP as ROOM } from "../js/data.js";
import { mulberry32 } from "./rng.mjs";

export function play({ seed = 1, hours = 8, every = 3, log = false, careless = false, trace = null, hunt = false } = {}) {
  S.setRng(mulberry32(seed));
  const s = S.newGame(0);
  const marks = {};
  const mark = (k) => { if (!(k in marks)) marks[k] = +(s.t / 3600).toFixed(2); };
  const spend = (fraction) => s.coins * fraction;
  let tick = 0;
  const saving = () => { const n = s.tanks.findIndex((t) => !t.owned); return n > 0 && S.totalIncome(s) * 5400 > TANKS[n].cost * 0.5; };
  const done = (spId) => VARIANTS.every((_, v) => s.dex[spId + ":" + v]);
  const total = SPECIES.length * VARIANTS.length;
  // hunting: keep only the rarest colour found so far of each unfinished species (breeding is one step at a time)
  const relock = () => {
    for (const sp of SPECIES) {
      let top = -1;
      VARIANTS.forEach((_, v) => { if (s.dex[sp.id + ":" + v]) top = v; delete s.locked[sp.id + ":" + v]; });
      if (top >= 0 && !done(sp.id)) s.locked[sp.id + ":" + top] = 1;
    }
  };
  // rotation: a species that blocks another (temperature clash) for ROTATE_H hours is sold and rests for REST_H hours
  const ROTATE_H = Number(process.env.ROTATE_H || 3), REST_H = Number(process.env.REST_H || 6);
  const since = {}, rest = {};
  const huntTank = (ti) => {
    const t = s.tanks[ti], T = TANKS[ti];
    const room = () => S.capacity(s, ti) - S.fishUnits(t);
    const achLo = S.gearValue(t, "chiller") ? Math.min(ROOM, S.gearValue(t, "chiller")) : ROOM;
    const achHi = S.gearValue(t, "heater") ? Math.max(ROOM, S.gearValue(t, "heater")) : ROOM;
    const targets = SPECIES.filter((sp) => sp.type === T.type && sp.tank <= ti && !done(sp.id) && !(rest[sp.id] > s.t) && !t.fish.some((f) => f.sp === sp.id)).sort((a, b) => b.value / b.size - a.value / a.size);
    for (const sp of targets) {
      const lo = Math.max(sp.temp[0], achLo), hi = Math.min(sp.temp[1], achHi);
      if (lo > hi) {
        const k = sp.temp[0] > ROOM ? "heater" : "chiller";
        if (S.gearCost(t, ti, k) && S.gearCost(t, ti, k) <= spend(0.5)) S.buyGear(s, ti, k);
        continue;
      }
      if (s.coins < sp.price * 3) continue;
      const clash = t.fish.filter((f) => SPECIES_BY_ID[f.sp].temp[1] < lo || SPECIES_BY_ID[f.sp].temp[0] > hi);
      const stuck = clash.filter((f) => !done(f.sp));
      if (stuck.length) {
        for (const f of t.fish) since[ti + ":" + f.sp] ??= s.t;
        if (!process.env.NOROTATE && stuck.every((f) => s.t - since[ti + ":" + f.sp] >= ROTATE_H * 3600)) {
          for (const f of stuck) rest[f.sp] = s.t + REST_H * 3600;
          marks.rotations = (marks.rotations || 0) + 1;
        } else continue;
      }
      clash.forEach((f) => S.sellFish(s, ti, f.id));
      for (const k of Object.keys(since)) if (!t.fish.some((f) => k === ti + ":" + f.sp)) delete since[k];
      let guard = 0;
      while (room() < sp.size * 2 && guard++ < 30) {
        const cand = t.fish.filter((f) => S.isAdult(f) && done(f.sp)).sort((a, b) => S.sellValue(a) - S.sellValue(b))[0]
          || t.fish.filter((f) => S.isAdult(f) && !s.locked[f.sp + ":" + f.v] && t.fish.filter((g) => g.sp === f.sp && S.isAdult(g)).length > 2)[0];
        if (!cand) break;
        S.sellFish(s, ti, cand.id);
      }
      if (room() < sp.size * 2) continue;
      let L = lo, H = hi;
      for (const f of t.fish) { L = Math.max(L, SPECIES_BY_ID[f.sp].temp[0]); H = Math.min(H, SPECIES_BY_ID[f.sp].temp[1]); }
      if (L > H) continue;
      t.setTemp = Math.round(((L + H) / 2) * 2) / 2;
      S.buyFish(s, ti, sp.id); S.buyFish(s, ti, sp.id);
      break;
    }
  };
  while (s.t < hours * 3600) {
    S.step(s, 1);
    if (trace) for (const e of s.events) trace(s, e);
    s.events.length = 0;
    if (++tick % every) continue;
    // the nest: try a hybrid not found yet, else pair the two dearest of a kind for a new colour. NONEST=1 leaves it alone.
    // It looks once every NESTEVERY seconds (120, like a person) at the newest tank; NESTEVERY=0 keeps every nest busy all the time.
    const nestEvery = Number(process.env.NESTEVERY ?? 120);
    if (!process.env.NONEST && (!nestEvery || tick % nestEvery < every)) s.tanks.forEach((t, ti) => {
      if (!t.owned || t.nest || (nestEvery && s.tanks[ti + 1]?.owned)) return;
      const kinds = {};
      for (const f of t.fish) if (S.isAdult(f) && !SPECIES_BY_ID[f.sp].hybrid) (kinds[f.sp + ":" + f.v] ||= { sp: f.sp, v: f.v, n: 0 }).n++;
      const list = Object.values(kinds).sort((a, b) => SPECIES_BY_ID[b.sp].value * VARIANTS[b.v].mult - SPECIES_BY_ID[a.sp].value * VARIANTS[a.v].mult);
      for (const a of list) for (const b of list) if (a.sp !== b.sp && !s.hyb[a.sp + "*" + b.sp] && S.layEggs(s, ti, a, b)) return;
      for (const a of list) if (a.n > 1 && S.layEggs(s, ti, a, a)) return;
    });
    s.tanks.forEach((t, ti) => {
      if (!t.owned) return;
      const T = TANKS[ti];
      if (!careless && S.fishUnits(t) > (S.gearValue(t, "feeder") || 0) && t.food < 40) S.feed(s, ti);
      if (!careless && t.dirt > 45) S.clean(s, ti);
      // sell surplus when nearly full
      if (S.fishUnits(t) >= S.capacity(s, ti) * 0.85 && !s.biz.seller) S.sellSurplus(s, ti, 2, 0.7);
      // gear that the tank needs
      if (S.wasteRate(t) > S.cleanPower(t) * 0.95) S.buyGear(s, ti, "filter");
      if (!S.gearValue(t, "feeder") && ti >= 1) S.buyGear(s, ti, "feeder");
      else if (S.fishUnits(t) > (S.gearValue(t, "feeder") || 0) && S.gearValue(t, "feeder") < 999) S.buyGear(s, ti, "feeder");
      if (hunt && S.fishUnits(t) >= S.capacity(s, ti) * 0.7) {
        // make room to keep breeding: one adult of each other colour, and no more than three of a kept colour
        S.sellSurplus(s, ti, 1);
        for (const k of Object.keys(s.locked)) {
          const [sp, v] = k.split(":");
          const kept = t.fish.filter((f) => f.sp === sp && f.v === +v && S.isAdult(f)).sort((a, b) => b.health - a.health);
          kept.slice(3).forEach((f) => S.sellFish(s, ti, f.id));
        }
      }
      if (hunt && s.tanks[2].owned && ti < s.tanks.filter((x) => x.owned).length - 1 + (s.tanks.every((x) => x.owned) ? 1 : 0)) huntTank(ti);
      // better fish: only species that can share one temperature with what stays in the tank
      const room = () => S.capacity(s, ti) - S.fishUnits(t);
      const achLo = S.gearValue(t, "chiller") ? Math.min(ROOM, S.gearValue(t, "chiller")) : ROOM;
      const achHi = S.gearValue(t, "heater") ? Math.max(ROOM, S.gearValue(t, "heater")) : ROOM;
      const options = SPECIES.filter((sp) => sp.type === T.type && sp.tank <= ti).sort((a, b) => b.value / b.size - a.value / a.size);
      for (const [rank, sp] of options.entries()) {
        const have = t.fish.filter((f) => f.sp === sp.id).length;
        const want = rank === 0 ? 6 : rank === 1 ? 4 : 2;
        if (have >= want) continue;
        const lo = Math.max(sp.temp[0], achLo), hi = Math.min(sp.temp[1], achHi);
        if (lo > hi) {
          // the tank cannot hold this species yet: buy the gear that would
          const k = sp.temp[0] > ROOM ? "heater" : "chiller";
          if (S.gearCost(t, ti, k) && S.gearCost(t, ti, k) <= spend(0.5)) S.buyGear(s, ti, k);
          continue;
        }
        const need = Math.min(2, want - have);
        if (s.coins < sp.price * need * 1.5) continue;
        const worse = (f) => (!hunt || done(f.sp)) && SPECIES_BY_ID[f.sp].value / SPECIES_BY_ID[f.sp].size < sp.value / sp.size * 0.7;
        // sell what cannot share its temperature
        const clash = t.fish.filter((f) => SPECIES_BY_ID[f.sp].temp[1] < lo || SPECIES_BY_ID[f.sp].temp[0] > hi);
        if (clash.some((f) => !worse(f) || !S.isAdult(f))) continue;
        clash.forEach((f) => S.sellFish(s, ti, f.id));
        let guard = 0;
        while (room() < sp.size * need && guard++ < 20) {
          const cand = t.fish.filter((f) => S.isAdult(f) && worse(f)).sort((a, b) => S.sellValue(a) / SPECIES_BY_ID[a.sp].size - S.sellValue(b) / SPECIES_BY_ID[b.sp].size)[0];
          if (!cand) break;
          S.sellFish(s, ti, cand.id);
        }
        // settle on a temperature every remaining fish can live in
        let L = lo, H = hi;
        for (const f of t.fish) { L = Math.max(L, SPECIES_BY_ID[f.sp].temp[0]); H = Math.min(H, SPECIES_BY_ID[f.sp].temp[1]); }
        if (L <= H) t.setTemp = Math.round(((L + H) / 2) * 2) / 2;
        for (let n = 0; n < need; n++) S.buyFish(s, ti, sp.id);
        break;
      }
      // looks and extras
      if (saving()) return;
      for (const group of [PLANTS, DECOR]) {
        const fn = group === PLANTS ? S.buyPlant : S.buyDecor;
        const items = group.filter((i) => i.types.includes(T.type)).sort((a, b) => b.beauty - a.beauty);
        for (const it of items) {
          const owned = (group === PLANTS ? t.plants : t.decor)[it.id] || 0;
          if (S.itemCost(t, it, owned) <= spend(0.2)) { fn(s, ti, it.id); break; }
        }
      }
      for (const k of ["aerator", "light", "filter"]) { const c = S.gearCost(t, ti, k); if (c && c <= spend(0.2)) S.buyGear(s, ti, k); }
    });
    if (!saving()) for (const k of ["visitor", "salt", "caretaker", "seller", "glass"]) { const c = S.bizCost(s, k); if (c && c <= spend(0.25)) S.buyBiz(s, k); }
    // next tank
    for (let ti = 1; ti < TANKS.length; ti++) {
      if (s.tanks[ti].owned) mark("tank" + ti + "Owned"); else { if (S.unlockTank(s, ti)) mark("tank" + ti); break; }
    }
    if (hunt && s.tanks[2].owned) relock();
    const dex = Object.keys(s.dex).length;
    for (const m of [10, 30, 60, 90, 110]) if (dex >= m) mark("dex" + m);
    for (const f of [0.25, 0.5, 0.75, 0.9, 1]) if (dex >= total * f - (f === 1 ? 0 : 0)) mark("dex" + Math.round(f * 100) + "%");
    const pr = SPECIES.filter((sp) => s.dex[sp.id + ":5"]).length;
    for (const m of [10, 20, 30, SPECIES.length]) if (pr >= m) mark("prism" + m);
    if (log && tick % 3600 === 0) console.log((s.t / 3600).toFixed(1) + "h", "coins", s.coins.toExponential(1), "income/s", S.totalIncome(s).toExponential(1), "dex", dex, "fish", s.tanks.map((t) => t.fish.length).join("/"));
  }
  for (let ti = 1; ti < TANKS.length; ti++) if (s.tanks[ti].owned) marks["tank" + ti] ??= marks["tank" + ti + "Owned"];
  const gearDone = s.tanks.every((t, ti) => !t.owned || Object.keys(t.gear).every((k) => !S.gearCost(t, ti, k) || false));
  return { s, marks: Object.fromEntries(Object.entries(marks).filter(([k]) => !k.endsWith("Owned"))), dex: Object.keys(s.dex).length, prism: SPECIES.filter((sp) => s.dex[sp.id + ":5"]).length, ach: s.ach.length, deaths: s.stats.died, earned: s.stats.earned, gearDone };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("player.mjs")) {
  const runs = Number(process.env.RUNS || 3), hours = Number(process.env.HOURS || 8);
  for (let i = 0; i < runs; i++) {
    const r = play({ seed: Number(process.env.SEED0 || 1) + i, hours, log: process.env.LOG === "1", hunt: process.env.HUNT === "1", careless: process.env.CARELESS === "1" });
    console.log(`seed ${Number(process.env.SEED0 || 1) + i}`, JSON.stringify(r.marks), `hybrids ${Object.keys(r.s.hyb).length} prism ${r.prism} dex ${r.dex}/${SPECIES.length * 6} ach ${r.ach} deaths ${r.deaths} earned ${r.earned.toExponential(2)}`);
  }
}
