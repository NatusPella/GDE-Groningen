// golf4-g1 (audit open wereld C3): sight cones of the police on the minimap, only in the search phase.
//   node scripts/policecones_test.mjs
import { kegelPunten, kegelsVoor, kegelsZichtbaar, KEGEL, MAX_KEGELS } from '../game/js/policecones.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
ok(kegelsZichtbaar('zoeken') && !kegelsZichtbaar('achtervolging') && !kegelsZichtbaar('rustig'), 'only while they search');
const p = kegelPunten(10, 20, 0, 'police');
ok(p && p[0][0] === 10 && p[0][1] === 20 && p.length === 8, 'the fan starts at the unit');
ok(p.slice(1).every(([x, y]) => Math.abs(Math.hypot(x - 10, y - 20) - KEGEL.police.r) < 1e-9), 'every point of the arc is the range away');
const midden = p[4]; ok(midden[0] > 10 && Math.abs(midden[1] - 20) < 10, 'the fan points the way the unit looks (east)');
const noord = kegelPunten(0, 0, Math.PI / 2, 'policeFoot').slice(1);
ok(noord.every(([x, y]) => y > 0) && Math.abs(noord[3][0]) < 1e-9, 'a unit looking north: the fan lies north');
ok(kegelPunten(0, 0, NaN) === null && kegelPunten(NaN, 0, 0) === null, 'no heading, no fan');
ok(KEGEL.policeFoot.r < KEGEL.police.r && KEGEL.heli.half > KEGEL.police.half, 'a foot officer sees less far than a car, a heli wider');
const units = Array.from({ length: 9 }, (_, i) => ({ x: i, y: 0, kind: 'police', angle: 0, d: 9 - i }));
ok(kegelsVoor(units, 'zoeken').length === MAX_KEGELS, 'at most the nearest few');
ok(kegelsVoor(units, 'achtervolging').length === 0 && kegelsVoor(null, 'zoeken').length === 0, 'none in a chase');
ok(kegelsVoor([{ x: 0, y: 0, kind: 'police', d: 1 }], 'zoeken').length === 0, 'a unit without a heading gets none');
ok(kegelsVoor(units, 'zoeken')[0].punten[0][0] === 8, 'nearest first');
const h = readFileSync(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8');
ok(h.includes('kegelsVoor(polities') && h.includes("fn(v.x, v.y, 'police', v.angle)"), 'the minimap draws them with the heading of the unit (source scan)');
console.log(`policecones_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
