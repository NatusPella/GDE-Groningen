// Regressietest #1702: een neergeslagen bewoner (legNeer) krijgt dezelfde deadUntil als killPed, anders rekent scene3d.js een negatieve val
// (fall = (tijd - (deadUntil - DEAD_DURATION)) / 0.3) en ligt de figuur onder de grond of onzichtbaar.
import './node3d.mjs';
import assert from 'node:assert/strict';
const { legNeer } = await import('../game/js/inbraak.js');
import { DEAD_DURATION } from '../game/js/pedconst.js';

const w = { time: 123.4 };
const ped = { state: 'guard', health: 30, speed: 1 };
legNeer(w, ped);
assert.equal(ped.state, 'dead'); assert.equal(ped.health, 0); assert.equal(ped.speed, 0);
assert.equal(ped.deadUntil, w.time + DEAD_DURATION, 'deadUntil = nu + DEAD_DURATION');
// de val zoals scene3d.js hem rekent: begint op 0 en eindigt op 1, nooit negatief
for (const dt of [0, 0.1, 0.3, 5]) {
  const fall = Math.min(1, (w.time + dt - (ped.deadUntil - DEAD_DURATION)) / 0.3);
  assert.ok(fall >= 0 && fall <= 1, 'val ' + fall + ' bij +' + dt + ' s');
}
legNeer(w, ped); // al dood: niets verandert
console.log('inbraak_legneer_test ok');
