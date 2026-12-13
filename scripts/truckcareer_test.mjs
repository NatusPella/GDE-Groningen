// Vrachtwagenchauffeur (#1570): sporen, rollen, Dienstkaart, rangmomenten via de rang-haak. Pure test, nepopslag.
//   node scripts/truckcareer_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
import * as R from '../game/js/rankmoments.js';
import * as L from '../game/js/loopbaan.js';
import * as Live from '../game/js/loopbaanlive.js';
import * as T from '../game/js/truckcareer.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('spoor per rang: ritjes, regionaal, landelijk', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(T.trackOf), ['short', 'short', 'regional', 'regional', 'national', 'national']);
  assert.equal(T.trackOf(NaN), 'short');
});
t('rollen vallen samen met de titels van het vak', () => {
  const info = L.vakInfo('vracht');
  assert.equal(T.ROLES.length, L.MAX_NIVEAU);
  T.ROLES.forEach((r, i) => assert.equal(r.role, info.titels[i]));
});
t('Dienstkaart: nu en volgende, alleen voor vracht', () => {
  const g = T.truckGuide('vracht', 3);
  assert.equal(g.spoor, 'regional'); assert.equal(g.nu.rol, 'Vrachtrijder'); assert.equal(g.volgende.rol, 'Containerchauffeur');
  assert.ok(g.stappen.length >= 4);
  assert.equal(T.truckGuide('vracht', 6).volgende, null);
  assert.equal(T.truckGuide('bus', 3), null);
  assert.equal(T.truckGuide('vracht', 99).nu.rol, 'Baas van de snelweg');
});
t('wat opent per rang', () => {
  assert.deepEqual(T.opens(1).classes, ['Ritje']);
  assert.ok(T.opens(4).kinds.includes('gevaarlijke stoffen') && !T.opens(3).kinds.includes('gevaarlijke stoffen'));
  assert.ok(T.opens(6).kinds.includes('overmaats'));
  assert.equal(T.unlocked('hireDriver', 4), false); assert.equal(T.unlocked('hireDriver', 5), true); assert.equal(T.unlocked('onbekend', 6), false);
});
t('rangmomenten: een per rang 2 tot 6 geregistreerd, geldig, niet te lang', () => {
  const ms = R.rankMomentsOf('vracht');
  assert.deepEqual(ms.map((m) => m.rang), [2, 3, 4, 5, 6]);
  for (const m of ms) { assert.equal(R.momentProblem(m), ''); assert.ok(m.scene.regels.length >= 3 && m.scene.regels.length <= 5, m.id); }
});
t('geen echte merken of echte personen in de teksten', () => {
  const tekst = JSON.stringify([T.MOMENTS, T.CORE_LOOP, T.ROLES, T.introTalk('vracht')]);
  assert.ok(!/\b(Scania|Volvo|DAF|MAN|Mercedes|Shell|BP|Euro Truck|Jumbo)\b/.test(tekst));
});
t('introductie alleen voor wie hem niet zag', () => {
  assert.ok(T.introTalk('vracht').length === 2);
  assert.deepEqual(T.introTalk('vracht', { seen: true }), []);
  assert.deepEqual(T.introTalk('bus'), []);
});
t('na het Loket komt een verwijzing van Tessa en Tammo mee, zonder Loket niet', () => {
  const met = T.introTalk('vracht', { naLoket: true }), zonder = T.introTalk('vracht');
  assert.equal(met.length, zonder.length + 3); assert.match(met[0].text, /stempels/);
  assert.deepEqual(T.introTalk('vracht', { naLoket: true, seen: true }), []);
  for (const r of met) assert.ok(r.text.split(/\s+/).length <= 25);
});
console.log(`truckcareer_test: ${n} tests`);
