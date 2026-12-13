// De hoofdwoning als thuis in homebase (#1409, golf 10, stap 4): register, pin, opruimen bij een vervallen huur.   node scripts/woonthuis_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { homes, homeOf, resetHomes, activeHome, readHomeState, DEFAULT_HOME } from '../game/js/homebase.js';
import { hoofdwoning, syncWoonThuis, woonThuisState, woningThuisId, isWoningThuis } from '../game/js/woonthuis.js';
import { huur, koop, zegOp, readMarkt, tikHuur } from '../game/js/woningmarkt.js';

let n = 0;
const t = (naam, f) => { resetHomes(); f(); n++; console.log('ok', naam); };
const h1 = { id: 11, modus: 'huur', huurPerDag: 40, prijs: 26000, x: 105, y: 55 };
const k1 = { id: 12, modus: 'koop', huurPerDag: 20, prijs: 9000, x: 300, y: 55 };

t('zonder contract geen hoofdwoning en geen woning-thuis', () => {
  assert.equal(hoofdwoning(null), null); assert.equal(syncWoonThuis(null), null);
  assert.equal(homes().filter((x) => isWoningThuis(x.id)).length, 0);
});
t('de eerste huur wordt de hoofdwoning en een thuis van soort pand met de plek van het contract', () => {
  const a = huur(null, h1, 500, 2);
  const id = syncWoonThuis(a.state);
  assert.equal(id, woningThuisId('11'));
  const h = homeOf(id);
  assert.equal(h.kind, 'pand'); assert.equal(h.sleeps, true); assert.deepEqual(h.anchor, { x: 105, y: 55 }); assert.equal(h.fromStep, null);
});
t('verhuizen naar een gekochte woning vervangt het thuis: er is er altijd hoogstens een', () => {
  const a = huur(null, h1, 50000, 1);
  const b = koop(a.state, k1, a.money, 2);
  syncWoonThuis(b.state);
  assert.equal(homes().filter((x) => isWoningThuis(x.id)).length, 1);
  const c = { ...b.state, woon: '12' };
  syncWoonThuis(c);
  assert.equal(homes().filter((x) => isWoningThuis(x.id)).map((x) => x.id)[0], woningThuisId('12'));
  assert.equal(homeOf(woningThuisId('11')), null);
});
t('woonThuisState pint de hoofdwoning en laat het verhaal weer kiezen als de huur vervalt', () => {
  const a = huur(null, h1, 100, 0);                 // 60 over
  let hs = woonThuisState(undefined, a.state, 'M00');
  assert.equal(hs.pinned, true); assert.equal(activeHome(hs, 'M00').id, woningThuisId('11'));
  const verv = tikHuur(a.state, a.money, 5);
  assert.deepEqual(verv.vervallen, ['11']);
  hs = woonThuisState(hs, verv.state, 'M00');
  assert.equal(hs.pinned, false); assert.equal(activeHome(hs, 'M00').id, DEFAULT_HOME);
});
t('opzeggen van de enige huur zet het thuis terug op het verhaalthuis', () => {
  const a = huur(null, h1, 500, 0);
  let hs = woonThuisState(undefined, a.state, 'M00');
  hs = woonThuisState(hs, zegOp(a.state, '11').state, 'M00');
  assert.equal(activeHome(hs, 'M00').id, DEFAULT_HOME); assert.deepEqual(hs.unlocked.filter(isWoningThuis), []);
});
t('een kapotte of ontbrekende stand leest als het eerste huis en een woning in een oude save zonder plek krijgt een thuis zonder anker', () => {
  const oud = readMarkt({ huur: { 99: { sinds: 0, perDag: 10 } }, woon: '99' });
  const id = syncWoonThuis(oud);
  assert.equal(homeOf(id).anchor, null);
  assert.equal(readHomeState('rommel').active, DEFAULT_HOME);
});
t('bronscan: het woningbord houdt het thuis gelijk na elke knop en elke huurtik', () => {
  const ui = fs.readFileSync(new URL('../game/js/bezitui.js', import.meta.url), 'utf8');
  const live = fs.readFileSync(new URL('../game/js/bezitlive.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('syncWoonThuis(')); assert.ok(live.includes('syncWoonThuis('));
});
console.log(`${n} tests`);
