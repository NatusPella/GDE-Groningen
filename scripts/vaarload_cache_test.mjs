// Tests for shared static JSON cache (jsoncache.js), deferred waterway loading (vaarload.js),
// and time-sliced async graph/spatial-grid construction (vaarnet.js, vehicle/boatspots.js).
//   node scripts/vaarload_cache_test.mjs
import './node3d.mjs';
import fs from 'node:fs';

const { fetchJsonCached, clearJsonCache } = await import('../game/js/jsoncache.js');
const V = await import('../game/js/vaarnet.js');
const { configureBoatSource, configureBoatSourceAsync, dichtstbijNet, dichtstbijKade } = await import('../game/js/vehicle/boatspots.js');
const { getVaarNet } = await import('../game/js/vehicle/boatwater.js');
const { loadVaarnet, ensureVaarnetLoaded, vaarPrefetch, resetVaarnetLoadForTest } = await import('../game/js/vaarload.js');
const { getSluizen } = await import('../game/js/sluizen.js');

let checks = 0, fails = 0;
const ok = (cond, msg, info = '') => {
  checks++;
  if (!cond) { fails++; console.log(`FAIL ${msg}${info ? ' (' + info + ')' : ''}`); }
};

// ---------------------------------------------------------------- 1. Shared JSON promise cache

const origFetch = globalThis.fetch;
const origLocation = globalThis.location;

globalThis.location = { href: 'http://localhost:8080/game/index.html' };

{
  clearJsonCache();
  const counts = new Map();
  let parseCount = 0;
  let releasePending;
  const pendingGate = new Promise((r) => { releasePending = r; });

  globalThis.fetch = async (url) => {
    counts.set(url, (counts.get(url) || 0) + 1);
    if (url.endsWith('/marinas.json')) {
      await pendingGate;
      return { ok: true, json: async () => { parseCount++; return { marinas: [{ id: 1, x: 10, y: 20 }] }; } };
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
  ok(counts.get('http://localhost:8080/game/marinas.json') === 1, 'marinas.json fetched exactly once', String(counts.get('http://localhost:8080/game/marinas.json')));
  ok(parseCount === 1, 'marinas.json parsed exactly once', String(parseCount));

  // Failed fetches do not poison the cache
  const fail1 = await fetchJsonCached('flaky.json');
  const fail2 = await fetchJsonCached('flaky.json');
  const success3 = await fetchJsonCached('flaky.json');
  const cached4 = await fetchJsonCached('flaky.json');
  ok(fail1 === null && fail2 === null, 'failed and non-OK fetches resolve silently to null');
  ok(success3 && success3.recovered === true && cached4 === success3, 'subsequent retry succeeds and is then cached');
  ok(counts.get('http://localhost:8080/game/flaky.json') === 3, 'flaky.json retried until success then cached', String(counts.get('http://localhost:8080/game/flaky.json')));
}

// ---------------------------------------------------------------- 2. Async & packed vaarnet parity

const rawVaarnet = JSON.parse(fs.readFileSync(new URL('../game/vaarnet.json', import.meta.url), 'utf8'));
const syncNet = V.createVaarNet(rawVaarnet);

{
  let asyncYields = 0;
  const asyncNet = await V.createVaarNetAsync(rawVaarnet, {
    budgetMs: 2,
    yieldFrame: () => new Promise((r) => { asyncYields++; setImmediate(r); }),
  });
  ok(asyncYields > 0, 'createVaarNetAsync yields across multiple slices', `yields=${asyncYields}`);
  ok(asyncNet.nodes.length === syncNet.nodes.length && asyncNet.edges.length === syncNet.edges.length, 'async net has identical node and edge counts');
  ok(JSON.stringify(asyncNet.hubs) === JSON.stringify(syncNet.hubs), 'async net has identical hubs');

  let nodesMatch = true;
  for (let i = 0; i < syncNet.nodes.length; i++) {
    const a = syncNet.nodes[i], b = asyncNet.nodes[i];
    if (a.id !== b.id || a.x !== b.x || a.y !== b.y || a.type !== b.type || a.name !== b.name || a.edges.length !== b.edges.length) {
      nodesMatch = false;
      break;
    }
  }
  ok(nodesMatch, 'createVaarNetAsync produces identical nodes and adjacency counts');

  let edgesMatch = true;
  for (let i = 0; i < syncNet.edges.length; i++) {
    const a = syncNet.edges[i], b = asyncNet.edges[i];
    if (a.id !== b.id || a.a !== b.a || a.b !== b.b || a.len !== b.len || a.cls !== b.cls || a.clear !== b.clear) {
      edgesMatch = false;
      break;
    }
    if ((a.pts === null) !== (b.pts === null) || (a.pts && (a.pts.length !== b.pts.length || a.pts[0][0] !== b.pts[0][0] || a.pts[a.pts.length - 1][1] !== b.pts[b.pts.length - 1][1]))) {
      edgesMatch = false;
      break;
    }
  }
  ok(edgesMatch, 'createVaarNetAsync produces identical edges and polylines');
}

{
  const packed = V.packVaarNetJson(rawVaarnet);
  let packedYields = 0;
  const packedNet = await V.createVaarNetFromPackedAsync(packed, {
    budgetMs: 2,
    yieldFrame: () => new Promise((r) => { packedYields++; setImmediate(r); }),
  });
  ok(packedYields > 0, 'createVaarNetFromPackedAsync yields across multiple slices', `yields=${packedYields}`);
  ok(packedNet.nodes.length === syncNet.nodes.length && packedNet.edges.length === syncNet.edges.length, 'packed net has identical node and edge counts');
  const city = syncNet.hubs['Binnenstad Groningen'];
  const to = syncNet.hubs['Waddenzee bij Lauwersoog'];
  const rSync = V.routeVaar(syncNet, city, to, 'sloep');
  const rPacked = V.routeVaar(packedNet, city, to, 'sloep');
  ok(rSync && rPacked && rSync.length === rPacked.length && rSync.wait === rPacked.wait && rSync.nodes.join(',') === rPacked.nodes.join(','), 'routeVaar on worker-packed net matches sync net identically');
}

// ---------------------------------------------------------------- 3. Async boatspots parity

{
  const plekken = JSON.parse(fs.readFileSync(new URL('../game/waterplekken.json', import.meta.url), 'utf8'));
  const marinas = JSON.parse(fs.readFileSync(new URL('../game/marinas.json', import.meta.url), 'utf8'));
  configureBoatSource({ net: syncNet, plekken, marinas });
  const sampleNode = syncNet.nodes[syncNet.hubs['Binnenstad Groningen']];
  const syncNear = dichtstbijNet(sampleNode.x, sampleNode.y, 'sloep', 150);
  const syncKade = dichtstbijKade(sampleNode.x, sampleNode.y, 150);

  let spotYields = 0;
  await configureBoatSourceAsync({ net: syncNet, plekken, marinas }, {
    budgetMs: 2,
    yieldFrame: () => new Promise((r) => { spotYields++; setImmediate(r); }),
  });
  const asyncNear = dichtstbijNet(sampleNode.x, sampleNode.y, 'sloep', 150);
  const asyncKade = dichtstbijKade(sampleNode.x, sampleNode.y, 150);
  ok(spotYields > 0, 'configureBoatSourceAsync yields across multiple slices', `yields=${spotYields}`);
  ok(!!syncNear && !!asyncNear && Math.abs(syncNear.d - asyncNear.d) < 1e-6, 'configureBoatSourceAsync matches sync dichtstbijNet');
  ok(!!syncKade && !!asyncKade && Math.abs(syncKade.d - asyncKade.d) < 1e-6, 'configureBoatSourceAsync matches sync dichtstbijKade');
}

// ---------------------------------------------------------------- 4. Boot vs deferred loadVaarnet / ensureVaarnetLoaded

{
  clearJsonCache();
  resetVaarnetLoadForTest();
  const requested = [];
  const fixesData = JSON.parse(fs.readFileSync(new URL('../game/vaarnet_fixes.json', import.meta.url), 'utf8'));
  const sluizenData = JSON.parse(fs.readFileSync(new URL('../game/sluizen.json', import.meta.url), 'utf8'));
  const miniNetJson = {
    nodes: [[0, 0, 'haven', 'A'], [1000, 0, 'haven', 'B']],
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

  let patchesAdded = 0;
  const fakeMap = { addWaterPatches: (rows) => { patchesAdded = rows.length; } };
  await loadVaarnet(fakeMap);

  ok(requested.includes('vaarnet_fixes.json') && requested.includes('sluizen.json'), 'boot loadVaarnet fetches vaarnet_fixes.json and sluizen.json');
  ok(!requested.includes('vaarnet.json'), 'boot loadVaarnet never fetches vaarnet.json', requested.join(','));
  ok(!requested.includes('waterplekken.json') && !requested.includes('marinas.json'), 'boot loadVaarnet defers waterplekken.json and marinas.json', requested.join(','));
  ok(patchesAdded > 0, 'boot loadVaarnet installs water patches', String(patchesAdded));
  ok(getSluizen().length > 0, 'boot loadVaarnet installs locks via buildSluizen', String(getSluizen().length));
  ok(V.getSharedNet() === null && getVaarNet() === null, 'route graph remains null after land-only boot');

  // First attempt fails transiently: does not poison ensureVaarnetLoaded
  const failedNet = await ensureVaarnetLoaded();
  ok(failedNet === null && V.getSharedNet() === null, 'transient vaarnet.json failure returns null without throwing');

  // Second attempt (concurrent callers): idempotent, fetches vaarnet.json once and wires shared net + vehicle net
  const [n1, n2] = await Promise.all([ensureVaarnetLoaded(), ensureVaarnetLoaded()]);
  const n3 = await ensureVaarnetLoaded();
  ok(n1 !== null && n1 === n2 && n2 === n3, 'ensureVaarnetLoaded is idempotent across concurrent and repeated calls');
  ok(V.getSharedNet() === n1 && getVaarNet() === n1, 'ensureVaarnetLoaded wires setSharedNet and setVaarNet');
  const vaarnetFetches = requested.filter((f) => f === 'vaarnet.json').length;
  ok(vaarnetFetches === 2, 'vaarnet.json fetched once for failed attempt and once for retry (never duplicated)', String(vaarnetFetches));
  const marinasFetches = requested.filter((f) => f === 'marinas.json').length;
  const plekkenFetches = requested.filter((f) => f === 'waterplekken.json').length;
  ok(marinasFetches === 1 && plekkenFetches === 1, 'waterplekken.json and marinas.json each fetched at most once', `marinas=${marinasFetches}, plekken=${plekkenFetches}`);

  // vaarPrefetch triggers ensureVaarnetLoaded when net is null
  resetVaarnetLoadForTest();
  clearJsonCache();
  const opts = { vx: 5, vy: 0 };
  const out = vaarPrefetch(opts, 100, 0);
  ok(out === opts, 'vaarPrefetch returns original opts while deferred net loads');
  await ensureVaarnetLoaded();
  ok(V.getSharedNet() !== null, 'vaarPrefetch kicked off ensureVaarnetLoaded');
}

// ---------------------------------------------------------------- 5. Off-thread worker (vaarnetworker.js)

{
  const origSelf = globalThis.self;
  const posted = [];
  const mockSelf = {
    onmessage: null,
    postMessage(msg, transfers) {
      posted.push({ msg, transfers });
    },
  };
  globalThis.self = mockSelf;
  await import('../game/js/vaarnetworker.js');
  ok(typeof mockSelf.onmessage === 'function', 'vaarnetworker registers self.onmessage handler');

  // Missing url
  await mockSelf.onmessage({ data: {} });
  ok(posted.length === 1 && posted[0].msg.ok === false && posted[0].msg.error === 'missing url', 'vaarnetworker rejects missing url');

  // HTTP error
  globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => null });
  await mockSelf.onmessage({ data: { url: 'http://localhost:8080/game/vaarnet.json' } });
  ok(posted.length === 2 && posted[1].msg.ok === false && posted[1].msg.error === 'http error', 'vaarnetworker reports http error');

  // Invalid JSON payload
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ nope: true }) });
  await mockSelf.onmessage({ data: { url: 'http://localhost:8080/game/vaarnet.json' } });
  ok(posted.length === 3 && posted[2].msg.ok === false && posted[2].msg.error === 'invalid vaarnet json', 'vaarnetworker reports invalid vaarnet json');

  // Valid payload packed with 5 transferable ArrayBuffers
  const miniNet = {
    nodes: [[0, 0, 'haven', 'A'], [1000, 0, 'haven', 'B']],
    edges: [[0, 1, 1000, 4, -1, [0, 0, 10000, 0]]],
    hubs: { A: 0, B: 1 },
  };
  globalThis.fetch = async () => ({ ok: true, json: async () => miniNet });
  await mockSelf.onmessage({ data: { url: 'http://localhost:8080/game/vaarnet.json' } });
  const last = posted[3];
  ok(last && last.msg.ok === true && last.msg.packed && last.msg.packed.nodeCount === 2 && last.msg.packed.edgeCount === 1, 'vaarnetworker packs valid vaarnet json');
  ok(Array.isArray(last.transfers) && last.transfers.length === 5 && last.transfers.every((b) => b instanceof ArrayBuffer), 'vaarnetworker passes 5 transferable ArrayBuffers');

  const rebuilt = await V.createVaarNetFromPackedAsync(last.msg.packed, {
    budgetMs: 4,
    yieldFrame: () => Promise.resolve(),
  });
  ok(rebuilt.nodes.length === 2 && rebuilt.edges.length === 1 && rebuilt.hubs.A === 0 && rebuilt.hubs.B === 1, 'worker-packed vaarnet rebuilds cleanly via createVaarNetFromPackedAsync');

  globalThis.self = origSelf;
}

globalThis.fetch = origFetch;
globalThis.location = origLocation;

console.log(`vaarload_cache_test: ${checks} checks, ${fails} failed`);
if (fails) process.exit(1);
