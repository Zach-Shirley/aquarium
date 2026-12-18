import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../js/sim.js";
import { TANKS, SPECIES, SPECIES_BY_ID, VARIANTS, ACHIEVEMENTS } from "../js/data.js";
import { mulberry32 } from "./rng.mjs";
import { play } from "./player.mjs";

const fresh = (seed = 1) => { S.setRng(mulberry32(seed)); return S.newGame(0); };
const run = (s, sec, dt = 1) => { for (let t = 0; t < sec; t += dt) S.step(s, dt); };

test("a new game is one tank with three guppies and a little money", () => {
  const s = fresh();
  assert.equal(s.tanks.filter((t) => t.owned).length, 1);
  assert.equal(s.tanks[0].fish.length, 3);
  assert.ok(s.coins > 0 && s.coins < 100);
});

test("adults breed and the tank never goes over capacity", () => {
  const s = fresh();
  s.tanks[0].gear.filter = 5; s.tanks[0].gear.feeder = 1;
  run(s, 1500);
  assert.ok(s.stats.born >= 3);
  assert.equal(S.fishUnits(s.tanks[0]), S.capacity(s, 0), "fills up, then stops");
  assert.ok(S.fishUnits(s.tanks[0]) <= S.capacity(s, 0));
});

test("fish starve without food and recover when fed", () => {
  const s = fresh();
  const t = s.tanks[0]; t.food = 0;
  run(s, 60);
  assert.ok(t.fish.every((f) => f.health < 1));
  t.food = 100;
  run(s, 150);
  assert.ok(t.fish.every((f) => f.health > 0.9));
  t.food = 0; t.gear.filter = 1;
  run(s, 400);
  assert.equal(t.fish.length, 0);
});

test("the wrong temperature stresses a fish", () => {
  const s = fresh();
  const t = s.tanks[0];
  t.fish = []; S.buyFish(s, 0, "tetra"); s.coins += 100; S.buyFish(s, 0, "tetra");
  t.fish.forEach((f) => (f.age = 999));
  t.temp = 12; t.food = 100;
  for (let i = 0; i < 60; i++) { t.food = 100; t.temp = 12; S.step(s, 1); }
  assert.ok(t.fish.every((f) => f.health < 1));
});

test("buying and selling move coins correctly", () => {
  const s = fresh();
  const before = s.coins;
  assert.ok(S.buyFish(s, 0, "guppy"));
  assert.equal(s.coins, before - SPECIES_BY_ID.guppy.price);
  const f = s.tanks[0].fish.at(-1);
  const gain = S.sellFish(s, 0, f.id);
  assert.equal(gain, Math.round(SPECIES_BY_ID.guppy.value * 0.35));
  assert.ok(!S.buyFish(s, 0, "discus"), "wrong tank tier");
  s.coins = 0; assert.ok(!S.buyFish(s, 0, "guppy"), "no money");
});

test("tanks unlock in order and only with enough coins", () => {
  const s = fresh();
  assert.ok(!S.unlockTank(s, 2));
  s.coins = 1e12;
  assert.ok(!S.unlockTank(s, 2), "must own the one before");
  assert.ok(S.unlockTank(s, 1) && S.unlockTank(s, 2));
});

test("gear: heater and chiller reach their limits and no further", () => {
  const s = fresh();
  const t = s.tanks[0];
  assert.equal(S.targetTemp(t, "fresh"), 21);
  t.gear.heater = 1; t.setTemp = 30;
  assert.equal(S.targetTemp(t, "fresh"), 24);
  t.gear.heater = 3;
  assert.equal(S.targetTemp(t, "fresh"), 30);
  t.setTemp = 6; t.gear.chiller = 1;
  assert.equal(S.targetTemp(t, "deep"), 9);
});

test("colours: lineages move one step at a time and every variant has a price", () => {
  const s = fresh(7);
  s.tanks[0].gear.filter = 5; s.tanks[0].gear.feeder = 1; s.tanks[0].gear.aerator = 3;
  s.biz.salt = 5; s.coins = 1e6;
  run(s, 4000, 2);
  const seen = new Set(Object.keys(s.dex).filter((k) => k.startsWith("guppy")).map((k) => Number(k.split(":")[1])));
  assert.ok(seen.has(0) && seen.size >= 2);
  assert.ok(!seen.has(5) || seen.has(4), "no jumping straight to the rarest");
  assert.ok(VARIANTS.every((v, i) => i === 0 || v.mult > VARIANTS[i - 1].mult));
});

test("offline: capped, reduced, and nothing dies", () => {
  const s = fresh();
  const t = s.tanks[0]; t.food = 0; t.dirt = 100;
  const r = S.offline(s, 30 * 3600);
  assert.ok(r.capped && r.counted === 4 * 3600);
  assert.equal(r.eff, 0.5);
  assert.equal(s.stats.died, 0);
  s.biz.caretaker = 3;
  const r2 = S.offline(s, 100 * 3600);
  assert.equal(r2.counted, 24 * 3600);
});

test("saves round-trip and older saves gain new fields", () => {
  const s = fresh(); run(s, 300);
  const back = S.deserialize(S.serialize(s));
  assert.equal(back.coins, s.coins);
  assert.equal(back.tanks[0].fish.length, s.tanks[0].fish.length);
  const old = JSON.parse(S.serialize(s));
  delete old.biz.glass; delete old.settings; delete old.stats.rescued; old.tanks[0].fish.forEach((f) => delete f.health);
  const loaded = S.deserialize(JSON.stringify(old));
  assert.equal(loaded.biz.glass, 0);
  assert.ok(loaded.settings.keep >= 1);
  assert.ok(loaded.tanks[0].fish.every((f) => f.health === 1));
  assert.equal(S.deserialize("not json"), null);
});

test("auto-seller keeps the best and frees room", () => {
  const s = fresh();
  s.biz.seller = 1; s.coins = 1e9;
  const t = s.tanks[0];
  t.fish = [];
  for (let i = 0; i < 6; i++) { S.buyFish(s, 0, "guppy"); }
  t.fish.forEach((f) => (f.age = 999));
  t.gear.filter = 5; t.gear.feeder = 1;
  const keep = S.keepCount(s);
  run(s, 20, 1);
  assert.ok(S.fishUnits(t) <= 6);
  const counts = {}; t.fish.forEach((f) => (counts[f.v] = (counts[f.v] || 0) + 1));
  assert.ok(t.fish.length >= keep);
});

test("achievements pay out once", () => {
  const s = fresh();
  const f = s.tanks[0].fish[0];
  S.sellFish(s, 0, f.id);
  const c0 = s.coins;
  s.achT = 0; S.step(s, 1);
  assert.ok(s.ach.includes("first-sale"));
  const c1 = s.coins;
  s.achT = 0; S.step(s, 1);
  assert.ok(s.coins - c1 < 5, "not paid twice");
  assert.ok(ACHIEVEMENTS.length >= 15);
});

test("the simulated player reaches the last tank after hours, not minutes, and nothing dies of neglect", () => {
  const r = play({ seed: 3, hours: 6 });
  assert.ok(r.marks.tank1 < 0.8, "second tank in under 48 minutes");
  assert.ok(r.marks.tank4 > 2.4 && r.marks.tank4 < 4.6, `deep sea at ${r.marks.tank4}h`);
  assert.equal(r.deaths, 0);
});

test("every species can live in a tank that unlocks it, and locked colours are never sold", () => {
  for (const sp of SPECIES) {
    const ti = TANKS.findIndex((t, i) => t.type === sp.type && i >= sp.tank);
    assert.ok(ti >= 0, sp.id);
    assert.ok(sp.tank < TANKS.length && TANKS[sp.tank].type === sp.type, `${sp.id} home tank matches its water`);
  }
  const s = fresh();
  const t = s.tanks[0]; t.fish = [];
  for (let i = 0; i < 4; i++) { S.buyFish(s, 0, "guppy"); s.coins += 50; }
  t.fish.forEach((f) => { f.age = 999; f.v = 2; });
  S.toggleLock(s, "guppy", 2);
  assert.equal(S.sellSurplus(s, 0, 1), 0);
  S.toggleLock(s, "guppy", 2);
  assert.ok(S.sellSurplus(s, 0, 1) > 0);
});

test("kept colours are picked as parents, so you can breed a colour up", () => {
  const countUp = (lock) => {
    const s = fresh(5);
    const t = s.tanks[0]; t.fish = []; t.gear.filter = 5; t.gear.feeder = 3; s.coins = 0;
    for (let i = 0; i < 5; i++) t.fish.push({ id: s.nextId++, sp: "guppy", v: i < 1 ? 2 : 0, age: 999, health: 1 });
    if (lock) s.locked["guppy:2"] = 1;
    let high = 0;
    for (let sec = 0; sec < 3000; sec++) {
      S.step(s, 1);
      // keep the tank at five adults, counting each fry of Dawn or better
      for (let i = t.fish.length - 1; i >= 0; i--) { const f = t.fish[i]; if (f.age < 999) { if (f.v >= 2) high++; t.fish.splice(i, 1); } }
    }
    return high;
  };
  const kept = countUp(true), loose = countUp(false);
  assert.ok(kept > loose * 1.3, `kept ${kept} vs loose ${loose}`);
});

test("a full tank still breeds while you are away, and kept colours get bred up", () => {
  const go = (lock) => {
    const s = fresh(9); const t = s.tanks[0];
    t.fish = []; t.gear.filter = 5; t.gear.feeder = 3; s.biz.caretaker = 1;
    for (let i = 0; i < 6; i++) t.fish.push({ id: s.nextId++, sp: "guppy", v: i === 0 ? 1 : 0, age: 999, health: 1 });
    if (lock) s.locked["guppy:1"] = 1;
    const r = S.offline(s, 8 * 3600);
    return { r, top: Math.max(...Object.keys(s.dex).filter((k) => k.startsWith("guppy:")).map((k) => +k.split(":")[1])), keptAlive: t.fish.some((f) => f.v >= 1) };
  };
  const a = go(true);
  assert.ok(a.r.born > 5, "born " + a.r.born);
  assert.ok(a.keptAlive);
  assert.ok(a.top >= 2, "a colour step happened, top=" + a.top);
});

test("a tour group pays triple for a while, then leaves, and never counts while away", () => {
  const s = fresh(2); s.tanks[0].fish.forEach((f) => { f.age = 999; });
  const base = S.totalIncome(s);
  s.rushIn = 0; S.step(s, 1);
  assert.ok(s.rush > 30);
  assert.ok(Math.abs(S.totalIncome(s) / base - 3) < 0.4);
  run(s, 45); assert.equal(s.rush, 0);
  s.rush = 30; S.offline(s, 600); assert.equal(s.rush, 0);
});
