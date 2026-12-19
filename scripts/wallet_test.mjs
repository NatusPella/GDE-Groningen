// De schrijfpoort van world.money (#1653): redencodes, kasboeklabel, een gast boekt zijn verdiensten voor de eigen save, boetes nooit onder nul.
import assert from 'node:assert/strict';
import * as W from '../game/js/wallet.js';
import * as F from '../game/js/finance.js';
import { betaal, ontvang } from '../game/js/economy.js';

let ok = 0;
const t = (naam, f) => { W._resetWalletForTests(); f(); ok++; console.log('  ok ' + naam); };
const gast = (slot = 2) => ({ money: 100, coopNet: { role: 'client', session: { slot } } });

t('verdienen: hele euro, label in het kasboek, alleen een gast boekt in world.coopVerdiend', () => {
  const l = F.createLedger();
  const solo = { money: 100 };
  F.syncLedger(l, solo.money, 10, 0);
  assert.equal(W.earnMoney(solo, 12.4, 'driving'), 12);
  F.syncLedger(l, solo.money, 10, 0);
  assert.equal(solo.money, 112); assert.equal(solo.coopVerdiend, undefined);
  assert.equal(l.total.in.Rijden, 12);
  const g = gast();
  W.earnMoney(g, 30, 'freight');
  assert.equal(g.money, 130); assert.equal(g.coopVerdiend, 30);
  W.earnMoney(g, 5, 'pvp', { guestSave: false });
  assert.equal(g.coopVerdiend, 30);
  const host = { money: 0, coopNet: { role: 'host' } };
  W.earnMoney(host, 7, 'farm', { guestSave: true });
  assert.equal(host.coopVerdiend, 7, 'guestSave: true boekt altijd (zoals boerOpenZelf)');
});
t('niets bij nul, negatief of geen getal', () => {
  const w = { money: 10 };
  assert.equal(W.earnMoney(w, -5, 'other'), 0); assert.equal(W.earnMoney(w, NaN, 'other'), 0); assert.equal(W.earnMoney(null, 5, 'other'), 0);
  assert.equal(w.money, 10);
});
t('betalen alleen als het saldo het dekt; een boete pakt wat er is en nooit onder nul', () => {
  const w = { money: 50 };
  assert.equal(W.spendMoney(w, 60, 'other'), false); assert.equal(w.money, 50);
  assert.equal(W.spendMoney(w, 20, 'other'), true); assert.equal(w.money, 30);
  assert.equal(W.chargeMoney(w, 45, 'fine'), 30); assert.equal(w.money, 0);
});
t('een saldo dat geen getal meer is valt terug op het laatste goede (zoals main.js elk beeld)', () => {
  const w = { money: NaN, _goodMoney: 80 };
  W.earnMoney(w, 20, 'other');
  assert.equal(w.money, 100);
});
t('het logboek per speler: de plek van de eigen speler, bedrag en reden', () => {
  W.earnMoney(gast(3), 10, 'reward');
  W.chargeMoney({ money: 5 }, 9, 'hospital');
  assert.deepEqual(W.moneyBookings(3).map((e) => [e.slot, e.reason, e.amount]), [[3, 'reward', 10]]);
  assert.deepEqual(W.moneyBookings(0).map((e) => [e.reason, e.amount]), [['hospital', -5]]);
});
t('setMoney: een nieuw saldo zonder kasboek of gastboeking', () => {
  const g = gast();
  assert.equal(W.setMoney(g, 250.9), 250);
  assert.equal(g.money, 250); assert.equal(g.coopVerdiend, undefined);
});
t('economy.js betaal en ontvang lopen via de poort en houden hun gedrag', () => {
  const g = gast();
  assert.equal(betaal(g, 40), true); assert.equal(g.money, 60);
  assert.equal(ontvang(g, 15), 15); assert.equal(g.money, 75);
  assert.equal(g.coopVerdiend, undefined, 'ontvang boekte nooit voor de gastsave');
});
t('elke redencode heeft een kasboekcategorie of null', () => {
  for (const [k, v] of Object.entries(W.MONEY_REASONS)) assert.ok(v === null || typeof v === 'string', k);
});
console.log(`wallet_test: ${ok}/${ok} ok`);
