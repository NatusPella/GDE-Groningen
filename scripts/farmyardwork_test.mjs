// Samen boeren: van wie is het erf (#1476, B13). Pure routes en teksten, en de bedrading bij het erf van de bijbaan.
//   node scripts/farmyardwork_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { yardPath, yardText, rowPayout, YARD_PATH } from '../game/js/farmyardwork.js';
import { plainKeyText } from '../game/js/keycap.js';
import { gastMagStarten, BIJBAAN_REGELS } from '../game/js/coopbijbaan.js';

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL ' + naam + ': ' + e.message.split('\n')[0]); } };

t('wie het spel opende of solo speelt start het loonwerk zelf', () => {
  assert.equal(yardPath({ role: 'host', hasPlot: true }), YARD_PATH.START);
  assert.equal(yardPath({}), YARD_PATH.START);
});
t('een gast heeft altijd een route: eigen akker, de vaste akker of meedoen', () => {
  assert.equal(yardPath({ role: 'guest', hasPlot: true }), YARD_PATH.OWN_FIELD);
  assert.equal(yardPath({ role: 'guest', hasPlot: false }), YARD_PATH.FIXED_FIELD);
  assert.equal(yardPath({ role: 'guest', hasPlot: true, otherRuns: true }), YARD_PATH.JOIN);
});
t('een gast met een gedeeld veld start het werk zelf (B13): Samen werken, ook zonder host', () => {
  assert.equal(yardPath({ role: 'guest', hasPlot: true, hasSharedField: true }), YARD_PATH.SHARED_FIELD);
  assert.equal(yardPath({ role: 'guest', hasSharedField: true, otherRuns: true }), YARD_PATH.JOIN, 'begint de ander zijn baan, dan kun je meedoen');
  assert.match(yardText(YARD_PATH.SHARED_FIELD), /Samen werken/);
  assert.deepEqual(rowPayout({ ownerSlot: 1, workerSlot: 2, memberSlots: [1, 2] }), { harvestTo: 1, wageTo: null, wageFromOwner: false, pointsTo: 2, workTo: 2 });
  assert.equal(rowPayout({ ownerSlot: 1, workerSlot: 3, memberSlots: [1, 2] }).wageTo, 3, 'wie geen maat is krijgt loon');
});
t('de teksten zijn Nederlands, zijn niet leeg voor een gastroute en wijzen een weg (geen dood spoor)', () => {
  for (const r of [YARD_PATH.OWN_FIELD, YARD_PATH.FIXED_FIELD, YARD_PATH.JOIN]) {
    const s = yardText(r);
    assert.ok(s.length > 20 && !/undefined|NaN/.test(s) && !/[{}]/.test(plainKeyText(s)), r);
    assert.match(s, /E|J/, 'zegt welke toets');
    assert.match(s, /akker|meedoen|Doe mee/i);
  }
  assert.equal(yardText(YARD_PATH.START), '');
  assert.match(yardText(YARD_PATH.FIXED_FIELD), /Hoogkerk/);
});
t('de oogst blijft van de eigenaar, de werker krijgt loon als nieuw geld en zijn eigen punten', () => {
  assert.deepEqual(rowPayout({ ownerSlot: 0, workerSlot: 2 }), { harvestTo: 0, wageTo: 2, wageFromOwner: false, pointsTo: 2 });
  assert.equal(rowPayout({ ownerSlot: 1, workerSlot: 1 }).wageTo, null, 'op je eigen erf geen loon van jezelf');
});
t('de boerderijbaan mag een gast zelf starten (B13, besluit eigenaar 21-12); de oogst blijft van de eigenaar van het erf', () => {
  assert.equal(gastMagStarten('boerderij'), true);
  assert.equal(BIJBAAN_REGELS.boerderij.actie, true);
});
t('coopbijbaan geeft bij het erf de eigen route in plaats van alleen "start wie het spel opende"', () => {
  const src = fs.readFileSync(new URL('../game/js/coopbijbaan.js', import.meta.url), 'utf8');
  assert.match(src, /spot\.id === 'boerderij'\) boerderijErfMelding\(world/);
  assert.match(src, /import\('\.\/boerderijlive\.js'\)/);
  const gast = fs.readFileSync(new URL('../game/js/boerderijgast.js', import.meta.url), 'utf8');
  assert.match(gast, /interact: \(w\) => start\(w\)/, 'de eigen akker blijft de gastroute (Boerenwerk)');
});

console.log(fails ? `farmyardwork_test: ${fails} FOUT` : `farmyardwork_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
