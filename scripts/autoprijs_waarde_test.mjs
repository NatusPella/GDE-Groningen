// #1648 (audit2-economie 15): een duurdere auto van hetzelfde type is nooit slechter in alles dan een goedkopere. Vier auto's (Hunze Mug,
// Taxi Nachtbraker, Oldambt Klusbus en de Bezorgbus) hadden dezelfde of minder prestaties dan hun goedkopere broer: een slechtere koop.
//   node scripts/autoprijs_waarde_test.mjs
import assert from 'node:assert/strict';
import { VEHICLE_STOCK } from '../game/js/shopdata.js';

const cars = Object.entries(VEHICLE_STOCK).filter(([, v]) => v.kind === 'car' && v.price && v.model);
const KEYS = ['maxSpeed', 'accel', 'brake', 'turnRate'];
const dominated = [];
for (const [a, x] of cars) for (const [b, y] of cars) {
  if (a === b || x.model.name !== y.model.name || y.price >= x.price) continue; // y is de goedkopere broer van x (zelfde carrosserie)
  if (KEYS.every((k) => y.model[k] >= x.model[k])) dominated.push(`${x.label} (${x.price}) is niet beter dan ${y.label} (${y.price})`);
}
assert.deepEqual(dominated, [], 'een duurdere auto van hetzelfde type moet ergens beter in zijn:\n  ' + dominated.join('\n  '));
assert.ok(cars.length >= 20, 'de winkel heeft de auto\'s nog');
console.log(`autoprijs_waarde_test: ${cars.length} auto's, geen enkele slechter dan zijn goedkopere broer`);
