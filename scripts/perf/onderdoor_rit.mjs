// Onderdoor rijden in Electron met echte rij-invoer (#1713): per onderdoorgang de beelden, en bij een beeld boven
// --grens ms het CPU-profiel van precies dat beeld (eigen tijd per functie).
//   node scripts/perf/onderdoor_rit.mjs --game-dir=<gestagede game> --lijst=<underpasses.json> --out=<map in de worktree>
//     [--van=0] [--tot=20] [--speed=16] [--uur=14] [--grens=250] [--wacht=2000] [--alloc]
// lijst: [{ name, x, y, path: [[x, y], ...] }]. Zichtbaar venster, wegwerpprofiel onder <out>, een Electron tegelijk.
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
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'onderdoor')));
const list = JSON.parse(fs.readFileSync(arg('lijst', path.join(ROOT, '.scr', 'underpasses.json')), 'utf8'))
  .slice(Number(arg('van', 0)), Number(arg('tot', 20)));
const opt = { speed: Number(arg('speed', 16)), clock: Number(arg('uur', 14)), wacht: Number(arg('wacht', 2000)) };
const GRENS = Number(arg('grens', 250));
const PORT = 9300 + (process.pid % 600);
if (!fs.existsSync(path.join(GAME, 'index.html'))) { console.error(`geen gestagede game in ${GAME}`); process.exit(2); }
const mainRoot = path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim());
const LOCK = process.env.GDE_SCR_LOCK || path.join(mainRoot, '.scr-electron.lock');
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (;;) {
  try { fs.writeFileSync(LOCK, `onderdoor_rit pid ${process.pid} ${new Date().toISOString()}\n`, { flag: 'wx' }); break; }
  catch (e) { if (e.code !== 'EEXIST') throw e; console.log('wacht op slot', LOCK); await sleep(500); }
}
process.on('exit', () => { try { if (fs.readFileSync(LOCK, 'utf8').includes(`pid ${process.pid} `)) fs.rmSync(LOCK); } catch (e) { /* al weg */ } });
process.on('SIGINT', () => process.exit(130));

fs.rmSync(OUT, { recursive: true, force: true });
const profile = path.join(OUT, 'profiel');
fs.mkdirSync(profile, { recursive: true });
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, fs.readFileSync(path.join(HERE, 'onderdoor_rit.page.js'), 'utf8') + '\n// klaar, of het meetscript is weg (vier minuten geen rit meer): dan sluit de app zelf\nwhile (!window.__gedaan && Date.now() - (window.__ping || Date.now()) < 240000) await new Promise((r) => setTimeout(r, 500));\nreturn "{}";\n');
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_TEST_VISIBLE: '1', GDE_NO_THROTTLE: '1', GDE_ELECTRON_GPU: 'apart', GDE_GAME_DIR: GAME, GDE_SMOKE_WAIT_S: '3000', TEMP: profile, TMP: profile };
delete env.GDE_MENU_TEST;
const args = ['.', '--windowed', '--stil', `--remote-debugging-port=${PORT}`, '--force-device-scale-factor=1', '--window-size=1920x1080',
  '--enable-precise-memory-info', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  '--url-flags=warm', '--preset=quality:hoog,autoResolution:false', `--bench-eval=${path.join(HERE, 'hook.js')}`, `--smoke-test=${path.join(OUT, 'end.png')}`, `--perf-script=${script}`];
let klaar = false;
const run = runner.runElectron({ electron: runner.findElectron(ROOT), args, cwd: path.join(ROOT, 'desktop'), env, out: OUT, slot: false, quiet: false, timeoutMin: 45, below: false });
run.then(() => { klaar = true; }, (e) => { klaar = true; console.error('FOUT', e.message); });

let ws = null, id = 1;
const pending = new Map();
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

// Eigen tijd (self) en de stapel van de samples tussen a en b (profieltijd, us).
function window_(prof, a, b) {
  const byId = new Map(prof.nodes.map((n) => [n.id, n])), parent = new Map();
  for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const self = new Map(), incl = new Map();
  let t = prof.startTime;
  const name = (n) => `${n.callFrame.functionName || '(anoniem)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
  prof.samples.forEach((sid, k) => {
    t += prof.timeDeltas[k] || 0;
    if (t < a || t > b) return;
    const d = (prof.timeDeltas[k] || 0) / 1000;
    self.set(name(byId.get(sid)), (self.get(name(byId.get(sid))) || 0) + d);
    const seen = new Set();
    for (let q = sid; q; q = parent.get(q)) { const key = name(byId.get(q)); if (!seen.has(key)) { seen.add(key); incl.set(key, (incl.get(key) || 0) + d); } }
  });
  const top = (m, n) => [...m].sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => `${Math.round(v)} ${k}`);
  return { self: top(self, 12), incl: top(incl, 25) };
}

const out = [];
try {
  let target = null;
  for (let i = 0; i < 180 && !target && !klaar; i++) {
    await sleep(1000);
    try {
      const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = l.find((t) => t.type === 'page' && /index\.html/.test(t.url)) || null;
    } catch (e) { /* app nog niet klaar */ }
  }
  if (!target) throw new Error('geen renderer-pagina; zie ' + path.join(OUT, 'electron.log'));
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('websocket')); });
  ws.onclose = () => { for (const q of pending.values()) q.reject(new Error('verbinding weg bij ' + q.method)); pending.clear(); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    const q = m.id && pending.get(m.id);
    if (!q) return;
    pending.delete(m.id);
    if (m.error) q.reject(new Error(`${q.method}: ${m.error.message}`)); else q.resolve(m.result);
  };
  for (let i = 0; i < 600; i++) { if (await evaluate('!!window.__ritKlaar')) break; await sleep(1000); }
  await evaluate('window.__ritKlaar');
  console.log('spel gestart');
  await cdp('Profiler.enable');
  await cdp('Profiler.setSamplingInterval', { interval: 1000 });
  // --alloc: ook de toewijzingen (ook wat meteen weer opgeruimd wordt), per functie, over alle ritten samen (#1591)
  const ALLOC = process.argv.includes('--alloc');
  const per = new Map();
  let totaal = 0;
  const tel = (n) => {
    const f = n.callFrame, k = `${f.functionName || '(anoniem)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
    per.set(k, (per.get(k) || 0) + n.selfSize); totaal += n.selfSize;
    for (const c of n.children || []) tel(c);
  };
  for (const u of list) {
    if (ALLOC) await cdp('HeapProfiler.startSampling', { samplingInterval: 32768, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await cdp('Profiler.start');
    const before = await evaluate('performance.now()');
    const r = await evaluate(`window.__rit.passage(${JSON.stringify(u)}, ${JSON.stringify(opt)})`);
    const { profile: prof } = await cdp('Profiler.stop');
    if (ALLOC) tel((await cdp('HeapProfiler.stopSampling')).profile.head);
    const rec = { name: u.name, x: u.x, y: u.y, ...r };
    if (r.ergste >= GRENS) {
      // performance.now() -> profieltijd: het profiel begon vlak voor `before`
      const at = prof.startTime + (r.ergsteAt - before) * 1000;
      rec.profiel = window_(prof, at - r.ergste * 1000, at);
      fs.writeFileSync(path.join(OUT, `p${out.length}.cpuprofile`), JSON.stringify(prof));
    }
    out.push(rec);
    fs.writeFileSync(path.join(OUT, 'rit.json'), JSON.stringify(out, null, 1));
    console.log(`${u.name} (${u.x},${u.y}): ergste ${r.ergste} ms op ${r.ergsteDist} m, >50: ${r.boven50}, >250: ${r.boven250}, beelden ${r.beelden}, door ${r.passed}, geholpen ${r.hulp}x, programma's ${r.programs}${r.fout ? ' FOUT ' + r.fout : ''}`);
    if (r.gl && r.gl.length) console.log('   gl: ' + r.gl.slice(0, 4).map((g) => `${g[0]} ${g[2]} ms ${(g[3] / 1048576).toFixed(1)} MB`).join(' | '));
    if (rec.profiel) console.log('   self: ' + rec.profiel.self.slice(0, 6).join(' | '));
  }
  if (ALLOC) {
    const top = [...per].sort((a, b) => b[1] - a[1]);
    const regel = ([k, v]) => `  ${(v / 1048576).toFixed(1)} MB (${(100 * v / totaal).toFixed(1)}%) ${k}`;
    const main = top.filter(([k]) => / main\.js:/.test(k));
    console.log(`toegewezen ${(totaal / 1048576).toFixed(0)} MB; main.js zelf ${(100 * main.reduce((a, b) => a + b[1], 0) / totaal).toFixed(1)}%`);
    console.log(top.slice(0, 20).map(regel).join('\n'));
    console.log('main.js:\n' + main.slice(0, 10).map(regel).join('\n'));
  }
  await evaluate('window.__gedaan = true');
} catch (e) {
  console.error('FOUT', e.message);
  process.exitCode = 1;
  try { await evaluate('window.__gedaan = true'); } catch (err) { /* de app is al weg */ }
}
await run;
runner.removeProfile(profile);
process.exit(process.exitCode || 0);
