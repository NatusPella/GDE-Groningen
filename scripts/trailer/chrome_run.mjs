// Opnemen van trailerclips zonder Electron: dezelfde clipscripts (scripts/trailer/shots/*.page.js) en dezelfde
// vaste tijdstap (lib/clip.page.js) in een gewone Chrome via het DevTools-protocol. Voor machines waar de
// Electron-binary niet meer start (crash in Chromium-init); Chrome zelf werkt daar wel.
//
//   node scripts/trailer/chrome_run.mjs --shots=gameplay --out=<map buiten de repo> --game-dir=<gestagede game>
//        [--only=a,b] [--preview] [--args=<json>] [--url-add=coop] [--chrome=<pad>] [--size=1920x1080]
//        [--diagnose] [--cap=png|jpeg] [--pos=0,0]
//
// Werkwijze: het spel start in Chrome, de clipbibliotheek wordt een keer geladen en in window.__clipLib gezet,
// prepare() draait een keer en daarna wordt elk shot apart uitgevoerd (zo blijft een fout in één clip bij die clip).
// Per beeld vraagt de pagina via window.gdeDesktop.clip om een opname; dit script beantwoordt dat: elk beeld gaat
// als PNG/JPEG rechtstreeks naar ffmpeg (H.264, 60 fps), net als desktop/clipvideo.js. 'repeat' hergebruikt het
// laatste beeld; 'png' en 'json' schrijven een los bestand.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => args.includes(`--${k}`);

const shotsName = opt('shots', '');
if (!shotsName) { console.error('geef --shots=<naam> (scripts/trailer/shots/<naam>.page.js)'); process.exit(1); }
const out = path.resolve(opt('out', path.join(os.tmpdir(), 'gde-trailer-clips')));
const rel = path.relative(ROOT, out);
if (!rel.startsWith('..') && !path.isAbsolute(rel)) { console.error('kies een uitvoermap buiten de repo'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const gameDir = path.resolve(opt('game-dir', process.env.GDE_GAME_DIR || ''));
if (!gameDir || !fs.existsSync(path.join(gameDir, 'index.html'))) { console.error('geef --game-dir=<gestagede game> (of GDE_GAME_DIR)'); process.exit(1); }
const chromeExe = opt('chrome', process.env.GDE_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
if (!fs.existsSync(chromeExe)) { console.error('chrome ontbreekt: ' + chromeExe); process.exit(1); }
const ffmpegExe = process.env.GDE_FFMPEG && fs.existsSync(process.env.GDE_FFMPEG) ? process.env.GDE_FFMPEG
  : [`${process.env.LOCALAPPDATA || ''}\\Microsoft\\WinGet\\Links\\ffmpeg.exe`, 'ffmpeg'].find((f) => f === 'ffmpeg' || fs.existsSync(f));
const [W, H] = opt('size', '1920x1080').split('x').map(Number);
const FPS = 60;
const only = opt('only', '').split(',').filter(Boolean);
const preview = flag('preview');
const diagnose = flag('diagnose');
const PRESET = opt('preset', 'quality:hoog,shadows:true,drawDistance:heelver,resolution:1,autoResolution:false');
const urlAdd = opt('url-add', '');
const argsFile = opt('args', '');
const CAP = opt('cap', 'jpeg');
const profile = path.join(os.tmpdir(), `gde-chrome-${process.pid}`);
const logFile = path.join(out, `_chrome-${shotsName.replace(/[^\w,-]/g, '_')}.log`);
const log = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); console.log(s); try { fs.appendFileSync(logFile, s + '\n'); } catch { /* weg */ } };

// --- statische server voor de gestagede game ---------------------------------------------------------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.gdp': 'application/octet-stream', '.bin': 'application/octet-stream', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  let u;
  try { u = decodeURIComponent(String(req.url || '/').split('?')[0]); } catch { res.writeHead(400); res.end(); return; }
  const f = path.join(gameDir, u === '/' ? '/index.html' : u);
  if (!f.startsWith(gameDir)) { res.writeHead(403); res.end(); return; }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); res.end('niet gevonden'); return; }
    const type = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
    const range = String(req.headers.range || '');
    if (range && /^bytes=\d*-\d*$/.test(range)) {
      const [a, b] = range.slice(6).split('-');
      const start = a ? Number(a) : 0, end = b ? Math.min(Number(b), st.size - 1) : st.size - 1;
      res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${st.size}`, 'content-length': end - start + 1 });
      fs.createReadStream(f, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'cache-control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

// --- Chrome starten ----------------------------------------------------------------------------------------
const query = ['stil', 'autoplay=7', 'noattract', `preset=${encodeURIComponent(PRESET)}`, ...(urlAdd ? urlAdd.split('&') : [])].filter(Boolean).join('&');
const url = `http://127.0.0.1:${port}/index.html?${query}`;
const chromeArgs = [
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
  '--disable-features=CalculateNativeWinOcclusion', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1',
  `--window-size=${opt('winsize', `${W},${H}`)}`, `--window-position=${opt('pos', '0,0')}`,
  ...(flag('headless') ? ['--headless=new'] : []),
  '--app=' + url];
log(`chrome: ${chromeExe}\ngame: ${gameDir}\nurl: ${url}\nuit: ${out}\ncap: ${CAP}`);
const chrome = spawn(chromeExe, chromeArgs, { stdio: ['ignore', 'ignore', 'ignore'] });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let dport = 0;
for (let i = 0; i < 120 && !dport; i++) { await sleep(250); try { dport = Number(fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').trim().split(/\r?\n/)[0]); } catch { /* nog niet */ } }
let target = null;
for (let i = 0; i < 120 && !target; i++) {
  try { const list = await (await fetch(`http://127.0.0.1:${dport}/json/list`)).json(); target = list.find((t) => t.type === 'page') || null; } catch { /* nog niet */ }
  if (!target) await sleep(250);
}
if (!target) { log('FOUT: geen DevTools-doel'); chrome.kill(); server.close(); process.exit(1); }

// --- CDP ---------------------------------------------------------------------------------------------------
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
let msgId = 0;
const pending = new Map();
const bindingCalls = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result); return; }
  if (d.method === 'Runtime.bindingCalled') { bindingCalls.push(d.params); enqueue(); return; }
  if (d.method === 'Runtime.consoleAPICalled') {
    const text = (d.params.args || []).map((a) => (a.value !== undefined ? String(a.value) : a.description || '')).join(' ');
    if (text.startsWith('[clip]')) log(text);
    else if (d.params.type === 'error') log('CONSOLEFOUT: ' + text.slice(0, 300));
    return;
  }
  if (d.method === 'Runtime.exceptionThrown') log('PAGINAFOUT: ' + String(d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text || '').slice(0, 500));
};
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++msgId; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression, timeoutMs = 0) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, ...(timeoutMs ? { timeout: timeoutMs } : {}) });
  if (r.exceptionDetails) throw new Error('evaluate: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Runtime.addBinding', { name: '__gdeClip' });
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false, screenWidth: W, screenHeight: H });

// --- clipafhandeling: elk 'frame' is een screenshot die naar ffmpeg gaat ------------------------------------
const ff = { cur: null };
const safeName = (s) => String(s || 'clip').replace(/[^\w.-]/g, '_');
function startClip(name, crf = 10) {
  const clean = safeName(name);
  const mp4 = path.join(out, clean + '.mp4');
  const inputCodec = CAP === 'png' ? 'png' : 'mjpeg';
  const proc = spawn(ffmpegExe, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', inputCodec, '-framerate', String(FPS), '-i', 'pipe:0',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res) => proc.on('close', res));
  proc.stdin.on('error', (e) => log('ffmpeg-pijp: ' + e.message));
  ff.cur = { name: clean, proc, done, mp4, frames: 0, last: null, t0: Date.now(), capMs: 0 };
  return ff.cur;
}
async function captureImage() {
  const base = { fromSurface: true, captureBeyondViewport: false };
  if (CAP === 'png') return Buffer.from((await send('Page.captureScreenshot', { ...base, format: 'png' })).data, 'base64');
  return Buffer.from((await send('Page.captureScreenshot', { ...base, format: 'jpeg', quality: Number(opt('q', '95')) })).data, 'base64');
}
async function resolveBinding(id, ok, payload) {
  try { await evaluate(`window.__gdeResolve(${Number(id)}, ${ok}, ${JSON.stringify(payload)})`); }
  catch (e) { log('resolve mislukt: ' + e.message); }
}
async function handleBinding(params) {
  let m;
  try { m = JSON.parse(params.payload); } catch { return; }
  const { id, cmd, arg = {} } = m;
  try {
    if (cmd === 'begin') {
      if (ff.cur) throw new Error('er loopt al een clip');
      const c = startClip(arg.name, arg.crf);
      log(`[clip] begin ${c.name}`);
      return resolveBinding(id, true, { out: c.mp4 });
    }
    if (cmd === 'frame') {
      const c = ff.cur;
      if (!c) throw new Error('geen clip actief');
      const t = Date.now();
      const buf = await captureImage();
      c.capMs += Date.now() - t;
      if (!c.proc.stdin.write(buf)) await new Promise((res) => c.proc.stdin.once('drain', res));
      c.last = buf; c.frames++;
      if (c.frames % 120 === 0) log(`[clip] ${c.name}: ${c.frames} beelden, screenshot gem. ${(c.capMs / c.frames).toFixed(0)} ms, ${((Date.now() - c.t0) / 1000).toFixed(0)} s`);
      return resolveBinding(id, true, true);
    }
    if (cmd === 'repeat') {
      const c = ff.cur;
      if (!c || !c.last) throw new Error('geen beeld om te herhalen');
      for (let i = 0; i < (arg.n | 0); i++) { if (!c.proc.stdin.write(c.last)) await new Promise((res) => c.proc.stdin.once('drain', res)); c.frames++; }
      return resolveBinding(id, true, true);
    }
    if (cmd === 'png') {
      const buf = await captureImage();
      const file = path.join(out, safeName(arg.name || 'beeld') + '.png');
      fs.writeFileSync(file, buf);
      return resolveBinding(id, true, file);
    }
    if (cmd === 'json') {
      const file = path.join(out, safeName(arg.name || 'data') + '.json');
      fs.writeFileSync(file, JSON.stringify(arg.data, null, 1));
      return resolveBinding(id, true, file);
    }
    if (cmd === 'end') {
      const c = ff.cur;
      ff.cur = null;
      if (!c) return resolveBinding(id, true, null);
      c.proc.stdin.end();
      const code = await c.done;
      const r = { name: c.name, frames: c.frames, wall_s: +((Date.now() - c.t0) / 1000).toFixed(1), ffmpeg: code };
      log('[clip] klaar ' + JSON.stringify(r));
      return resolveBinding(id, true, { out: c.mp4, frames: c.frames, code });
    }
    throw new Error('onbekende opdracht ' + cmd);
  } catch (e) {
    log('[clip] fout ' + cmd + ': ' + (e && e.message));
    return resolveBinding(id, false, String(e && e.message || e));
  }
}
let queue = Promise.resolve();
function enqueue() { while (bindingCalls.length) { const p = bindingCalls.shift(); queue = queue.then(() => handleBinding(p)).catch((e) => log('bindingfout: ' + e.message)); } }

// --- pagina klaarzetten: shim voor window.gdeDesktop en daarna de game-URL laden ------------------------------
const shim = `(() => {
  window.__preview = ${preview ? 'true' : 'false'};
  window.__args = ${argsFile ? fs.readFileSync(path.resolve(argsFile), 'utf8') : 'null'};
  window.__gdeSeq = 0; window.__gdeWait = {};
  window.gdeDesktop = { clip: (cmd, arg = {}) => new Promise((resolve, reject) => {
    const id = ++window.__gdeSeq;
    window.__gdeWait[id] = { resolve, reject };
    window.__gdeClip(JSON.stringify({ id, cmd, arg }));
  }) };
  window.__gdeResolve = (id, ok, payload) => { const w = window.__gdeWait[id]; if (!w) return; delete window.__gdeWait[id]; ok ? w.resolve(payload) : w.reject(new Error(payload)); };
  return 'shim';
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: shim });
await send('Page.navigate', { url });

log('wacht op de wereld...');
let ready = false;
for (let i = 0; i < 300 && !ready; i++) {
  await sleep(500);
  try { ready = await evaluate(`(() => !!(window.__debug && window.__debug.world) && !!document.querySelector('canvas') && !!window.gdeDesktop)()`); } catch { /* nog niet */ }
}
if (!ready) { log('FOUT: wereld kwam niet op'); try { chrome.kill(); } catch { /* weg */ } server.close(); process.exit(1); }
log('wereld geladen');

// Het spel eindigt in Chrome op het titelscherm. prepare() wacht daar maar kort op; hier wachten we geduldig en
// starten het spel zoals prepare() dat doet (__menuStart('nieuw')). Daarna ziet de bibliotheek meteen 'game-started'.
if (!(await evaluate(`document.body.classList.contains('game-started')`))) {
  let started = false;
  for (let i = 0; i < 300 && !started; i++) {
    await sleep(500);
    started = await evaluate(`(() => {
      if (document.body.classList.contains('game-started')) return true;
      const sc = document.getElementById('start-screen');
      if (sc && sc.classList.contains('visible') && typeof window.__menuStart === 'function') { try { window.__menuStart('nieuw'); } catch (e) { /* volgende ronde */ } }
      return document.body.classList.contains('game-started');
    })()`);
  }
  if (!started) { log('FOUT: spel startte niet (geen game-started)'); try { chrome.kill(); } catch { /* weg */ } server.close(); process.exit(1); }
}
log('spel gestart');

// --- clipbibliotheek laden en prepare() draaien ------------------------------------------------------------
const lib = fs.readFileSync(path.join(HERE, 'lib', 'clip.page.js'), 'utf8');
const body = shotsName.split(',').map((s) => fs.readFileSync(path.join(HERE, 'shots', `${s}.page.js`), 'utf8')).join('\n');
await evaluate(`(async () => {\n${lib}\n${body}\nwindow.__clipLib = { prepare, runAll, SHOTS, clipApi, pending, present, advance, settle, mark, world };\nreturn 'lib';\n})()`, 120000);
log('bibliotheek geladen; prepare()');
await evaluate('window.__clipLib.prepare()', 180000);
log('prepare klaar');

if (diagnose) {
  const diag = await evaluate(`(async () => {
    const L = window.__clipLib, w = L.world;
    const p = L.pending();
    const raf = await new Promise((res) => { const t0 = Date.now(); window.__clipState.rt.raf(() => res('raf na ' + (Date.now() - t0) + ' ms')); window.__clipState.rt.setTimeout(() => res('GEEN raf'), 3000); });
    const raf2 = await new Promise((res) => { const t0 = Date.now(); window.__clipState.rt.raf(() => window.__clipState.rt.raf(() => res('2x raf na ' + (Date.now() - t0) + ' ms'))); window.__clipState.rt.setTimeout(() => res('GEEN 2x raf'), 3000); });
    let n = 0;
    for (let i = 0; i < 30; i++) { await L.advance({ capture: false }); n++; }
    return { started: document.body.classList.contains('game-started'), paused: w.paused, uiPaused: w.uiPaused, hidden: document.hidden, pending: p, frames30: n, raf, raf2, clock: w.clock, cine: L.clipApi.M.cine.isCinematicActive && L.clipApi.M.cine.isCinematicActive(), vnow: window.__clipState.vnow, timers: window.__clipState.timers.size, rafQueue: window.__clipState.rafQueue.length };
  })()`, 120000);
  log('DIAGNOSE ' + JSON.stringify(diag));
}

// --- shots uitvoeren ---------------------------------------------------------------------------------------
const names = only.length ? only : shotsName.split(',').flatMap((s) => {
  // de volgorde en namen staan in het shotbestand; runAll deed dit ook, maar wij willen per shot kunnen stoppen
  const src = fs.readFileSync(path.join(HERE, 'shots', `${s}.page.js`), 'utf8');
  return [...src.matchAll(/^shot\(['"]([^'"]+)['"]/gm)].map((m) => m[1]);
});
const results = [];
const t0 = Date.now();
for (const name of names) {
  log('== ' + name);
  // alleen shots die in dit shotbestand staan uitvoeren (namen van andere bestanden overslaan)
  const found = await evaluate(`window.__clipLib.SHOTS.some((s) => s.name === ${JSON.stringify(name)})`);
  if (!found) { log('  (niet in dit bestand)'); continue; }
  try {
    const shotPromise = evaluate(`(async () => { const s = window.__clipLib.SHOTS.find((x) => x.name === ${JSON.stringify(name)}); try { return { ok: true, value: await s.fn(window.__clipLib.clipApi) }; } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })()`, 0);
    const shut = Date.now();
    const timeoutS = Number(opt('shot-timeout', '300'));
    let r = undefined;
    for (;;) {
      const raced = await Promise.race([shotPromise.then((x) => ({ x })).catch((e) => ({ e })), sleep(15000).then(() => null)]);
      if (raced) { r = raced.x || { ok: false, error: String(raced.e) }; break; }
      const diag = await evaluate(`(() => { try { return { vnow: Math.round(window.__clipState.vnow), rafQ: window.__clipState.rafQueue.length, timers: window.__clipState.timers.size, paused: !!window.__clipLib.world.paused, uiPaused: !!window.__clipLib.world.uiPaused, cin: !!(window.__clipLib.clipApi.M.cine.isCinematicActive && window.__clipLib.clipApi.M.cine.isCinematicActive()), menu: (() => { const e = document.getElementById('start-screen'); return e ? e.className : null; })(), btn: document.activeElement && (document.activeElement.id || document.activeElement.className || document.activeElement.tagName) }; } catch (e) { return { diagfout: String(e && e.message) }; } })()`, 30000).catch(() => null);
      log(`  ... nog bezig (${((Date.now() - shut) / 1000).toFixed(0)} s) ${JSON.stringify(diag)}`);
      if (Date.now() - shut > timeoutS * 1000) { log('  TIMEOUT: shot afgebroken'); r = { ok: false, error: 'timeout' }; break; }
    }
    if (!r || r.ok === false) { log('  FOUT: ' + String(r && r.error).slice(0, 800)); results.push({ name, error: String(r && r.error) }); }
    else { log('  klaar ' + JSON.stringify(r.value)); results.push({ name, value: r.value }); }
  } catch (e) { log('  FOUT (evaluate): ' + String(e).slice(0, 500)); results.push({ name, error: String(e) }); }
  await queue;
}
fs.writeFileSync(path.join(out, `_chrome-result-${shotsName.replace(/[^\w,-]/g, '_')}.json`), JSON.stringify(results, null, 1));
log(`opname klaar na ${((Date.now() - t0) / 60000).toFixed(1)} min; clips in ${out}`);
try { ws.close(); } catch { /* weg */ }
try { chrome.kill(); } catch { /* weg */ }
server.close();
const failed = results.filter((r) => r.error).length;
log(`shots: ${results.length - failed} klaar, ${failed} fout`);
process.exit(failed ? 1 : 0);
