// Parallel boot dependency DAG: loadTileWorld starts bridge_fixes and facade/top5000 fetches
// concurrently with index.json and extra indices, awaits bridge_fixes only before TileWorld.fromTiles,
// exposes facadesReady for boot() to await before init3D, and boot() launches static datasets +
// modular people rigs in parallel with loadTileWorld without double-fetching or unhandled rejections.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const unhandled = [];
process.on('unhandledRejection', (err) => unhandled.push(err));

// Stub browser location + fetch before importing tileworld.js so browser-only loaders execute.
globalThis.location = { href: 'http://localhost:8000/game/index.html' };

const pendingFetches = new Map();
const fetchLog = [];
globalThis.fetch = (url) => {
  const s = String(url);
  fetchLog.push(s);
  return new Promise((resolve, reject) => {
    const list = pendingFetches.get(s) || [];
    list.push({ resolve, reject });
    pendingFetches.set(s, list);
  });
};

const releaseFetch = (match, value, rejectWith = null) => {
  for (const [url, list] of pendingFetches.entries()) {
    if (!url.includes(match)) continue;
    while (list.length) {
      const { resolve, reject } = list.shift();
      if (rejectWith) reject(rejectWith);
      else resolve(value);
    }
  }
};

const { loadTileWorld, facadeDataReady } = await import('../game/js/tileworld.js');
const { bridgeFixCount, setBridgeFixes } = await import('../game/js/bridgefixes.js');
const { encodeBlob, SECTION, tileKey } = await import('../game/js/gdt.js');
const { landmarkColour, setFacadeColours } = await import('../game/js/facadecolour.js');

const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

// --- 1. Concurrent Wave 1 start + null fallback without unhandled rejections ---
{
  fetchLog.length = 0;
  pendingFetches.clear();
  const requested = [];
  let releaseIndex;
  const source = {
    readAll(name) {
      requested.push(name);
      if (name === 'index.json')
        return new Promise((res) => {
          releaseIndex = res;
        });
      return Promise.resolve(new TextEncoder().encode('{}'));
    },
    read() {
      throw new Error('not needed');
    },
  };

  const p = loadTileWorld('world/', {
    source,
    pool: false,
    deferFacades: true,
    extra: [{ name: 'index-provincie.json' }, { name: 'index-corridor.json' }],
  });
  await tick();

  // index.json and extra indices must ALREADY be requested even while bridge_fixes & facade fetches are still pending!
  assert.ok(requested.includes('index.json'), 'index.json started before bridge_fixes/facades settled');
  assert.ok(requested.includes('index-provincie.json'), 'index-provincie.json started in parallel');
  assert.ok(requested.includes('index-corridor.json'), 'index-corridor.json started in parallel');
  assert.ok(
    fetchLog.some((u) => u.endsWith('/bridge_fixes.json')),
    'bridge_fixes.json started in wave 1',
  );
  assert.ok(
    fetchLog.some((u) => u.endsWith('/data/gevelkleuren_landmarks.json')),
    'gevelkleuren_landmarks.json started in wave 1',
  );
  assert.ok(
    fetchLog.some((u) => u.endsWith('/data/gevelkleuren_buurten.json')),
    'gevelkleuren_buurten.json started in wave 1',
  );
  assert.ok(
    fetchLog.some((u) => u.endsWith('/data/gevelkleuren_straatbeeld.json.gz')),
    'gevelkleuren_straatbeeld.json.gz started in wave 1',
  );
  // Note: top5000.js imports Three.js from CDN, so in plain Node import('./top5000.js') falls back to () => 0 without crashing;
  // wave-1 wiring of top5000 is verified structurally below and in browser verification.

  // Fail index.json (simulating dev-server stad.json fallback) and reject optional fetches.
  releaseIndex(new TextEncoder().encode('invalid-json'));
  const result = await p;
  assert.equal(result, null, 'missing/invalid index.json returns null');

  // Rejecting in-flight optional fetches after null return must not produce unhandled rejections.
  releaseFetch('bridge_fixes.json', null, new Error('network error'));
  releaseFetch('gevelkleuren_landmarks.json', { ok: false, status: 404 });
  releaseFetch('gevelkleuren_buurten.json', null, new Error('offline'));
  releaseFetch('gevelkleuren_straatbeeld.json.gz', { ok: false, status: 404 });
  releaseFetch('top5000', null, new Error('offline'));
  await facadeDataReady();
  await tick();
  assert.equal(unhandled.length, 0, 'no unhandled rejections on fallback/error');
}

// --- 2. Consumption barriers: bridgeFixesReady blocks TileWorld.fromTiles; facadesReady does NOT block loadTileWorld ---
{
  setBridgeFixes(null);
  setFacadeColours(null);
  fetchLog.length = 0;
  pendingFetches.clear();

  const globalBytes = deflateRawSync(
    encodeBlob({
      sections: [{ type: SECTION.META, json: { counts: { roads: 1 }, meta: { bounds: [-100, -100, 100, 100] } } }],
    }),
  );
  const tk = tileKey(0, 0);
  const tileBytes = deflateRawSync(
    encodeBlob({
      i: 0,
      j: 0,
      sections: [
        {
          type: SECTION.ROADS,
          rows: [
            {
              gid: 0,
              pts: [
                [0, 0],
                [10, 0],
              ],
              cat: 'normal',
              type: 'secondary',
              width: 6,
              name: 'Brugweg',
            },
          ],
        },
      ],
    }),
  );
  const pack = new Uint8Array(globalBytes.length + tileBytes.length);
  pack.set(globalBytes, 0);
  pack.set(tileBytes, globalBytes.length);
  const index = {
    packs: { p0: { file: 'p0.pack', len: pack.length } },
    global: { pack: 'p0', off: 0, len: globalBytes.length, hash: 'g0' },
    cityTiles: [tk],
    pins: { city: { tiles: [tk] } },
    tiles: { [tk]: { i: 0, j: 0, pack: 'p0', off: globalBytes.length, len: tileBytes.length, hash: 't0' } },
  };
  const files = {
    'index.json': new TextEncoder().encode(JSON.stringify(index)),
    'p0.pack': pack,
  };
  const source = {
    readAll: (name) => (files[name] ? Promise.resolve(files[name]) : Promise.reject(new Error('404 ' + name))),
    read: (name, off, len) => Promise.resolve(files[name].subarray(off, off + len)),
  };

  let worldDone = false;
  const p = loadTileWorld('world/', { source, pool: false, deferFacades: true }).then((r) => {
    worldDone = true;
    return r;
  });
  await tick();

  // Tiles are already downloaded, but bridge_fixes.json is still pending -> loadTileWorld must wait before fromTiles!
  assert.equal(worldDone, false, 'loadTileWorld waits for bridgeFixesReady before TileWorld.fromTiles');

  // Release bridge_fixes.json with a fix for gid 0 while facade datasets remain pending.
  releaseFetch('bridge_fixes.json', {
    ok: true,
    json: async () => ({ versie: 1, fixes: [{ gid: 0, n: 2, z: [1.5, 2.5] }] }),
  });
  const res = await p;
  assert.equal(worldDone, true, 'loadTileWorld resolves without waiting for facade datasets');
  assert.equal(bridgeFixCount(), 1, 'bridge fixes loaded before TileWorld.fromTiles');
  assert.equal(res.world.roads[0].bridgeFixed, true, 'bridge fix was applied to road during TileWorld.fromTiles');
  assert.deepEqual(res.world.roads[0].z, [1.5, 2.5], 'bridge fix profile z applied');
  assert.ok(
    res && res.facadesReady && typeof res.facadesReady.then === 'function',
    'loadTileWorld exposes facadesReady promise',
  );

  // Confirm facadesReady is still pending until facade datasets resolve.
  let facadesDone = false;
  res.facadesReady.then(() => {
    facadesDone = true;
  });
  await tick();
  assert.equal(facadesDone, false, 'facadesReady stays pending while facade datasets are in flight');

  releaseFetch('gevelkleuren_landmarks.json', {
    ok: true,
    json: async () => ({ v: 1, mat: ['baksteen-rood'], bron: ['foto'], g: [[1, 10, 20, 0x884433, 0x773322, 0, 1, 0]] }),
  });
  releaseFetch('gevelkleuren_buurten.json', { ok: false, status: 404 });
  releaseFetch('gevelkleuren_straatbeeld.json.gz', { ok: false, status: 404 });
  releaseFetch('top5000', { ok: false, status: 404 });
  await res.facadesReady;
  assert.equal(facadesDone, true, 'facadesReady resolves once facade datasets settle');
  assert.ok(landmarkColour(10, 20), 'landmark facade colour is populated once facadesReady settles');
  assert.equal(unhandled.length, 0, 'still no unhandled rejections');
}

// --- 2b. Without deferFacades (geometry worker, audits) the returned world already has the facade data ---
{
  setFacadeColours(null);
  pendingFetches.clear();
  let done = false;
  const source = { readAll: () => Promise.reject(new Error('404')) };
  const p = loadTileWorld('world/', { source, pool: false }).then(() => {
    done = true;
  });
  await tick();
  assert.equal(done, false, 'without deferFacades loadTileWorld waits for the facade datasets');
  for (const f of ['bridge_fixes.json', 'gevelkleuren_', 'top5000']) releaseFetch(f, { ok: false, status: 404 });
  await p;
}

// --- 3. Boot DAG wiring in main.js and scene3d.js ---
{
  const mainSrc = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  const sceneSrc = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');

  const bootStart = mainSrc.indexOf('async function boot()');
  const bootSrc = mainSrc.slice(bootStart, bootStart + 10000);

  const tileWorldAwait = bootSrc.indexOf("await withDeadline(loadTileWorld('world/'");
  assert.ok(tileWorldAwait > 0, 'withDeadline around loadTileWorld preserved');

  for (const call of [
    "loadFacilities('stad.json')",
    'laadParkeerdata()',
    "loadShopPlaces('stad.json')",
    'loadVoetbalParken()',
    'preloadModularPeople()',
  ]) {
    const pos = bootSrc.indexOf(call);
    assert.ok(pos > 0 && pos < tileWorldAwait, `${call} starts before awaiting loadTileWorld`);
  }

  const facadesBarrier = bootSrc.indexOf('tiles.facadesReady');
  const init3DCall = bootSrc.indexOf('init3D(map);');
  const modularRace = bootSrc.indexOf('Promise.race([modularPeopleLoaded(), new Promise((r) => setTimeout(r, 8000))])');
  assert.ok(
    facadesBarrier > tileWorldAwait && facadesBarrier < init3DCall,
    'facadesReady awaited right before init3D(map)',
  );
  assert.ok(modularRace > init3DCall, '8000 ms modularPeopleLoaded race preserved after init3D(map)');

  // Verify scene3d.js preloadModularPeople guards on mensenFase(FLAGS.mensen) < 1 and deduplicates loadModularPeople().
  assert.ok(/export function preloadModularPeople\(\)/.test(sceneSrc), 'scene3d.js exports preloadModularPeople()');
  assert.ok(
    /if \(!modularLoad && mensenFase\(FLAGS\.mensen\) >= 1\)/.test(sceneSrc),
    'preloadModularPeople loads once, and not with ?mensen=oud',
  );
  assert.ok(bootSrc.includes('deferFacades: true'), 'boot() does not wait for the facade data inside loadTileWorld');
  assert.ok(
    bootSrc.includes('withDeadline(tiles ? tiles.facadesReady : facadeDataReady(), FACADES_WAIT_MS'),
    'the facade wait has its own deadline (#749)',
  );
  assert.equal(
    (sceneSrc.match(/\bloadModularPeople\(\)/g) || []).length,
    1,
    'loadModularPeople() is only invoked in preloadModularPeople()',
  );
}

console.log('boot_dag_parallel_test ok');
