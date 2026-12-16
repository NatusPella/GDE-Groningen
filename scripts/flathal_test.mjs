// De liftportaal van de thuisflat (#1408, #1402): twee liften, een trappenhuis met een volle trap, een belpaneel, alles binnen de
// gang en vrij van de voordeur en van elkaar; en de gebouwde flat toont ze echt (liftportaal-groep, geen stalen blok meer).
// node scripts/flathal_test.mjs
import './node3d.mjs';
import { makeFlatPlan, FRONT_DOOR, FLAT_W, FLAT_D } from '../game/js/flatplan.js';
import { COR, BACK_Z, LIFTS, LIFT_DOOR, STAIRWELL, CALL_PANEL, HALL_CUT_H, neighbourBlocks, stairSteps, stairTopHeight } from '../game/js/flathal.js';
import * as fs from 'node:fs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const P = makeFlatPlan();

ok(LIFTS.length === 2, 'twee liften');
ok(BACK_Z === FLAT_D + COR, 'de liftwand ligt aan de achterkant van de gang');
for (const L of LIFTS) {
  ok(L.x - LIFT_DOOR.w / 2 - LIFT_DOOR.frame >= 0.3 && L.x + LIFT_DOOR.w / 2 + LIFT_DOOR.frame <= STAIRWELL.x0, `lift ${L.id} staat tussen de muur en het trappenhuis`);
  ok(LIFT_DOOR.w >= 1.0 && LIFT_DOOR.h >= 2.0, `lift ${L.id}: deur van een liftbreedte`);
}
const [a, b] = LIFTS;
ok(b.x - a.x - LIFT_DOOR.w - 2 * LIFT_DOOR.frame >= 0.1, 'de twee liften overlappen niet (wand ertussen)');
ok(Math.abs(a.x - FRONT_DOOR.x) < 1e-6, 'lift A ligt recht achter de voordeur, waar de E-plek staat');
ok(Math.abs(CALL_PANEL.x - (a.x + b.x) / 2) < 1e-6 && CALL_PANEL.y > 0.8 && CALL_PANEL.y < HALL_CUT_H, 'belpaneel tussen de liften, op knophoogte');
// trappenhuis: breed genoeg, een trap van gewone maat, past onder de snijhoogte van de blokken
const S = STAIRWELL;
ok(S.w >= 1.0 && S.x1 - S.x0 >= S.w + 0.2, 'het trappenhuis is breder dan de trap');
ok(S.riser >= 0.15 && S.riser <= 0.19 && S.tread >= 0.25 && S.tread <= 0.32, 'optrede 15-19 cm, aantrede 25-32 cm');
ok(stairTopHeight() <= HALL_CUT_H, 'de zichtbare trap blijft onder de snijhoogte', stairTopHeight());
const steps = stairSteps();
ok(steps.length === S.steps && steps.every((s, i) => i === 0 || (s.top > steps[i - 1].top && s.z > steps[i - 1].z)), 'treden stijgen en volgen elkaar op');
ok(steps[steps.length - 1].z + S.tread / 2 <= BACK_Z + S.depth + 1e-6, 'de trap past in de diepte van het trappenhuis');
ok(S.x0 > b.x + LIFT_DOOR.w / 2 && S.x1 < FLAT_W + 0.3, 'het trappenhuis ligt naast lift B, binnen de toren');
// de buren sluiten aan zonder het trappenhuis dicht te zetten
const [b1, b2] = neighbourBlocks();
ok(b1.x1 === S.x0 && b2.x0 === S.x1 && b1.x0 < b1.x1 && b2.x0 < b2.x1, 'de twee blokken buren laten het trappenhuis vrij');

// de gebouwde flat heeft de groep en geen stalen blok op de oude plek
const src = fs.readFileSync(new URL('../game/js/home3d.js', import.meta.url), 'utf8');
ok(/buildLiftHall\(D\)/.test(src) && !/M\.steel, fd\.x, CUT_H \/ 2, D \+ cor - 0\.35/.test(src), 'home3d bouwt het liftportaal in plaats van het stalen blok');
ok(/STAIRWELL\.x0, T\.d - 0\.3, CUT_H/.test(src), 'home3d splitst de buren bij het trappenhuis');
const mod = await import('../game/js/home3d.js');
if (mod.buildFlat3D) {
  const g = mod.buildFlat3D({ ...P, tower: { w: 24, d: 20 }, ox: 0, oy: 0, floorY: 0, angle: 0 });
  let found = null; g.traverse((o) => { if (o.name === 'liftportaal') found = o; });
  ok(!!found && found.children.length >= 30, 'het liftportaal staat in de flat met genoeg onderdelen', found && found.children.length);
}
console.log(`flathal_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
