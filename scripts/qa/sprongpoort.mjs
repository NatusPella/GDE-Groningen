// Is de buurt klaar als het sprong-laadscherm weggaat (#1354, S9)? Eén headless Electron (slot uit gde-locks, wegwerpprofiel, BelowNormal)
// springt naar een rij plaatsen en leest readyCounts op het moment dat het laadscherm weg is en daarna (sprongpoort.page.js).
//   node scripts/qa/sprongpoort.mjs [--places=Delfzijl,Uithuizen,...] [--after=0,5,15,30] [--out=<map>] [--game-dir=<gestagede game-map>] [--shots]
// --shots: een jpg per plek 0,4 s nadat het scherm weg is (<out>/<plek>-na-scherm.jpg).
// Omgeving: ELECTRON_EXE als desktop/node_modules/electron ontbreekt. Het profiel komt in <out>/prof (de sandbox laat Electron alleen
// in de eigen werkmap schrijven). Uitvoer: <out>/sprongpoort.json, run.log en een tabel. Exit 1 als na het laadscherm de buurt
// (near: grond, wegen en gebouwen binnen 150 m) ergens niet leeg is.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'sprongpoort')));
fs.mkdirSync(OUT, { recursive: true });
const places = arg('places', 'Delfzijl,Uithuizen,Winschoten,Eemshaven,Stadskanaal,Warffum,Appingedam,Groningen').split(',').map((s) => s.trim()).filter(Boolean);
const after = arg('after', '0,5,15,30').split(',').map(Number).filter(Number.isFinite);
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__sp = ${JSON.stringify({ places, after, shots: process.argv.includes('--shots') })};\n` + fs.readFileSync(path.join(HERE, 'sprongpoort.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const profile = path.join(OUT, 'prof');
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
  fs.writeFileSync(path.join(slot, 'lock.json'), JSON.stringify({ pid: process.pid, label: 'sprongpoort', started: new Date().toISOString() }));
}
const free = () => { if (slot) { try { fs.rmSync(slot, { recursive: true, force: true }); } catch { /* weg */ } slot = null; } };
process.on('exit', free);
process.on('SIGINT', () => { free(); process.exit(130); });
const args = ['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1600x900', `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`];
const child = spawn(electron, electronArgs(args), { cwd: path.join(ROOT, 'desktop'), env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
child.stdout.on('data', (d) => { log += d; });
child.stderr.on('data', (d) => { log += d; });
const killer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* al weg */ } }, 25 * 60 * 1000);
try { if (child.pid) os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* geen recht */ }
const code = await new Promise((res) => { child.on('error', () => res(-1)); child.on('close', res); });
clearTimeout(killer);
free();
fs.writeFileSync(path.join(OUT, 'run.log'), log);
fs.rmSync(profile, { recursive: true, force: true });
let res = {};
for (const l of log.split('\n')) { const m = l.match(/^\[perf-script\] (.*)$/); if (m) try { res = JSON.parse(m[1]); } catch { /* laatste regel telt */ } }
fs.writeFileSync(path.join(OUT, 'sprongpoort.json'), JSON.stringify(res, null, 1));
let bad = 0;
console.log('plek'.padEnd(14) + 'scherm  weg(s)  piek near/data/geo/gpu  ' + after.map((s) => `near@${s}s`.padStart(10)).join('') + '   wegen/gebouwen/grond bij 0 s');
for (const r of res.results || []) {
  if (r.error) { console.log(r.name.padEnd(14) + r.error); bad++; continue; }
  const a0 = r.at[after[0]] || {};
  if ((a0.near || 0) > 0) bad++;
  console.log(r.name.padEnd(14) + (r.screen ? 'ja    ' : 'nee   ') + String(r.gone).padStart(7) + '  ' + `${r.peak.near}/${r.peak.data}/${r.peak.geometry}/${r.peak.gpu}`.padStart(20) + '  ' + after.map((s) => String((r.at[s] || {}).near ?? '-').padStart(10)).join('') + `   ${a0.roadsNear}/${a0.buildingsNear}/${a0.groundNear}`);
}
console.log(`uitvoer: ${OUT}, exit ${code}, fouten in de pagina: ${(res.errors || []).length}, plekken met een open buurt na het scherm: ${bad}`);
process.exit(code === 0 && (res.results || []).length && !bad ? 0 : 1);
