// Loads the waterway network's files (#184): game/vaarnet_fixes.json puts the missing
// water (the holes under bridges and in locks, a canal the map lacks) into the world,
// game/vaarnet.json is the route graph the barges follow (vaarnet.js, vehicle.js
// setVaarNet). At boot only the lightweight fixes and locks are fetched; the 2.26 MiB
// route graph is deferred until waterway play is needed via ensureVaarnetLoaded().
// The same net tells the tile streamer where a boat is heading (vaarPrefetch).
import { createVaarNetAsync, createVaarNetFromPackedAsync, patchRows, routeAhead, setSharedNet, setSharedNetLoader } from './vaarnet.js';
import { setVaarNet } from './vehicle/boatwater.js';
import { tileIndexOf } from './gdt.js';
import { buildSluizen } from './sluizen.js';
import { refitHoreca } from './horeca.js';
import { configureBoatSourceAsync } from './vehicle/boatspots.js';
import { fetchJsonCached } from './jsoncache.js';

let net = null;
let loadPromise = null;

export async function loadVaarnet(map) {
  try {
    const [fixes, sluizen] = await Promise.all([
      fetchJsonCached('vaarnet_fixes.json'),
      fetchJsonCached('sluizen.json'),
    ]);
    if (sluizen && Array.isArray(sluizen.sluizen)) buildSluizen(sluizen.sluizen);   // the locks work with their gates (sluizen.js, #236)
    if (fixes && map && map.addWaterPatches) { map.addWaterPatches(patchRows(fixes).filter((r) => !r.strip)); refitHoreca(map); } // (the long sea strips: the sea tiles of seatiles.js cover them, #233; a café the patches put in water steps out)
  } catch (e) { console.warn('waterway fixes not loaded', e && e.message); }
}

function loadPackedInWorker(url) {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let worker = null;
    try {
      worker = new Worker(new URL('./vaarnetworker.js', import.meta.url), { type: 'module' });
    } catch {
      resolve(null);
      return;
    }
    const finish = (value) => {
      if (worker) { try { worker.terminate(); } catch { /* ignore */ } worker = null; }
      resolve(value);
    };
    worker.onmessage = (event) => {
      const msg = event.data;
      finish(msg && msg.ok && msg.packed ? msg.packed : null);
    };
    worker.onerror = () => finish(null);
    worker.postMessage({ url });
  });
}

async function buildDeferredVaarnet() {
  if (typeof location === 'undefined') return null;
  let url;
  try { url = new URL('vaarnet.json', location.href).href; } catch { return null; }
  const [packed, plekken, marinas] = await Promise.all([
    loadPackedInWorker(url),
    fetchJsonCached('waterplekken.json'),
    fetchJsonCached('marinas.json'),
  ]);
  let built = null;
  if (packed) {
    built = await createVaarNetFromPackedAsync(packed, { budgetMs: 4 });
  } else {
    const file = await fetchJsonCached('vaarnet.json');
    if (file && Array.isArray(file.nodes)) built = await createVaarNetAsync(file, { budgetMs: 4 });
  }
  if (!built) return null;
  net = built;
  setVaarNet(net);
  setSharedNet(net);
  await configureBoatSourceAsync({ net, plekken, marinas }, { budgetMs: 4 });
  return net;
}

// Idempotent on-demand trigger for loading vaarnet.json when the player boards a boat,
// enters navigable water or a marina zone, or starts a boat mission or waterway activity.
export function ensureVaarnetLoaded() {
  if (net) return Promise.resolve(net);
  if (loadPromise) return loadPromise;
  loadPromise = buildDeferredVaarnet()
    .then((result) => {
      if (!result) loadPromise = null;
      return result;
    })
    .catch((e) => {
      loadPromise = null;
      console.warn('waterway network not loaded', e && e.message);
      return null;
    });
  return loadPromise;
}

setSharedNetLoader(ensureVaarnetLoaded);

export function resetVaarnetLoadForTest() {
  net = null;
  loadPromise = null;
  memo = null;
  setVaarNet(null);
  setSharedNet(null);
}

// The tile focus opts of a boat: the tiles under the net's route ahead (3 km, or 40 s of
// travel when faster) come with the tiles of the heading, so a canal that bends is
// loaded before the bow gets there, at a boat's speed as at a barge's.
// (the lookup is kept while the boat has moved less than 60 m and turned little)
let memo = null;
export function vaarPrefetch(opts, x, y) {
  if (!net) { ensureVaarnetLoaded(); return opts; }
  if (!opts || opts.vx === undefined) return opts;
  const sp = Math.hypot(opts.vx, opts.vy);
  if (!memo || Math.hypot(memo.x - x, memo.y - y) > 60) {
    const pts = routeAhead(net, x, y, opts.vx, opts.vy, Math.max(3000, sp * 40));
    const seen = new Set(), extra = [];
    for (const [px, py] of pts) {
      const [i, j] = tileIndexOf(px, py), k = i + ',' + j;
      if (!seen.has(k)) { seen.add(k); extra.push([i, j, 600]); }
    }
    memo = { x, y, extra };
  }
  return memo.extra.length ? { ...opts, extra: (opts.extra || []).concat(memo.extra) } : opts;
}
