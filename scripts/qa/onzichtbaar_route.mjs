// Onzichtbare botsers en haperende frames op de eerste wandelroute (melding 29-11): één Electron (slot uit gde-locks, wegwerpprofiel)
// loopt de echte looproute van Zuiderkuipen naar de Vismarkt (onzichtbaar_route.page.js) en meldt per gebouw dat de speler tegenhoudt
// of het getekend staat, en de frametijden boven de drempel met hun oorzaak.
//   node scripts/qa/onzichtbaar_route.mjs [--out=<map>] [--from=x,y] [--to=x,y] [--speed=5] [--settle=12000] [--hitch=50] [--geen-slot] [--audit [--auditr=40]] [--attr]
// GDE_GAME_DIR=<gestagede game-map> (met backslashes), ELECTRON_EXE=<pad>; uitvoer: <out>/onzichtbaar.json, run.log.
// Exit 1 als een botser nergens getekend staat (geen detailmesh en geen verre laag).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const xy = (s) => s.split(',').map(Number);
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-qa-onzichtbaar')));
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

let slot = null;
async function takeSlot() {
  if (!fs.existsSync(LOCKS) || process.argv.includes('--geen-slot')) return;
  for (;;) {
    for (const n of [1, 2, 3]) {
      try { fs.mkdirSync(path.join(LOCKS, `electron-${n}`)); slot = path.join(LOCKS, `electron-${n}`); console.log(`slot electron-${n} genomen`); return; } catch { /* bezet */ }
    }
    await sleep(4000);
  }
}
const release = () => { if (slot) { try { fs.rmdirSync(slot); } catch { /* weg */ } slot = null; } };
process.on('exit', release);
process.on('SIGINT', () => { release(); process.exit(130); });

const profile = path.join(OUT, `profiel-${process.pid}`);
const script = path.join(OUT, '_page.js');
const cfg = { from: xy(arg('from', '-230,500')), to: xy(arg('to', '37.65,230.11')), speed: Number(arg('speed', 5)), settle: Number(arg('settle', 12000)), hitchMs: Number(arg('hitch', 50)), audit: process.argv.includes('--audit'), attr: process.argv.includes('--attr'), shots: process.argv.includes('--shots'), auditR: Number(arg('auditr', 40)) };
fs.writeFileSync(script, `window.__oz = ${JSON.stringify(cfg)};\n` + fs.readFileSync(path.join(HERE, arg('page', 'onzichtbaar_route') + '.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_MENU_TEST: '1', GDE_NO_THROTTLE: '1' };
if (process.env.GDE_GAME_DIR) env.GDE_GAME_DIR = path.resolve(process.env.GDE_GAME_DIR);
delete env.ELECTRON_RUN_AS_NODE;
fs.mkdirSync(profile, { recursive: true });
await takeSlot();
let out = '';
try {
  const child = spawn(electron, electronArgs(['.', '--no-sandbox', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1600x900',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
    `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`]), { cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env });
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* geen rechten */ }
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const limit = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* weg */ } }, 12 * 60 * 1000);
  const code = await new Promise((res) => child.on('close', res));
  clearTimeout(limit);
  console.log('electron klaar, exit', code);
} finally {
  release();
  fs.rmSync(profile, { recursive: true, force: true });
}
fs.writeFileSync(path.join(OUT, 'run.log'), out);
const l = out.split('\n').find((x) => x.startsWith('[perf-script] '));
if (!l) { console.log('geen [perf-script]-resultaat; zie run.log in ' + OUT); process.exit(1); }
const res = JSON.parse(l.slice(14));
fs.writeFileSync(path.join(OUT, 'onzichtbaar.json'), JSON.stringify(res, null, 1));
const { allBlockers, hitches, invisible, auditMiss, ...kort } = res;
console.log(JSON.stringify(kort));
console.log('hitches:', JSON.stringify((hitches || []).slice(0, 20)));
console.log('onzichtbare botsers:', JSON.stringify(invisible));
if (res.auditMiss) console.log(`wandaudit: ${res.audited} gebouwen langs de route, ${res.auditMiss.length} zonder iets getekends bij de wand`, JSON.stringify(res.auditMiss.slice(0, 20)));
process.exit((invisible && invisible.length) || (res.auditMiss && res.auditMiss.length) ? 1 : 0);
