// Hertest-stand (#1595, #1668): de classificatie en het rapport op een kleine synthetische set. Raakt niets.
import assert from 'node:assert/strict';
import { nummersIn, commitIndex, dekking, ongecheckt, bouwRapport } from './hertest_stand.mjs';

assert.deepEqual([...nummersIn('Refs #12, #1234 en #5')].sort((a, b) => a - b), [5, 12, 1234]);
assert.equal(nummersIn('#123456').size, 0, 'meer dan 5 cijfers is geen issuenummer');
const commits = commitIndex('Fix de deur. Closes #7\u0001Werk aan #8\u0001Fixes #9 en Refs #10');
assert.deepEqual([...commits.sluit].sort(), [7, 9]);
assert.ok(commits.noemt.has(8) && commits.noemt.has(10));
const ctx = { testen: new Set([1]), beeld: new Set([2]), commits };
assert.deepEqual([1, 2, 7, 8, 99].map((n) => dekking(n, ctx)), ['test', 'beeld', 'fix', 'genoemd', 'niets']);
assert.equal(ongecheckt('- [ ] a\n- [x] b\n  * [ ] c\ntekst - [ ] geen'), 2);
const l = (x) => ({ name: x });
const md = bouwRapport({
  hertest: [{ number: 1, title: 'Camera doorzichtig', state: 'CLOSED', labels: [l('bug'), l('hertest')] }, { number: 99, title: 'Los', state: 'CLOSED', labels: [l('bug')] }, { number: 5, title: 'Wens', state: 'CLOSED', labels: [l('wens'), l('hertest')] }],
  gesloten: [{ number: 99, title: 'Playtest', body: '- [ ] een\n- [ ] twee' }, { number: 1, title: 'Camera', body: '- [ ] x' }],
  ...ctx, datum: '21-12',
});
assert.match(md, /\| test \|[^|]*\| 1 \|/);
assert.match(md, /\| totaal \|[^|]*\| 2 \|/, 'alleen gesloten bugs tellen, geen wensen');
assert.match(md, /3 punten in 2 issues/);
assert.match(md, /\| #99 \| Playtest \| 2 \| niets \|/);
console.log('hertest_stand_test: ok');
