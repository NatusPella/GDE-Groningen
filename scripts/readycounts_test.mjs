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
if (!process.exitCode) console.log(`readycounts_test: ${n}/${n} ok`);
