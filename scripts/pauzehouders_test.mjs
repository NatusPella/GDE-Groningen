// Schermen die de wereld pauzeren zolang ze open zijn (laadscherm, reisscène, tuningwerkplaats; #1292, #1299 punt 7).
// phone.js refreshPause schreef world.uiPaused elk beeld opnieuw, zodat de pauze na één beeld verdween: de houders staan
// nu in world.loadHolds (loadlogic.js) en tellen in die berekening mee. Gedrag, geen bronregels (#1298).
//   node scripts/pauzehouders_test.mjs
import assert from 'node:assert/strict';
import { setLoadHold, loadHeld } from '../game/js/loadlogic.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); console.log('ok    ' + naam); } catch (e) { fails++; console.log('FAIL  ' + naam + ' :: ' + e.message); } };
// dezelfde berekening als refreshPause: alleen de houders (de andere schermen staan dicht)
const refresh = (world) => { world.uiPaused = loadHeld(world); };

t('een open werkplaats houdt de pauze over beelden heen, dicht niet meer', () => {
  const world = {};
  setLoadHold(world, 'tuning', true);
  for (let i = 0; i < 5; i++) { refresh(world); assert.equal(world.uiPaused, true, `beeld ${i}`); }
  setLoadHold(world, 'tuning', false);
  refresh(world);
  assert.equal(world.uiPaused, false);
});
t('zonder houders geen pauze, ook niet zonder wereld', () => {
  assert.equal(loadHeld({}), false);
  assert.equal(loadHeld(null), false);
});
t('twee houders laten elkaar niet los', () => {
  const world = {};
  setLoadHold(world, 'tuning', true);
  setLoadHold(world, 'laadscherm', true);
  setLoadHold(world, 'tuning', false);
  assert.equal(loadHeld(world), true, 'het laadscherm houdt de wereld nog stil');
  setLoadHold(world, 'laadscherm', false);
  assert.equal(loadHeld(world), false);
});

console.log(fails ? `pauzehouders_test: ${fails} van ${n} mislukt` : `pauzehouders_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
