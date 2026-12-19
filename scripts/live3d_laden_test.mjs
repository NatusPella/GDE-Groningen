// Laad-test voor de weergavemodules die aan een scene hangen (aanhangerlive, airfield3d, thermiek3d, vignetten3d, zeilwimpel3d)
// en de live-koppelingen (duikvondsten, farmmultiplayerlive): elke module laadt met de three-mock en blijft rustig zonder scene of speler.
//   node scripts/live3d_laden_test.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REGISTER = new URL('./lib/threemock_register.mjs', import.meta.url).href;
if (!process.env.GDE_THREEMOCK) {
  const r = spawnSync(process.execPath, ['--import', REGISTER, fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, GDE_THREEMOCK: '1' } });
  process.exit(r.status === null ? 1 : r.status);
}
import assert from 'node:assert/strict';

const store = new Map();
const BLOCKED = new Set(['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']);
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { if (BLOCKED.has(k)) return; store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};

let n = 0;
const t = async (naam, f) => { await f(); n++; console.log('ok  ' + naam); };
const leeg = { time: 0, clock: 12, vehicles: [], players: [], map: null, addMessage() {} };

await t('aanhangerlive: update zonder speler of scene', async () => {
  const M = await import('../game/js/aanhangerlive.js');
  assert.equal(typeof M.updateAanhangers, 'function');
  M.updateAanhangers(1 / 60, { ...leeg });
});
await t('airfield3d: update zonder kaart doet niets', async () => {
  const M = await import('../game/js/airfield3d.js');
  assert.equal(M.updateAirfield3D({ ...leeg }, 1 / 60), undefined);
});
await t('thermiek3d: update zonder scene doet niets', async () => {
  const M = await import('../game/js/thermiek3d.js');
  M.updateThermiek3D({ ...leeg });
});
await t('vignetten3d: zonder scene geen werk', async () => {
  const M = await import('../game/js/vignetten3d.js');
  M.updateVignetten3D({ ...leeg }, null);
});
await t('zeilwimpel3d: update zonder scene doet niets', async () => {
  const M = await import('../game/js/zeilwimpel3d.js');
  M.updateZeilwimpel3D({ ...leeg });
});
await t('duikvondsten: geen duiker geeft false en geen vondsten rondom een niet-duikplek', async () => {
  const M = await import('../game/js/duikvondsten.js');
  assert.equal(M.vondstenRondom(-1e9, -1e9), null);
  assert.equal(M.updateDuikvondsten({ ...leeg }), false);
});
await t('farmmultiplayerlive: laadt en meldt de boerderijbron aan', async () => {
  await import('../game/js/farmmultiplayerlive.js');
});
console.log(`live3d_laden_test: ${n}/7 ok`);
