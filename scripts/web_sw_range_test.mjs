// #1428: de service worker bewaart de kaartdelen (.gdp, gelezen met Range) als 200 van precies die lengte, zodat een tweede
// bezoek ze uit de cache haalt in plaats van 7 MB opnieuw van het net. web/sw.js draait hier echt in een vm met een nep-worker
// (Cache API, fetch, Request en Response van Node).
//   node scripts/web_sw_range_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let n = 0, fails = 0;
const ok = async (wat, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL ' + wat + ': ' + e.message); } };
const SCOPE = 'http://localhost/GDE-Groningen/play/';
const FILE = new Uint8Array(1000).map((_, i) => i & 255);

function worker() {
  const store = new Map(), net = [], listeners = {};
  const cache = {
    match: async (k) => { const r = store.get(typeof k === 'string' ? k : k.url); return r ? r.clone() : undefined; },
    put: async (k, r) => { store.set(typeof k === 'string' ? k : k.url, r); },
  };
  const fetchNep = async (req) => {
    net.push(req.url);
    const m = /^bytes=(\d+)-(\d+)$/.exec(req.headers.get('range') || '');
    if (!m) return Object.defineProperty(new Response(FILE.slice(), { status: 200 }), 'type', { value: 'basic' });
    const body = FILE.slice(+m[1], +m[2] + 1);
    const res = new Response(body, { status: 206, headers: { 'content-range': `bytes ${m[1]}-${m[2]}/${FILE.length}` } });
    return Object.defineProperty(res, 'type', { value: 'basic' });
  };
  const self = { registration: { scope: SCOPE }, addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim() {} } };
  const bron = fs.readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8').replace("'__GDE_CACHE__'", "'gde-test'").replace('__GDE_PRECACHE__', '[]');
  vm.runInNewContext(bron, { self, caches: { open: async () => cache, keys: async () => [], delete: async () => true }, fetch: fetchNep, Response, Request, URL, Promise, console });
  // a fetch event: returns the response the worker gives, or null when it leaves the request to the browser
  const vraag = async (pad, range) => {
    const request = new Request(SCOPE + pad, range ? { headers: { range } } : {});
    let p = null;
    listeners.fetch({ request, respondWith: (x) => { p = x; } });
    return p ? await p : null;
  };
  return { vraag, net, store };
}

await ok('een range van een kaartdeel gaat de eerste keer naar het net en daarna uit de cache', async () => {
  const w = worker();
  const a = await w.vraag('world/stad-1.gdp', 'bytes=100-199');
  assert.equal(a.status, 206);
  assert.deepEqual([...new Uint8Array(await a.arrayBuffer())], [...FILE.slice(100, 200)]);
  await new Promise((r) => setTimeout(r, 0));
  const b = await w.vraag('world/stad-1.gdp', 'bytes=100-199');
  assert.equal(w.net.length, 1, 'tweede keer geen netverzoek');
  assert.equal(b.status, 200, 'uit de cache als 200');
  const buf = new Uint8Array(await b.arrayBuffer());
  assert.equal(buf.length, 100, 'precies de gevraagde lengte (tilestore neemt dan het stuk zoals het is)');
  assert.deepEqual([...buf], [...FILE.slice(100, 200)]);
});
await ok('een andere range van hetzelfde bestand is een eigen sleutel', async () => {
  const w = worker();
  await w.vraag('world/stad-1.gdp', 'bytes=0-9');
  await new Promise((r) => setTimeout(r, 0));
  const b = await w.vraag('world/stad-1.gdp', 'bytes=10-19');
  assert.equal(w.net.length, 2);
  assert.deepEqual([...new Uint8Array(await b.arrayBuffer())], [...FILE.slice(10, 20)]);
});
await ok('ranges van andere bestanden (audiopakken) laat de worker aan de browser', async () => {
  const w = worker();
  assert.equal(await w.vraag('audio/pack-1.bin', 'bytes=0-9'), null);
  assert.equal(await w.vraag('world/stad-1.gdp', 'bytes=5-'), null, 'een open range valt buiten de regel');
});
await ok('tilestore neemt een 200 van de gevraagde lengte als het stuk (het contract waar de cache op leunt)', async () => {
  const ts = fs.readFileSync(new URL('../game/js/tilestore.js', import.meta.url), 'utf8');
  assert.match(ts, /res\.status === 206 \|\| buf\.length === len \? buf : buf\.subarray\(off, off \+ len\)/);
});

console.log(fails ? `web_sw_range_test: ${fails} FOUT` : `web_sw_range_test: ${n}/${n} ok`);
process.exitCode = fails ? 1 : 0;
