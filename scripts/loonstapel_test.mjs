// #1648: de loonstapel heeft één plafond. scripts/loonstapel_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LOON_STAPEL_MAX, stapelFactor, begrensLoon } from '../game/js/loonstapel.js';
import { SIDEJOB_LEVEL_BONUS, SIDEJOB_PAY_MULT } from '../game/js/economy.js';

assert.deepEqual(stapelFactor([1.2, 1.1]), { ruw: 1.2 * 1.1, factor: 1.2 * 1.1, begrensd: false });
const eind = stapelFactor({ niveau: 1 + SIDEJOB_LEVEL_BONUS * 9, reeks: 1.6, beleid: 1.25, nacht: 1.3, reputatie: 1.2, vak: 1.5 });
assert.ok(eind.ruw > 6, 'het eindspel stapelt ruim boven x6: ' + eind.ruw);
assert.equal(eind.factor, LOON_STAPEL_MAX); assert.equal(eind.begrensd, true);
assert.equal(stapelFactor([NaN, -2, 0, 'x', 2]).factor, 2, 'ongeldige factoren tellen als 1');
assert.equal(stapelFactor([], 5).factor, 1);
assert.equal(begrensLoon(100, 900), 300); assert.equal(begrensLoon(100, 250), 250); assert.equal(begrensLoon(0, 50), 0);
// de rem staat in de ronde zelf
const bron = fs.readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8');
assert.ok(/begrensLoon\(base \* SIDEJOB_PAY_MULT, loopbaanLoon\(/.test(bron), 'payFor remt de stapel');
assert.ok(SIDEJOB_PAY_MULT > 1);
console.log('loonstapel_test: ok');
