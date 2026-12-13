// Samen spelen met de vrachtwagen (#1576): konvooi met bonus, oplegger overdragen, niets dubbel en niets host-only. Pure gasttest met twee spelers.
//   node scripts/coop/vrachtkonvooi_test.mjs
import assert from 'node:assert/strict';
import * as K from '../../game/js/vrachtkonvooi.js';
import { makeOrder } from '../../game/js/vrachtbeurs.js';

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };
const rijdt = (cv, s, a, b) => { for (let i = 0; i < s; i++) K.tick(cv, { 0: { x: i * 15, y: 0, speed: 15, ...a }, 1: { x: i * 15, y: 20, speed: 15, ...b } }, 1); };

t('konvooi: samen rijden geeft beiden een bonus op hun eigen prijs', () => {
  const cv = K.newConvoy('c1', 0); assert.equal(K.join(cv, 1, 'x').ok, true);
  rijdt(cv, 100, {}, {});
  const b0 = K.bonus(cv, 0, 1000), b1 = K.bonus(cv, 1, 500);
  assert.equal(b0, 120); assert.equal(b1, 60);
  assert.equal(K.bonus(cv, 7, 1000), 0, 'een buitenstaander krijgt niets');
});
t('konvooi: ver uit elkaar of ander tempo telt niet, stilstaan ook niet', () => {
  const cv = K.newConvoy('c2', 0); K.join(cv, 1);
  rijdt(cv, 100, {}, { y: 900 }); assert.equal(K.bonus(cv, 0, 1000), 0);
  const cv2 = K.newConvoy('c3', 0); K.join(cv2, 1);
  rijdt(cv2, 100, {}, { speed: 0 }); assert.equal(K.bonus(cv2, 0, 1000), 0);
  const cv3 = K.newConvoy('c4', 0); K.join(cv3, 1);
  rijdt(cv3, 100, {}, { speed: 3 }); assert.equal(K.bonus(cv3, 0, 1000), 0);
});
t('konvooi: vol, dubbel aanmelden en na vertrek sluiten', () => {
  const cv = K.newConvoy('c5', 0);
  assert.equal(K.join(cv, 0).ok, false);
  for (let s = 1; s < K.MAX_MEMBERS; s++) assert.equal(K.join(cv, s).ok, true);
  assert.equal(K.join(cv, 9).ok, false);
  const cv2 = K.newConvoy('c6', 0); K.tick(cv2, { 0: { x: 0, y: 0, speed: 15 } }, 10);
  assert.equal(K.join(cv2, 1).ok, false); assert.match(K.join(cv2, 1).reason, /gesloten/);
});
t('niets host-only: valt de leider weg, dan leidt de volgende; wie ook weggaat, het konvooi blijft', () => {
  const cv = K.newConvoy('c7', 0); K.join(cv, 1); K.join(cv, 2);
  assert.equal(K.leadOf(cv), 0);
  assert.equal(K.leave(cv, 0), 1);
  assert.equal(K.leave(cv, 1), 2);
  assert.equal(K.leave(cv, 2), null);
});
t('oplegger overdragen: alleen stilstaand en dichtbij; de beloning is verdeeld en nooit meer dan de prijs', () => {
  const o = makeOrder(5, 'groningen', 'regional', 5);
  const job = { order: o, doneFrac: 0.4, leg: 0 };
  assert.equal(K.canHandOver(job, { x: 0, y: 0, speed: 8 }, { x: 5, y: 0 }).ok, false);
  assert.equal(K.canHandOver(job, { x: 0, y: 0, speed: 0 }, { x: 100, y: 0 }).ok, false);
  assert.equal(K.canHandOver(null, { x: 0, y: 0, speed: 0 }, { x: 5, y: 0 }).ok, false);
  assert.equal(K.canHandOver(job, { x: 0, y: 0, speed: 0 }, { x: 5, y: 0 }).ok, true);
  const h = K.handOver(job, 0, 1);
  assert.equal(h.giver.slot, 0); assert.equal(h.receiver.slot, 1); assert.equal(h.receiver.job.leg, 1);
  assert.equal(h.giver.share, Math.round(o.price * 0.4 * 0.5));
  const total = h.giver.share + K.deliverShare(h.receiver.job);
  assert.equal(total, o.price);
  // een tweede overdracht (leg 1 naar 2) verdeelt wat er nog van de prijs is
  const h2 = K.handOver({ ...h.receiver.job, doneFrac: 0.5 }, 1, 0);
  assert.equal(h.giver.share + h2.giver.share + K.deliverShare(h2.receiver.job), o.price);
});
t('te vaak overdragen kan niet', () => {
  const o = makeOrder(5, 'groningen', 'short', 1);
  assert.equal(K.canHandOver({ order: o, leg: 4 }, { x: 0, y: 0, speed: 0 }, { x: 1, y: 0 }).ok, false);
});
t('grootboek: een betaling telt één keer, ook als het bericht twee keer komt', () => {
  const l = K.newLedger();
  assert.equal(K.payOnce(l, 'a:0', 100), 100); assert.equal(K.payOnce(l, 'a:0', 100), 0);
  assert.equal(K.payOnce(l, 'a:1', 50), 50);
  assert.equal(K.payOnce(l, 5, 5), 0); assert.equal(K.payOnce(null, 'x', 5), 0);
});
t('berichten: gevalideerd bij aankomst, rommel genegeerd', () => {
  const cv = K.newConvoy('c8', 0);
  assert.deepEqual(K.readMsg(K.msgJoin(cv, 1)), { f: 'join', id: 'c8', s: 1 });
  assert.deepEqual(K.readMsg(K.msgHand('o1', 0, 1, 2)), { f: 'hand', o: 'o1', a: 0, b: 1, l: 2 });
  for (const bad of [null, {}, { k: 'vk', f: 'join', id: 5, s: 1 }, { k: 'vk', f: 'hand', o: 'x', a: 1, b: 1 }, { k: 'vk', f: 'join', id: 'a', s: 99 }, { k: 'vk', f: 'nope' }]) assert.equal(K.readMsg(bad), null);
});
t('voortgang per speler: elke speler houdt zijn eigen bestelling, bonus is niet gedeeld', () => {
  const cv = K.newConvoy('c9', 0); K.join(cv, 1);
  rijdt(cv, 60, {}, {});
  const a = K.bonus(cv, 0, 800), b = K.bonus(cv, 1, 800);
  assert.equal(a, b); assert.ok(a > 0);
  assert.notEqual(cv.members[0], cv.members[1]);
});
console.log(`vrachtkonvooi_test (coop): ${n} tests`);
