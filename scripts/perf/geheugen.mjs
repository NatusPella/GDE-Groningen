// Geheugen per soort en (met --profiel) het CPU-profiel van de hoofdthread, via het DevTools-protocol (#1534, #1613).
// Telt ALLE levende BufferGeometry's en Texture's (Runtime.queryObjects), dus ook caches buiten de scene, en de
// GC-pauzes en frametijden van vaste routes (geheugen.page.js).
//   node scripts/perf/geheugen.mjs --game-dir=<gestagede game> --out=<map binnen de worktree> [--routes=stad,platteland,a7]
//     [--dur=30000] [--profiel]   (--profiel: CPU-profiel per route als <out>/<route>.cpuprofile; zonder GC-trace)
// Zichtbaar venster, apart GPU-proces, wegwerpprofiel onder <out>, een Electron tegelijk (.scr-electron.lock in de hoofdmap).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const runner = require('../lib/electronrunner.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const GAME = path.resolve(arg('game-dir', path.join(ROOT, 'desktop', 'build', 'game')));
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'geheugen')));
const ROUTES = arg('routes', 'stad,platteland,a7').split(',').filter(Boolean);
const DUR = Number(arg('dur', 30000));
const PROF = process.argv.includes('--profiel');
const PORT = 9300 + (process.pid % 600);
if (!fs.existsSync(path.join(GAME, 'index.html'))) { console.error(`geen gestagede game in ${GAME}`); process.exit(2); }
const mainRoot = path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim());
const LOCK = process.env.GDE_SCR_LOCK || path.join(mainRoot, '.scr-electron.lock');
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

for (;;) {
  try { fs.writeFileSync(LOCK, `geheugen pid ${process.pid} ${new Date().toISOString()}\n`, { flag: 'wx' }); break; }
  catch (e) { if (e.code !== 'EEXIST') throw e; console.log('wacht op slot', LOCK); await sleep(4000); }
}
const vrij = () => { try { if (fs.readFileSync(LOCK, 'utf8').includes(`pid ${process.pid} `)) fs.rmSync(LOCK); } catch (e) { /* al weg */ } };
process.on('exit', vrij);
process.on('SIGINT', () => process.exit(130));

// telling in de pagina: this = alle BufferGeometry's
function census(textures, gpuGeometries) {
  const MB = (n) => +(n / 1048576).toFixed(1);
  // de multi-draw pools (multidraw3d.js): gereserveerd tegenover in gebruik
  const poolTel = { pools: 0, onderKwart: 0, gereserveerdMB: 0, gebruiktMB: 0, gegroeid: 0 };
  for (const p of (window.__g.hub ? window.__g.hub.pools.values() : [])) {
    const stride = p.layout.reduce((a, l) => a + l.size * l.ctor.BYTES_PER_ELEMENT, 0) + 2;
    const res = p.vAlloc.capacity * stride + p.iAlloc.capacity * 4, use = p.vAlloc.used * stride + p.iAlloc.used * 4;
    poolTel.pools++; poolTel.gereserveerdMB += res; poolTel.gebruiktMB += use; poolTel.gegroeid += p.grown || 0;
    if (use < res / 4) poolTel.onderKwart++;
  }
  poolTel.gereserveerdMB = MB(poolTel.gereserveerdMB); poolTel.gebruiktMB = MB(poolTel.gebruiktMB);
  const inScene = new Map();
  const scene = window.__g.sc.scene;
  scene.traverse((o) => {
    if (!o.geometry || inScene.has(o.geometry)) return;
    let top = o; while (top.parent && top.parent !== scene) top = top.parent;
    inScene.set(o.geometry, top.name || o.name || top.type);
  });
  const seen = new Set();
  const byAttr = {}, byOwner = {}, bySig = {};
  let geoBytes = 0, n = 0;
  const add = (table, k, b) => { table[k] = (table[k] || 0) + b; };
  for (const g of this) {
    if (!g.attributes) continue;
    n++;
    const owner = inScene.has(g) ? 'scene:' + inScene.get(g) : 'buiten-scene:' + (g.name || g.type);
    const list = Object.entries(g.attributes);
    let own = 0; const sig = (inScene.has(g) ? 'scene ' : 'buiten ') + Object.keys(g.attributes).sort().join(',') + (g.index ? ',i' + g.index.array.constructor.name[4] : '') + (g.boundingSphere ? '' : ' nooit-getekend') + (Object.keys(g.userData).length ? ' {' + Object.keys(g.userData).slice(0, 4).join(',') + '}' : '');
    if (g.index) list.push(['index', g.index]);
    for (const k in g.morphAttributes) for (const a of g.morphAttributes[k]) list.push(['morph-' + k, a]);
    for (const [name, a] of list) {
      const arr = a.isInterleavedBufferAttribute ? a.data.array : a.array;
      if (!arr || !arr.buffer || seen.has(arr.buffer)) continue;
      seen.add(arr.buffer);
      const b = arr.buffer.byteLength;
      geoBytes += b; own += b; add(byAttr, name + ':' + arr.constructor.name.replace('Array', ''), b); add(byOwner, owner, b);
    }
    add(bySig, sig, own);
    const e = bySig['#' + sig] || (bySig['#' + sig] = 0); bySig['#' + sig] = e + 1;
  }
  const texSeen = new Set(); let texCanvas = 0, texData = 0, texImg = 0;
  for (const t of textures) {
    const im = t.source && t.source.data; if (!im || texSeen.has(im)) continue; texSeen.add(im);
    if (im.data && im.data.buffer) { if (!seen.has(im.data.buffer)) { seen.add(im.data.buffer); texData += im.data.buffer.byteLength; } }
    else if (im.width && im.height) { if (typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement) texImg += im.width * im.height * 4; else texCanvas += im.width * im.height * 4; }
  }
  const top = (o, k) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => [a, MB(b)]));
  return {
    pool: poolTel,
    geometrieen: n, gpuGeometrieen: gpuGeometries, geometrieMB: MB(geoBytes), perAttribuut: top(byAttr, 20), perEigenaar: top(byOwner, 25),
    perSoort: Object.entries(bySig).filter(([k]) => k[0] !== '#').sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, b]) => `${MB(b)} MB x${bySig['#' + k]} ${k}`),
    texturen: texSeen.size, textuurCanvasMB: MB(texCanvas), textuurDataMB: MB(texData), textuurBeeldMB: MB(texImg),
    tegels: window.__g.map.store ? { resident: window.__g.map.store.tiles ? window.__g.map.store.tiles.size : null } : null,
    heapMB: MB(performance.memory.usedJSHeapSize),
  };
}

fs.rmSync(OUT, { recursive: true, force: true });
const profile = path.join(OUT, 'profiel');
fs.mkdirSync(profile, { recursive: true });
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, fs.readFileSync(path.join(HERE, 'geheugen.page.js'), 'utf8') + '\nwhile (!window.__gedaan) await new Promise((r) => setTimeout(r, 500));\nreturn "{}";\n');
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_TEST_VISIBLE: '1', GDE_NO_THROTTLE: '1', GDE_ELECTRON_GPU: 'apart', GDE_GAME_DIR: GAME, GDE_SMOKE_WAIT_S: '600', TEMP: profile, TMP: profile };
delete env.GDE_MENU_TEST;
const args = ['.', '--windowed', '--stil', `--remote-debugging-port=${PORT}`, '--force-device-scale-factor=1', '--window-size=1920x1080',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  '--url-flags=warm', '--preset=quality:hoog,autoResolution:false', `--smoke-test=${path.join(OUT, 'eind.png')}`, `--bench-eval=${path.join(HERE, 'hook.js')}`, `--perf-script=${script}`];
const run = runner.runElectron({ electron: runner.findElectron(ROOT), args, cwd: path.join(ROOT, 'desktop'), env, out: OUT, slot: false, quiet: false, timeoutMin: 12, below: false });
let klaar = false;
run.then(() => { klaar = true; });

const result = { game: path.relative(ROOT, GAME), routes: {}, census: {} };
let ws = null, id = 1;
const pending = new Map();
let traceEvents = [], traceDone = null;
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const n = id++;
  pending.set(n, { resolve, reject, method });
  ws.send(JSON.stringify({ id: n, method, params }));
});
const evaluate = async (expression) => {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
  return r.result.value;
};
const query = async (expr) => {
  const proto = await cdp('Runtime.evaluate', { expression: expr });
  return (await cdp('Runtime.queryObjects', { prototypeObjectId: proto.result.objectId })).objects.objectId;
};
const meet = async (label) => {
  const t0 = Date.now(); await cdp('HeapProfiler.collectGarbage'); const gc1 = Date.now() - t0;
  const t1 = Date.now(); await cdp('HeapProfiler.collectGarbage'); const gc2 = Date.now() - t1;
  const geos = await query('window.__g.THREE.BufferGeometry.prototype');
  const tex = await query('window.__g.THREE.Texture.prototype');
  const gpu = await evaluate('window.__g.sc.renderer.info.memory.geometries');
  const r = await cdp('Runtime.callFunctionOn', { objectId: geos, functionDeclaration: census.toString(), arguments: [{ objectId: tex }, { value: gpu }], returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception && r.exceptionDetails.exception.description);
  for (const o of [geos, tex]) await cdp('Runtime.releaseObject', { objectId: o });
  const h = await cdp('Runtime.getHeapUsage');
  const c = r.result.value;
  c.v8MB = +(h.usedSize / 1048576).toFixed(0); c.backingStoreMB = h.backingStorageSize != null ? +(h.backingStorageSize / 1048576).toFixed(0) : null;
  c.volleGcMs = Math.min(gc1, gc2);
  result.census[label] = c;
  console.log(`\n== geheugen ${label}: V8 ${c.v8MB} MB, buffers ${c.backingStoreMB} MB (heap met extern ${c.heapMB} MB); geometrie ${c.geometrieMB} MB (${c.geometrieen} stuks, ${c.gpuGeometrieen} op de GPU), textuur canvas ${c.textuurCanvasMB} + data ${c.textuurDataMB} + beeld ${c.textuurBeeldMB} MB; volle GC ${c.volleGcMs} ms`);
  console.log('pool', JSON.stringify(c.pool));
  console.log('per attribuut', JSON.stringify(c.perAttribuut));
  console.log('per eigenaar', JSON.stringify(c.perEigenaar));
  console.log(c.perSoort.join('\n'));
};

try {
  let target = null;
  for (let i = 0; i < 180 && !target && !klaar; i++) {
    await sleep(1000);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && /index\.html/.test(t.url)) || null;
    } catch (e) { /* app nog niet klaar */ }
  }
  if (!target) throw new Error('geen renderer-pagina; zie ' + path.join(OUT, 'electron.log'));
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('websocket')); });
  ws.onclose = () => { for (const q of pending.values()) q.reject(new Error('verbinding weg bij ' + q.method)); pending.clear(); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Tracing.dataCollected') { for (const e of m.params.value) if (/^(MajorGC|MinorGC)$/.test(e.name)) traceEvents.push(e); return; }
    if (m.method === 'Tracing.tracingComplete') { if (traceDone) traceDone(); return; }
    const q = m.id && pending.get(m.id);
    if (!q) return;
    pending.delete(m.id);
    if (m.error) q.reject(new Error(`${q.method}: ${m.error.message}`)); else q.resolve(m.result);
  };
  for (let i = 0; i < 600; i++) { if (await evaluate('!!window.__gklaar')) break; await sleep(1000); }
  await evaluate('window.__gklaar');
  console.log('spel gestart');
  for (const name of ROUTES) {
    await evaluate(`window.__g.prep(${JSON.stringify(name)})`);
    if (PROF) { await cdp('Profiler.enable'); await cdp('Profiler.setSamplingInterval', { interval: 500 }); await cdp('Profiler.start'); }
    else { traceEvents = []; await cdp('Tracing.start', { transferMode: 'ReportEvents', categories: 'devtools.timeline' }); }
    const f = await evaluate(`window.__g.run(${DUR})`);
    if (PROF) {
      const { profile: prof } = await cdp('Profiler.stop');
      fs.writeFileSync(path.join(OUT, name + '.cpuprofile'), JSON.stringify(prof));
    } else {
      const done = new Promise((res) => { traceDone = res; });
      await cdp('Tracing.end'); await done;
      for (const kind of ['MajorGC', 'MinorGC']) {
        const list = traceEvents.filter((e) => e.name === kind && e.dur != null).map((e) => e.dur / 1000);
        const begins = traceEvents.filter((e) => e.name === kind && e.ph === 'B'), ends = traceEvents.filter((e) => e.name === kind && e.ph === 'E');
        for (let i = 0; i < Math.min(begins.length, ends.length); i++) list.push((ends[i].ts - begins[i].ts) / 1000);
        f[kind] = { n: list.length, som: +list.reduce((a, b) => a + b, 0).toFixed(0), max: +Math.max(0, ...list).toFixed(0) };
      }
    }
    result.routes[name] = f;
    console.log(name, JSON.stringify(f));
    if (!PROF) await meet(name);
  }
  await evaluate('window.__gedaan = true');
} catch (e) {
  console.error('FOUT', e.message);
  process.exitCode = 1;
  try { await evaluate('window.__gedaan = true'); } catch (err) { /* de app is al weg */ }
}
await run;
runner.removeProfile(profile);
fs.writeFileSync(path.join(OUT, 'geheugen.json'), JSON.stringify(result, null, 1));
process.exit(process.exitCode || 0);
