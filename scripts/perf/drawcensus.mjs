// Telt per soort object waar de draw calls vandaan komen, in een stad-, platteland- en A7-scène, en maakt per scène vaste beelden om
// voor en na te vergelijken (#1613). Gebruik:
//   node scripts/perf/drawcensus.mjs --game-dir=<gestagede game> --out=<map binnen de worktree> [--dur=15000] [--only=stad,a7] [--detail] [--page=<eigen paginascript>]
// Zichtbaar venster, apart GPU-proces (nooit --in-process-gpu), wegwerpprofiel onder <out>. Een Electron tegelijk: het slotbestand
// GDE_SCR_LOCK (standaard .scr-electron.lock in de hoofdmap van de repo) wordt genomen en na afloop weer weggehaald.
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
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'drawcensus')));
if (!fs.existsSync(path.join(GAME, 'index.html'))) { console.error(`geen gestagede game in ${GAME}`); process.exit(2); }
const mainRoot = path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim());
const LOCK = process.env.GDE_SCR_LOCK || path.join(mainRoot, '.scr-electron.lock');
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

for (;;) {
  try { fs.writeFileSync(LOCK, `drawcensus pid ${process.pid} ${new Date().toISOString()}\n`, { flag: 'wx' }); break; }
  catch (e) { if (e.code !== 'EEXIST') throw e; console.log('wacht op slot', LOCK); await sleep(30000); }
}
const vrij = () => { try { if (fs.readFileSync(LOCK, 'utf8').includes(`pid ${process.pid} `)) fs.rmSync(LOCK); } catch (e) { /* al weg */ } };
process.on('exit', vrij);
process.on('SIGINT', () => process.exit(130));

fs.rmSync(OUT, { recursive: true, force: true });
const profile = path.join(OUT, 'profiel');
fs.mkdirSync(profile, { recursive: true });
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__dc = ${JSON.stringify({ dur: Number(arg('dur', 15000)), only: arg('only', ''), detail: process.argv.includes('--detail') })};\n` + fs.readFileSync(arg('page', path.join(HERE, 'drawcensus.page.js')), 'utf8'));
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_TEST_VISIBLE: '1', GDE_NO_THROTTLE: '1', GDE_GAME_DIR: GAME, GDE_SMOKE_WAIT_S: '300', TEMP: profile, TMP: profile };
delete env.GDE_MENU_TEST;
const args = ['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1920x1080',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  '--url-flags=warm', '--preset=quality:hoog,autoResolution:false', `--smoke-test=${path.join(OUT, 'eind.png')}`, `--bench-eval=${path.join(HERE, 'hook.js')}`, `--perf-script=${script}`];
const res = await runner.runElectron({ electron: runner.findElectron(ROOT), args, cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, out: OUT, slot: false, quiet: false, timeoutMin: 20, below: false });
runner.removeProfile(profile);
const lines = fs.readFileSync(path.join(OUT, 'electron.log'), 'utf8').split(/\r?\n/).filter((x) => x.startsWith('[perf-script] '));
let data;
try { data = JSON.parse(lines.length ? lines[lines.length - 1].slice(14) : res.perfScript); } catch (e) { console.error('geen resultaat; zie', path.join(OUT, 'electron.log')); process.exit(1); }
fs.writeFileSync(path.join(OUT, 'drawcensus.json'), JSON.stringify(data, null, 1));
for (const [n, s] of Object.entries(data.scenes || {})) {
  if (s.error) { console.log(n, 'FOUT', s.error); continue; }
  console.log(`\n== ${n}: fps ${(1000 / s.avg).toFixed(1)}, p50 ${s.p50} p99 ${s.p99} max ${s.max}, hoofdthread p50 ${s.cpuP50}; calls hoofd ${s.total.main} + schaduw ${s.total.sh}, ${s.total.ktris}k driehoeken, ${s.total.ms} ms in renderBufferDirect`);
  for (const x of s.rows.slice(0, 35)) console.log(`  ${String(x.main).padStart(6)} ${String(x.sh).padStart(6)} ${String(x.ktris).padStart(5)}k ${x.ms.toFixed(3).padStart(7)} ms  ${x.k}`);
}
if (data.errs && data.errs.length) console.log('fouten:', data.errs);
process.exit(0);
