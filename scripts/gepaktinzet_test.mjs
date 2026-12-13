// Gepakt worden (game/js/gepaktinzet.js): de buit gaat in beslag, de politie kent je een tijd, in een missie kost het niets, na een kwartier is de buit wit.
import assert from 'node:assert/strict';
import { noteBuit, vers, bekendNu, bekendFactor, gepaktExtra, pasGepaktToe, BUIT_LEEFTIJD_S, BEKEND_S, BEKEND_FACTOR } from '../game/js/gepaktinzet.js';
import { bustFine } from '../game/js/economy.js';
let n = 0; const t = (m, f) => { f(); n++; };
const wereld = (o = {}) => ({ time: 100, money: 1000, ...o });
t('de buit telt op en veroudert', () => { const w = wereld(); noteBuit(w, 250); noteBuit(w, 250); assert.equal(vers(w, 110), 500); assert.equal(vers(w, 100 + BUIT_LEEFTIJD_S + 1), 0); });
t('een arrestatie neemt de verse buit en zet je bekend', () => {
  const w = wereld(); noteBuit(w, 400);
  const m = pasGepaktToe(w, {});
  assert.equal(w.money, 600); assert.equal(w.buit, null); assert.ok(bekendNu(w, 101)); assert.ok(/buit in beslag/.test(m) && /€\s?400/.test(m));
});
t('nooit meer dan je op zak hebt', () => { const w = wereld({ money: 100 }); noteBuit(w, 400); pasGepaktToe(w, {}); assert.equal(w.money, 0); });
t('in een missie kost falen niets (G41)', () => { const w = wereld(); noteBuit(w, 400); const m = pasGepaktToe(w, { inMissie: true }); assert.equal(w.money, 1000); assert.ok(!bekendNu(w) && m === ''); });
t('witgewassen buit blijft van jou', () => { const w = wereld(); noteBuit(w, 400); const x = gepaktExtra(w, { now: 100 + BUIT_LEEFTIJD_S + 5 }); assert.equal(x.buit, 0); });
t('bekend loopt af en telt 25% zwaarder zolang het duurt', () => {
  const w = wereld(); pasGepaktToe(w, { now: 100 });
  assert.equal(bekendFactor(w, 100 + BEKEND_S - 1), BEKEND_FACTOR); assert.equal(bekendFactor(w, 100 + BEKEND_S + 1), 1); assert.equal(BEKEND_FACTOR, 1.25);
});
t('de boete blijft mild en het plafond van een vijfde blijft staan', () => { assert.equal(bustFine(5, 1000), 200); assert.equal(bustFine(1, 1000), 60); });
t('zonder buit en zonder geld gaat er niets mis', () => { const w = wereld({ money: 0 }); assert.doesNotThrow(() => pasGepaktToe(w, {})); assert.equal(w.money, 0); });
console.log(`gepaktinzet_test: ${n} controles ok`);
