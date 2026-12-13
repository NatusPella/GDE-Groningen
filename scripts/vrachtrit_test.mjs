// Vrachtrit (#1570 tot en met #1574): een rit plannen uit de beurs en de weg per beeld, met een nepwereld. Pure test.
//   node scripts/vrachtrit_test.mjs
import assert from 'node:assert/strict';
import * as V from '../game/js/vrachtrit.js';
import * as R from '../game/js/vrachtrijden.js';
import { placeById, PLACES } from '../game/js/vrachtplaces.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };
// een nepwereld: elke plaats staat op x = lon, y = lat in meters (grof)
const xy = (name) => { const p = PLACES.find((q) => q.name === name); return p ? { x: (p.lon - 6.5665) * 66000, y: (p.lat - 53.2194) * 111000 } : null; };
const wereld = { placeAt: () => 'Groningen', placeXY: xy, snap: (x, y) => ({ x, y }), fallback: () => ({ x: 800, y: 0, name: 'Hereweg' }) };

t('plannen met een echte wereld: de bestemming staat bij de plaats van de opdracht', () => {
  const p = V.planRun({ seed: 3, rank: 3, round: 0, x: 0, y: 0, w: wereld });
  assert.equal(p.real, true);
  const to = xy(placeById(p.order.to).name);
  assert.equal(p.dest.x, to.x); assert.equal(p.dest.name, placeById(p.order.to).name);
  assert.equal(p.order.from, 'groningen');
});
t('plannen per rang: rang 1 krijgt alleen ritjes, ronde wisselt de opdracht', () => {
  const ids = new Set();
  for (let r = 0; r < 6; r++) { const p = V.planRun({ seed: 9, rank: 1, round: r, w: wereld }); assert.equal(p.order.cls, 'short'); ids.add(p.order.id); }
  assert.ok(ids.size >= 3);
});
t('zonder plaatsen in de wereld: terugval met een opnieuw berekende opdracht', () => {
  const p = V.planRun({ seed: 3, rank: 6, x: 0, y: 0, w: { fallback: () => ({ x: 900, y: 0, name: 'Hereweg' }) } });
  assert.equal(p.real, false); assert.equal(p.dest.name, 'Hereweg');
  assert.ok(Math.abs(p.order.km - 0.9) < 0.11); assert.ok(p.order.price > 0 && p.order.deadlineS > 60);
});
t('zonder wereldfuncties breekt niets', () => {
  const p = V.planRun({ seed: 1, rank: 2 });
  assert.equal(p.real, false); assert.ok(p.order && p.dest);
});
t('lading bepaalt het gedrag', () => {
  const base = { maxSpeed: 24, accel: 3.6, brake: 12, turnRate: 1.5 };
  const mast = { trailer: 'zeil', tons: 20, kind: 'oversize' };
  const h = V.runHandling(base, mast);
  assert.equal(h.maxSpeed, 15); assert.ok(h.accel < base.accel);
});
t('stopAt: bij een truckstop op een echte plek', () => {
  const g = xy('Groningen');
  assert.equal(V.stopAt(g.x + 50, g.y, xy).kind, 'rest');
  assert.equal(V.stopAt(g.x + 5000, g.y + 5000, xy), null);
  assert.equal(V.stopAt(0, 0, null), null);
  assert.equal(V.stopAt(xy('Eemshaven').x, xy('Eemshaven').y, xy).kind, 'bay');
});
t('weg per beeld: pauze alleen bij een stop, tank leeg melden, tanken aanbieden', () => {
  const st = { driver: R.newDriver({ fuelL: 1 }), order: { tons: 10, kind: 'normal' }, t: 0 };
  const g = xy('Groningen');
  const ev = [];
  for (let i = 0; i < 200; i++) { st.t = i; const o = V.roadStep(st, { dt: 1, speed: 20, x: 9999, y: 9999, placeXY: xy }); ev.push(...o.events.map((e) => e.id)); }
  assert.ok(ev.includes('low') || ev.includes('dry'));
  assert.ok(ev.includes('dry'));
  const o = V.roadStep(st, { dt: 1, speed: 0, x: g.x, y: g.y, placeXY: xy });
  assert.ok(o.refuel && o.refuel.factor > 0);
});
t('weg per beeld: verplichte pauze en slingeren bij vermoeidheid, geen slingeren stilstaand', () => {
  const st = { driver: R.newDriver({ fuelL: 400 }), order: { tons: 5, kind: 'normal' }, t: 0 };
  const ids = []; let max = 0;
  for (let i = 0; i < 1300; i++) { st.t = i; st.driver.fuelL = 400; const o = V.roadStep(st, { dt: 1, speed: 15, x: 9999, y: 9999, placeXY: xy }); ids.push(...o.events.map((e) => e.id)); max = Math.max(max, Math.abs(o.sway)); }
  assert.ok(ids.includes('warn') && ids.includes('forced'));
  assert.ok(max > 0);
  const stil = V.roadStep(st, { dt: 1, speed: 0, x: 9999, y: 9999, placeXY: xy });
  assert.equal(stil.sway, 0);
  // pauze bij een stop
  const g = xy('Groningen'); let brk = false;
  for (let i = 0; i < 100; i++) { st.t++; if (V.roadStep(st, { dt: 1, speed: 0, x: g.x, y: g.y, placeXY: xy }).events.some((e) => e.id === 'break')) brk = true; }
  assert.ok(brk);
});
t('flitser bij gevaarlijke lading, maar niet elke seconde', () => {
  const st = { driver: R.newDriver(), order: { tons: 10, kind: 'dangerous' }, t: 0 };
  let fines = 0;
  for (let i = 0; i < 30; i++) { st.t = i; fines += V.roadStep(st, { dt: 1, speed: 24, x: 9999, y: 9999, placeXY: xy }).events.filter((e) => e.id === 'speed').length; }
  assert.ok(fines >= 2 && fines <= 4, String(fines));
  const ok = { driver: R.newDriver(), order: { tons: 10, kind: 'normal' }, t: 0 };
  assert.equal(V.roadStep(ok, { dt: 1, speed: 24, x: 1e5, y: 1e5, placeXY: xy }).events.filter((e) => e.id === 'speed').length, 0);
});
t('klap: de snelheidsval wordt gemeld', () => {
  const st = { driver: R.newDriver(), order: { tons: 5, kind: 'normal' }, t: 0 };
  V.roadStep(st, { dt: 0.1, speed: 15, x: 1e5, y: 1e5, placeXY: xy });
  assert.ok(V.roadStep(st, { dt: 0.1, speed: 2, x: 1e5, y: 1e5, placeXY: xy }).shock > 10);
});
t('een gekozen opdracht gaat voor het bord en houdt zijn prijs, ook met terugval', () => {
  const k = { id: 'x9', cargo: 'kaas', from: 'groningen', to: 'assen', cls: 'regional', tons: 10, km: 33, loadS: 14, unloadS: 10, deadlineS: 2800, price: 777 };
  const p = V.planRun({ seed: 3, rank: 3, round: 0, x: 0, y: 0, w: wereld, forced: k });
  assert.equal(p.order.id, 'x9'); assert.equal(p.dest.name, 'Assen'); assert.equal(p.real, true);
  const q = V.planRun({ seed: 3, rank: 3, forced: k, w: { fallback: () => ({ x: 900, y: 0, name: 'Hereweg' }) } });
  assert.equal(q.real, false); assert.equal(q.order.id, 'x9'); assert.equal(q.order.price, 777);
});
console.log(`vrachtrit_test: ${n} tests`);
