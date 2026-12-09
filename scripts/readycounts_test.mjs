// readyCounts (game/js/scene3d.js, #1354) crasht niet zonder speler of streamfocus (AI-review 28-11): vroeg in de boot of in de probe is er nog niets om op te wachten.
//   node scripts/readycounts_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { readyCounts } = await import('../game/js/scene3d.js');
let n = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };
t('zonder wereld', () => { const c = readyCounts(null); assert.equal(typeof c.total, 'number'); assert.equal(c.data, 0); });
t('een wereld zonder speler en zonder streamfocus', () => { const c = readyCounts({ pedestrians: [], vehicles: [] }); assert.equal(c.population >= 0, true); assert.equal(c.data, 0); });
t('een wereld zonder lijsten van mensen en voertuigen maar met focus', () => { const c = readyCounts({ streamFocus: { x: 10, y: 20 } }); assert.equal(typeof c.total, 'number'); });
// S9: de buurt (grond, gebouwen en wegen binnen NEAR_R) telt apart en niet dubbel in total
{
  const { collectReady, NEAR_R } = await import('../game/js/readysensors.js');
  t('buurt-teller', () => {
    assert.ok(NEAR_R >= 100 && NEAR_R <= 200);
    const c = collectReady({ tilesMissing: () => 3, buildings: () => 7, roads: () => 2, groundNear: () => 1, buildingsNear: () => 2, roadsNear: () => 1 });
    assert.equal(c.near, 4);
    assert.equal(c.total, 12, 'near zit al in data en geometry');
    assert.equal(collectReady({ groundNear: () => { throw new Error('x'); } }).near, 0, 'een gooiende bron telt als 0');
  });
  t('readyCounts heeft near', () => { assert.equal(readyCounts({ streamFocus: { x: 10, y: 20 } }).near, 0); });
}
if (!process.exitCode) console.log(`readycounts_test: ${n}/${n} ok`);
