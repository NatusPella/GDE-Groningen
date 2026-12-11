// Kleine beeldpunten (kwaliteitsronde 0.70, F3j): één Electron met een wegwerpprofiel, een page-script uit scripts/qa/f3j_<naam>.page.js,
// beelden bij elke '[capture] <naam>' en het resultaat van het page-script.
//   node scripts/qa/f3j_beeld.mjs --page=motorschaduw|beppebezoek|eersterit --out=<map> [--cfg=<json>] [--minutes=15]
//   motorschaduw: de motor op 200+ km/u; per beeld de afstand van blob, schaduwkaartpas en zonnecentrum tot de motor (alles in meters)
//   beppebezoek:  een volledig eerste bezoek aan Beppe via de deur (E), elke regel tot zijn stem klaar is, dan E
//   eersterit:    de opening zonder overslaan, daarna samen in de auto: speelt het ritgesprek (L16-L21) wel of niet
//                 (--url-flags=oudeopening: de oude opening, die L16-L21 al in de keuken speelt)
// Omgeving: GDE_GAME_DIR=<gestagede game-map>, ELECTRON_EXE=<pad>. Zet --out binnen de eigen worktree (sandbox). Neemt een slot uit
// ~/gde-locks (electron-1..3) en ruimt het altijd op.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const PAGE = arg('page', 'motorschaduw');
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', `f3j-${PAGE}`)));
fs.mkdirSync(OUT, { recursive: true });
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
let slot = null;
const release = () => { if (!slot) return; try { fs.rmSync(path.join(slot, 'lock.txt'), { force: true }); fs.rmdirSync(slot); } catch { /* weg */ } slot = null; };
process.on('exit', release);
process.on('SIGINT', () => { release(); process.exit(130); });
if (fs.existsSync(LOCKS)) {
  for (let i = 0; !slot; i++) {
    for (const n of [1, 2, 3]) {
      const d = path.join(LOCKS, `electron-${n}`);
      try { fs.mkdirSync(d); slot = d; fs.writeFileSync(path.join(d, 'lock.txt'), `f3j_beeld ${PAGE} pid ${process.pid} ${new Date().toISOString()}\n`); break; } catch { /* bezet */ }
    }
    if (!slot) { if (i > 2700) { console.error('geen vrij slot'); process.exit(3); } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 4000); }
  }
}
const profile = path.join(OUT, `profiel-${process.pid}`);
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__f3j = ${arg('cfg', '{}')};\n` + fs.readFileSync(path.join(HERE, `f3j_${PAGE}.page.js`), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NO_THROTTLE: '1' };
if (process.env.GDE_GAME_DIR) env.GDE_GAME_DIR = path.resolve(process.env.GDE_GAME_DIR);
delete env.ELECTRON_RUN_AS_NODE;
// --no-sandbox --in-process-gpu: zonder start Electron op deze machine niet (exit 0x80000003, 10-12)
const flags = ['.', '--no-sandbox', '--in-process-gpu', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1600x900',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`];
if (PAGE !== 'motorschaduw') flags.push('--audio-graph'); // de stemmen lopen door de geluidsgraaf (gedempte uitgang)
if (arg('url-flags')) flags.push(`--url-flags=${arg('url-flags')}`); // bv. oudeopening: de terugval voor de film
const r = spawnSync(electron, electronArgs(flags), { cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: Number(arg('minutes', 15)) * 60 * 1000, killSignal: 'SIGKILL' });
if (r.error) console.error('Electron starten mislukt:', r.error.message);
fs.writeFileSync(path.join(OUT, 'run.log'), `${r.stdout || ''}\n${r.stderr || ''}`);
fs.rmSync(profile, { recursive: true, force: true });
release();
const l = (r.stdout || '').split('\n').find((x) => x.startsWith('[perf-script] '));
if (l) fs.writeFileSync(path.join(OUT, 'result.json'), l.slice(14));
console.log(l ? l.slice(14, 6000) : 'geen [perf-script]-resultaat', `\nexit ${r.status}; uitvoer: ${OUT}`);
process.exit(l ? 0 : 1);
