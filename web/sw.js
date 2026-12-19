// Service worker of the web build (web/build.mjs stamps the cache name: the
// version plus a hash of every file). At install only the shell is precached
// (the page, the loader and the fonts); every other file is cached the first
// time the game asks for it, so a second visit and offline play read from the
// cache and a new build gets a new cache while the old one is deleted (#757).
// The page: network first (offline falls back to the cache). Audio packs are
// read in slices by web.js, which caches the clips itself.
const CACHE = '__GDE_CACHE__';
const SCOPE = self.registration.scope;

// what the page loads before this worker controls it on the first visit
const SHELL = __GDE_PRECACHE__;

// #1490: with a module pack (web/build.mjs --pack) the first-wave modules arrive as ONE file (scripts/lib/modulepack.mjs) and
// are put in the cache under their normal addresses; every import then comes from the cache. Without a pack (the unstamped
// value) or when it fails (network, truncated file) nothing changes: the modules load one by one as before.
const PACK = '__GDE_PACK__';
const MIME = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json' };
async function installPack(cache) {
  if (!PACK.startsWith('js/')) return 0;
  try {
    const res = await fetch(new URL(PACK, SCOPE));
    if (!res.ok) return 0;
    const u = new Uint8Array(await res.arrayBuffer());
    if (u.length < 12 || String.fromCharCode(...u.subarray(0, 8)) !== 'GDEPK001') return 0;
    const hl = new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(8, true);
    const head = JSON.parse(new TextDecoder().decode(u.subarray(12, 12 + hl)));
    const base = 12 + hl;
    if (head.v !== 1 || base + head.size !== u.length) return 0;
    await Promise.all(head.files.map(([p, begin, len]) => cache.put(new URL(p, SCOPE).href, new Response(u.subarray(base + begin, base + begin + len),
      { status: 200, headers: { 'content-type': MIME[p.slice(p.lastIndexOf('.') + 1)] || 'application/octet-stream' } }))));
    return head.files.length;
  } catch (err) { return 0; }
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await installPack(cache);
    await Promise.all(SHELL.map((f) => fetch(new URL(f, SCOPE), { cache: 'no-cache' })
      .then((res) => res.ok && cache.put(f ? new URL(f, SCOPE).href : SCOPE, res)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // 'gte-vi-*': the cache names before 0.29
    for (const k of await caches.keys()) if ((k.startsWith('gde-') || k.startsWith('gte-vi-')) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function fromNetwork(req, cache) {
  // revalidate, so a build never mixes in files from the HTTP cache
  const res = await fetch(req, { cache: 'no-cache' });
  if (res.status === 200 && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
  return res;
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  return hit || fromNetwork(req, cache);
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.status === 200) cache.put(SCOPE, res.clone()).catch(() => {});
    return res;
  } catch (e) {
    const hit = await cache.match(SCOPE);
    if (hit) return hit;
    throw e;
  }
}

// #1428: the map parts (.gdp) are read in byte ranges (tilestore.js HttpSource). A 206 cannot go into the Cache API,
// so every range came from the network again, also on a second visit (7 MB for the city before the menu). The slice is
// kept as a 200 of exactly that length under its own key; tilestore takes a 200 of the asked length as the slice.
// The ranges of a build never change (a new build has a new cache), so a hit is always the right bytes.
const RANGE = /^bytes=(\d+)-(\d+)$/;
async function rangeCached(req, range) {
  const cache = await caches.open(CACHE);
  const key = req.url.split('#')[0] + (req.url.includes('?') ? '&' : '?') + 'gde-range=' + range[1] + '-' + range[2];
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  const len = +range[2] - +range[1] + 1;
  if (res.status === 206 && res.type === 'basic') {
    const buf = await res.arrayBuffer();
    if (buf.byteLength === len) cache.put(key, new Response(buf, { status: 200, headers: { 'content-type': 'application/octet-stream' } })).catch(() => {});
    return new Response(buf, { status: 206, statusText: res.statusText, headers: res.headers });
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  const path = req.url.slice(SCOPE.length).split(/[?#]/)[0];
  if (req.mode === 'navigate') { if (path === '' || path === 'index.html') e.respondWith(networkFirst(req)); return; }
  if (req.headers.has('range')) {
    const range = path.endsWith('.gdp') && RANGE.exec(req.headers.get('range'));
    if (range) e.respondWith(rangeCached(req, range));
    return;
  }
  if (path.endsWith('.pack') || path === 'sw.js') return;
  e.respondWith(cacheFirst(req));
});
