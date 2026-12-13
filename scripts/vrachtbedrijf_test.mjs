// Vrachtbedrijf (#1575): truck kopen, onderdelen, slijtage en garage, chauffeurs inhuren en hun ritten. Pure test.
//   node scripts/vrachtbedrijf_test.mjs
import assert from 'node:assert/strict';
import * as F from '../game/js/vrachtbedrijf.js';
import { makeOrder, readOrder } from '../game/js/vrachtbeurs.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };
const order = () => readOrder({ id: 'x1', cargo: 'verf', from: 'groningen', to: 'assen', cls: 'regional', tons: 10, km: 33, loadS: 14, unloadS: 10, deadlineS: 2800, price: 2500 });

t('truck kopen: rang, geld, plek en model', () => {
  const f = F.newFleet();
  assert.equal(F.buyTruck(f, 'bakwagen', 2600, 5000, 2).ok, false);
  assert.equal(F.buyTruck(f, 'bakwagen', 2600, 100, 3).ok, false);
  assert.equal(F.buyTruck(f, 'fiets', 10, 5000, 6).ok, false);
  const r = F.buyTruck(f, 'bakwagen', 2600, 5000, 3);
  assert.equal(r.ok, true); assert.equal(f.trucks.length, 1); assert.equal(f.spent, 2600);
  for (let i = 0; i < 10; i++) F.buyTruck(f, 'sjouwer', 1, 99999, 6);
  assert.equal(f.trucks.length, F.MAX_TRUCKS);
});
t('onderdelen: trap voor trap, rang en geld, nooit voorbij trap 3', () => {
  const f = F.newFleet(); const { id } = F.buyTruck(f, 'bakwagen', 0, 0, 3);
  assert.equal(F.buyUpgrade(f, id, 'engine', 99999, 3).ok, true);
  assert.equal(F.buyUpgrade(f, id, 'engine', 99999, 3).ok, false, 'trap 2 vraagt rang 4');
  assert.equal(F.buyUpgrade(f, id, 'engine', 99999, 4).ok, true);
  assert.equal(F.buyUpgrade(f, id, 'engine', 10, 6).ok, false);
  assert.equal(F.buyUpgrade(f, id, 'engine', 99999, 6).ok, true);
  assert.match(F.buyUpgrade(f, id, 'engine', 99999, 6).reason, /al het zwaarste/);
  assert.equal(F.buyUpgrade(f, 'nope', 'engine', 1, 6).ok, false);
});
t('prestaties: onderdelen verbeteren, slijtage verslechtert, tank en rust', () => {
  const f = F.newFleet(); const { id } = F.buyTruck(f, 'bakwagen', 0, 0, 3);
  const base = F.truckStats(f.trucks[0]);
  for (const u of F.UPGRADE_IDS) { F.buyUpgrade(f, id, u, 99999, 5); }
  const up = F.truckStats(f.trucks[0]);
  assert.ok(up.handling.accel > base.handling.accel && up.tankL === 500 && up.restFactor < 1);
  F.addKm(f.trucks[0], 1000);
  assert.ok(F.truckStats(f.trucks[0]).handling.accel < up.handling.accel);
  assert.equal(F.truckStats(null).tankL, 400);
});
t('slijtage, garage en pech', () => {
  const f = F.newFleet(); const { id } = F.buyTruck(f, 'bakwagen', 0, 0, 3); const tk = f.trucks[0];
  F.addKm(tk, 400);
  assert.equal(tk.wear, 32); assert.equal(F.breakdownChance(tk), 0);
  F.addKm(tk, 1e6); assert.equal(tk.wear, 100); assert.equal(F.breakdownChance(tk), 0.5);
  assert.equal(F.service(f, id, 5).ok, false);
  const s = F.service(f, id, 1000); assert.ok(s.ok && s.cost === 300); assert.equal(tk.wear, 0);
});
t('chauffeurs: kandidaten deterministisch, inhuren vanaf rang 5, ontslag niet tijdens een rit', () => {
  assert.deepEqual(F.candidates(4), F.candidates(4));
  assert.notDeepEqual(F.candidates(4).map((c) => c.id), F.candidates(5).map((c) => c.id));
  const c = F.candidates(4)[0], f = F.newFleet();
  assert.equal(F.hireDriver(f, c, 4).ok, false);
  assert.equal(F.hireDriver(f, c, 5).ok, true);
  assert.equal(F.hireDriver(f, c, 5).ok, false, 'niet dubbel');
  assert.equal(F.fireDriver(f, c.id), true);
  assert.equal(F.fireDriver(f, c.id), false);
});
t('ritten van een ingehuurde chauffeur: vaste uitkomst, bezet, betaling na afloop', () => {
  const f = F.newFleet(); const { id } = F.buyTruck(f, 'bakwagen', 0, 0, 3);
  const c = F.candidates(9)[0]; F.hireDriver(f, c, 5);
  const o = order();
  assert.equal(F.dispatch(f, c.id, id, o, 100, 2).ok, false, 'te zwaar voor rang');
  const r = F.dispatch(f, c.id, id, o, 100, 5);
  assert.ok(r.ok && r.endS > 100);
  assert.equal(F.dispatch(f, c.id, id, o, 100, 5).ok, false, 'chauffeur is bezet');
  assert.equal(F.fireDriver(f, c.id), false);
  assert.equal(F.collect(f, 101).lines.length, 0);
  const g = F.collect(f, r.endS + 1);
  assert.equal(g.lines.length, 1); assert.ok(g.total > 0 && g.total < o.price * 1.2);
  assert.equal(g.lines[0].net, g.lines[0].pay - g.lines[0].wage);
  assert.equal(f.jobs.length, 0); assert.equal(f.earned, g.total);
  // dezelfde opdracht en chauffeur geven dezelfde uitkomst
  const f2 = F.newFleet(); const t2 = F.buyTruck(f2, 'bakwagen', 0, 0, 3); F.hireDriver(f2, c, 5);
  assert.equal(F.dispatch(f2, c.id, t2.id, o, 100, 5).endS, r.endS);
});
t('een goede chauffeur levert vaker schadevrij af dan een slechte', () => {
  let goed = 0, slecht = 0;
  for (let s = 0; s < 120; s++) {
    for (const [skill, k] of [[1, 'g'], [0.35, 's']]) {
      const f = F.newFleet(); const tr = F.buyTruck(f, 'bakwagen', 0, 0, 3);
      F.hireDriver(f, { id: `x${s}${k}`, name: 'Test', skill, cut: 0.3 }, 5);
      F.dispatch(f, `x${s}${k}`, tr.id, makeOrder(s + 1, 'groningen', 'short', 5), 0, 5);
      if (f.jobs[0].damagePct === 0) (k === 'g' ? goed++ : slecht++);
    }
  }
  assert.ok(goed > slecht + 20, `${goed} v ${slecht}`);
});
t('readFleet: rommel wordt begrensd of weggelaten', () => {
  const f = F.readFleet({ trucks: [{ id: 'a', model: 'bakwagen', up: { engine: 9 }, wear: 1e9 }, { model: 'raket' }, null], drivers: [{ id: 'q', name: 'Q', skill: 99 }, { id: 5 }], jobs: [{ order: 'x' }], earned: -3 });
  assert.equal(f.trucks.length, 1); assert.equal(f.trucks[0].up.engine, 3); assert.equal(f.trucks[0].wear, 100);
  assert.equal(f.drivers.length, 1); assert.equal(f.drivers[0].skill, 1);
  assert.equal(f.jobs.length, 0); assert.equal(f.earned, 0);
  assert.deepEqual(F.readFleet(null), F.newFleet());
});
console.log(`vrachtbedrijf_test: ${n} tests`);
