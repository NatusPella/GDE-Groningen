// P28 (B23): de laatste terugvallen van het plaatsen laten een regel achter en geven het oorspronkelijke punt terug.
// #1298: openSpotNear wordt nu echt aangeroepen (met een kaart zonder open plek) en de waarschuwing wordt opgevangen.
//   node scripts/laatste_terugval_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { GameMap } = await import('../game/js/mapdata.js');

const regels = [];
const oud = console.warn; console.warn = (...a) => regels.push(a.join(' '));
let uit;
try {
  const leeg = { isOpenSpot: () => false, findOpenSpawn: () => null };
  uit = GameMap.prototype.openSpotNear.call(leeg, 10, 20);
  const open = { isOpenSpot: (x) => x === 10, findOpenSpawn: () => assert.fail('geen terugval nodig') };
  assert.deepEqual(GameMap.prototype.openSpotNear.call(open, 10, 20), { x: 10, y: 20 }, 'een open punt blijft staan zonder regel');
  const rondom = { isOpenSpot: (x, y) => Math.hypot(x - 10, y - 20) > 2.9 && Math.hypot(x - 10, y - 20) < 3.1, findOpenSpawn: () => assert.fail('de ring rondom volstaat') };
  const r = GameMap.prototype.openSpotNear.call(rondom, 10, 20);
  assert.ok(Math.abs(Math.hypot(r.x - 10, r.y - 20) - 3) < 1e-9, 'de dichtstbijzijnde open plek rondom wordt gekozen');
} finally { console.warn = oud; }
assert.deepEqual(uit, { x: 10, y: 20 }, 'zonder open plek blijft het oorspronkelijke punt');
assert.equal(regels.length, 1, 'precies één waarschuwing, alleen bij de echte terugval');
assert.match(regels[0], /\[plaatsing\] openSpotNear/);
console.log('laatste_terugval_test: 5 ok');
