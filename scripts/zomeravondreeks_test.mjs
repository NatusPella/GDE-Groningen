import assert from 'node:assert/strict';
import fs from 'node:fs';
import { REEKS, reeksOpen, reeksStart, reeksUitslag, reeksAf, reeksTotaal } from '../game/js/zomeravondreeks.js';
import { tuneCheck, TUNE_REQUIREMENTS } from '../game/js/tuningpurpose.js';

assert.ok(REEKS.length >= 4 && REEKS.length <= 6, 'vier tot zes routes');
// opklimmende eis en prijs per trede
for (let i = 1; i < REEKS.length; i++) {
  assert.ok(REEKS[i].level >= REEKS[i - 1].level, 'eis stijgt');
  assert.ok(REEKS[i].prijs[0] > REEKS[i - 1].prijs[0], 'prijzengeld stijgt');
}
for (const r of REEKS) { assert.ok(r.prijs[0] > r.prijs[1] && r.prijs[1] > r.prijs[2]); assert.ok(TUNE_REQUIREMENTS['reeks-' + r.id].level === r.level); }
// zonder uitgezette route opent niets
assert.equal(reeksOpen({}, REEKS[0].id), false);
assert.match(reeksStart({}, REEKS[0].id, { tuning: {} }).text, /nog niet uitgezet/);
// met een route (test zet hem tijdelijk): ladder en tune-eis
const kopie = REEKS.map((r) => r.route); REEKS.forEach((r) => { r.route = [[0, 0], [1, 1]]; });
assert.equal(reeksOpen({}, REEKS[0].id), true);
assert.equal(reeksOpen({}, REEKS[1].id), false);
assert.equal(reeksOpen({ [REEKS[0].id]: 3 }, REEKS[1].id), true);
assert.equal(reeksOpen({ [REEKS[0].id]: 4 }, REEKS[1].id), false);
const kaal = { tuning: {}, upgrades: {} };
assert.equal(reeksStart({ [REEKS[0].id]: 1 }, REEKS[1].id, kaal).ok, false);
assert.equal(tuneCheck('reeks-' + REEKS[0].id, kaal).ok, false);
// prijs: alleen het verschil bij een betere plek, nooit twee keer dezelfde plek
let u = reeksUitslag({}, REEKS[0].id, 3);
assert.equal(u.prijs, REEKS[0].prijs[2]);
u = reeksUitslag(u.voortgang, REEKS[0].id, 3); assert.equal(u.prijs, 0);
u = reeksUitslag(u.voortgang, REEKS[0].id, 1); assert.equal(u.prijs, REEKS[0].prijs[0] - REEKS[0].prijs[2]);
u = reeksUitslag(u.voortgang, REEKS[0].id, 2); assert.equal(u.prijs, 0);
assert.equal(reeksUitslag({}, REEKS[0].id, 5).prijs, 0);
// alles gewonnen
const all = Object.fromEntries(REEKS.map((r) => [r.id, 1]));
assert.equal(reeksAf(all), true); assert.equal(reeksAf({}), false);
assert.ok(reeksTotaal() > 3000);
REEKS.forEach((r, i) => { r.route = kopie[i]; });
assert.match(fs.readFileSync(new URL('../docs/COOP-GAST.md', import.meta.url), 'utf8'), /Zomeravondreeks \(#1155\)/);
console.log('zomeravondreeks_test: ok');
