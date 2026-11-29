// Headless-Chrome-check van de simulatiewerker in de webbouw (#1429): start de echte simhost.js met een echte Worker
// (module-werker) en wegen waarvan het wegobject een functie bevat (zoals buildSimRoads: { id, road, pts }).
// Vergelijkt de huidige simhost.js (variant "nu") met dezelfde bron plus de init-fix van 8bf7fb2e9 (variant "fix", in het
// geheugen aangepast, er wordt niets in de repo gewijzigd). Geen wereldkopie, geen Electron, eigen tijdelijk profiel.
// Gebruik: node scripts/qa/simworker_web_check.mjs [--chrome=<pad>] [--port=9161]
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../game/js');
const chrome = arg('chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const port = Number(arg('port', '9161'));
const FIX_FROM = 'init(roads, seed = 1) { journal = []; send({ type: MSG.INIT, seed, roads }); },';
const FIX_TO = 'init(roads, seed = 1) { journal = []; send({ type: MSG.INIT, seed, roads: roads.map((r) => ({ id: r.id, pts: r.pts })) }); },';

const PAGE = `<!doctype html><meta charset=utf-8><script type=module>
const variant = new URLSearchParams(location.search).get('v');
const base = '/' + variant + '/';
const { createSimHost } = await import(base + 'simhost.js');
const { createSimKernel } = await import(base + 'simkernel.js');
const { MSG, unpackSnapshot } = await import(base + 'simcontract.js');
const warns = []; const w = console.warn; console.warn = (...a) => { warns.push(a.map(String).join(' ').slice(0, 120)); w(...a); };
const mk = () => [{ id: 1, road: { cat: 'minor', canopy: { custom: () => 1 } }, pts: new Float32Array([0, 0, 200, 0, 200, 200]) },
                  { id: 2, road: { cat: 'foot', canopy: { custom: () => 2 } }, pts: new Float32Array([0, 50, 300, 50]) }];
const agents = [{ id: 7, road: 1, s: 0, speed: 5 }, { id: 8, road: 2, s: 10, speed: 1.4 }];
const host = createSimHost();
host.init(mk()); host.spawn(agents);
const mode0 = host.mode();
const ref = createSimKernel(); ref.handle({ type: MSG.INIT, seed: 1, roads: mk().map((r) => ({ id: r.id, pts: r.pts })) }); ref.handle({ type: MSG.SPAWN, agents });
let maxStep = 0, sumStep = 0, n = 0, refSnap = null, maxDiff = 0, lagged = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let tick = 1; tick <= 300; tick++) {
  const t0 = performance.now(); host.step(tick, 0.016); const d = performance.now() - t0; maxStep = Math.max(maxStep, d); sumStep += d; n++;
  refSnap = ref.handle({ type: MSG.STEP, tick, dt: 0.016 });
  await sleep(4);
}
await sleep(100);
// de werker loopt maximaal een stap achter (back-pressure), dus vergelijk de eindstand met die van de kern op dezelfde tick
const ws = host.snapshot(); const rv = unpackSnapshot(refSnap);
if (ws) { const wv = unpackSnapshot(ws); for (const [id, a] of wv) { const b = rv.get(id); if (b) maxDiff = Math.max(maxDiff, Math.hypot(a.x - b.x, a.y - b.y)); } }
await fetch('/result', { method: 'POST', body: JSON.stringify({ variant, mode0, modeEnd: host.mode(), stats: host.stats, meanStepMs: +(sumStep / n).toFixed(3), maxStepMs: +maxStep.toFixed(3), maxPosDiffM: +maxDiff.toFixed(3), warns }) });
</script>`;

const results = [];
let wake;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname === '/result') {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { results.push(JSON.parse(b)); res.end('ok'); wake && wake(); }); return;
  }
  if (u.pathname === '/page') { res.setHeader('content-type', 'text/html'); res.end(PAGE); return; }
  const m = /^\/(now|fix)\/([\w.-]+\.js)$/.exec(u.pathname);
  if (!m) { res.statusCode = 404; res.end(); return; }
  let src = fs.readFileSync(path.join(root, m[2]), 'utf8');
  if (m[1] === 'fix' && m[2] === 'simhost.js') { if (!src.includes(FIX_FROM)) throw new Error('init-regel van simhost.js is veranderd'); src = src.replace(FIX_FROM, FIX_TO); }
  res.setHeader('content-type', 'text/javascript'); res.end(src);
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));

for (const v of ['now', 'fix']) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-simw-'));
  const before = results.length;
  const p = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${prof}`, `http://127.0.0.1:${port}/page?v=${v}`], { stdio: 'ignore' });
  await new Promise((r) => { wake = () => results.length > before && r(); setTimeout(r, 45000); });
  p.kill();
  await new Promise((r) => setTimeout(r, 1500));
  try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* profiel nog in gebruik, ruimt het systeem later op */ }
}
server.close();
console.log(JSON.stringify(results, null, 1));
const now = results.find((r) => r.variant === 'now'), fix = results.find((r) => r.variant === 'fix');
if (!now || !fix) { console.error('geen resultaat van beide varianten'); process.exit(2); }
console.log(`nu: modus ${now.mode0} -> ${now.modeEnd}; fix: modus ${fix.mode0} -> ${fix.modeEnd}, max afwijking ${fix.maxPosDiffM} m`);
process.exit(fix.modeEnd === 'worker' && fix.maxPosDiffM < 1 ? 0 : 1);
