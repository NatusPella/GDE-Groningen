// Besluit 11 (13-12): de groepsbonus mag boven de geldnorm; voor elke speler gelijk, geen hostvoordeel.
//   node scripts/groepsbonus_norm_test.mjs
import assert from 'node:assert/strict';
import { MONEY_NORM, normVoorGroep } from '../game/js/moneynorm.js';
import { groepsbonus, metGroepsbonus, GROEPSBONUS_MAX } from '../game/js/groepsbonus.js';

assert.deepEqual(normVoorGroep(1).active, MONEY_NORM.active, 'alleen: de gewone norm');
assert.equal(normVoorGroep(1).cap, MONEY_NORM.cap);
assert.deepEqual(normVoorGroep(3).active, [3000, 5000], 'met drie spelers 2x per speler, boven de norm van een speler');
assert.equal(normVoorGroep(3).cap, 6000);
assert.equal(normVoorGroep(9).cap, MONEY_NORM.cap * GROEPSBONUS_MAX, 'nooit meer dan 3x');
assert.equal(normVoorGroep(3).passiveShare, MONEY_NORM.passiveShare, 'het passieve deel blijft een verhouding');
assert.equal(normVoorGroep.length, 1, 'alleen het aantal spelers: geen plek, dus geen hostvoordeel');
// elke speler krijgt hetzelfde bedrag voor hetzelfde werk
for (const slot of [0, 1, 2]) assert.equal(metGroepsbonus(400, 3), 800, `plek ${slot}`);
assert.equal(groepsbonus(2), 1.5);
console.log('groepsbonus_norm_test: ok');
