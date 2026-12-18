// A simulated player: plays the same actions the buttons do, to measure how long the arc takes.
import { TANKS, SPECIES, SPECIES_BY_ID, PLANTS, DECOR, GEAR, BIZ, VARIANTS } from "../js/data.js";
import * as S from "../js/sim.js";
import { ROOM_TEMP as ROOM } from "../js/data.js";
import { mulberry32 } from "./rng.mjs";

export function play({ seed = 1, hours = 8, every = 3, log = false, careless = false, trace = null } = {}) {
  S.setRng(mulberry32(seed));
  const s = S.newGame(0);
  const marks = {};
  const mark = (k) => { if (!(k in marks)) marks[k] = +(s.t / 3600).toFixed(2); };
  const spend = (fraction) => s.coins * fraction;
  let tick = 0;
  const saving = () => { const n = s.tanks.findIndex((t) => !t.owned); return n > 0 && S.totalIncome(s) * 5400 > TANKS[n].cost * 0.5; };
  while (s.t < hours * 3600) {
    S.step(s, 1);
    if (trace) for (const e of s.events) trace(s, e);
    s.events.length = 0;
    if (++tick % every) continue;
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
        const worse = (f) => SPECIES_BY_ID[f.sp].value / SPECIES_BY_ID[f.sp].size < sp.value / sp.size * 0.7;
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
    const dex = Object.keys(s.dex).length;
    for (const m of [10, 30, 60, 90, 110]) if (dex >= m) mark("dex" + m);
    if (log && tick % 3600 === 0) console.log((s.t / 3600).toFixed(1) + "h", "coins", s.coins.toExponential(1), "income/s", S.totalIncome(s).toExponential(1), "dex", dex, "fish", s.tanks.map((t) => t.fish.length).join("/"));
  }
  for (let ti = 1; ti < TANKS.length; ti++) if (s.tanks[ti].owned) marks["tank" + ti] ??= marks["tank" + ti + "Owned"];
  const gearDone = s.tanks.every((t, ti) => !t.owned || Object.keys(t.gear).every((k) => !S.gearCost(t, ti, k) || false));
  return { s, marks: Object.fromEntries(Object.entries(marks).filter(([k]) => !k.endsWith("Owned"))), dex: Object.keys(s.dex).length, ach: s.ach.length, deaths: s.stats.died, earned: s.stats.earned, gearDone };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("player.mjs")) {
  const runs = Number(process.env.RUNS || 3), hours = Number(process.env.HOURS || 8);
  for (let i = 0; i < runs; i++) {
    const r = play({ seed: i + 1, hours, log: process.env.LOG === "1", careless: process.env.CARELESS === "1" });
    console.log(`seed ${i + 1}`, JSON.stringify(r.marks), `dex ${r.dex}/${SPECIES.length * 6} ach ${r.ach} deaths ${r.deaths} earned ${r.earned.toExponential(2)}`);
  }
}
