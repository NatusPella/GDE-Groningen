// Besluit #1648 (0.72, volgt besluit 11): elke speler verdient zijn eigen norm; de groepsbonus is hoogstens x1,5 per speler en gelijk voor elke speler, geen hostvoordeel.
//   node scripts/groepsbonus_norm_test.mjs
import assert from 'node:assert/strict';
import { MONEY_NORM, normVoorGroep } from '../game/js/moneynorm.js';
import { groepsbonus, metGroepsbonus, GROEPSBONUS_MAX } from '../game/js/groepsbonus.js';

assert.equal(GROEPSBONUS_MAX, 1.5, 'het plafond per speler is x1,5');
assert.deepEqual(normVoorGroep(1).active, MONEY_NORM.active, 'alleen: de gewone norm');
assert.equal(normVoorGroep(1).cap, MONEY_NORM.cap);
assert.deepEqual(normVoorGroep(3).active, [2250, 3750], 'met drie spelers x1,5 per speler');
assert.equal(normVoorGroep(3).cap, 4500);
assert.equal(normVoorGroep(9).cap, MONEY_NORM.cap * 1.5, 'nooit meer dan x1,5, ook met negen spelers');
assert.deepEqual(normVoorGroep(9).active, normVoorGroep(2).active, 'een extra speler tilt de norm niet verder');
assert.equal(normVoorGroep(3).passiveShare, MONEY_NORM.passiveShare, 'het passieve deel blijft een verhouding');
assert.equal(normVoorGroep.length, 1, 'alleen het aantal spelers: geen plek, dus geen hostvoordeel');
// elke speler krijgt hetzelfde bedrag voor hetzelfde werk
for (const slot of [0, 1, 2]) assert.equal(metGroepsbonus(400, 3), 600, `plek ${slot}`);
// twee spelers samen verdienen nog steeds meer dan twee alleen (1+1=3), zonder dat één speler de norm breekt
assert.equal(metGroepsbonus(400, 2) * 2, 1200);
assert.equal(groepsbonus(2), 1.5);
console.log('groepsbonus_norm_test: ok');
