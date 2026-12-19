// De liften van het liftportaal volgen de liftrit-toestandsmachine (#1306, #1408): deuren schuiven, display telt, lift B komt op aanroep.
// node scripts/liftportaal_test.mjs
import './node3d.mjs';
import { makeFlatPlan } from '../game/js/flatplan.js';
import { CALL_PANEL, BACK_Z } from '../game/js/flathal.js';
const L = await import('../game/js/liftportaal3d.js');
const H = await import('../game/js/home3d.js');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

ok(L.leafSlide(0) === 0 && L.leafSlide(1) > 0.4 && L.leafSlide(1) < 0.6 && L.leafSlide(9) === L.leafSlide(1) && L.leafSlide(-1) === 0, 'een deurblad schuift 0 tot een halve deurbreedte');
ok(L.displayText(0) === 'B' && L.displayText(11) === '11' && L.displayText(3) === '3', 'het display toont B of het verdiepingsnummer');

const h = L.newHallLifts();
ok(h.A.floor === 11 && h.A.fase === 'open' && h.B.floor !== 11, 'lift A staat open op de woonverdieping, lift B wacht elders');
// ver van het paneel: niets beweegt
for (let i = 0; i < 100; i++) L.tickHallLifts(h, 0.1, { x: 0.5, z: 0.5 });
ok(h.B.floor === 5 && h.B.fase === 'open', 'zonder aanroep blijft lift B staan');
// bij het paneel: lift B komt, met geluiden in de goede volgorde
const ev = [];
for (let i = 0; i < 400; i++) ev.push(...L.tickHallLifts(h, 0.1, { x: CALL_PANEL.x, z: BACK_Z - 0.5 }).map((e) => `${e.lift}:${e.event}`));
ok(h.B.floor === 11 && h.B.fase === 'open', 'lift B is aangekomen en staat open', `${h.B.floor} ${h.B.fase}`);
const want = ['B:deur_dicht', 'B:motor_start', 'B:motor_stop', 'B:ding', 'B:deur_open'];
ok(want.every((w, i) => ev.indexOf(w) >= 0 && (i === 0 || ev.indexOf(w) > ev.indexOf(want[i - 1]))), 'deuren dicht, motor, ding, deuren open in volgorde', ev.join());
ok(!ev.some((e) => e.startsWith('A:')), 'lift A beweegt niet mee');
ok(h.called, 'een aanroep wordt maar een keer gedaan');

// de gebouwde flat heeft bladen en displays en volgt de toestand
const P = makeFlatPlan();
const g = H.buildFlat3D({ ...P, tower: { w: 24, d: 20 }, ox: 0, oy: 0, floorY: 0, angle: 0 });
let hall = null; g.traverse((o) => { if (o.name === 'liftportaal') hall = o; });
const w = L.wireLiftHall(hall);
ok(w.leaves.length === 4 && Object.keys(w.displays).length === 2, 'vier deurbladen en twee displays gebonden', `${w.leaves.length}`);
const h2 = L.newHallLifts();
L.applyHallLifts(w, h2);
const a0 = w.leaves.find((o) => o.userData.liftLeaf.lift === 'A' && o.userData.liftLeaf.side === 1), b0 = w.leaves.find((o) => o.userData.liftLeaf.lift === 'B' && o.userData.liftLeaf.side === 1);
ok(a0.position.x > a0.userData.liftLeaf.x0 + 0.3, 'open lift A: het blad is opzij geschoven');
const bClosedOpen = b0.position.x;
h2.B.fase = 'rijdt'; h2.B.from = 5; h2.B.to = 11; h2.B.t = 1; h2.B.duur = 5;
L.applyHallLifts(w, h2);
ok(b0.position.x < bClosedOpen && Math.abs(b0.position.x - b0.userData.liftLeaf.x0) < 1e-9, 'rijdende lift B: deuren dicht');
{
  const g = L.liftGeluiden([{ lift: 'A', event: 'ding' }, { lift: 'B', event: 'deur_open' }, { lift: 'B', event: 'motor_start' }, { lift: 'A', event: 'deur_dicht' }]);
  ok(JSON.stringify(g.map((x) => x.name)) === JSON.stringify(['elevator_ding', 'elevator_doors', 'elevator_doors']), 'liftgeluiden: ding en deuren klinken, de motor blijft stil (#1306)');
  ok(g[0].gain === 1 && g[1].gain < 1 && g.every((x) => x.kind === 'fx'), 'lift A klinkt voller dan lift B');
  ok(L.liftGeluiden(null).length === 0, 'geen gebeurtenissen, geen geluid');
  const kaart = (await import('node:fs')).readFileSync(new URL('../game/js/sfx/sfxmap.js', import.meta.url), 'utf8');
  ok([...new Set(Object.values(L.LIFT_GELUID))].every((name) => kaart.includes(`def('${name}'`)), 'beide geluiden staan in de geluidskaart');
}
console.log(`liftportaal_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
