// Browser-only loader (web build, see web/build.mjs). Runs before the game:
// - registers the service worker (sw.js) and waits until it controls the page,
//   so the very first visit already lands in the cache;
// - resolves audio URLs the game asks for (audio/**.mp3|wav) to Opus or the
//   original, out of the packs in audio/index.json, only when a clip plays;
// - shows real download sizes for the map data on the loading screen;
// - then imports js/main.js.
(() => {
  const CACHE = '__GDE_CACHE__';
  const SIZES = __GDE_SIZES__;
  const BASE = new URL('./', document.baseURI).href;
  const probe = document.createElement('audio');
  // #1427: the Pages build has only Opus clips (ADR 0048); a browser without Opus-in-WebM stays silent, so it gets a notice
  const OPUS_ONLY = __GDE_SILENT__;
  const CAN_OPUS = probe.canPlayType('audio/webm; codecs="opus"');
  // A browser that answers 'maybe' (older Safari builds, some embedded views) still tries Opus in an Opus-only build:
  // there is nothing else to play, so a try beats certain silence. If it cannot decode, the notice comes then.
  const OPUS_GUESS = OPUS_ONLY && CAN_OPUS === 'maybe';
  const OPUS = !/[?&]mp3\b/.test(location.search) && (CAN_OPUS === 'probably' || OPUS_GUESS);
  const nativeFetch = window.fetch.bind(window);
  // home: where the choice page with the downloads is, relative to this page ('../' on Pages, where the game lives under play/; '' = none, so no Downloaden items)
  // counter: the site code of the anonymous page count (js/webcount.js, ADR 0055); '' = no counting
  window.__gteWeb = { cache: CACHE, opus: OPUS, clips: 0, bytes: 0, counter: __GDE_COUNTER__, home: __GDE_HOME__ };

  let cacheP = null;
  const openCache = () => (cacheP = cacheP || (window.caches ? caches.open(CACHE).catch(() => null) : Promise.resolve(null)));

  // --- audio ---------------------------------------------------------------
  let indexP = null;
  const audioIndex = () => (indexP = indexP || nativeFetch(BASE + 'audio/index.json').then((r) => r.json()).catch((e) => { indexP = null; throw e; }));

  const keyOf = (u) => {
    let href;
    try { href = new URL(String(u), document.baseURI).href; } catch (e) { return null; }
    if (!href.startsWith(BASE)) return null;
    let k = href.slice(BASE.length).split(/[?#]/)[0];
    try { k = decodeURIComponent(k); } catch (e) { /* keep */ }
    return /^audio\/.+\.(mp3|wav|ogg)$/i.test(k) ? k : null;
  };
  const origType = (key) => (/\.wav$/i.test(key) ? 'audio/wav' : /\.ogg$/i.test(key) ? 'audio/ogg' : 'audio/mpeg');
  const opusType = (key) => (/\.ogg$/i.test(key) ? 'audio/ogg' : 'audio/webm'); // web/build.mjs keeps Ogg as it is

  // packs fetched whole where the server ignored Range
  const wholePacks = new Map();
  async function packSlice(pack, off, len, type) {
    const url = BASE + pack;
    const ck = url + '?at=' + off;
    const cache = await openCache();
    const hit = cache && await cache.match(ck);
    if (hit) return hit.blob();
    let buf;
    if (!wholePacks.has(url)) {
      const r = await nativeFetch(url, { headers: { Range: `bytes=${off}-${off + len - 1}` } });
      if (r.status === 206) buf = await r.arrayBuffer();
      else if (r.ok) wholePacks.set(url, r.arrayBuffer());
      else throw new Error(r.status + ' ' + pack);
    }
    if (!buf) buf = (await wholePacks.get(url)).slice(off, off + len);
    window.__gteWeb.bytes += len;
    const blob = new Blob([buf], { type });
    if (cache) cache.put(ck, new Response(blob, { headers: { 'content-type': type } })).catch(() => {});
    return blob;
  }

  const blobs = new Map();
  const eagerBlobs = new Map();
  const eagerPackId = (idx) => (idx && idx.eager ? (OPUS ? idx.eager.opus : idx.eager.orig) : null);
  const isEagerEntry = (idx, e) => {
    const pid = eagerPackId(idx);
    if (pid === null || pid === undefined || !e) return false;
    return (OPUS ? e[0] : e[3]) === pid;
  };

  function cacheClipsAsync(cache, items) {
    if (!cache || !items.length) return;
    let i = 0;
    const step = () => {
      const end = Math.min(i + 8, items.length);
      const batch = [];
      while (i < end) {
        const [ck, blob, type] = items[i++];
        batch.push(cache.put(ck, new Response(blob, { headers: { 'content-type': type } })).catch(() => {}));
      }
      if (i < items.length) Promise.all(batch).then(() => setTimeout(step, 0));
    };
    setTimeout(step, 0);
  }

  let eagerP = null;
  function preloadEagerAudio() {
    if (eagerP) return eagerP;
    eagerP = (async () => {
      const idx = await audioIndex();
      if (!idx || !idx.eager) return 0;
      if (!OPUS && idx.opusOnly) return 0;
      const pid = eagerPackId(idx);
      if (pid === null || pid === undefined) return 0;
      const pack = idx.packs[pid];
      if (!pack) return 0;
      const url = BASE + pack;
      const keys = Array.isArray(idx.eager.keys) ? idx.eager.keys : Object.keys(idx.files).filter((k) => isEagerEntry(idx, idx.files[k]));
      const members = [];
      for (const key of keys) {
        const e = idx.files[key];
        if (!e) continue;
        const off = OPUS ? e[1] : e[4];
        const len = OPUS ? e[2] : e[5];
        if (off === undefined || len === undefined) continue;
        const type = OPUS ? opusType(key) : origType(key);
        members.push({ key, off, len, type, ck: url + '?at=' + off });
      }
      if (!members.length) return 0;

      // Warm Cache Storage fast path: avoid re-downloading the pack when all clips are already cached
      const cache = await openCache();
      if (cache) {
        const firstHit = await cache.match(members[0].ck).catch(() => null);
        if (firstHit) {
          const rest = await Promise.all(members.slice(1).map((m) => cache.match(m.ck).catch(() => null)));
          const hits = [firstHit, ...rest];
          if (hits.every(Boolean)) {
            const cachedBlobs = await Promise.all(hits.map((h) => h.blob()));
            for (let i = 0; i < members.length; i++) {
              eagerBlobs.set(members[i].key, cachedBlobs[i]);
              blobs.set(members[i].key, Promise.resolve(cachedBlobs[i]));
            }
            window.__gteWeb.eagerPack = pack;
            return members.length;
          }
        }
      }

      // Cold path: download the entire eager pack in one HTTP request and slice all clips in memory
      const r = await nativeFetch(url);
      if (!r.ok) throw new Error(r.status + ' ' + pack);
      const buf = await r.arrayBuffer();
      window.__gteWeb.bytes += buf.byteLength;
      const toCache = [];
      for (const m of members) {
        const blob = new Blob([buf.slice(m.off, m.off + m.len)], { type: m.type });
        eagerBlobs.set(m.key, blob);
        blobs.set(m.key, Promise.resolve(blob));
        if (cache) toCache.push([m.ck, blob, m.type]);
      }
      window.__gteWeb.eagerPack = pack;
      cacheClipsAsync(cache, toCache);
      return members.length;
    })().catch((e) => { eagerP = null; throw e; });
    return eagerP;
  }
  window.__gteWeb.preloadEager = preloadEagerAudio;

  function clipBlob(key) {
    if (!blobs.has(key)) {
      blobs.set(key, (async () => {
        const idx = await audioIndex();
        // an Opus-only build (Pages) has no mp3/wav to fall back on: the clip stays silent
        if (!OPUS && idx.opusOnly) throw new Error('no Opus support in an Opus-only build: ' + key);
        const music = idx.music[key];
        if (music) {
          const r = await nativeFetch(BASE + (OPUS ? music : key));
          if (!r.ok) throw new Error(r.status + ' ' + key);
          return r.blob();
        }
        const e = idx.files[key];
        if (!e) throw new Error('not in audio index: ' + key);
        if (isEagerEntry(idx, e)) {
          await preloadEagerAudio().catch(() => {});
          if (eagerBlobs.has(key)) {
            window.__gteWeb.clips++;
            return eagerBlobs.get(key);
          }
        }
        window.__gteWeb.clips++;
        if (OPUS) return packSlice(idx.packs[e[0]], e[1], e[2], opusType(key));
        return packSlice(idx.packs[e[3]], e[4], e[5], origType(key));
      })());
      blobs.get(key).catch(() => blobs.delete(key));
    }
    return blobs.get(key);
  }
  const urls = new Map();
  function clipUrl(key) {
    if (!urls.has(key)) {
      urls.set(key, clipBlob(key).then((b) => URL.createObjectURL(b)));
      urls.get(key).catch(() => urls.delete(key));
    }
    return urls.get(key);
  }

  // <audio>: an audio/ URL is only remembered; the clip is fetched when the
  // game calls play(), so the 14 G-Music elements made up front stay empty
  const M = HTMLMediaElement.prototype;
  const srcDesc = Object.getOwnPropertyDescriptor(M, 'src');
  const nativePlay = M.play, nativePause = M.pause, removeAttr = Element.prototype.removeAttribute;
  Object.defineProperty(M, 'src', {
    configurable: true,
    enumerable: true,
    get() { return this.gteWant || srcDesc.get.call(this); },
    set(v) {
      const key = keyOf(v);
      if (!key) { this.gteKey = this.gteWant = this.gteSet = null; srcDesc.set.call(this, v); return; }
      this.gteKey = key;
      this.gteWant = new URL(String(v), document.baseURI).href;
      this.gteSet = null;
      if (this.hasAttribute('src')) removeAttr.call(this, 'src');
    },
  });
  M.removeAttribute = function (name) {
    if (String(name).toLowerCase() === 'src') this.gteKey = this.gteWant = this.gteSet = null;
    return removeAttr.call(this, name);
  };
  M.pause = function () { this.gteHold = true; return nativePause.call(this); };
  M.play = function () {
    const key = this.gteKey;
    this.gteHold = false;
    if (!key || this.gteSet === key) return nativePlay.call(this);
    const want = this.gteWant;
    return clipUrl(key).catch(() => want).then((url) => {
      if (this.gteKey !== key) throw new DOMException('source changed', 'AbortError');
      if (this.gteSet !== key) { this.gteSet = key; srcDesc.set.call(this, url); }
      if (this.gteHold) throw new DOMException('paused before it loaded', 'AbortError');
      const p = nativePlay.call(this);
      // the guess was wrong: this browser cannot decode the Opus clips after all, so say so (once)
      if (OPUS_GUESS && p && p.catch) p.catch((e) => { if (e && e.name === 'NotSupportedError') soundNotice(); });
      return p;
    });
  };
  const NativeAudio = window.Audio;
  function Audio(src) {
    const el = new NativeAudio();
    if (src !== undefined) el.src = src;
    return el;
  }
  Audio.prototype = NativeAudio.prototype;
  window.Audio = Audio;

  // --- fetch: audio clips, and download progress for the essentials --------
  const status = () => document.querySelector('#loading .ld-status');
  const total = Object.values(SIZES).reduce((a, b) => a + b, 0);
  let got = 0, open = 0;
  const fmt = (n) => (n / 1e6).toFixed(1).replace('.', ',');
  function paint() {
    const s = status();
    if (!s || s.classList.contains('error')) return;
    s.textContent = open ? `Grunn downloaden… ${fmt(got)} / ${fmt(total)} MB` : 'Grunn laden…';
  }
  function counted(res, size) {
    if (!res.ok || !res.body) return res;
    open++;
    const reader = res.body.getReader();
    const body = new ReadableStream({
      async pull(ctl) {
        const { done, value } = await reader.read();
        if (done) { open--; paint(); ctl.close(); return; }
        got += value.length;
        paint();
        ctl.enqueue(value);
      },
      cancel(r) { open--; return reader.cancel(r); },
    });
    // the decoded size: a gzip-served file reports its compressed length
    const headers = new Headers(res.headers);
    headers.set('content-length', String(size));
    headers.delete('content-encoding');
    return new Response(body, { status: res.status, statusText: res.statusText, headers });
  }
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
    const key = url && keyOf(url);
    if (key) return clipBlob(key).then((b) => new Response(b, { headers: { 'content-type': b.type } }), () => nativeFetch(input, init));
    let size = 0;
    try {
      const href = new URL(url, document.baseURI).href;
      if (href.startsWith(BASE)) size = SIZES[href.slice(BASE.length).split(/[?#]/)[0]] || 0;
    } catch (e) { /* not a URL */ }
    return size ? nativeFetch(input, init).then((r) => counted(r, size)) : nativeFetch(input, init);
  };

  // --- service worker, then the game ---------------------------------------
  const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
  async function worker() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext || /[?&]nosw\b/.test(location.search)) return;
    const sw = navigator.serviceWorker;
    const controlled = new Promise((r) => sw.addEventListener('controllerchange', r, { once: true }));
    const reg = await sw.register('sw.js');
    // a new build installs and takes over before the game loads a single file
    if (sw.controller) await Promise.race([reg.update().catch(() => {}), timeout(2500)]);
    // #1490: with a module pack the install also downloads the pack (a few MB): wait longer for it than for the shell alone
    if (!sw.controller || reg.installing || reg.waiting) await Promise.race([controlled, timeout('__GDE_PACK__'.startsWith('js/') ? 40000 : 8000)]);
  }
  // Zonder WebGL start het spel nooit: zeg dat meteen in het Nederlands, in plaats van eerst 16 MB te laden en
  // dan "Error creating WebGL context" te tonen (webcheck 28-11). Dezelfde tekst staat in game/js/loaderror.js.
  const WEBGL_MESSAGE = 'Je browser kan geen 3D-beeld maken (WebGL). Zet hardwareversnelling aan of probeer een andere browser.';
  function webglOk() {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
      const lose = gl && gl.getExtension && gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();   // the probe context must not count against the browser's limit of live contexts
      return !!gl;
    } catch (e) { return false; }
  }
  function start() {
    const s = status();
    if (!webglOk()) {
      if (s) { s.textContent = WEBGL_MESSAGE; s.classList.add('error'); }
      return;
    }
    if (s) s.textContent = 'Grunn laden…';
    preloadEagerAudio().catch(() => {});
    import('./js/boot.js').catch((e) => {
      const st = status();
      if (st) { st.textContent = 'Fout bij laden: ' + e.message; st.classList.add('error'); }
    });
  }
  // #1427: a small, clickable notice (once per visit) that this browser cannot play the game's sound
  const SOUND_MESSAGE = 'Geluid werkt niet in deze browser. Werk je browser bij of probeer een andere browser.';
  function soundNotice() {
    if (window.__gteWeb.soundNotice) return;   // once per visit
    const b = document.createElement('div');
    b.id = 'gde-sound-notice';
    b.setAttribute('role', 'status');
    b.textContent = SOUND_MESSAGE;
    b.title = 'Klik om te sluiten.';
    b.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:2147483000;max-width:90vw;padding:8px 14px;font:15px var(--ds-font-zeef-tekst);text-align:center;color:var(--ds-c-ink-inkt);background:var(--ds-c-ink-papier);border:2px solid var(--ds-c-ink-inkt);cursor:pointer';
    b.addEventListener('click', () => b.remove());
    (document.body || document.documentElement).appendChild(b);
    window.__gteWeb.soundNotice = SOUND_MESSAGE;
  }
  // GitHub Pages: een kleine, wegklikbare melding dat dit de webversie in preview is. Alleen tekst,
  // geen verzoek naar buiten (geen telemetrie); niet in de APK of lokaal, daar is hij niet waar.
  function previewBadge() {
    if (!/\.github\.io$/.test(location.hostname)) return;
    const b = document.createElement('div');
    b.textContent = 'Webversie (preview)';
    b.title = window.__gteWeb && window.__gteWeb.counter ? 'Dit is de webversie in preview. Alleen een anonieme paginatelling (geen cookies, geen naam, geen IP-adres opgeslagen); uit te zetten in Instellingen. Klik om te sluiten.' : 'Dit is de webversie in preview. Geen telemetrie: alleen openbaar gehoste bestanden. Klik om te sluiten.';
    b.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99999;padding:3px 8px;font:13px var(--ds-font-zeef-tekst);color:var(--ds-c-ink-inkt);background:var(--ds-c-ink-papier);border:2px solid var(--ds-c-ink-inkt);cursor:pointer';
    b.addEventListener('click', () => b.remove());
    setTimeout(() => b.remove(), 20000);
    (document.body || document.documentElement).appendChild(b);
  }
  previewBadge();
  // #1610: een nieuwe uitgave neemt de pagina over terwijl het spel draait (skipWaiting en claim in sw.js): bestanden die het spel daarna
  // nog laadt komen uit de nieuwe bouw, naast de oude die al draait. Een pagina die al onder een worker stond zegt dat één keer,
  // zodat de speler zelf herlaadt (het spel bewaart zijn stand). Bij een eerste bezoek is er geen oude bouw en komt er niets.
  const NIEUW_MESSAGE = 'Er is een nieuwe versie van het spel. Sla op en laad de pagina opnieuw om hem te gebruiken.';
  function nieuweVersieMelding() {
    const sw = navigator && navigator.serviceWorker;
    if (!sw || !sw.controller || typeof sw.addEventListener !== 'function') return;
    sw.addEventListener('controllerchange', () => {
      if (window.__gteWeb.nieuweVersie || window.__gteWeb.switching) return;
      window.__gteWeb.nieuweVersie = NIEUW_MESSAGE;
      const b = document.createElement('div');
      b.id = 'gde-nieuwe-versie';
      b.setAttribute('role', 'status');
      b.textContent = NIEUW_MESSAGE;
      b.title = 'Klik om te sluiten.';
      b.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483000;max-width:90vw;padding:8px 14px;font:15px var(--ds-font-zeef-tekst);text-align:center;color:var(--ds-c-ink-inkt);background:var(--ds-c-ink-papier);border:2px solid var(--ds-c-ink-inkt);cursor:pointer';
      b.addEventListener('click', () => b.remove());
      (document.body || document.documentElement).appendChild(b);
    });
  }
  nieuweVersieMelding();
  // #1610: the first visit after a release. The page is new (network first) but the old worker still serves the old files,
  // so starting right away mixed both builds. A page that is already controlled asks for the update first; if there is one,
  // the new worker takes over and the page reloads once, before the game loads a single module. Offline, slow or no new
  // build: the game just starts. Once per old cache name (sessionStorage), so this can never loop.
  const RELOAD_KEY = 'gde-update-reload';
  async function switchToNewBuild() {
    const sw = navigator.serviceWorker;
    if (!window.isSecureContext || /[?&]nosw\b/.test(location.search)) return false;
    try {
      if (sessionStorage.getItem(RELOAD_KEY) === CACHE) return false;
      const reg = await Promise.race([sw.getRegistration(), timeout(2500)]);
      if (!reg) return false;
      const controlled = new Promise((r) => sw.addEventListener('controllerchange', () => r(true), { once: true }));
      await Promise.race([reg.update(), timeout(2500)]);
      if (!reg.installing && !reg.waiting) return false;
      window.__gteWeb.switching = true;
      const st = status();
      if (st) st.textContent = 'Nieuwe versie laden…';
      if (await Promise.race([controlled, timeout(40000)])) {
        sessionStorage.setItem(RELOAD_KEY, CACHE);
        location.reload();
        return true;
      }
    } catch (e) { /* offline or storage blocked: start the build we have */ }
    window.__gteWeb.switching = false;
    return false;
  }
  if (OPUS_ONLY && !OPUS) soundNotice();
  const s = status();
  if (s) s.textContent = 'Opstarten…';
  // #657: de eerste module hoeft niet op de service worker te wachten; die
  // installeert op de achtergrond en pakt de volgende start.
  // #1428: the modules of the first visit are loaded before the service worker controls the page, so they were
  // never cached: the second visit downloaded everything again (measured 29-11). A little after the start, and
  // only when the worker controls the page, the page asks for each module once more; the worker caches it
  // (a revalidation: Pages answers 304 from the browser cache, so hardly any bytes). Slowly, two at a time.
  async function warmCache() {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller || !window.caches) return;
    const cache = await openCache();
    if (!cache) return;
    const urls = [...document.querySelectorAll('link[rel="modulepreload"]')].map((l) => l.href).filter((u) => u.startsWith(BASE));
    const todo = [];
    for (const u of urls) if (!(await cache.match(u))) todo.push(u);
    let i = 0;
    await Promise.all([0, 1].map(async () => {
      while (i < todo.length) { try { await (await nativeFetch(todo[i++])).arrayBuffer(); } catch (e) { /* offline or gone: the next visit tries again */ } }
    }));
  }
  function go() {
    start();
    worker().then(() => timeout(15000)).then(warmCache).catch((e) => console.warn('service worker', e));
  }
  if (navigator.serviceWorker && navigator.serviceWorker.controller) switchToNewBuild().then((reloading) => { if (!reloading) go(); });
  else go();
})();
