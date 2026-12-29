// Writes home.json, ../vehicles/look.json and ../../text/look.nl.json from the JavaScript game.
// Run: node godot/data-src/home/export.mjs
import { writeFileSync } from 'node:fs';
import { wgsToWorld } from '../../../game/js/rdnew.js';
import { makeFlatPlan } from '../../../game/js/flatplan.js';
import { makeHoevePlan, makeMuseumPlan } from '../../../game/js/homeplans.js';
import { makeOmaPlan, makeHavenPlan, makeSchuurPlan } from '../../../game/js/homeplans_verhaal.js';
import { homes } from '../../../game/js/homebase.js';
import { HOME_PERKS } from '../../../game/js/homevoordeel.js';
import { STARTWONINGEN } from '../../../game/js/startwoning.js';
import { WOON_PALETTEN } from '../../../game/js/woonpalet.js';
import { HOME_TOWER, HOME_PLINTH } from '../../../game/js/homefootprint.js';
import { SCRATCH, LOTTERY, SCRATCH_SMALL } from '../../../game/js/gokdata.js';
import { WIJK_FACTOR } from '../../../game/js/woningaanbod.js';
import * as look from '../../../game/js/vehiclelook.js';

const round = (v) => Math.round(v * 100) / 100;
const out = (file, data) => writeFileSync(new URL(file, import.meta.url), JSON.stringify(data, null, 1) + '\n');

// ---- floor plans: walls are lines, solids are the fixed furniture ----
const shape = (p) => ({ w: p.w, d: p.d, walls: p.walls, solids: p.solids ?? [] });
const flat = shape(makeFlatPlan());
// The other start homes get their own inner walls (same shell, lift and front door), so each one has its own plan.
// The furniture spots of HomeSystem and the fixed furniture stay clear of every wall (HousingTests).
const without = (walls, remove) => walls.filter((w) => !remove.some((r) => r.join() === w.join()));
const variant = (remove, add) => ({ ...flat, walls: [...without(flat.walls, remove), ...add] });
const plans = {
  toren: flat,
  // gallery flat: the kitchen is a room of its own
  galerij: variant([], [[7.0, 1.6, 7.0, 2.9]]),
  // corner flat: open hall, only a stub between hall and living room
  hoek: variant(
    [
      [0, 5.2, 1, 5.2],
      [3.4, 5.2, 3.4, 6.2],
    ],
    [[0, 5.2, 0.6, 5.2]],
  ),
  // roof flat: two rooms, one large bedroom
  dak: variant([[7.2, 5.2, 7.2, 9]], []),
  hoeve: shape(makeHoevePlan()),
  museum: shape(makeMuseumPlan()),
  oma: shape(makeOmaPlan()),
  haven: shape(makeHavenPlan()),
  schuur: shape(makeSchuurPlan()),
};

// ---- the home of each story step (homebase.js) with its one bonus (homevoordeel.js) ----
const PLAN_OF = { oma_noorderhaven: 'oma', havenkantoor: 'haven', schuur_tinus: 'schuur', oma_keuken: 'oma' };
const storyHomes = homes().map((h) => ({
  id: h.id,
  fromStep: h.fromStep,
  plan: PLAN_OF[h.id] ?? null,
  armor: HOME_PERKS[h.id].armor,
}));

// ---- the garage in the plinth of the tower (home.js buildLayout) ----
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (v) => Math.hypot(v[0], v[1]);
const unit = (v) => [v[0] / len(v), v[1] / len(v)];
const A = HOME_PLINTH[0],
  U = unit(sub(HOME_PLINTH[7], A)),
  V = [U[1], -U[0]];
const pw = (u, v) => [A[0] + U[0] * u + V[0] * v, A[1] + U[1] * u + V[1] * v];
const angV = Math.atan2(V[1], V[0]);
const spot = ([x, y], angle) => ({ x: round(x), y: round(y), angle: round(angle) });
const bays = [];
let hero = null;
for (let k = 0; k <= 10; k++)
  if (k === 10) hero = spot(pw(2 + 2.8 * k, 3.15), angV);
  else bays.push(spot(pw(2 + 2.8 * k, 3.15), angV));
for (let k = 0; k <= 7; k++) bays.push(spot(pw(2 + 2.8 * k, 15.35), angV + Math.PI));

const B = HOME_TOWER[0],
  D = HOME_TOWER[2],
  E = HOME_TOWER[3];
const X = unit(sub(D, B)),
  Y = unit(sub(E, D)),
  tw = len(sub(D, B)),
  td = len(sub(E, D));
const tp = (x, y) => [B[0] + X[0] * x + Y[0] * y, B[1] + X[1] * x + Y[1] * y];
const rack = [];
for (const [a, b] of [
  [6.8, 12.8],
  [13.8, 19.8],
])
  for (let t = a; t <= b + 0.01; t += 1) rack.push(spot(tp(t, td + 1.4), Math.atan2(Y[1], Y[0])));
const garage = {
  hero,
  bays,
  rack,
  pad: spot(tp(tw / 2, td / 2), Math.atan2(Y[1], Y[0])),
  kerb: [
    [-1294.68, -1111.66],
    [-1333.42, -1090.4],
    [-1365.2, -1072.78],
  ],
  mooring: [
    [-1676, -528],
    [-1740.7, -501.2],
  ],
};

// ---- where the farm and the museum have their front door (homeplans.js PLAN_ENTRANCES; the museum landmark) ----
const [farmX, farmY] = wgsToWorld(53.4135, 6.5905);
const entrances = { hoeve: { x: round(farmX), y: round(farmY) }, museum: { x: 83.35, y: 802.56 } };

out('home.json', {
  entrances,
  startHomes: STARTWONINGEN.map((w) => ({
    id: w.id,
    floor: w.verdieping,
    rooms: w.kamers,
    rent: w.huurPerDag,
    palette: w.palet,
  })),
  palettes: WOON_PALETTEN,
  plans,
  storyHomes,
  garage,
  districts: WIJK_FACTOR,
  // [chance, prize] rows of the three games of the tobacconist (gokdata.js)
  scratch: SCRATCH,
  lottery: LOTTERY,
  pigeon: SCRATCH_SMALL,
});

// ---- the look of a vehicle (vehiclelook.js) ----
out('../vehicles/look.json', {
  fields: look.LOOK_FIELDS,
  options: Object.fromEntries(
    Object.entries(look.OPTIONS).map(([f, list]) => [f, list.map((o) => ({ id: o.id, price: o.price }))]),
  ),
  colorPrice: look.COLOR_PRICE,
  colors: Object.fromEntries(Object.keys(look.COLOR_PRICE).map((f) => [f, look.PALETTES[f].map((c) => c.color)])),
  kinds: look.KIND_FIELDS,
  categories: look.CATEGORIES.map((c) => ({ id: c.id, fields: c.fields })),
});

const texts = {};
for (const [f, label] of Object.entries(look.FIELD_LABELS)) texts[`look.field.${f}`] = label;
for (const c of look.CATEGORIES) texts[`look.category.${c.id}`] = c.label;
for (const [f, list] of Object.entries(look.OPTIONS)) for (const o of list) texts[`look.option.${f}.${o.id}`] = o.label;
for (const f of Object.keys(look.COLOR_PRICE))
  for (const c of look.PALETTES[f]) texts[`look.color.${c.color.slice(1)}`] = c.label;
out('../../text/look.nl.json', texts);
