// Deurplaatjes en belpaneel (#1306, #1402): rijen per verdieping, eigen deur gemarkeerd, buren op de gevel, geen echte namen.
// node scripts/deurplaat_test.mjs
import './node3d.mjs';
import { makeTower, FLOORS } from '../game/js/flatbuilding.js';
import { FAMILIENAMEN } from '../game/js/flatnav.js';
const D = await import('../game/js/deurplaat3d.js');
const H = await import('../game/js/home3d.js');
import { makeFlatPlan } from '../game/js/flatplan.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const T = makeTower();
const rows = D.bellRows(T, { home: '1101' });
ok(rows.length === FLOORS - 1 && rows[0].floor === FLOORS - 1 && rows[rows.length - 1].floor === 1, 'een rij per woonverdieping, bovenste eerst');
ok(rows.every((r) => r.plates.every((p) => Math.floor(p.nummer / 100) === r.floor)), 'elk plaatje staat in de rij van zijn verdieping');
ok(rows.flatMap((r) => r.plates).filter((p) => p.eigen).length === 1, 'precies een eigen deur gemarkeerd');
ok(rows.flatMap((r) => r.plates).every((p) => p.eigen || FAMILIENAMEN.includes(p.naam)), 'alle andere namen zijn verzonnen families');
const pl = D.neighbourPlates(T, { home: '1101' });
ok(pl.length >= 1 && pl.length <= 5 && pl.every((p) => p.plaatje && !p.plaatje.eigen), 'de buren hebben een plaatje, de eigen deur niet');
ok(new Set(pl.map((p) => p.x.toFixed(2))).size === pl.length, 'de plaatjes overlappen niet');
const g = H.buildFlat3D({ ...makeFlatPlan(), tower: { w: 24, d: 20 }, ox: 0, oy: 0, floorY: 0, angle: 0 });
let found = null; g.traverse((o) => { if (o.name === 'deurplaatjes') found = o; });
ok(!!found && found.children.length === pl.length, 'de gebouwde flat toont de deurplaatjes');
const bell = D.buildBellPanel(T, { home: '1101' });
ok(bell.geometry.parameters.width > 0.5 && bell.geometry.parameters.height === 1.5, 'het belpaneel heeft een leesbare maat');
console.log(`deurplaat_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
