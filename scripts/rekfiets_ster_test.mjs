// #1451 (3-12, ux-b): een rekfiets pakken geeft geen getuige-ster voor wie de Kei-race nog niet gehaald heeft of midden in een fietsrace zit.
//   node scripts/rekfiets_ster_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { bikeTheftWaived } = await import('../game/js/pedestrians.js');
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };
const fiets = { isBike: true, petty: false };
t('een beginner (Kei-race nog niet gehaald) pakt een fiets op slot zonder diefstal', () => assert.equal(bikeTheftWaived(fiets, { keiDone: false }), true));
t('tijdens een race telt een gepakte fiets nooit als diefstal', () => assert.equal(bikeTheftWaived(fiets, { race: {}, keiDone: true }), true));
t('na de Kei-race en buiten een race blijft een fiets op slot kapot maken een misdrijf', () => assert.equal(bikeTheftWaived(fiets, { keiDone: true }), false));
t('een fiets met bestuurder (afpakken) blijft een misdrijf, ook voor een beginner', () => assert.equal(bikeTheftWaived(fiets, { keiDone: false, hadDriver: true }), false));
t('een scooter of auto valt er nooit onder', () => { assert.equal(bikeTheftWaived({ isScooter: true }, { keiDone: false }), false); assert.equal(bikeTheftWaived({}, { keiDone: false }), false); assert.equal(bikeTheftWaived(null, {}), false); });
console.log(`rekfiets_ster_test: ${n - fails}/${n} ok`);
