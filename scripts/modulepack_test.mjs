// Modulepak (#1490, #1072): het pak (scripts/lib/modulepack.mjs) en de losse modules gedragen zich gelijk.
//   1. vorm: heen en terug is byte voor byte gelijk, afgekapte en vreemde pakken worden geweigerd, de volgorde is vast
//   2. de lijst van het echte spel: alleen de modules van de eerste golf, geen dev-hulpen, geen dubbele
//   3. gedrag in Node: een kleine modulegraaf met een cirkel, top-level await, een dynamische import en import.meta.url draait
//      eenmaal van losse bestanden en eenmaal uit het pak (de bestanden zijn dan weg, de hooks leveren de bron): zelfde logboek,
//      zelfde volgorde. Dezelfde proef met echte modules van het spel (exports gelijk).
//   4. de service worker (web/sw.js in een vm) pakt het pak uit in de cache, haalt daarna geen enkele module meer van het net,
//      en valt bij een kapot pak of zonder pak terug op het gewone laden
//   node scripts/modulepack_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { packFiles, readPack, packList, mimeOf } from './lib/modulepack.mjs';
import { modulePreloadTags, reachableFromMain } from '../web/preload.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = async (wat, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL ' + wat + ': ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')); } };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gde-modulepack-'));

// 1. vorm
await ok('heen en terug is byte voor byte gelijk, ook met lege en binaire bestanden', () => {
  const entries = [{ path: 'js/a.js', data: Buffer.from('export const a = 1;\n') }, { path: 'js/leeg.js', data: Buffer.alloc(0) },
    { path: 'js/b/c.js', data: Buffer.from([0, 255, 10, 13, 128]) }];
  const buf = packFiles(entries);
  const p = readPack(buf);
  assert.ok(p);
  assert.deepEqual([...p.files.keys()], entries.map((e) => e.path), 'de volgorde blijft zoals gegeven');
  for (const e of entries) assert.deepEqual(Buffer.from(p.get(e.path)), Buffer.from(e.data), e.path);
  assert.equal(p.get('js/onbekend.js'), null);
  assert.deepEqual(packFiles(entries), buf, 'hetzelfde pak voor dezelfde invoer');
});
await ok('een afgekapt, vreemd of leeg pak wordt geweigerd', () => {
  const buf = packFiles([{ path: 'js/a.js', data: Buffer.from('x'.repeat(100)) }]);
  assert.equal(readPack(buf.subarray(0, buf.length - 1)), null);
  assert.equal(readPack(Buffer.concat([buf, Buffer.from('x')])), null);
  assert.equal(readPack(Buffer.from('GDEPK002' + 'x'.repeat(20))), null);
  assert.equal(readPack(Buffer.alloc(0)), null);
  assert.throws(() => packFiles([{ path: 'js/a.js', data: Buffer.alloc(1) }, { path: 'js/a.js', data: Buffer.alloc(1) }]), /dubbel/);
});
await ok('mimetypes voor wat in het pak kan zitten', () => {
  assert.equal(mimeOf('js/a.js'), 'text/javascript');
  assert.equal(mimeOf('js/hud.css'), 'text/css');
  assert.equal(mimeOf('js/x.bin'), 'application/octet-stream');
});

// 2. de echte lijst
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : o.push(p); } return o; };
const GAME = path.join(ROOT, 'game');
const rels = walk(path.join(GAME, 'js')).map((f) => path.relative(GAME, f).split(path.sep).join('/'));
const reach = reachableFromMain(rels, (f) => fs.readFileSync(path.join(GAME, f), 'utf8'));
const lijst = packList(rels, modulePreloadTags(rels, { reachable: reach }));
await ok('de pakslijst is de eerste golf: main.js erin, dev-hulpen en onbereikbare modules niet, alles bestaat', () => {
  assert.ok(lijst.includes('js/main.js'));
  assert.ok(lijst.length > 500 && lijst.length <= reach.size, `${lijst.length} van ${reach.size} bereikbaar`);
  assert.equal(new Set(lijst).size, lijst.length);
  for (const dev of ['js/trailer.js', 'js/testmenu.js', 'js/worldbuilder.js']) assert.ok(!lijst.includes(dev), dev);
  for (const f of lijst) assert.ok(fs.existsSync(path.join(GAME, f)), f);
});
await ok('het hele echte pak kan heen en terug', () => {
  const buf = packFiles(lijst.map((f) => ({ path: f, data: fs.readFileSync(path.join(GAME, f)) })));
  const p = readPack(buf);
  assert.equal(p.files.size, lijst.length);
  for (const f of lijst) assert.ok(Buffer.compare(Buffer.from(p.get(f)), fs.readFileSync(path.join(GAME, f))) === 0, f);
});

// 3. gedrag in Node: losse bestanden tegen het pak
// de ontvanger (eigen proces): bij 'pak' staan de losse bestanden er niet meer; resolve en load komen uit het pak
const RUNNER = `
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import { readPack } from ${JSON.stringify(pathToFileURL(path.join(ROOT, 'scripts/lib/modulepack.mjs')).href)};
const [mode, root, entry, packFile] = process.argv.slice(2);
const rootUrl = pathToFileURL(root + path.sep).href;
if (mode === 'pak') {
  const pak = readPack(fs.readFileSync(packFile));
  const rel = (url) => url.startsWith(rootUrl) ? decodeURIComponent(url.slice(rootUrl.length)) : null;
  registerHooks({
    resolve(spec, ctx, next) {
      if (/^\\.{1,2}\\//.test(spec) && ctx.parentURL && rel(ctx.parentURL) !== null) {
        const url = new URL(spec, ctx.parentURL).href;
        if (pak.files.has(rel(url))) return { url, format: 'module', shortCircuit: true };
      }
      if (spec.startsWith('file:') && pak.files.has(rel(spec))) return { url: spec, format: 'module', shortCircuit: true };
      return next(spec, ctx);
    },
    load(url, ctx, next) {
      const r = rel(url);
      if (r !== null && pak.files.has(r)) return { format: 'module', source: Buffer.from(pak.get(r)), shortCircuit: true };
      return next(url, ctx);
    },
  });
}
globalThis.__log = [];
const m = await import(pathToFileURL(path.join(root, entry)).href);
const uit = m.uit ? await m.uit() : null;
console.log(JSON.stringify({ log: globalThis.__log, uit }));
`;
const draai = (mode, root, entry, packFile) => {
  const runner = path.join(path.dirname(root), path.basename(root) + '-runner.mjs');
  fs.writeFileSync(runner, RUNNER);
  const r = spawnSync(process.execPath, [runner, mode, root, entry, packFile || ''], { encoding: 'utf8' });
  assert.equal(r.status, 0, `${mode}: ${r.stderr.slice(0, 600)}`);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};
const maakGraaf = (root) => {
  const w = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };
  w('js/main.js', `import { b, bNaam } from './b.js';\nimport './c.js';\nimport { d } from './lib/d.js';\n__log.push('main start ' + bNaam() + ' ' + d);\nawait new Promise((r) => setTimeout(r, 15));\n__log.push('main na await');\nexport async function uit() { const e = await import('./lui.js'); const e2 = await import('./lui.js'); return [e.lui(), e === e2, new URL('./lib/d.js', import.meta.url).pathname.endsWith('/js/lib/d.js'), b()]; }\n`);
  w('js/b.js', `import { c } from './c.js';\n__log.push('b start');\nexport let teller = 0;\nexport const b = () => ++teller + c();\nexport const bNaam = () => 'b' + typeof c;\n`);
  w('js/c.js', `import { b } from './b.js';\n__log.push('c start');\nexport const c = () => (typeof b === 'function' ? 10 : 0);\n`);
  w('js/lib/d.js', `await 0;\n__log.push('d na tla');\nexport const d = 'd' + import.meta.url.split('/').slice(-2).join('/');\n`);
  w('js/lui.js', `__log.push('lui geladen');\nexport const lui = () => 'lui';\n`);
};
await ok('losse bestanden en pak: zelfde logboek, volgorde, cirkel, top-level await, dynamische import, import.meta.url', () => {
  const root = path.join(tmp(), 'game'); maakGraaf(root);
  const los = draai('los', root, 'js/main.js');
  const files = walk(root).map((f) => path.relative(root, f).split(path.sep).join('/')).sort();
  const packFile = root + '.pack';
  fs.writeFileSync(packFile, packFiles(files.map((f) => ({ path: f, data: fs.readFileSync(path.join(root, f)) }))));
  fs.rmSync(path.join(root, 'js'), { recursive: true });
  const pak = draai('pak', root, 'js/main.js', packFile);
  assert.deepEqual(pak, los);
  assert.deepEqual(los.log, ['c start', 'b start', 'd na tla', 'main start bfunction dlib/d.js', 'main na await', 'lui geladen'], 'importvolgorde met cirkel en top-level await');
  assert.equal(los.log[0], 'c start', 'cirkel: de eerste in de graaf begint');
  assert.equal(los.log.indexOf('lui geladen') > los.log.indexOf('main na await'), true, 'de dynamische import laadt pas als erom gevraagd wordt');
  assert.equal(los.log.filter((x) => x === 'lui geladen').length, 1, 'een tweede import() laadt niet opnieuw');
  assert.deepEqual(los.uit, ['lui', true, true, 11]);
});
await ok('echte modules van het spel: exports en broncode gelijk, losse bestanden en pak', () => {
  for (const entry of ['js/multiplayerkick.js', 'js/coophostwissel.js', 'js/moneynorm.js']) {
    // de afsluiting van de statische imports binnen game/js
    const sluit = new Set([entry]);
    for (const f of sluit) for (const m of fs.readFileSync(path.join(GAME, f), 'utf8').matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"\n]*?from\s*['"](\.[^'"]+)['"]/g)) sluit.add(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])));
    const root = path.join(tmp(), 'game');
    for (const f of sluit) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.copyFileSync(path.join(GAME, f), path.join(root, f)); }
    // een ingang die de vorm van de exports vastlegt
    fs.writeFileSync(path.join(root, 'js/ingang.js'), `import * as m from ${JSON.stringify('./' + path.posix.basename(entry))};\nexport const uit = () => Object.keys(m).sort().map((k) => k + ':' + typeof m[k] + ':' + (typeof m[k] === 'function' ? String(m[k]).length : JSON.stringify(m[k])));\n`);
    const files = walk(root).map((f) => path.relative(root, f).split(path.sep).join('/')).sort();
    const los = draai('los', root, 'js/ingang.js');
    const packFile = root + '.pack';
    fs.writeFileSync(packFile, packFiles(files.map((f) => ({ path: f, data: fs.readFileSync(path.join(root, f)) }))));
    fs.rmSync(path.join(root, 'js'), { recursive: true });
    assert.deepEqual(draai('pak', root, 'js/ingang.js', packFile), los, entry);
    assert.ok(los.uit.length > 0, entry + ' heeft exports');
  }
});

// 4. de service worker
const SCOPE = 'http://localhost/spel/';
function worker(packNaam, packBytes, { packFout = false } = {}) {
  const store = new Map(), net = [], listeners = {};
  const cache = {
    match: async (k) => { const r = store.get(typeof k === 'string' ? k : k.url); return r ? r.clone() : undefined; },
    put: async (k, r) => { store.set(typeof k === 'string' ? k : k.url, r); },
  };
  const fetchNep = async (req) => {
    const url = typeof req === 'string' ? req : String(req.url || req);
    net.push(url);
    if (packFout && url.endsWith('.pack')) throw new TypeError('offline');
    if (packNaam && url === SCOPE + packNaam) return Object.defineProperty(new Response(packBytes, { status: 200 }), 'type', { value: 'basic' });
    return Object.defineProperty(new Response('van het net', { status: 200 }), 'type', { value: 'basic' });
  };
  const self = { registration: { scope: SCOPE }, addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim() {} } };
  const bron = fs.readFileSync(path.join(ROOT, 'web/sw.js'), 'utf8').replace("'__GDE_CACHE__'", "'gde-test'").replace('__GDE_PRECACHE__', '[]').split('__GDE_PACK__').join(packNaam || '__GDE_PACK__');
  vm.runInNewContext(bron, { self, caches: { open: async () => cache, keys: async () => [], delete: async () => true }, fetch: fetchNep, Response, Request, URL, Promise, console, TextDecoder, Uint8Array, DataView, String });
  const installeer = async () => { let p; listeners.install({ waitUntil: (x) => { p = x; } }); await p; };
  const vraag = async (pad) => {
    let p = null;
    listeners.fetch({ request: new Request(SCOPE + pad), respondWith: (x) => { p = x; } });
    return p ? await p : null;
  };
  return { installeer, vraag, net, store };
}
const pakVoorSw = () => {
  const entries = [{ path: 'js/main.js', data: Buffer.from('export const hoi = 1;') }, { path: 'js/lib/d.js', data: Buffer.from('export const d = 2;') }];
  return { entries, buf: packFiles(entries) };
};
await ok('de service worker pakt het pak uit onder de gewone adressen; daarna geen verzoek meer naar het net voor een module', async () => {
  const { entries, buf } = pakVoorSw();
  const w = worker('js/modules-abc.pack', buf);
  await w.installeer();
  assert.deepEqual(w.net, [SCOPE + 'js/modules-abc.pack'], 'bij het installeren alleen het pak (de schil is hier leeg)');
  for (const e of entries) {
    const r = await w.vraag(e.path);
    assert.equal(await r.text(), e.data.toString());
    assert.equal(r.headers.get('content-type'), 'text/javascript');
  }
  assert.equal(w.net.length, 1, 'geen netverzoek voor de modules');
  assert.equal((await w.vraag('js/niet-in-pak.js')).status, 200);
  assert.equal(w.net.length, 2, 'wat niet in het pak zit komt gewoon van het net');
});
await ok('zelfde uitpakregel als scripts/lib/modulepack.mjs: wat readPack ziet staat in de cache', async () => {
  const { entries, buf } = pakVoorSw();
  const w = worker('js/modules-abc.pack', buf);
  await w.installeer();
  assert.deepEqual([...w.store.keys()].sort(), [...readPack(buf).files.keys()].map((p) => SCOPE + p).sort());
  assert.equal(entries.length, w.store.size);
});
await ok('een kapot pak, een netfout of geen pak: de installatie slaagt en alles laadt gewoon van het net', async () => {
  const { buf } = pakVoorSw();
  for (const w of [worker('js/modules-x.pack', buf.subarray(0, buf.length - 3)), worker('js/modules-x.pack', buf, { packFout: true }), worker('', null)]) {
    await w.installeer();
    assert.equal(w.store.size, 0);
    assert.equal(await (await w.vraag('js/main.js')).text(), 'van het net');
  }
});
await ok('web.js en build.mjs: de schakelaar staat uit tenzij --pack of GDE_PACK=1; zonder pak blijven de hints', () => {
  const b = fs.readFileSync(path.join(ROOT, 'web/build.mjs'), 'utf8');
  assert.match(b, /process\.argv\.includes\('--pack'\) \|\| process\.env\.GDE_PACK === '1'/);
  assert.match(b, /packName \? '' : modulePreloadTags/);
  assert.match(fs.readFileSync(path.join(ROOT, 'web/web.js'), 'utf8'), /'__GDE_PACK__'\.startsWith\('js\/'\)/);
});

console.log(fails ? `modulepack_test: ${fails} FOUT` : `modulepack_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
