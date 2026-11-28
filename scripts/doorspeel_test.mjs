// Test van het doorspeelrapport (scripts/bot/doorspeel.mjs): stappen, vastlopers, cheats, NaN en niet-bereikte stappen
// uit een kleine synthetische events-lijst.
//   node scripts/doorspeel_test.mjs
import assert from 'node:assert/strict';
import { analyseer, sleutelMomenten, tabelMd, samenvatting, htmlPagina } from './bot/doorspeel.mjs';

const ch = (id) => ({ A: 1, B: 1, C: 2, D: 16 }[id] ?? null);
const ev = [
  { t: 0, type: 'step', event: 'begin', id: 'A', label: 'Een' },
  { t: 20, type: 'step', event: 'end', id: 'A', outcome: 'klaar', wall: 5, dist: 100, cineN: 2 },
  { t: 20, type: 'step', event: 'begin', id: 'B', label: 'Twee' },
  { t: 40, type: 'stuck', x: 10.4, y: 5, idleFor: 30, goalDist: 120, rung: 'teleport', doel: { x: 200, y: 300 } },
  { t: 41, type: 'cheat', rung: 'teleport', ok: true, why: '30 s zonder voortgang' },
  { t: 45, type: 'console', level: 'warning', msg: 'THREE.BufferGeometry: Computed radius is NaN' },
  { t: 46, type: 'console', level: 'error', msg: 'Uncaught TypeError: x is not a function' },
  { t: 60, type: 'step', event: 'end', id: 'B', outcome: 'klaar', wall: 9, dist: 50, cineN: 0 },
  { t: 60, type: 'step', event: 'begin', id: 'C', label: 'Drie' },
  { t: 90, type: 'step', event: 'begin', id: 'D', label: 'Vier' },
];
const a = analyseer(ev, { plan: ['A', 'B', 'C', 'D', 'E'], hoofdstuk: ch });
const r = Object.fromEntries(a.rijen.map((x) => [x.id, x]));
assert.equal(r.A.status, 'klaar');
assert.equal(r.A.speltijdS, 20);
assert.equal(r.A.scenes, 2);
assert.equal(r.B.status, 'klaar met cheat');
assert.equal(r.B.vast.length, 1);
assert.equal(r.B.onbereikbaar.length, 1, 'een doel 120 m ver na 30 s stilstaan is onbereikbaar');
assert.equal(r.B.nan.length, 1);
assert.equal(r.B.fouten.length, 1);
assert.equal(r.C.status, 'verlaten', 'een stap zonder end die door de volgende wordt opgevolgd');
assert.equal(r.E.bereikt, false);
assert.equal(samenvatting(a).klaar, 2);
const m = sleutelMomenten(a.rijen);
assert.deepEqual(m.filter((x) => x.soort.startsWith('Hoofdstuk')).map((x) => x.id), ['A', 'C', 'D']);
assert.ok(tabelMd(a.rijen).includes('| E | null | niet bereikt'));
assert.ok(htmlPagina({ titel: 't', runs: [{ label: 'r', kort: 'k', momenten: [{ src: 'a.png', soort: 's', id: 'A' }], rijen: a.rijen }] }).includes('a.png'));
console.log('doorspeel_test: ok');
