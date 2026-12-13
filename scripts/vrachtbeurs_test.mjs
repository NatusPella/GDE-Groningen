// Vrachtbeurs (#1571): het bord per rang, deterministisch per seed, de uitslag en de plaatsen. Pure test.
//   node scripts/vrachtbeurs_test.mjs
import assert from 'node:assert/strict';
import * as B from '../game/js/vrachtbeurs.js';
import * as P from '../game/js/vrachtplaatsen.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('plaatsen: unieke id\'s, drie provincies, afstand klopt grofweg', () => {
  assert.equal(new Set(P.PLACE_IDS).size, P.PLACES.length);
  assert.deepEqual([...new Set(P.PLACES.map((p) => p.prov))].sort(), ['dr', 'fr', 'gr']);
  const km = P.roadKm('groningen', 'assen');
  assert.ok(km > 25 && km < 40, `Groningen-Assen ${km}`);
  assert.ok(P.roadKm('groningen', 'leeuwarden') > 45);
  assert.equal(P.roadKm('groningen', 'groningen'), 0);
});
t('truckstops: elke stop staat op een bestaande plaats, dichtstbijzijnde klopt', () => {
  for (const s of P.TRUCK_STOPS) assert.ok(P.placeById(s.at), s.id);
  assert.equal(P.nearestStop('emmen').stop.id, 'oerwoud');
  assert.equal(P.nearestStop(null), null);
});
t('klassen per rang', () => {
  assert.deepEqual(B.classesAt(1), ['short']);
  assert.deepEqual(B.classesAt(4), ['short', 'regional']);
  assert.deepEqual(B.classesAt(6), ['short', 'regional', 'national']);
  assert.deepEqual(B.classesAt(NaN), ['short']);
});
t('bord: deterministisch, vol, gesorteerd, ids uniek', () => {
  const a = B.makeBoard(42, 5, 'groningen'), b = B.makeBoard(42, 5, 'groningen');
  assert.deepEqual(a, b);
  assert.equal(a.length, B.BOARD_SIZE);
  assert.equal(new Set(a.map((o) => o.id)).size, a.length);
  for (let i = 1; i < a.length; i++) assert.ok(a[i - 1].km <= a[i].km);
  assert.notDeepEqual(a.map((o) => o.id), B.makeBoard(43, 5, 'groningen').map((o) => o.id));
});
t('bord per rang: rang 1 alleen ritjes zonder speciale lading, rang 6 heeft alles', () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (const o of B.makeBoard(seed, 1, 'groningen')) {
      assert.equal(o.cls, 'short'); assert.ok(o.km <= 14 && o.km >= 2);
      assert.ok(!['dangerous', 'oversize'].includes(o.kind));
      assert.equal(B.eligibility(o, 1).ok, true);
    }
  }
  const kinds = new Set(), klassen = new Set();
  for (let seed = 1; seed <= 80; seed++) for (const o of B.makeBoard(seed, 6, 'groningen')) { kinds.add(o.kind); klassen.add(o.cls); assert.ok(o.tons <= B.MAX_PAYLOAD_T); }
  assert.ok(kinds.has('dangerous') && kinds.has('oversize') && kinds.has('cold'));
  assert.deepEqual([...klassen].sort(), ['national', 'regional', 'short']);
});
t('vanuit elke plaats levert een rang-6-bord orders of is leeg zonder te falen', () => {
  for (const p of P.PLACES) { const b = B.makeBoard(7, 6, p.id); assert.ok(Array.isArray(b)); for (const o of b) assert.notEqual(o.from, o.to); }
  assert.deepEqual(B.makeBoard(7, 6, 'bestaatniet'), []);
});
t('toegang: gevaarlijke stoffen pas vanaf rang 4, landelijk vanaf 5', () => {
  const verf = B.makeOrder(1, 'groningen', 'short', 6); // kan alles trekken
  const gev = { ...B.readOrder({ ...verf, cargo: 'verf', from: 'groningen', to: 'haren', cls: 'short', km: 5, tons: 10 }) };
  assert.equal(B.eligibility(gev, 3).ok, false);
  assert.match(B.eligibility(gev, 3).reason, /gevaarlijke-stoffenbewijs/);
  assert.equal(B.eligibility(gev, 4).ok, true);
  const nat = B.readOrder({ cargo: 'cement', from: 'groningen', to: 'leeuwarden', cls: 'national', tons: 10 });
  assert.equal(B.eligibility(nat, 4).ok, false);
  assert.equal(B.eligibility(nat, 5).ok, true);
  assert.equal(B.eligibility(null, 5).ok, false);
});
t('prijs: zwaarder en speciaal betaalt meer, langer betaalt meer', () => {
  assert.ok(B.priceFor(10, 20, 'normal', 'short') > B.priceFor(10, 5, 'normal', 'short'));
  assert.ok(B.priceFor(10, 10, 'dangerous', 'short') > B.priceFor(10, 10, 'normal', 'short'));
  assert.ok(B.priceFor(60, 10, 'normal', 'national') > B.priceFor(10, 10, 'normal', 'short'));
  assert.equal(B.priceFor(NaN, NaN, 'x', 'y') >= 0, true);
});
t('deadline: groeit met afstand en is nooit onzin', () => {
  assert.ok(B.deadlineFor(40, 'regional') > B.deadlineFor(10, 'regional'));
  assert.ok(Number.isFinite(B.deadlineFor(NaN, 'x', NaN, NaN)));
});
t('uitslag: op tijd, te laat, schade, bonus, boetes', () => {
  const o = B.makeOrder(3, 'groningen', 'regional', 6);
  const vol = B.settle(o, { timeS: o.deadlineS, damagePct: 0 });
  assert.equal(vol.pay, o.price); assert.equal(vol.lateCut, 0);
  const vroeg = B.settle(o, { timeS: Math.round(o.deadlineS * 0.7), damagePct: 0 });
  assert.ok(vroeg.bonus > 0 && vroeg.pay > o.price);
  const laat = B.settle(o, { timeS: o.deadlineS + 150 });
  assert.equal(laat.late, 3); assert.ok(laat.lateCut > 0 && laat.pay < o.price);
  assert.equal(B.settle(o, { timeS: o.deadlineS + 99999 }).pay, o.price - Math.round(o.price * B.LATE_PENALTY_MAX), 'de korting is begrensd');
  const schade = B.settle(o, { timeS: o.deadlineS, damagePct: 100 });
  assert.ok(schade.pay > 0 && schade.pay < o.price);
  const boete = B.settle(o, { timeS: o.deadlineS, fines: 1e9 });
  assert.equal(boete.net, 0);
  assert.deepEqual(B.settle(null).pay, 0);
});
t('readOrder: rommel wordt begrensd of geweigerd', () => {
  assert.equal(B.readOrder({ cargo: 'bestaatniet', from: 'groningen', to: 'assen' }), null);
  assert.equal(B.readOrder({ cargo: 'kaas', from: 'groningen', to: 'groningen' }), null);
  const o = B.readOrder({ cargo: 'kaas', from: 'groningen', to: 'assen', tons: 1e9, price: -5, km: NaN, deadlineS: 'x' });
  assert.equal(o.tons, B.MAX_PAYLOAD_T); assert.equal(o.price, 0); assert.ok(o.km > 20); assert.equal(o.deadlineS, 30);
});
t('orderLine: Nederlands en met bedrag', () => {
  const l = B.orderLine(B.makeOrder(9, 'groningen', 'short', 4));
  assert.match(l, /naar .*€\d+/);
});
console.log(`vrachtbeurs_test: ${n} tests`);
