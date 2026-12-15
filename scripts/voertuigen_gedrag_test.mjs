// Gedragstest voor garage, afleveren en de treinreis (#1696, B22): geen losse functies, maar wat de speler ervan merkt.
//   node scripts/voertuigen_gedrag_test.mjs
// Samen spelen: alles hier is per speler (de prijs, de bevestiging en de opbrengst zijn van wie het vraagt; geen hostrecht).
import assert from 'node:assert/strict';
import './node3d.mjs';
import { afleverPrijs, AFLEVER_MIN, AFLEVER_MAX } from '../game/js/afleverprijs.js';
import { ritPlan } from '../game/js/meerijden.js';
import { treinReis } from '../game/js/trainride.js';
await import('../game/js/player.js');
const { verkoopWaarde, actieBevestiging, AFLEVER_BEVESTIG_VANAF } = await import('../game/js/ownedvehicles.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('verkopen levert nooit meer op dan de aankoop en een wrak levert bijna niets', () => {
  for (const prijs of [200, 1500, 12000, 85000]) {
    for (const h of [0, 25, 50, 100]) assert.ok(verkoopWaarde(prijs, h) < prijs, `${prijs}/${h}`);
    assert.ok(verkoopWaarde(prijs, 100, true) <= prijs * 0.06 + 5, 'sloop is hooguit zes procent');
    assert.ok(verkoopWaarde(prijs, 100) >= verkoopWaarde(prijs, 0), 'een heel voertuig brengt meer op');
  }
  assert.equal(verkoopWaarde(0, 100), 0);
  assert.equal(verkoopWaarde(NaN, 100), 0);
});

t('verkopen vraagt altijd een tweede druk; afleveren pas vanaf de drempel', () => {
  const e = { owned: true, canSell: true, sellScrap: false, model: 'Hatch', sellValue: 400, fee: AFLEVER_BEVESTIG_VANAF - 1 };
  assert.ok(actieBevestiging(e, 'verkoop').includes('Druk nog een keer'));
  assert.equal(actieBevestiging(e, 'aflever'), '');
  assert.ok(actieBevestiging({ ...e, fee: AFLEVER_BEVESTIG_VANAF }, 'aflever').includes('Druk nog een keer'));
  assert.equal(actieBevestiging({ ...e, owned: false }, 'verkoop'), '');
  assert.equal(actieBevestiging(null, 'aflever'), '');
});

t('de afleverprijs blijft onder de bevestigingsdrempel: gewoon afleveren vraagt nooit een tweede druk', () => {
  assert.ok(AFLEVER_MAX < AFLEVER_BEVESTIG_VANAF);
  assert.equal(afleverPrijs(0), AFLEVER_MIN);
});

t('een treinreis begint op het perron van de eerste halte en eindigt bij de laatste', () => {
  const plan = ritPlan({
    id: 'trein', etaS: 900, price: 8, lines: [],
    stops: [{ kind: 'instap', name: 'Groningen Noord', x: 0, y: 0 }, { kind: 'uitstap', name: 'Warffum', x: 100, y: 0 }],
    legs: [{ kind: 'train', pts: [[0, 0], [100, 0]], length: 100, line: 'Stoptrein' }],
  });
  const begin = treinReis(plan, 0), eind = treinReis(plan, plan.playS);
  assert.equal(begin.bord, 'Groningen Noord');
  assert.equal(eind.bord, 'Warffum');
  assert.equal(eind.p, 1);
  let vorig = -1;
  for (let s = 0; s <= plan.playS; s += plan.playS / 40) { const r = treinReis(plan, s); assert.ok(r.scroll >= vorig - 1e-9, 'het landschap loopt nooit terug'); vorig = r.scroll; }
});

console.log(`voertuigen_gedrag_test: ${n}/${n}`);
