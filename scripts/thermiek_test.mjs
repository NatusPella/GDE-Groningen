// Thermiekbellen (#1693): vaste functie van tijd en plek.   node scripts/thermiek_test.mjs
import assert from 'node:assert/strict';
import { thermiekSterkte, belVanCel, bellenNabij, thermiekLift, thermiekWijzer, CEL_M, MAX_LIFT, BEL_HOOGTE } from '../game/js/thermiek.js';

assert.equal(thermiekSterkte(3), 0, "'s nachts geen thermiek");
assert.equal(thermiekSterkte(22), 0);
assert.ok(thermiekSterkte(14.5) > 0.99 && thermiekSterkte(11) < thermiekSterkte(14.5) && thermiekSterkte(18) < thermiekSterkte(14.5), 'piek in de middag');
assert.equal(thermiekSterkte(NaN), 0);
assert.ok(Math.abs(thermiekSterkte(14.5 + 24) - thermiekSterkte(14.5)) < 1e-9, 'het uur loopt rond');

// vast: dezelfde cel op dezelfde dag geeft dezelfde bel (voor elke speler gelijk); een andere dag een andere
assert.deepEqual(belVanCel(3, -2, 5), belVanCel(3, -2, 5));
let verschil = 0, aantal = 0;
for (let cx = -10; cx < 10; cx++) for (let cy = -10; cy < 10; cy++) { const a = belVanCel(cx, cy, 1), b = belVanCel(cx, cy, 2); if (a) aantal++; if (JSON.stringify(a) !== JSON.stringify(b)) verschil++; }
assert.ok(aantal > 150 && aantal < 330, 'ongeveer twee op de drie cellen heeft een bel: ' + aantal);
assert.ok(verschil > 200, 'een andere speldag geeft andere bellen: ' + verschil);
for (let cx = -5; cx < 5; cx++) for (let cy = -5; cy < 5; cy++) { const b = belVanCel(cx, cy, 0); if (b) assert.ok(b.x >= cx * CEL_M && b.x <= (cx + 1) * CEL_M && b.y >= cy * CEL_M && b.y <= (cy + 1) * CEL_M, 'de bel ligt in zijn cel'); }

// een bel zoeken en erin vliegen
const bel = bellenNabij(0, 0, 4000, 0)[0];
assert.ok(bel, 'binnen vier kilometer is er een bel');
assert.ok(bellenNabij(0, 0, 4000, 0).every((b, i, l) => i === 0 || l[i - 1].d <= b.d), 'gesorteerd van dichtbij naar ver');
const lift = (x, y, h, u) => thermiekLift(x, y, h, u, 0);
const hart = lift(bel.x, bel.y, 600, 14.5);
assert.ok(hart > 1 && hart <= MAX_LIFT, 'in het hart van de bel stijg je: ' + hart);
assert.ok(lift(bel.x, bel.y, 600, 3) === 0 && lift(bel.x, bel.y, 600, 22) === 0, "'s nachts stijgt er niets");
assert.ok(lift(bel.x, bel.y, 600, 10.5) < hart, 'in de ochtend zwakker dan op het heetst van de dag');
assert.ok(lift(bel.x, bel.y, BEL_HOOGTE + 1, 14.5) === 0 && lift(bel.x, bel.y, -5, 14.5) === 0, 'boven de top en onder de grond niets');
assert.ok(lift(bel.x, bel.y, 20, 14.5) < lift(bel.x, bel.y, 600, 14.5), 'vlak boven de grond bouwt de bel nog op');
assert.ok(lift(bel.x + 1.5 * bel.straal, bel.y, 600, 14.5) < 0, 'op de rand van de bel daal je zacht');
assert.ok(Math.abs(lift(bel.x + 5 * bel.straal, bel.y, 600, 14.5)) < MAX_LIFT, 'ver weg is het gewone lucht (of de bel van een buurcel)');

// wijzer
assert.equal(thermiekWijzer(0, 0, 0, 3), null, "'s nachts geen wijzer");
const w = thermiekWijzer(0, 0, 0, 14.5);
assert.ok(w && /^Thermiek \d+ m /.test(w.tekst) && w.afstand > 0, JSON.stringify(w));
{ // een bel recht vooruit heet "recht voor je", dezelfde bel achter je "achter je", links en rechts volgen de kant
  const p = { x: bel.x - 800, y: bel.y + 100 };
  const naast = bellenNabij(p.x, p.y, 3000, 0)[0], h = Math.atan2(naast.y - p.y, naast.x - p.x);
  assert.match(thermiekWijzer(p.x, p.y, h, 14.5, 0, 3000).tekst, /recht voor je/);
  assert.match(thermiekWijzer(p.x, p.y, h + Math.PI, 14.5, 0, 3000).tekst, /achter je/);
  assert.match(thermiekWijzer(p.x, p.y, h - Math.PI / 2, 14.5, 0, 3000).tekst, /rechts/, 'de bel ligt rechts als je naar links kijkt');
  assert.match(thermiekWijzer(p.x, p.y, h + Math.PI / 2, 14.5, 0, 3000).tekst, /links/);
}
console.log('thermiek_test ok');
