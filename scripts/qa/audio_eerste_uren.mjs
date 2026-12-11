// Welke geluiden in het echte spel echt klinken (UX-audit 01-12): elk effect van de bank en elke eenmalige opname via world.audioEvents, gemeten met
// de audiotap (--audio-graph: de graaf speelt in een gedempte uitvoer). Een effect zonder bron en zonder piek is een ontbrekend geluid.
// Eén Electron (slot uit gde-locks, wegwerpprofiel, BelowNormal).
//   node scripts/qa/audio_eerste_uren.mjs [--out=<map>] [--only=fx,sample,events] [--game-dir=<gestaged game-map>]
// Uitvoer: <out>/audio_eerste_uren.json en run.log. Niemand heeft het gehoord: dit meet alleen dat er geluid komt en hoe hard.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-audio-eerste-uren')));
fs.mkdirSync(OUT, { recursive: true });
const cfg = { only: arg('only', '').split(',').filter(Boolean), list: arg('list', '').split(',').filter(Boolean), herhaal: Number(arg('herhaal', 2)) };
const WACHT = 'for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await new Promise((r) => setTimeout(r, 500));\n'
  // #581: een testrun start als de speler (boot → wereld); geen startscherm of menu-aanroep meer.
  + "for (let i = 0; i < 120; i++) { if (document.body.classList.contains('game-started')) break; const w = window.__debug && window.__debug.world; if (w && w.paused) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } } await new Promise((r) => setTimeout(r, 500)); }\n"
  + 'await new Promise((r) => setTimeout(r, 4000));\n';
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, WACHT + `window.__aeu = ${JSON.stringify(cfg)};\n` + fs.readFileSync(path.join(HERE, 'audio_eerste_uren.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const profile = path.join(OUT, `profiel-${process.pid}`); // binnen de werkmap: %TEMP% is niet overal schrijfbaar
const env = { ...process.env, GDE_TEST_PROFILE: profile };
if (arg('game-dir')) env.GDE_GAME_DIR = path.resolve(arg('game-dir'));
delete env.ELECTRON_RUN_AS_NODE;
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let slot = null;
if (fs.existsSync(LOCKS)) {
  for (let poging = 0; poging < 900 && !slot; poging++) {
    for (const n of [1, 2, 3]) { try { fs.mkdirSync(path.join(LOCKS, `electron-${n}`)); slot = path.join(LOCKS, `electron-${n}`); break; } catch { /* bezet */ } }
    if (!slot) { if (poging % 30 === 0) console.log('wacht op een Electron-slot...'); await sleep(8000 + Math.floor(Math.random() * 4000)); }
  }
  if (!slot) { console.error('geen Electron-slot gekregen'); process.exit(3); }
}
const free = () => { if (slot) { try { fs.rmdirSync(slot); } catch { /* weg */ } slot = null; } };
process.on('exit', free);
const tap = path.join(HERE, 'audiotap.js');
const args = ['.', '--windowed', '--stil', '--audio-graph', `--bench-eval=${tap}`, '--force-device-scale-factor=1', '--window-size=1280x720', '--no-sandbox', '--in-process-gpu', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion', `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`];
const child = spawn(electron, electronArgs(args), { cwd: path.join(ROOT, 'desktop'), env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
child.stdout.on('data', (d) => { log += d; });
child.stderr.on('data', (d) => { log += d; });
const killer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* al weg */ } }, 40 * 60 * 1000);
try { if (child.pid) os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* geen recht */ }
const code = await new Promise((res) => { child.on('error', () => res(-1)); child.on('close', res); });
clearTimeout(killer);
free();
fs.writeFileSync(path.join(OUT, 'run.log'), log);
fs.rmSync(profile, { recursive: true, force: true });
let res = {};
for (const l of log.split('\n')) { const m = l.match(/^\[perf-script\] (.*)$/); if (m) try { res = JSON.parse(m[1]); } catch { /* laatste regel telt */ } }
fs.writeFileSync(path.join(OUT, 'audio_eerste_uren.json'), JSON.stringify(res, null, 1));
const g = (res.results && res.results.geluid) || {};
console.log('basis', JSON.stringify(g.basis));
for (const [n, r] of Object.entries(g.herhaal || {})) console.log('herhaal', n, JSON.stringify(r.map((x) => [x.bronnen, x.piek, x.duck])));
console.log('STIL (geen bron en geen piek):', (g.stil || []).join(', '));
console.log(`uitvoer: ${OUT}, exit ${code}, tap: ${res.results && res.results.tap}, fouten: ${(res.errors || []).length}`);
process.exit(code === 0 && g.basis ? 0 : 1);
