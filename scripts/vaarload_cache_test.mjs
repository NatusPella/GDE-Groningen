// Tests for shared static JSON cache (jsoncache.js), deferred waterway loading (vaarload.js),
// and time-sliced async graph/spatial-grid construction (vaarnet.js, vehicle/boatspots.js).
//   node scripts/vaarload_cache_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { gameUrl } from './lib/gamedata.mjs';

const { fetchJsonCached } = await import('../game/js/jsoncache.js');
const V = await import('../game/js/vaarnet.js');
const { configureBoatSource, configureBoatSourceAsync, dichtstbijNet, dichtstbijKade } = await import(
  '../game/js/vehicle/boatspots.js'
);
const { getVaarNet } = await import('../game/js/vehicle/boatwater.js');
const { loadVaarnet } = await import('../game/js/vaarload.js');
const { getSluizen } = await import('../game/js/sluizen.js');

let checks = 0,
  fails = 0;
const ok = (cond, msg, info = '') => {
  checks++;
  if (!cond) {
    fails++;
    console.log(`FAIL ${msg}${info ? ' (' + info + ')' : ''}`);
  }
};

// ---------------------------------------------------------------- 1. Shared JSON promise cache

const origFetch = globalThis.fetch;
const origLocation = globalThis.location;

globalThis.location = { href: 'http://localhost:8080/game/index.html' };

{
  const counts = new Map();
  let parseCount = 0;
  let releasePending;
  const pendingGate = new Promise((r) => {
    releasePending = r;
  });

  globalThis.fetch = async (url) => {
    counts.set(url, (counts.get(url) || 0) + 1);
    if (url.endsWith('/marinas.json')) {
      await pendingGate;
      return {
        ok: true,
        json: async () => {
          parseCount++;
          return { marinas: [{ id: 1, x: 10, y: 20 }] };
        },
      };
    }
    if (url.endsWith('/flaky.json')) {
      const attempt = counts.get(url);
      if (attempt === 1) throw new Error('network error');
      if (attempt === 2) return { ok: false, status: 503, json: async () => ({}) };
      return { ok: true, json: async () => ({ recovered: true }) };
    }
    return { ok: false, status: 404, json: async () => null };
  };

  // Concurrent in-flight calls share one fetch and one json() parse
  const p1 = fetchJsonCached('marinas.json');
  const p2 = fetchJsonCached('marinas.json');
  const p3 = fetchJsonCached('./marinas.json');
  ok(p1 === p2 && p2 === p3, 'concurrent calls for same asset return identical promise');
  releasePending();
  const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
  const r4 = await fetchJsonCached('marinas.json');
  ok(r1 === r2 && r2 === r3 && r3 === r4 && r1.marinas.length === 1, 'resolved value is shared across callers');
  ok(
    counts.get('http://localhost:8080/game/marinas.json') === 1,
    'marinas.json fetched exactly once',
    String(counts.get('http://localhost:8080/game/marinas.json')),
  );
  ok(parseCount === 1, 'marinas.json parsed exactly once', String(parseCount));

  // Failed fetches do not poison the cache
  const fail1 = await fetchJsonCached('flaky.json');
  const fail2 = await fetchJsonCached('flaky.json');
  const success3 = await fetchJsonCached('flaky.json');
  const cached4 = await fetchJsonCached('flaky.json');
  ok(fail1 === null && fail2 === null, 'failed and non-OK fetches resolve silently to null');
  ok(success3 && success3.recovered === true && cached4 === success3, 'subsequent retry succeeds and is then cached');
  ok(
    counts.get('http://localhost:8080/game/flaky.json') === 3,
    'flaky.json retried until success then cached',
    String(counts.get('http://localhost:8080/game/flaky.json')),
  );
}

// ---------------------------------------------------------------- 2. Async & packed vaarnet parity

const rawVaarnet = JSON.parse(fs.readFileSync(new URL('../game/vaarnet.json', import.meta.url), 'utf8'));
const syncNet = V.createVaarNet(rawVaarnet);

{
  const packed = V.packVaarNetJson(rawVaarnet);
  let packedYields = 0;
  const packedNet = await V.createVaarNetFromPackedAsync(packed, {
    budgetMs: 2,
    yieldFrame: () =>
      new Promise((r) => {
        packedYields++;
        setImmediate(r);
      }),
  });
  ok(packedYields > 0, 'createVaarNetFromPackedAsync yields across multiple slices', `yields=${packedYields}`);
  ok(
    packedNet.nodes.length === syncNet.nodes.length && packedNet.edges.length === syncNet.edges.length,
    'packed net has identical node and edge counts',
  );
  ok(JSON.stringify(packedNet.hubs) === JSON.stringify(syncNet.hubs), 'packed net has identical hubs');
  // every node with its adjacency and every edge with all its points, not only a sample
  const plat = (net) =>
    JSON.stringify([
      net.nodes.map((n) => [n.id, n.x, n.y, n.type, n.name, n.edges.map((e) => e.id)]),
      net.edges.map((e) => [e.id, e.a, e.b, e.len, e.cls, String(e.clear), e.pts]),
    ]);
  ok(plat(packedNet) === plat(syncNet), 'packed net is identical to the sync net');
  const city = syncNet.hubs['Binnenstad Groningen'];
  const to = syncNet.hubs['Waddenzee bij Lauwersoog'];
  const rSync = V.routeVaar(syncNet, city, to, 'sloep');
  const rPacked = V.routeVaar(packedNet, city, to, 'sloep');
  ok(
    rSync &&
      rPacked &&
      rSync.length === rPacked.length &&
      rSync.wait === rPacked.wait &&
      rSync.nodes.join(',') === rPacked.nodes.join(','),
    'routeVaar on worker-packed net matches sync net identically',
  );
}

// ---------------------------------------------------------------- 3. Async boatspots parity

{
  const plekken = JSON.parse(fs.readFileSync(new URL('../game/waterplekken.json', import.meta.url), 'utf8'));
  const marinas = JSON.parse(fs.readFileSync(gameUrl('marinas.json'), 'utf8'));
  configureBoatSource({ net: syncNet, plekken, marinas });
  const sampleNode = syncNet.nodes[syncNet.hubs['Binnenstad Groningen']];
  const syncNear = dichtstbijNet(sampleNode.x, sampleNode.y, 'sloep', 150);
  const syncKade = dichtstbijKade(sampleNode.x, sampleNode.y, 150);

  let spotYields = 0;
  await configureBoatSourceAsync(
    { net: syncNet, plekken, marinas },
    {
      budgetMs: 2,
      yieldFrame: () =>
        new Promise((r) => {
          spotYields++;
          setImmediate(r);
        }),
    },
  );
  const asyncNear = dichtstbijNet(sampleNode.x, sampleNode.y, 'sloep', 150);
  const asyncKade = dichtstbijKade(sampleNode.x, sampleNode.y, 150);
  ok(spotYields > 0, 'configureBoatSourceAsync yields across multiple slices', `yields=${spotYields}`);
  ok(
    !!syncNear && !!asyncNear && Math.abs(syncNear.d - asyncNear.d) < 1e-6,
    'configureBoatSourceAsync matches sync dichtstbijNet',
  );
  ok(
    !!syncKade && !!asyncKade && Math.abs(syncKade.d - asyncKade.d) < 1e-6,
    'configureBoatSourceAsync matches sync dichtstbijKade',
  );
}

// ---------------------------------------------------------------- 4. loadVaarnet: fixes and locks first, then the route graph

{
  globalThis.location = { href: 'http://localhost:8081/game/index.html' }; // a fresh cache for this part
  V.setSharedNet(null);
  const requested = [];
  const fixesData = JSON.parse(fs.readFileSync(new URL('../game/vaarnet_fixes.json', import.meta.url), 'utf8'));
  const sluizenData = JSON.parse(fs.readFileSync(new URL('../game/sluizen.json', import.meta.url), 'utf8'));
  const miniNetJson = {
    nodes: [
      [0, 0, 'haven', 'A'],
      [1000, 0, 'haven', 'B'],
    ],
    edges: [[0, 1, 1000, 4, -1, [0, 0, 10000, 0]]],
    hubs: { A: 0, B: 1 },
  };
  const files = {
    'vaarnet_fixes.json': fixesData,
    'sluizen.json': sluizenData,
    'vaarnet.json': miniNetJson,
    'waterplekken.json': { plekken: [] },
    'marinas.json': { marinas: [] },
  };
  let failVaarnetOnce = true;

  globalThis.fetch = async (url) => {
    const name = url.split('/').pop();
    requested.push(name);
    if (name === 'vaarnet.json' && failVaarnetOnce) {
      failVaarnetOnce = false;
      return { ok: false, status: 503, json: async () => null };
    }
    const body = files[name];
    return body ? { ok: true, json: async () => body } : { ok: false, status: 404, json: async () => null };
  };

  let patchesAdded = 0,
    netAtPatch = 'unset';
  const fakeMap = {
    addWaterPatches: (rows) => {
      patchesAdded = rows.length;
      netAtPatch = V.getSharedNet();
    },
  };
  // the first attempt at vaarnet.json fails: the fixes and locks still go in, nothing throws
  await loadVaarnet(fakeMap);
  ok(patchesAdded > 0 && netAtPatch === null, 'water patches go in before the route graph', String(patchesAdded));
  ok(getSluizen().length > 0, 'loadVaarnet installs locks via buildSluizen', String(getSluizen().length));
  ok(requested.includes('vaarnet.json') && V.getSharedNet() === null, 'transient vaarnet.json failure leaves no net');

  // the next boot: the failed file is not cached, so the net now loads and is wired to the game and the vehicles
  await loadVaarnet(fakeMap);
  const n1 = V.getSharedNet();
  ok(
    n1 !== null && getVaarNet() === n1,
    'loadVaarnet loads the route graph for a player on land too and wires both nets',
  );
  ok(requested.filter((f) => f === 'vaarnet.json').length === 2, 'vaarnet.json fetched once per boot');
  ok(
    requested.filter((f) => f === 'marinas.json').length === 1 &&
      requested.filter((f) => f === 'waterplekken.json').length === 1,
    'waterplekken.json and marinas.json each fetched once',
  );
}

// ---------------------------------------------------------------- 5. The worker (vaarnetworker.js): packs off the main thread, reports failures

{
  const posted = [];
  const hadSelf = 'self' in globalThis,
    prevSelf = globalThis.self;
  globalThis.self = { postMessage: (msg, transfers) => posted.push({ msg, transfers }) };
  await import('../game/js/vaarnetworker.js');
  const vraag = async (data, fetchFn) => {
    posted.length = 0;
    globalThis.fetch = fetchFn;
    await globalThis.self.onmessage({ data });
    return posted[0];
  };
  const raw = {
    nodes: [
      [0, 0, 'haven', 'A'],
      [1000, 0, 'haven', 'B'],
    ],
    edges: [[0, 1, 1000, 4, -1, [0, 0, 10000, 0]]],
    hubs: { A: 0, B: 1 },
  };
  const good = await vraag({ url: 'x/vaarnet.json' }, async () => ({ ok: true, json: async () => raw }));
  ok(
    good.msg.ok === true && good.msg.packed.nodeCount === 2 && good.transfers.length === 5,
    'worker posts the packed net and transfers its buffers',
  );
  const missing = await vraag({ url: 'x/vaarnet.json' }, async () => ({ ok: false }));
  const broken = await vraag({ url: 'x/vaarnet.json' }, async () => {
    throw new Error('offline');
  });
  const noUrl = await vraag({}, async () => ({ ok: false }));
  ok(
    missing.msg.ok === false && broken.msg.ok === false && noUrl.msg.ok === false,
    'worker reports a failure instead of staying silent',
  );
  if (hadSelf) globalThis.self = prevSelf;
  else delete globalThis.self;
}

globalThis.fetch = origFetch;
globalThis.location = origLocation;

console.log(`vaarload_cache_test: ${checks} checks, ${fails} failed`);
if (fails) process.exit(1);
