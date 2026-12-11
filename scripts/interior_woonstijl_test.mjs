// Interieurs (epic #1150, ronde 2): het haakje voor de kleuren van een woning waar je woont (Homebase, planInterior met een stijl).
// Was het tweede deel van interior_scene_test.mjs; dat testte ook interiorscene.js, dat in G17 (#1460) als dode code is weggehaald
// (een scène in een echt pand gebruikt realsets.js).
//   node scripts/interior_woonstijl_test.mjs
import { planInterior } from '../game/js/interiorrules.js';
import { building } from './interior_fixtures.mjs';
import { mulberry32 } from '../game/js/rng.js';

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };
const { b } = building('woning', null, 8, 12, mulberry32(4));
const a = planInterior(b), c = planInterior(b, { style: { wall: 0x336699, floor: 0x553322, fabric: 0xaa3344 } });
ok(a.ok && c.ok, 'de woning is planbaar');
ok(c.layout.palette.wall === 0x336699 && c.layout.palette.floor === 0x553322, 'een woonstijl zet wand en vloer');
ok(a.layout.palette.wall !== 0x336699, 'zonder stijl blijft de kamer van het raam');
ok(JSON.stringify(a.layout.items.map((i) => i.type)) === JSON.stringify(c.layout.items.map((i) => i.type)), 'de indeling blijft dezelfde');
console.log(bad ? `interior_woonstijl_test: ${bad} van ${n} mislukt` : `interior_woonstijl_test: ${n} controles ok`);
if (bad) process.exitCode = 1;
