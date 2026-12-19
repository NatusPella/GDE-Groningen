// #1606 punt 37: de pauze volgt uit houders (loadlogic.js houdPauze, pauzeVanHouders) en wie uit een stoel gaat laat v.driver los (holds.js zetUitStoel).
//   node scripts/pauze_afleiding_test.mjs
import assert from 'node:assert/strict';
import { houdPauze, pauzeVanHouders, setLoadHold } from '../game/js/loadlogic.js';
import { zetUitStoel } from '../game/js/holds.js';
let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };

t('twee schermen die elkaar overlappen wissen elkaars pauze niet', () => {
  const w = { uiPaused: false };
  houdPauze(w, 'laadscherm', true);
  houdPauze(w, 'afspeelvooruit', true);
  assert.equal(w.uiPaused, true);
  houdPauze(w, 'laadscherm', false);
  assert.equal(w.uiPaused, true, 'het tweede scherm houdt nog');
  houdPauze(w, 'afspeelvooruit', false);
  assert.equal(w.uiPaused, false);
});
t('een filmpauze en een houder gelden naast elkaar', () => {
  const w = { cinematicPause: true };
  assert.equal(pauzeVanHouders(w), true);
  houdPauze(w, 'x', true);
  w.cinematicPause = false;
  assert.equal(pauzeVanHouders(w), true);
  houdPauze(w, 'x', false);
  assert.equal(w.uiPaused, false);
});
t('een verlopen vorige stand komt nooit meer terug', () => {
  const w = { uiPaused: true };            // een andere schrijver liet dit staan
  houdPauze(w, 'ringcheck-lap', true);
  houdPauze(w, 'ringcheck-lap', false);
  assert.equal(w.uiPaused, false);
});
t('uiHard (een filmpje voor iedereen) houdt vast', () => {
  const w = { uiHard: true };
  assert.equal(houdPauze(w, 'a', false), true);
});
t('zonder wereld geen fout', () => { assert.equal(pauzeVanHouders(null), false); setLoadHold(null, 'a', true); });
t('zetUitStoel maakt stoel en bestuurder samen leeg', () => {
  const v = { driver: 'player', passengers: [] };
  const p = { inVehicle: v };
  assert.equal(zetUitStoel({}, p), v);
  assert.equal(p.inVehicle, null);
  assert.equal(v.driver, null);
});
t('zetUitStoel haalt een passagier en de metgezel uit het voertuig', () => {
  const c = { };
  const v = { driver: 'ai', passenger: c, passengers: [c] };
  c.inVehicle = v;
  zetUitStoel({}, c);
  assert.equal(v.driver, 'ai');
  assert.equal(v.passenger, null);
  assert.equal(v.passengers.length, 0);
});
t('zetUitStoel zonder voertuig of lichaam is veilig', () => {
  assert.equal(zetUitStoel({}, { inVehicle: null }), null);
  assert.equal(zetUitStoel({}, null), null);
});
console.log(`pauze_afleiding: alle ${n} checks groen`);
