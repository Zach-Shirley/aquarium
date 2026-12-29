// All content tables. Pure data: the simulation and the drawing both read from here.

export const ROOM_TEMP = 21;

/** Variants, ordered by rarity: a lineage climbs one step at a time through mutations. */
export const VARIANTS = [
  { name: "Wild",   mult: 1,   hue: 0,    sat: 0,   lit: 0 },
  { name: "Dusk",   mult: 1.3, hue: 40,   sat: 8,   lit: 3 },
  { name: "Dawn",   mult: 1.8, hue: 95,   sat: 14,  lit: 8 },
  { name: "Mist",   mult: 2.6, hue: 165,  sat: 10,  lit: 4 },
  { name: "Bloom",  mult: 4.2, hue: 235,  sat: 6,   lit: 6 },
  { name: "Prism",  mult: 8,   hue: 0,    sat: 20,  lit: 12 },
];

/** Tanks, in the order they unlock. */
export const TANKS = [
  { id: "bowl", short: "Starter",   name: "Starter Tank", type: "fresh", cap: 6,  cost: 0,        mult: 1,   blurb: "Small and cosy" },
  { id: "family", short: "Family", name: "Family Tank",  type: "fresh", cap: 16, cost: 120,      mult: 2.5, blurb: "Room for a proper community" },
  { id: "show", short: "Show",   name: "Show Tank",    type: "fresh", cap: 32, cost: 14000,    mult: 8,   blurb: "Glass wall, big crowds" },
  { id: "reef", short: "Reef",   name: "Coral Reef",   type: "reef",  cap: 40, cost: 320000,   mult: 40,  blurb: "Salt water and bright colours" },
  { id: "deep", short: "Deep",   name: "Deep Sea",     type: "deep",  cap: 56, cost: 40000000, mult: 700, blurb: "Cold, dark and very strange" },
  { id: "grand", short: "Grand",  name: "Grand Reef",   type: "reef",  cap: 64, cost: 3e9,      mult: 6000,  blurb: "A whole wall of living colour" },
  { id: "abyss", short: "Abyss",  name: "The Abyss",    type: "deep",  cap: 80, cost: 1.5e11,   mult: 50000, blurb: "Where the light never reaches" },
];
export const TYPE_NAMES = { fresh: "Freshwater", reef: "Reef", deep: "Deep sea" };
export const TYPE_TEMP = { fresh: 25, reef: 26, deep: 6 };

// shape: body length factor, tail kind, dorsal kind; pattern: none|stripe|spot|bars|neon|band
export const SPECIES = [
  // freshwater
  { id: "guppy",    name: "Guppy",         type: "fresh", tank: 0, price: 8,        value: 12,       size: 1,   mature: 40,  breed: 24,  temp: [18, 30], hue: 200, shape: { len: 1.7, tail: "fan",  dorsal: 0, pattern: "spot" },   school: 0.4, depth: 0.45 },
  { id: "tetra",    name: "Neon Tetra",    type: "fresh", tank: 0, price: 24,       value: 34,       size: 1,   mature: 70,  breed: 55,  temp: [22, 27], hue: 190, shape: { len: 2.1, tail: "fork", dorsal: 0, pattern: "neon" },   school: 1,   depth: 0.4 },
  { id: "cory",     name: "Corydoras",     type: "fresh", tank: 0, price: 14,       value: 18,       size: 1,   mature: 60,  breed: 45,  temp: [20, 28], hue: 40,  shape: { len: 1.8, tail: "fork", dorsal: 1, pattern: "spot" },   school: 0.8, depth: 0.92 },
  { id: "platy",    name: "Platy",         type: "fresh", tank: 1, price: 66, value: 80,       size: 1,   mature: 80,  breed: 60,  temp: [20, 28], hue: 20,  shape: { len: 1.8, tail: "fan",  dorsal: 0, pattern: "band" },   school: 0.5, depth: 0.55 },
  { id: "molly",    name: "Molly",         type: "fresh", tank: 1, price: 125, value: 150,      size: 1.5, mature: 100, breed: 75,  temp: [22, 28], hue: 245, shape: { len: 1.9, tail: "fan",  dorsal: 1, pattern: "none" },   school: 0.3, depth: 0.5 },
  { id: "sword",    name: "Swordtail",     type: "fresh", tank: 1, price: 95,       value: 120,      size: 1.5, mature: 110, breed: 80,  temp: [20, 28], hue: 12,  shape: { len: 2.2, tail: "fan",  dorsal: 1, pattern: "band" },   school: 0.4, depth: 0.5 },
  { id: "goldfish", name: "Goldfish",      type: "fresh", tank: 1, price: 250, value: 300,      size: 2,   mature: 130, breed: 100, temp: [14, 25], hue: 30,  shape: { len: 1.5, tail: "ribbon", dorsal: 0, pattern: "none" }, school: 0.2, depth: 0.55 },
  { id: "betta",    name: "Betta",         type: "fresh", tank: 1, price: 430, value: 520,     size: 1.5, mature: 140, breed: 120, temp: [24, 30], hue: 350, shape: { len: 1.8, tail: "ribbon", dorsal: 1, pattern: "none" }, school: 0,   depth: 0.35 },
  { id: "angel",    name: "Angelfish",     type: "fresh", tank: 2, price: 1070, value: 1300,     size: 2.5, mature: 170, breed: 150, temp: [24, 29], hue: 55,  shape: { len: 1.1, tail: "fork", dorsal: 2, pattern: "bars" },   school: 0.3, depth: 0.45 },
  { id: "oscar",    name: "Oscar",         type: "fresh", tank: 2, price: 1650,     value: 2000,     size: 3.5, mature: 190, breed: 160, temp: [22, 28], hue: 25,  shape: { len: 1.5, tail: "round", dorsal: 1, pattern: "spot" },  school: 0,   depth: 0.55 },
  { id: "discus",   name: "Discus",        type: "fresh", tank: 2, price: 2300, value: 2800,    size: 3,   mature: 200, breed: 180, temp: [27, 31], hue: 10,  shape: { len: 1.0, tail: "round", dorsal: 1, pattern: "stripe" },school: 0.2, depth: 0.5 },
  { id: "koi",      name: "Koi",           type: "fresh", tank: 2, price: 4800,     value: 5900,     size: 4,   mature: 240, breed: 190, temp: [8, 26],  hue: 15,  shape: { len: 2.2, tail: "round", dorsal: 1, pattern: "spot" },  school: 0.1, depth: 0.6 },
  { id: "arowana",  name: "Dragon Fish",   type: "fresh", tank: 2, price: 5100, value: 6200,    size: 5,   mature: 260, breed: 240, temp: [25, 30], hue: 45,  shape: { len: 3.2, tail: "round", dorsal: 1, pattern: "band" }, school: 0,   depth: 0.3 },
  // reef
  { id: "damsel",   name: "Blue Damsel",   type: "reef",  tank: 3, price: 11500, value: 14000,    size: 1.5, mature: 130, breed: 110, temp: [24, 28], hue: 215, shape: { len: 1.5, tail: "fork", dorsal: 1, pattern: "none" },   school: 0.6, depth: 0.5 },
  { id: "clown",    name: "Clownfish",     type: "reef",  tank: 3, price: 21500, value: 26000,   size: 2,   mature: 170, breed: 140, temp: [24, 28], hue: 22,  shape: { len: 1.6, tail: "round", dorsal: 1, pattern: "bars" }, school: 0.2, depth: 0.55 },
  { id: "tang",     name: "Blue Tang",     type: "reef",  tank: 3, price: 43000, value: 52000,   size: 3,   mature: 210, breed: 180, temp: [24, 28], hue: 225, shape: { len: 1.3, tail: "fork", dorsal: 2, pattern: "stripe" }, school: 0.5, depth: 0.4 },
  { id: "butter",   name: "Butterflyfish", type: "reef",  tank: 3, price: 57000,    value: 70000,    size: 2,   mature: 190, breed: 160, temp: [24, 28], hue: 52,  shape: { len: 1.1, tail: "fork", dorsal: 2, pattern: "stripe" }, school: 0.3, depth: 0.45 },
  { id: "mandarin", name: "Mandarin Fish", type: "reef",  tank: 3, price: 82000, value: 100000,  size: 2,   mature: 240, breed: 210, temp: [24, 28], hue: 170, shape: { len: 1.7, tail: "fan",  dorsal: 2, pattern: "spot" },   school: 0,   depth: 0.8 },
  { id: "seahorse", name: "Seahorse",      type: "reef",  tank: 3, price: 156000, value: 190000,  size: 2,   mature: 280, breed: 260, temp: [24, 28], hue: 60,  shape: { len: 0.9, tail: "curl", dorsal: 1, pattern: "spot" },   school: 0,   depth: 0.6 },
  { id: "trigger",  name: "Triggerfish",   type: "reef",  tank: 3, price: 205000,   value: 250000,   size: 3.5, mature: 250, breed: 220, temp: [24, 28], hue: 170, shape: { len: 1.5, tail: "round", dorsal: 1, pattern: "spot" },  school: 0,   depth: 0.4 },
  { id: "lion",     name: "Lionfish",      type: "reef",  tank: 3, price: 280000, value: 340000,  size: 4,   mature: 320, breed: 300, temp: [24, 28], hue: 5,   shape: { len: 1.7, tail: "fan",  dorsal: 3, pattern: "bars" },   school: 0,   depth: 0.4 },
  // deep sea
  { id: "lantern",  name: "Lanternfish",   type: "deep",  tank: 4, price: 490000, value: 600000, size: 1.5, mature: 150, breed: 130, temp: [2, 9], hue: 200, shape: { len: 2.0, tail: "fork", dorsal: 0, pattern: "spot" },   school: 0.9, depth: 0.5, glow: true },
  { id: "hatchet",  name: "Hatchetfish",   type: "deep",  tank: 4, price: 900000, value: 1100000, size: 2,   mature: 190, breed: 170, temp: [2, 9], hue: 170, shape: { len: 1.0, tail: "fork", dorsal: 0, pattern: "neon" },   school: 0.7, depth: 0.4, glow: true },
  { id: "viper",    name: "Viperfish",     type: "deep",  tank: 4, price: 1640000, value: 2000000, size: 3,   mature: 240, breed: 220, temp: [2, 9], hue: 260, shape: { len: 2.6, tail: "fork", dorsal: 1, pattern: "spot" },   school: 0,   depth: 0.6, glow: true, lure: false },
  { id: "angler",   name: "Anglerfish",    type: "deep",  tank: 4, price: 3100000, value: 3800000,size: 4,   mature: 290, breed: 270, temp: [2, 9], hue: 20,  shape: { len: 1.2, tail: "round", dorsal: 1, pattern: "none" }, school: 0,   depth: 0.7, glow: true, lure: true },
  { id: "oar",      name: "Ribbon Oarfish",size: 6, type: "deep", tank: 4, price: 5700000, value: 7000000,mature: 340, breed: 330, temp: [2, 9], hue: 195, shape: { len: 4.2, tail: "ribbon", dorsal: 3, pattern: "band" }, school: 0, depth: 0.3, glow: true },
  { id: "fangtooth", name: "Fangtooth",    type: "deep",  tank: 6, price: 650000000, value: 800000000, size: 3,  mature: 300, breed: 250, temp: [2, 9], hue: 250, shape: { len: 1.3, tail: "round", dorsal: 3, pattern: "spot" },  school: 0,   depth: 0.6, glow: true },
  { id: "blob",     name: "Blobfish",      type: "deep",  tank: 6, price: 1500000000, value: 1800000000, size: 4, mature: 330, breed: 290, temp: [2, 9], hue: 340, shape: { len: 1.0, tail: "round", dorsal: 0, pattern: "none" }, school: 0,   depth: 0.8, glow: true },
  { id: "gulper",   name: "Gulper Eel",    type: "deep",  tank: 6, price: 3300000000, value: 4000000000, size: 5, mature: 380, breed: 340, temp: [2, 9], hue: 280, shape: { len: 4.0, tail: "ribbon", dorsal: 1, pattern: "none" }, school: 0,  depth: 0.4, glow: true },
  { id: "dragon",   name: "Black Dragonfish", type: "deep", tank: 6, price: 8000000000, value: 10000000000, size: 4, mature: 420, breed: 380, temp: [2, 9], hue: 210, shape: { len: 2.6, tail: "fork", dorsal: 1, pattern: "spot" },  school: 0,   depth: 0.55, glow: true, lure: true },
  { id: "emperor",  name: "Emperor Angel", type: "reef",  tank: 5, price: 26000000, value: 32000000, size: 3.5, mature: 260, breed: 210, temp: [24, 28], hue: 215, shape: { len: 1.2, tail: "fork", dorsal: 2, pattern: "stripe" }, school: 0.2, depth: 0.45 },
  { id: "parrot",   name: "Parrotfish",    type: "reef",  tank: 5, price: 46000000, value: 56000000, size: 4,   mature: 290, breed: 240, temp: [24, 28], hue: 160, shape: { len: 1.7, tail: "round", dorsal: 1, pattern: "stripe" }, school: 0.2, depth: 0.55 },
  { id: "wrasse",   name: "Humphead Wrasse", type: "reef", tank: 5, price: 87000000, value: 106000000, size: 5,  mature: 330, breed: 280, temp: [24, 28], hue: 190, shape: { len: 2.0, tail: "fork", dorsal: 1, pattern: "band" },   school: 0,   depth: 0.4 },
  { id: "grouper",  name: "Giant Grouper", type: "reef",  tank: 5, price: 160000000, value: 195000000, size: 6,  mature: 380, breed: 330, temp: [24, 28], hue: 35,  shape: { len: 1.7, tail: "round", dorsal: 1, pattern: "spot" },  school: 0,   depth: 0.65 },
];
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

/** Hybrids, hatched only in the nest: "guppy*tetra" has a guppy's body with a tetra's colours and pattern. */
const HYBRID_NAMES = { // how a name starts, and how it ends
  guppy: ["Gup", "uppy"], tetra: ["Tet", "etra"], cory: ["Cor", "ory"], platy: ["Plat", "aty"], molly: ["Mol", "olly"], sword: ["Sword", "ordtail"], goldfish: ["Gold", "oldfish"], betta: ["Bet", "etta"], angel: ["Ang", "angel"],
  oscar: ["Osc", "oscar"], discus: ["Disc", "iscus"], koi: ["Koi", "okoi"], arowana: ["Drag", "agon"], damsel: ["Dam", "amsel"], clown: ["Clown", "ownfish"], tang: ["Tang", "atang"], butter: ["Butter", "utterfly"], mandarin: ["Mand", "andarin"],
  seahorse: ["Sea", "ahorse"], trigger: ["Trig", "otrig"], lion: ["Lion", "alion"], lantern: ["Lant", "antern"], hatchet: ["Hatch", "atchet"], viper: ["Vip", "iper"], angler: ["Angl", "angler"], oar: ["Oar", "oarfish"],
  fangtooth: ["Fang", "angtooth"], blob: ["Blob", "oblob"], gulper: ["Gulp", "ulper"], dragon: ["Drak", "onfish"], emperor: ["Emp", "emperor"], parrot: ["Parr", "arrot"], wrasse: ["Wras", "umphead"], grouper: ["Group", "ouper"],
};
/** eggs a clutch, hybrid value against its parents' average, hatching time, seconds of takings for a first hybrid, and how much a matched pair helps a colour step. */
export const NEST = { eggs: 2, value: 1.25, min: 25, max: 300, crowd: 10, up: 3 };
export const HYBRID_TOTAL = {};
for (const a of SPECIES) for (const b of SPECIES) {
  if (a === b || a.type !== b.type) continue;
  const lo = Math.max(a.temp[0], b.temp[0]), hi = Math.min(a.temp[1], b.temp[1]);
  SPECIES_BY_ID[a.id + "*" + b.id] = {
    ...a, id: a.id + "*" + b.id, hybrid: [a.id, b.id], name: HYBRID_NAMES[a.id][0] + HYBRID_NAMES[b.id][1], tank: Math.max(a.tank, b.tank),
    value: Math.round(((a.value + b.value) / 2) * NEST.value), size: Math.round(a.size + b.size) / 2, mature: Math.round((a.mature + b.mature) / 2),
    temp: lo <= hi ? [lo, hi] : [Math.min(a.temp[0], b.temp[0]), Math.max(a.temp[1], b.temp[1])], hue: b.hue, finHue: a.hue, shape: { ...a.shape, pattern: b.shape.pattern }, glow: a.glow || b.glow, school: 0,
  };
  HYBRID_TOTAL[a.type] = (HYBRID_TOTAL[a.type] || 0) + 1;
}

/** Gear that goes in a tank. Cost = base[level] * the tank's multiplier. */
export const GEAR = {
  filter:  { name: "Filter",       cost: [25, 220, 2000, 20000, 220000], effect: [0.10, 0.25, 0.5, 1.0, 2.0], desc: (v) => `Cleans ${v}/s` },
  heater:  { name: "Heater",       cost: [40, 420, 5200],               effect: [24, 27, 31],              desc: (v) => `Warms to ${v}°C` },
  chiller: { name: "Chiller",      cost: [320, 3200, 32000],            effect: [9, 5, 2],                desc: (v) => `Cools to ${v}°C` },
  feeder:  { name: "Auto-feeder",  cost: [60, 800, 12000],              effect: [10, 28, 999],             desc: (v) => v >= 999 ? "Feeds any tank" : `Feeds up to ${v} fish units` },
  aerator: { name: "Air pump",     cost: [90, 900, 9000],               effect: [0.1, 0.22, 0.4],          desc: (v) => `+${Math.round(v * 100)}% room for fish` },
  light:   { name: "Show lights",  cost: [120, 1200, 15000],            effect: [0.1, 0.25, 0.5],          desc: (v) => `+${Math.round(v * 100)}% looks and mutations` },
};
export const GEAR_ORDER = ["filter", "feeder", "heater", "chiller", "aerator", "light"];

export const PLANTS = [
  { id: "fern",    name: "Java fern",     types: ["fresh"], cost: 15,       beauty: 1 },
  { id: "anubias", name: "Anubias",       types: ["fresh"], cost: 70,       beauty: 1.6 },
  { id: "sword",   name: "Amazon sword",  types: ["fresh"], cost: 320,      beauty: 2.4 },
  { id: "vallis",  name: "Tall grass",    types: ["fresh"], cost: 1400,     beauty: 3.4 },
  { id: "ludwig",  name: "Red ludwigia",  types: ["fresh"], cost: 6500,     beauty: 4.8 },
  { id: "fan",     name: "Sea fan",       types: ["reef"],  cost: 180000,    beauty: 4 },
  { id: "staghorn",name: "Staghorn coral",types: ["reef"],  cost: 570000,   beauty: 6 },
  { id: "brain",   name: "Brain coral",   types: ["reef"],  cost: 1560000,   beauty: 8.5 },
  { id: "anemone", name: "Anemone",       types: ["reef"],  cost: 4200000,  beauty: 12 },
  { id: "clam",    name: "Giant clam",    types: ["reef"],  cost: 40000000, beauty: 17 },
  { id: "tube",    name: "Tube worms",    types: ["deep"],  cost: 26400000,  beauty: 9 },
  { id: "sponge",  name: "Glass sponge",  types: ["deep"],  cost: 78000000,  beauty: 13 },
  { id: "vent",    name: "Warm vent",     types: ["deep"],  cost: 240000000, beauty: 19 },
  { id: "forest",  name: "Glow forest",   types: ["deep"],  cost: 1500000000, beauty: 27 },
];
export const DECOR = [
  { id: "pebbles", name: "Pebbles",       types: ["fresh"], cost: 40,       beauty: 2 },
  { id: "wood",    name: "Driftwood",     types: ["fresh"], cost: 190,      beauty: 4 },
  { id: "castle",  name: "Little castle", types: ["fresh"], cost: 950,      beauty: 7 },
  { id: "chest",   name: "Treasure chest",types: ["fresh"], cost: 4200,     beauty: 10 },
  { id: "arch",    name: "Stone arch",    types: ["fresh"], cost: 16000,    beauty: 14 },
  { id: "wreck",   name: "Shipwreck",     types: ["reef"],  cost: 330000,   beauty: 14 },
  { id: "statue",  name: "Sunken statue", types: ["reef"],  cost: 1440000,   beauty: 20 },
  { id: "gate",    name: "Coral gate",    types: ["reef"],  cost: 5400000,  beauty: 28 },
  { id: "wall",    name: "Rainbow wall",  types: ["reef"],  cost: 60000000, beauty: 38 },
  { id: "sub",     name: "Sunken sub",    types: ["deep"],  cost: 45600000,  beauty: 24 },
  { id: "ruins",   name: "Lost ruins",    types: ["deep"],  cost: 168000000, beauty: 34 },
  { id: "idol",    name: "Glowing idol",  types: ["deep"],  cost: 576000000, beauty: 48 },
  { id: "bones",   name: "Leviathan bones", types: ["deep"], cost: 6000000000, beauty: 66 },
];
export const ITEM_GROWTH = 1.22;

/** Upgrades for the whole aquarium. */
export const BIZ = {
  visitor:   { name: "Visitor centre", desc: "More visitors pay for every fish on show", max: 16, cost: (l) => Math.round(160 * 5.2 ** l), effect: (l) => `+${l * 25}% display income` },
  caretaker: { name: "Night caretaker", desc: "Looks after the tanks while you're away", max: 3, cost: (l) => [500, 24000, 700000][l], effect: (l) => [`Away up to 4 h at 50%`, `8 h at 65%`, `12 h at 80%`, `24 h at 95%`][l] },
  salt:      { name: "Breeding tonic", desc: "Faster breeding and likelier colour mutations", max: 5, cost: (l) => [260, 2800, 30000, 330000, 3600000][l], effect: (l) => `Breeding +${l * 25}%` },
  glass:     { name: "Tank extensions", desc: "Room for more fish in every tank", max: 8, cost: (l) => Math.round(2.5e6 * 9 ** l), effect: (l) => `+${l * 10}% fish room` },
  seller:    { name: "Auto-seller", desc: "Sells surplus adults when a tank is nearly full", max: 2, cost: (l) => [900, 40000][l], effect: (l) => [`Off`, `Keeps ${"2"} of each`, `You choose how many`][l] },
};
export const OFFLINE_HOURS = [4, 8, 12, 24];
export const OFFLINE_EFF = [0.5, 0.65, 0.8, 0.95];

// ---------- achievements ----------
const dexCount = (s) => Object.keys(s.dex).length;
const fmt = (n) => n.toLocaleString("en");
export const ACHIEVEMENTS = [
  { id: "first-sale", name: "Open for business", how: "Sell a fish", reward: 20, test: (s) => s.stats.sold >= 1 },
  { id: "sell-25", name: "Fishmonger", how: "Sell 25 fish", reward: 120, test: (s) => s.stats.sold >= 25 },
  { id: "sell-250", name: "Wholesaler", how: "Sell 250 fish", reward: 6000, test: (s) => s.stats.sold >= 250 },
  { id: "born-10", name: "Stork duty", how: "Hatch 10 fry", reward: 60, test: (s) => s.stats.born >= 10 },
  { id: "born-150", name: "Nursery", how: "Hatch 150 fry", reward: 5000, test: (s) => s.stats.born >= 150 },
  { id: "born-1000", name: "Fry factory", how: "Hatch 1,000 fry", reward: 1e6, test: (s) => s.stats.born >= 1000 },
  { id: "color", name: "A new colour", how: "Breed a colour variant", reward: 80, test: (s) => Object.keys(s.dex).some((k) => !k.endsWith(":0")) },
  { id: "hybrid", name: "Odd couple", how: "Hatch a hybrid in the Nest", reward: 60, test: (s) => Object.keys(s.hyb).length >= 1 },
  { id: "hybrid-10", name: "Mix and match", how: "Hatch 10 different hybrids", reward: 3000, test: (s) => Object.keys(s.hyb).length >= 10 },
  { id: "hybrid-40", name: "Mad scientist", how: "Hatch 40 different hybrids", reward: 1e6, test: (s) => Object.keys(s.hyb).length >= 40 },
  { id: "prism", name: "Chasing rainbows", how: "Breed a Prism fish", reward: 250000, test: (s) => Object.keys(s.dex).some((k) => k.endsWith(":5")) },
  { id: "dex-10", name: "Collector", how: "Discover 10 dex entries", reward: 400, test: (s) => dexCount(s) >= 10 },
  { id: "dex-40", name: "Curator", how: "Discover 40 dex entries", reward: 80000, test: (s) => dexCount(s) >= 40 },
  { id: "dex-90", name: "Naturalist", how: "Discover 90 dex entries", reward: 3e8, test: (s) => dexCount(s) >= 90 },
  { id: "dex-150", name: "Living encyclopedia", how: "Discover 150 dex entries", reward: 3e10, test: (s) => dexCount(s) >= 150 },
  { id: "keeper", name: "Keeper", how: "Lock 3 colours so they are never sold", reward: 4000, test: (s) => Object.keys(s.locked).length >= 3 },
  { id: "species", name: "Full set", how: "Find all 6 colours of one species", reward: 10000, test: (s) => SPECIES.some((sp) => [0, 1, 2, 3, 4, 5].every((v) => s.dex[sp.id + ":" + v])) },
  { id: "sets-5", name: "Colour collector", how: "Complete all 6 colours of 5 species", reward: 2e9, test: (s) => SPECIES.filter((sp) => [0, 1, 2, 3, 4, 5].every((v) => s.dex[sp.id + ":" + v])).length >= 5 },
  { id: "sets-15", name: "Rainbow keeper", how: "Complete all 6 colours of 15 species", reward: 5e12, test: (s) => SPECIES.filter((sp) => [0, 1, 2, 3, 4, 5].every((v) => s.dex[sp.id + ":" + v])).length >= 15 },
  { id: "tank-2", name: "Moving up", how: "Own the Family Tank", reward: 200, test: (s) => s.tanks[1].owned },
  { id: "tank-3", name: "Showpiece", how: "Own the Show Tank", reward: 8000, test: (s) => s.tanks[2].owned },
  { id: "tank-4", name: "Salt water", how: "Own the Coral Reef", reward: 150000, test: (s) => s.tanks[3].owned },
  { id: "tank-5", name: "Into the dark", how: "Own the Deep Sea tank", reward: 4e6, test: (s) => s.tanks[4].owned },
  { id: "tank-6", name: "Grand opening", how: "Own the Grand Reef", reward: 3e9, test: (s) => s.tanks[5].owned },
  { id: "tank-7", name: "Bottom of the world", how: "Own The Abyss", reward: 1.5e11, test: (s) => s.tanks[6].owned },
  { id: "coins-1k", name: "Pocket money", how: `Earn ${fmt(1000)} coins`, reward: 50, test: (s) => s.stats.earned >= 1e3 },
  { id: "coins-1m", name: "Seven figures", how: "Earn 1 million coins", reward: 20000, test: (s) => s.stats.earned >= 1e6 },
  { id: "coins-1b", name: "Aquatic empire", how: "Earn 1 billion coins", reward: 2e7, test: (s) => s.stats.earned >= 1e9 },
  { id: "gear", name: "Well equipped", how: "Max out a piece of tank gear", reward: 30000, test: (s) => s.tanks.some((t) => t.owned && Object.entries(t.gear).some(([k, v]) => v >= GEAR[k].cost.length)) },
  { id: "garden", name: "Green thumb", how: "Have 8 plants in one tank", reward: 700, test: (s) => s.tanks.some((t) => Object.values(t.plants).reduce((a, b) => a + b, 0) >= 8) },
  { id: "caretaker", name: "Sleep easy", how: "Hire the night caretaker", reward: 2000, test: (s) => s.biz.caretaker >= 1 },
  { id: "vip-10", name: "Red carpet", how: "Welcome 10 VIP guests (tap the star)", reward: 1500, test: (s) => s.stats.vips >= 10 },
  { id: "vip-60", name: "Celebrity tank", how: "Welcome 60 VIP guests", reward: 2e6, test: (s) => s.stats.vips >= 60 },
  { id: "rescue", name: "Close call", how: "Nurse a fish back from the brink", reward: 100, test: (s) => s.stats.rescued >= 1 },
];

export const TIPS = [
  "Fish need food, clean water and the right temperature.",
  "Adults of the same species breed on their own if there is room.",
  "Sell extras to make room; keep your rare colours.",
  "Plants and decor make visitors pay more.",
];
