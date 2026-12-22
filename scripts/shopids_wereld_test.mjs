// De plaatsing van winkels op de echte kaart (#1184): elke winkel heeft een stabiel id uit de plek (sid) naast het oude type-index (id), de ids zijn uniek,
// legacyId == id (er verandert niets voor wat ernaar verwijst) en de sids hangen niet van de plaatsingsvolgorde af. Zonder game/world sluit de test af met SKIP
// (draait in Actions waar de wereld gebouwd is).
//   node scripts/shopids_wereld_test.mjs
import assert from 'node:assert/strict';
import { laadShopWereld } from './lib/shopworld.mjs';
import { heeftWereld } from './lib/stadtegels.mjs';
import { assignShopIds, resolveShopId, migrationTable } from '../game/js/shopids.js';

if (!heeftWereld()) { console.log('SKIP shopids_wereld_test.mjs: geen game/world'); process.exit(0); }
const W = await laadShopWereld();
if (!W) { console.log('SKIP shopids_wereld_test.mjs: geen provinciewereld'); process.exit(0); }
const shops = W.S.getShopsForRender();

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
console.log(`${shops.length} winkels op de kaart`);

t('elke winkel heeft een unieke sid en een een id uit de positie', () => {
  assert.ok(shops.length > 50);
  assert.equal(new Set(shops.map((s) => s.sid)).size, shops.length, 'sids zijn uniek');
  assert.equal(new Set(shops.map((s) => s.id)).size, shops.length, 'ids zijn uniek');
  for (const s of shops) assert.match(s.id, /^[a-z]+-s-?[0-9a-z]+_-?[0-9a-z]+(\.\d+)?$/, s.id);
});
t('de sid hangt aan de plek: omgekeerde volgorde geeft dezelfde sid per winkel', () => {
  const kopie = shops.map((s) => ({ type: s.type, x: s.x, y: s.y }));
  const omgekeerd = assignShopIds(kopie.slice().reverse());
  const sidOp = new Map(omgekeerd.map((s) => [`${s.type}|${Math.round(s.x)}|${Math.round(s.y)}`, s.sid]));
  let verschil = 0;
  for (const s of shops) if (sidOp.get(`${s.type}|${Math.round(s.x)}|${Math.round(s.y)}`) !== s.sid) verschil++;
  // alleen twee winkels van een type op één hele meter mogen van teller wisselen
  assert.ok(verschil <= 2, `${verschil} winkels met een andere sid`);
});
t('de vertaaltabel en resolve kennen oud en nieuw', () => {
  const tab = migrationTable(shops);
  assert.equal(Object.keys(tab).length, shops.length);
  for (const s of shops.slice(0, 200)) { assert.equal(resolveShopId(shops, s.id), s); assert.equal(resolveShopId(shops, s.sid), s); }
});

console.log(`shopids_wereld_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
