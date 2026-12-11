// De laadtijd van een sprong naar Uithuizen, de aankomst en een rit met fps en heap (kwaliteitsronde 0.70, S9c, #1487; de opzet van de
// gepaarde meting van S9b). Neemt ALLE drie de Electron-sloten (exclusief, voor een eerlijke fps-meting), wegwerpprofiel, gewone start met
// opwarmfase (?warm), --js-flags=--expose-gc voor een heap na GC.
//   node scripts/qa/laadtijd_meet.mjs --out=<map> [--opts='{"ritS":120,"plek":"Uithuizen","probe":1}'] [--throttle=4] [--geen-slot] [--max=600]
// --throttle=N: de CPU van de pagina N keer trager (DevTools-emulatie, desktop --cpu-throttle): een drukke of trage machine, reproduceerbaar.
// Omgeving: GDE_GAME_DIR=<map>\game (backslashes), ELECTRON_EXE, GDE_PROFILE_BASE (absolute map binnen de eigen worktree in een sandbox).
// Uitvoer: <out>/result.json (de JSON van de page), <out>/run.log, beelden <out>/shots-*.png.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-laadtijd')));
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

const held = [];
async function takeAllSlots() {
  if (!fs.existsSync(LOCKS) || process.argv.includes('--geen-slot')) return;
  let said = 0;
  for (;;) {
    for (const n of [1, 2, 3]) {
      const s = path.join(LOCKS, `electron-${n}`);
      if (held.includes(s)) continue;
      try { fs.mkdirSync(s); held.push(s); try { fs.writeFileSync(path.join(s, 'S9c-laadtijd.lock'), `S9c laadtijd_meet pid ${process.pid}\n`); } catch { /* alleen een naamkaartje */ } } catch { /* bezet */ }
    }
    if (held.length === 3) { console.log('alle drie de sloten genomen'); return; }
    if (Date.now() - said > 60000) { said = Date.now(); console.log(`wacht op sloten (${held.length}/3)`); }
    await sleep(300); // snel kijken: een testbank met twee sloten pakt ze anders telkens eerst
  }
}
const release = () => { for (const s of held.splice(0)) { try { fs.rmSync(s, { recursive: true, force: true }); } catch { /* weg */ } } };
process.on('exit', release);
process.on('SIGINT', () => { release(); process.exit(130); });

const profile = path.resolve(process.env.GDE_PROFILE_BASE || os.tmpdir(), `gde-test-lm-${process.pid}`);
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__lm = ${arg('opts', '{}')};\n` + fs.readFileSync(path.join(HERE, 'laadtijd_meet.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const env = { ...process.env, GDE_TEST_PROFILE: profile };
delete env.ELECTRON_RUN_AS_NODE;
delete env.GDE_MENU_TEST;
fs.mkdirSync(profile, { recursive: true });
await takeAllSlots();
let out = '';
try {
  const child = spawn(electron, electronArgs(['.', '--no-sandbox', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1600x900', '--js-flags=--expose-gc',
    `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`, '--url-flags=warm', ...(Number(arg('throttle', 0)) > 1 ? ['--cpu-throttle=' + Number(arg('throttle', 0))] : [])]), { cwd: path.join(ROOT, 'desktop'), env, windowsHide: false });
  console.log('electron pid', child.pid);
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const limit = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* weg */ } }, Number(arg('max', 600)) * 1000);
  const code = await new Promise((res) => child.on('close', res));
  clearTimeout(limit);
  console.log('electron klaar, exit', code);
} finally {
  release();
  fs.rmSync(profile, { recursive: true, force: true });
}
fs.writeFileSync(path.join(OUT, 'run.log'), out);
const line = out.split('\n').find((l) => l.includes('[perf-script]'));
if (line) {
  const json = line.slice(line.indexOf('[perf-script]') + 14).trim();
  fs.writeFileSync(path.join(OUT, 'result.json'), json);
  try {
    const r = JSON.parse(json).results.laadtijd;
    console.log(JSON.stringify({ dicht: r.laadschermDichtS, nearNul: r.nearNulS, pendNul: r.pendNulS, bijSluiten: r.bijSluiten, na15s: r.na15s, rit: r.rit, heap: [r.heapVoorSprong, r.heapVoorRit, r.heapEindeRitRuw, r.heapNaRit, r.heapNa10sStil] }));
  } catch (e) { console.log('result niet te lezen:', e.message); }
} else console.log('geen [perf-script]-regel; zie run.log');
