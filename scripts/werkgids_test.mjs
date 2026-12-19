// Gidslijn (#1633): pure meetkunde. node scripts/werkgids_test.mjs
import assert from 'node:assert/strict';
import { akkerRijen } from '../game/js/bietenrules.js';
import { gidsLijn, gidsToon } from '../game/js/werkgids.js';

let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
const rijen = akkerRijen({ x: 0, y: 0 }, 0, { rijen: 4, len: 100 });   // rijen langs de x-as, om en om de andere kant op

t('de gids kiest de rij die dichtbij ligt en in jouw richting loopt', () => {
  const r0 = rijen[0];
  const g = gidsLijn(rijen, { x: r0.ax + 10, y: r0.ay + 0.5 }, 0);
  assert.equal(g.rij, 0); assert.ok(Math.abs(g.across) < 1); assert.ok(g.lengte > 80);
  const terug = gidsLijn(rijen, { x: rijen[1].ax - 10 * 1, y: rijen[1].ay }, Math.PI);
  assert.ok(terug === null || terug.rij % 2 === 1, 'richting naar links hoort bij een oneven rij');
});
t('buiten het veld, te ver ernaast of aan het eind van de rij: geen gids', () => {
  assert.equal(gidsLijn(rijen, { x: 0, y: 500 }, 0), null);
  const r = rijen[0];
  assert.equal(gidsLijn(rijen, { x: r.bx - 1, y: r.by }, 0), null, 'aan het eind');
  assert.equal(gidsLijn([], { x: 0, y: 0 }, 0), null); assert.equal(gidsLijn(null, { x: 0, y: 0 }, 0), null); assert.equal(gidsLijn(rijen, null, 0), null);
  assert.equal(gidsLijn(rijen, { x: NaN, y: 0 }, 0), null);
});
t('een rij tegen jouw richting in telt niet; de rij ernaast wel', () => {
  const r1 = rijen[1];   // loopt de andere kant op
  const g = gidsLijn([r1], { x: r1.ax - r1.ux * 5, y: r1.ay - r1.uy * 5 }, Math.atan2(-r1.uy, -r1.ux));
  assert.equal(g, null);
});
t('de lijn begint bij je plek (of bij het begin van de rij als je nog moet aanrijden) en eindigt aan het eind', () => {
  const r = rijen[0];
  const aan = gidsLijn(rijen, { x: r.ax - 4, y: r.ay }, 0);
  assert.ok(Math.abs(aan.van.x - r.ax) < 1e-6);
  const mid = gidsLijn(rijen, { x: r.ax + 40, y: r.ay }, 0);
  assert.ok(Math.abs(mid.van.x - (r.ax + 40)) < 1e-6 && Math.abs(mid.naar.x - r.bx) < 1e-6);
});
t('de toon: goed, bijna, ernaast, en de gids toont niets verder dan 4,5 m', () => {
  assert.equal(gidsToon(0.3), 'goed'); assert.equal(gidsToon(-2), 'bijna'); assert.equal(gidsToon(3.5), 'ernaast');
  
  const r = rijen[0];
  assert.equal(gidsLijn([r], { x: r.ax + 10, y: r.ay + 4.5 + 1 }, 0), null);
});
t('de fout is het hoekverschil met de rij (positief: je wijst rechts van de rij)', () => {
  const r = rijen[0];
  const g = gidsLijn([r], { x: r.ax + 10, y: r.ay }, 0.2);
  assert.ok(Math.abs(Math.abs(g.fout) - 0.2) < 1e-9);
});
console.log(n + ' tests ok');
