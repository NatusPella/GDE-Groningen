// Vrachtstaat (#1575): opslag in de save, tolerante lezer, kiezen en overnemen. Pure test.
//   node scripts/vrachtstaat_test.mjs
import assert from 'node:assert/strict';
import * as S from '../game/js/vrachtstaat.js';
import * as F from '../game/js/vrachtbedrijf.js';
import * as R from '../game/js/vrachtrijden.js';
import { makeOrder } from '../game/js/vrachtbeurs.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('een save zonder vracht-sectie geeft de beginstand', () => {
  for (const leeg of [undefined, null, 5, 'x', [], {}]) {
    const s = S.applyVrachtSave(leeg);
    assert.equal(s.fleet.trucks.length, 0); assert.equal(s.driver.tankL, R.TANK_L); assert.equal(s.chosen, null); assert.equal(s.assist, 1);
  }
});
t('rondje door JSON: wagenpark, tachograaf, tank, keuze en overname blijven', () => {
  S.resetVracht(); const v = S.vracht();
  F.buyTruck(v.fleet, 'bakwagen', 0, 0, 3); F.buyUpgrade(v.fleet, 't1', 'tank', 9999, 3);
  v.driver.fuelL = 123; v.driver.driveS = 400; R.addFine(v.driver, 80);
  const o = makeOrder(4, 'groningen', 'regional', 5); S.chooseOrder(o); S.acceptTakeover(o, 500, 1, 2); S.payOnceOnce('a:1', 40);
  const json = JSON.parse(JSON.stringify(S.getVrachtSave()));
  S.resetVracht(); assert.equal(S.vracht().fleet.trucks.length, 0);
  const s = S.applyVrachtSave(json);
  assert.equal(s.fleet.trucks.length, 1); assert.equal(s.fleet.trucks[0].up.tank, 1);
  assert.equal(s.driver.fuelL, 123); assert.equal(s.driver.driveS, 400); assert.equal(s.driver.fines, 80);
  assert.equal(s.chosen.id, o.id); assert.equal(s.overname.priceLeft, 500); assert.equal(s.overname.leg, 1); assert.equal(s.overname.from, 2);
  assert.equal(S.payOnceOnce('a:1', 40), 0, 'het grootboek is bewaard: niets dubbel');
});
t('een kapotte sectie breekt niets: per veld terugval', () => {
  const s = S.applyVrachtSave({ v: 1, fleet: 'kapot', driver: { tankL: 'x', fuelL: -5 }, chosen: { cargo: 'bestaatniet' }, overname: { order: 3 }, assist: 9, boardSeed: 'a', convoyPaid: { a: 'x', b: 5 } });
  assert.equal(s.fleet.trucks.length, 0); assert.equal(s.driver.fuelL, 0); assert.equal(s.chosen, null); assert.equal(s.overname, null); assert.equal(s.assist, 1); assert.equal(s.boardSeed, 1);
  assert.deepEqual(s.convoyPaid, { b: 5 });
});
t('kiezen en overnemen: één keer te pakken', () => {
  S.resetVracht();
  const o = makeOrder(4, 'groningen', 'short', 3);
  assert.equal(S.chooseOrder({ nonsens: 1 }), null);
  S.chooseOrder(o); assert.equal(S.takeChosen().id, o.id); assert.equal(S.takeChosen(), null);
  S.acceptTakeover(o, 1e9, 99, 99); const tk = S.takeTakeover();
  assert.equal(tk.priceLeft, o.price); assert.equal(tk.leg, 9); assert.equal(S.takeTakeover(), null);
});
t('bord per rang uit de staat en opnieuw schudden', () => {
  S.resetVracht();
  const a = S.boardFor(3, 'groningen').map((o) => o.id);
  assert.deepEqual(S.boardFor(3, 'groningen').map((o) => o.id), a);
  S.rerollBoard(); assert.notDeepEqual(S.boardFor(3, 'groningen').map((o) => o.id), a);
});
t('de save is klein', () => { S.resetVracht(); assert.ok(JSON.stringify(S.getVrachtSave()).length < 2000); });
console.log(`vrachtstaat_test: ${n} tests`);
