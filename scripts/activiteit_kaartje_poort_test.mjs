// The "walk to the gate and press E" card of an activity follows the same story gate as its E key (featurereveal.js):
// in a new game it promised football at the Euroborg while E did nothing.
//   node scripts/activiteit_kaartje_poort_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { setRevealSource, resetRevealSource } from '../game/js/featurereveal.js';
const { activitySecondary } = await import('../game/js/activities.js');

const world = { player: { x: 1800, y: 1600, inVehicle: false }, players: null, wanted: 0 };
const ids = () => activitySecondary(world).map((c) => c.id);

resetRevealSource();
assert.ok(ids().includes('voetbal-2'), 'with the gate open the football card is there');
setRevealSource({ open: (id) => id !== 'voetbal', owns: () => false });
assert.ok(!ids().some((id) => id.startsWith('voetbal') || id.startsWith('penalty')), 'no card for a closed activity');
console.log('activiteit_kaartje_poort_test: ok');
