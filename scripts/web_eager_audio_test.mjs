// Verifies the dedicated eager web audio pack (web/audiopack.mjs, web/build.mjs,
// web/web.js) and boot-phase decode behavior in game/js/sfx/samples.js.
//   node scripts/web_eager_audio_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { eagerAudioPaths, buildAudioIndex } from '../web/audiopack.mjs';
import { SAMPLE_KEYS, eagerKeys, createSamples, DECODE_GAP_MS } from '../game/js/sfx/samples.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SFX_DIR = path.join(ROOT, 'game', 'audio', 'sfx');
const SFX_MANIFEST = JSON.parse(fs.readFileSync(path.join(SFX_DIR, 'manifest.json'), 'utf8'));

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
  } catch (e) {
    failed++;
    console.log('FAIL ' + name + ': ' + (e && e.stack ? e.stack : e));
  }
}

// Helper: copy real game/audio/sfx/*.ogg into a temp dir and run buildAudioIndex
function buildSfxFixture({ opusOnly = false, packMax = 4e6 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-eager-audio-'));
  const sfxOut = path.join(dir, 'audio', 'sfx');
  fs.mkdirSync(sfxOut, { recursive: true });
  const audioFiles = [];
  const opusOf = new Map();
  for (const k of SAMPLE_KEYS) {
    const file = SFX_MANIFEST.geluiden[k].bestand;
    const src = path.join(SFX_DIR, file);
    const dst = path.join(sfxOut, file);
    fs.copyFileSync(src, dst);
    audioFiles.push(dst);
    // Simulate Opus transcode by reusing the real Ogg file bytes
    opusOf.set(dst, { file: src, stereo: false });
  }
  const rel = (p) => path.relative(dir, p).split(path.sep).join('/');
  const eagerPaths = eagerAudioPaths(SFX_MANIFEST);
  const index = buildAudioIndex({
    audioFiles,
    opusOf,
    outDir: dir,
    eagerPaths,
    opusOnly,
    packMax,
    isMusic: () => false,
    rel,
  });
  fs.writeFileSync(path.join(dir, 'audio', 'index.json'), JSON.stringify(index));
  fs.copyFileSync(path.join(SFX_DIR, 'manifest.json'), path.join(sfxOut, 'manifest.json'));
  return { dir, index, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

// Helper: run web/web.js in a VM sandbox backed by a fixture directory and fake Cache Storage
function runWebLoader(
  fixtureDir,
  { opusOnly = false, canPlay = true, rttMs = 0, cacheStore = new Map(), indexOverride = null } = {},
) {
  const src = fs
    .readFileSync(path.join(ROOT, 'web', 'web.js'), 'utf8')
    .replace('__GDE_CACHE__', 'gde-test-cache')
    .replace('__GDE_SIZES__', '{}')
    .replace('__GDE_COUNTER__', "''")
    .replace('__GDE_HOME__', "''")
    .replace('__GDE_SILENT__', String(opusOnly))
    .replace("import('./js/boot.js')", "__importMain('./js/boot.js')");

  const requests = [];
  const cachePuts = [];
  const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

  const fakeCache = {
    async match(key) {
      const k = typeof key === 'string' ? key : key.url;
      const entry = cacheStore.get(k);
      if (!entry) return undefined;
      return { blob: async () => new Blob([entry.buf], { type: entry.type }) };
    },
    async put(key, res) {
      const k = typeof key === 'string' ? key : key.url;
      const buf = Buffer.from(await res.arrayBuffer());
      const type = res.headers && res.headers.get ? res.headers.get('content-type') : 'application/octet-stream';
      cacheStore.set(k, { buf, type });
      cachePuts.push(k);
    },
  };

  const nativeFetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const range = init && init.headers && (init.headers.Range || init.headers.range);
    requests.push({ url, range: range || null });
    await sleep(rttMs);
    const relPath = url.replace(/^http:\/\/localhost\//, '').split(/[?#]/)[0];
    if (relPath === 'audio/index.json' && indexOverride) {
      return new Response(JSON.stringify(indexOverride), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    const diskPath = path.join(fixtureDir, relPath);
    if (!fs.existsSync(diskPath)) return new Response('', { status: 404 });
    const data = fs.readFileSync(diskPath);
    if (range) {
      const m = /^bytes=(\d+)-(\d+)$/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = Number(m[2]);
        return new Response(data.subarray(start, end + 1), {
          status: 206,
          headers: { 'content-range': `bytes ${start}-${end}/${data.length}` },
        });
      }
    }
    return new Response(data, { status: 200 });
  };

  const status = {
    textContent: '',
    classList: {
      s: new Set(),
      add(c) {
        this.s.add(c);
      },
      contains(c) {
        return this.s.has(c);
      },
    },
  };
  class HTMLMediaElement {
    get src() {
      return '';
    }
    set src(v) {
      /* noop */
    }
    hasAttribute() {
      return false;
    }
    pause() {
      /* noop */
    }
    play() {
      return Promise.resolve();
    }
  }
  class Element {
    removeAttribute() {
      /* noop */
    }
  }

  const sandbox = {
    HTMLMediaElement,
    Element,
    Response,
    ReadableStream,
    Headers,
    Blob,
    DOMException: class extends Error {},
    URL,
    console,
    setTimeout,
    clearTimeout,
    Promise,
    Uint8Array,
    location: { search: '', hostname: 'localhost', href: 'http://localhost/' },
    navigator: {},
    caches: { open: async () => fakeCache },
    document: {
      baseURI: 'http://localhost/',
      createElement: (tag) =>
        tag === 'canvas'
          ? { getContext: () => ({}) }
          : {
              canPlayType: (t) => (canPlay && /opus/.test(t) ? 'probably' : ''),
              style: {},
              setAttribute() {},
              addEventListener() {},
              remove() {},
            },
      querySelector: (sel) => (/ld-status/.test(sel) ? status : null),
      querySelectorAll: () => [],
      body: { appendChild() {} },
    },
    __importMain: () => Promise.resolve({}),
  };
  sandbox.window = sandbox;
  sandbox.fetch = nativeFetch;
  sandbox.Audio = () => {};
  sandbox.Audio.prototype = HTMLMediaElement.prototype;

  vm.runInNewContext(src, sandbox);
  return { sandbox, requests, cachePuts, cacheStore };
}

await test('eagerAudioPaths resolves all 110 eager SFX files', async () => {
  const keys = eagerKeys();
  const paths = eagerAudioPaths(SFX_MANIFEST, keys);
  assert.equal(keys.length, 110, 'expected 110 eager keys');
  assert.equal(paths.size, 110, 'expected 110 eager paths');
  for (const p of paths) assert.match(p, /^audio\/sfx\/.+\.ogg$/);
});

await test('buildAudioIndex packs 110 eager clips into one eager-HASH.pack under PACK_MAX (dual & opusOnly)', async () => {
  for (const opusOnly of [false, true]) {
    const fx = buildSfxFixture({ opusOnly });
    try {
      const idx = fx.index;
      assert.ok(idx.eager, 'index.eager present');
      assert.equal(idx.eager.keys.length, 110, '110 eager keys in index.eager');
      const opusPackName = idx.packs[idx.eager.opus];
      assert.match(opusPackName, /^audio\/packs\/eager-[0-9a-f]{12}\.pack$/);
      const opusPackSize = fs.statSync(path.join(fx.dir, opusPackName)).size;
      assert.ok(opusPackSize > 100000 && opusPackSize < 4e6, `eager pack size ${opusPackSize} under 4 MB`);
      if (opusOnly) {
        assert.equal(idx.opusOnly, true);
        assert.equal(idx.eager.orig, undefined);
      } else {
        assert.equal(idx.opusOnly, undefined);
        const origPackName = idx.packs[idx.eager.orig];
        assert.match(origPackName, /^audio\/packs\/eager-[0-9a-f]{12}\.pack$/);
        assert.ok(fs.statSync(path.join(fx.dir, origPackName)).size < 4e6);
      }
      assert.equal(Object.keys(idx.files).length, SAMPLE_KEYS.length, 'all 375 clips in index.files');
      // Verify lazy clips are NOT in the eager pack
      const lazyKey = 'audio/sfx/' + SFX_MANIFEST.geluiden.regen_bui.bestand;
      assert.ok(!idx.eager.keys.includes(lazyKey), 'lazy clip not in eager keys');
      assert.notEqual(idx.files[lazyKey][0], idx.eager.opus, 'lazy clip not in eager pack');
      // Verify loose .ogg files were removed
      const remainingOgg = fs.readdirSync(path.join(fx.dir, 'audio', 'sfx')).filter((f) => f.endsWith('.ogg'));
      assert.equal(remainingOgg.length, 0, 'loose .ogg files removed after packing');
    } finally {
      fx.cleanup();
    }
  }
});

await test('buildAudioIndex enforces PACK_MAX ceiling on eager pack', async () => {
  assert.throws(() => {
    const fx = buildSfxFixture({ opusOnly: true, packMax: 100000 });
    fx.cleanup();
  }, /PACK_MAX/);
});

await test('web.js cold load fetches eager pack once (0 Range requests), slices all 110 clips, and caches asynchronously', async () => {
  const fx = buildSfxFixture({ opusOnly: true });
  try {
    const cacheStore = new Map();
    const { sandbox, requests, cachePuts } = runWebLoader(fx.dir, { opusOnly: true, cacheStore });
    const count = await sandbox.__gteWeb.preloadEager();
    assert.equal(count, 110, 'preloaded 110 eager clips');

    // Cache writes must be async (not blocking preloadEager resolution)
    assert.ok(cachePuts.length < 110, 'cache.put writes do not block preloadEager resolution');

    const packReqs = requests.filter((r) => r.url.includes('/audio/packs/'));
    const rangeReqs = requests.filter((r) => r.range !== null);
    assert.equal(packReqs.length, 1, 'exactly 1 HTTP request for the eager pack');
    assert.equal(rangeReqs.length, 0, '0 Range requests for eager clips');
    assert.match(
      (await sandbox.fetch('./' + fx.index.eager.keys[0])).headers.get('content-type'),
      /^audio\/ogg$/,
      'ogg keeps its own type, also on the Opus path',
    );

    // Fetch all 110 eager clips through intercepted window.fetch and verify exact bytes
    for (const relKey of fx.index.eager.keys) {
      const res = await sandbox.fetch('./' + relKey);
      assert.equal(res.ok, true, `fetch ${relKey} ok`);
      const got = Buffer.from(await res.arrayBuffer());
      const expected = fs.readFileSync(path.join(SFX_DIR, path.basename(relKey)));
      assert.equal(Buffer.compare(got, expected), 0, `exact bytes for ${relKey}`);
    }
    assert.equal(
      requests.filter((r) => r.url.includes('/audio/packs/')).length,
      1,
      'still only 1 pack request after fetching all 110 eager clips',
    );
    assert.equal(requests.filter((r) => r.range !== null).length, 0, 'still 0 Range requests');

    // Lazy clip outside EAGER_CATS still uses packSlice() Range request
    const lazyRes = await sandbox.fetch('./audio/sfx/' + SFX_MANIFEST.geluiden.regen_bui.bestand);
    assert.equal(lazyRes.ok, true);
    const lazyGot = Buffer.from(await lazyRes.arrayBuffer());
    const lazyExpected = fs.readFileSync(path.join(SFX_DIR, SFX_MANIFEST.geluiden.regen_bui.bestand));
    assert.equal(Buffer.compare(lazyGot, lazyExpected), 0, 'lazy clip bytes match');
    assert.equal(requests.filter((r) => r.range !== null).length, 1, 'lazy clip used 1 Range request');

    // Wait for background async cache writes to complete, then verify warm visit does 0 pack downloads
    for (let i = 0; i < 40 && cacheStore.size < 110; i++) await new Promise((r) => setTimeout(r, 15));
    assert.ok(cacheStore.size >= 110, `all 110 eager clips cached asynchronously (${cacheStore.size})`);

    const warm = runWebLoader(fx.dir, { opusOnly: true, cacheStore });
    const warmCount = await warm.sandbox.__gteWeb.preloadEager();
    assert.equal(warmCount, 110, 'warm visit resolved 110 clips from Cache Storage');
    assert.equal(
      warm.requests.filter((r) => r.url.includes('/audio/packs/')).length,
      0,
      'warm visit made 0 pack network requests',
    );
    const warmRes = await warm.sandbox.fetch('./' + fx.index.eager.keys[0]);
    assert.equal(warmRes.ok, true);
  } finally {
    fx.cleanup();
  }
});

await test('web.js coalesces concurrent eager fetches while preload is in flight and falls back without index.eager', async () => {
  const fx = buildSfxFixture({ opusOnly: false });
  try {
    // Concurrent fetch while preload is delayed by 40 ms RTT
    const { sandbox, requests } = runWebLoader(fx.dir, { opusOnly: false, rttMs: 40 });
    const firstKey = fx.index.eager.keys[0];
    const [r1, r2] = await Promise.all([sandbox.fetch('./' + firstKey), sandbox.fetch('./' + fx.index.eager.keys[1])]);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(
      requests.filter((r) => r.url.includes('/audio/packs/')).length,
      1,
      'coalesced into 1 eager pack fetch',
    );
    assert.equal(requests.filter((r) => r.range !== null).length, 0, '0 Range requests during concurrent boot fetch');

    // Legacy index without eager field falls back to packSlice() Range requests
    const legacyIndex = { packs: fx.index.packs, files: fx.index.files, music: fx.index.music };
    const legacy = runWebLoader(fx.dir, { opusOnly: false, indexOverride: legacyIndex });
    assert.equal(await legacy.sandbox.__gteWeb.preloadEager(), 0);
    const lr = await legacy.sandbox.fetch('./' + firstKey);
    assert.equal(lr.ok, true);
    assert.equal(legacy.requests.filter((r) => r.range !== null).length, 1, 'legacy index falls back to Range request');
  } finally {
    fx.cleanup();
  }
});

await test('samples.js skips DECODE_GAP_MS during boot warm-up, keeps it for lazy decodes, and finishes < 1000 ms at 40 ms RTT', async () => {
  const fx = buildSfxFixture({ opusOnly: true });
  try {
    const { sandbox, requests } = runWebLoader(fx.dir, { opusOnly: true, rttMs: 40 });
    const fakeCtx = {
      decodeAudioData: async (ab) => ({ duration: 0.5, length: 24000, numberOfChannels: 1, bytes: ab.byteLength }),
    };
    const samples = createSamples(fakeCtx, {
      fetchFn: (url) => sandbox.fetch(url),
      gapMs: DECODE_GAP_MS,
    });

    const t0 = performance.now();
    await samples.start();
    const bootMs = performance.now() - t0;

    assert.equal(samples.stats.ready, true, 'samples ready after start()');
    assert.equal(samples.stats.eagerDone, 110, 'all 110 eager clips decoded');
    assert.equal(samples.stats.mislukt, 0, '0 failed clips');
    assert.ok(
      bootMs < 1000,
      `boot warm-up took ${Math.round(bootMs)} ms (expected < 1000 ms, would be > 5700 ms before)`,
    );
    assert.equal(requests.filter((r) => r.url.includes('/audio/packs/')).length, 1, '1 eager pack request');
    assert.equal(requests.filter((r) => r.range !== null).length, 0, '0 Range requests during boot');

    // Verify lazy runtime decodes AFTER start() still observe DECODE_GAP_MS
    const lazyKeys = ['regen_bui', 'regen_dak', 'wind_gras', 'zomer_vogels'];
    const tLazy0 = performance.now();
    for (const k of lazyKeys) samples.has(k);
    // Wait until all 4 lazy clips have decoded
    for (let i = 0; i < 100 && !lazyKeys.every((k) => samples.has(k)); i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    const lazyMs = performance.now() - tLazy0;
    assert.ok(
      lazyKeys.every((k) => samples.has(k)),
      'lazy clips decoded',
    );
    assert.ok(
      lazyMs >= (lazyKeys.length - 1) * DECODE_GAP_MS * 0.7,
      `lazy runtime decodes kept DECODE_GAP_MS (${Math.round(lazyMs)} ms)`,
    );
  } finally {
    fx.cleanup();
  }
});

console.log(
  failed
    ? `web_eager_audio_test: ${failed} FAIL (${passed}/${passed + failed})`
    : `web_eager_audio_test: ok (${passed}/${passed})`,
);
process.exit(failed ? 1 : 0);
