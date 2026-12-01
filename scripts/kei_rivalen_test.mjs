// De rivalen van de Kei-race (M05) rijden niet sneller dan de fiets van de speler plus een marge (3-12, ux-b): de goedkoopste fietsen konden het podium
// niet halen. Pure regel uit racers.js plus de echte winkelmodellen.
//   node scripts/kei_rivalen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const R = await import('../game/js/racers.js');
const { VEHICLE_STOCK } = await import('../game/js/shopdata.js');
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };
const RIVAL_TOPS = [6.85, 6.75, 6.6, 6.4];
t('een Stadsfiets (7,0) of sneller houdt de oude rivalen', () => { for (const top of RIVAL_TOPS) assert.equal(R.rivalBikeTop(top, 7.0), top); });
t('een Omafiets (6,2): geen rivaal sneller dan 6,55, en de langzaamste blijft zoals hij was', () => {
  const m = VEHICLE_STOCK.omafiets.model.maxSpeed;
  for (const top of RIVAL_TOPS) assert.ok(R.rivalBikeTop(top, m) <= m + R.RIVAL_BIKE_MARGIN + 1e-9);
  assert.equal(R.rivalBikeTop(6.4, m), 6.4 > m + R.RIVAL_BIKE_MARGIN ? m + R.RIVAL_BIKE_MARGIN : 6.4);
});
t('een Studentenbarrel (5,4): alle rivalen ruim onder hun oude snelheid, maar niet trager dan de fiets zelf', () => {
  const m = VEHICLE_STOCK.barrel.model.maxSpeed;
  for (const top of RIVAL_TOPS) { const r = R.rivalBikeTop(top, m); assert.ok(r < top && r >= m); }
});
t('zonder bekende speler-fiets blijft de snelheid zoals hij was', () => { assert.equal(R.rivalBikeTop(6.8, null), 6.8); assert.equal(R.rivalBikeTop(6.8, NaN), 6.8); });
console.log(`kei_rivalen_test: ${n - fails}/${n} ok`);
