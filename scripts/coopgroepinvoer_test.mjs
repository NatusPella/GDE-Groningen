// Samen spelen (#1560): de toetsen van een gast in zijn eigen opdracht (missions.js, coopGroepToets). Een E die de opdracht dit beeld niet las,
// bleef in de rij staan en vuurde later bij het volgende doel (een filmpje of een gesprek bij het afstappen van een fiets). Nu is de rij
// per beeld: wat de opdracht niet las, gaat terug naar de gast (voertuig in- of uitstappen).
import assert from 'node:assert/strict';
import { maakGroepInvoer } from '../game/js/groepinvoer.js';

let n = 0;
const t = (naam, f) => { f(); n++; };
t('een E die de opdracht leest, is op en laat geen rest achter', () => {
  const inv = maakGroepInvoer();
  inv.push('e');
  assert.equal(inv.wasPressed('e'), true);
  assert.equal(inv.wasPressed('e'), false);
  assert.deepEqual(inv.neemRest(), []);
});
t('een E die niemand las, komt als rest terug en blijft niet staan voor het volgende beeld', () => {
  const inv = maakGroepInvoer();
  inv.push('e'); inv.push('2');
  assert.deepEqual(inv.neemRest().sort(), ['2', 'e']);
  assert.equal(inv.wasPressed('e'), false, 'het volgende beeld ziet geen oude E');
  assert.deepEqual(inv.neemRest(), []);
});
t('consume haalt een toets weg zonder rest', () => {
  const inv = maakGroepInvoer();
  inv.push('e'); inv.consume('e');
  assert.deepEqual(inv.neemRest(), []);
});
console.log(`coopgroepinvoer_test: ${n} stappen ok`);
