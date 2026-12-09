// Kwaliteitsronde 0.70, S11 (#1478): toets K (hoge vijf, na M26 een kusje) heelde alleen de metgezel, wiens gezondheid bijna nooit
// daalt; de beloning landde op de verkeerde. Nu heelt K jou (world.health) en de metgezel. Echte player.js.
//   node scripts/kus_heelt_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { Player } = await import('../game/js/player.js');
const { gestureHeal, kissOrHighFive } = await import('../game/js/romancepace.js');

let klok = 10;
const wereld = (kus) => ({ time: (klok += 100), health: 40, kissUnlocked: kus, particles: [], messages: [], addMessage(t) { this.messages.push(t); },
  companion: { x: 1, y: 0, health: 90, state: 'volg', character: 'tessa', inVehicle: null } });
let n = 0;
for (const kus of [false, true]) {
  const w = wereld(kus);
  const p = new Player(0, 0);
  const heal = gestureHeal(kissOrHighFive(kus));
  assert.equal(p.tryKiss(w), true, 'K werkt naast de metgezel');
  assert.equal(w.health, 40 + heal, `${kus ? 'kus' : 'hoge vijf'}: de speler krijgt +${heal}`);
  assert.equal(w.companion.health, Math.min(100, 90 + heal), 'de metgezel ook');
  assert.equal(p.tryKiss(w), false, 'wachttijd: niet meteen nog een keer');
  w.time += 10; w.health = 99;
  p.tryKiss(w);
  assert.equal(w.health, 100, 'niet boven 100');
  n += 5;
}
console.log(`kus_heelt_test: ${n} ok`);
