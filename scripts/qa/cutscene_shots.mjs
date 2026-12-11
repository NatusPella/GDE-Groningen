// Screenshot per shot van de geregisseerde scènes in de echte wereld (#136, #209).
// Electron (wegwerpprofiel, één instantie, sluit af) loopt cutscene_shots.page.js een korte
// scripted check per functie af en bewaart per check screenshots en consolefouten.
//   node scripts/qa/cutscene_shots.mjs [--out=<map>] [--only=M01,M02] [--spot=x,y,hoek] [--settle=<ms>] [--page=cutpreview_check.page.js]
// --spot kiest de plek in de echte wereld (spelcoördinaten en kijkrichting in rad, standaard 200.8,45.4,0.3), bijvoorbeeld bij een gebouw dat de camera in de weg zit (#355).
// Vereist `cd desktop && npm run stage`. ELECTRON_EXE=<pad> als desktop/node_modules/electron/dist ontbreekt.
// Uitvoer: <out>/shots-<check>[-<n>].png, features.json (per check: issues, notities, meldingen), run.log.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-qa-cutscenes')));
const ONLY = arg('only', '');
const SETTLE = Number(arg('settle', 8000));
const PROBE = arg('probe', ''); // M22.4:51.1:1300x580,400x590 = wat zit er achter die pixels
const SPOT = arg('spot', ''); // 123.4,56.7,0.3 = x,y,hoek: de plek in de echte wereld (standaard Grote Markt)
const DENSE = arg('dense', ''); // M02.intro:6:5 = vijf beelden verspreid over shot 6

fs.mkdirSync(OUT, { recursive: true });
// #581: een testrun start als de speler (boot → wereld); geen startscherm of menu-aanroep meer.
const WACHT = 'for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await new Promise((r) => setTimeout(r, 500));\n'
  + `for (let i = 0; i < 120; i++) { if (document.body.classList.contains('game-started')) break; const w = window.__debug && window.__debug.world; if (w && w.paused) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } } await new Promise((r) => setTimeout(r, 500)); }
await new Promise((r) => setTimeout(r, 4000));\n`;
const profile = path.join(OUT, `profiel-${process.pid}`); // absoluut: %TEMP% is soms niet schrijfbaar
fs.mkdirSync(profile, { recursive: true });
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, WACHT + `window.__cs = ${JSON.stringify({ only: ONLY.split(",").filter(Boolean), settle: SETTLE, spot: SPOT ? (([x, y, a]) => ({ x, y, a: a || 0 }))(SPOT.split(',').map(Number)) : undefined, probe: PROBE ? (([id, t, px]) => ({ id, t: Number(t), px: px.split(',').map((q) => q.split('x').map(Number)) }))(PROBE.split(':')) : undefined, dense: DENSE ? Object.fromEntries(DENSE.split(',').map((d) => { const [id, shot, n] = d.split(':'); return [id, { shot: Number(shot), n: Number(n) || 4 }]; })) : undefined })};\n` + fs.readFileSync(path.join(HERE, arg('page', 'cutscene_shots.page.js')), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NO_THROTTLE: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const r = spawnSync(electron, electronArgs(['.', ...(process.env.GDE_EXTRA_FLAGS ? process.env.GDE_EXTRA_FLAGS.split(' ') : []), '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1600x900',
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`]),
  { cwd: path.join(ROOT, 'desktop'), env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 45 * 60 * 1000, killSignal: 'SIGKILL' });
if (r.error) console.error('Electron starten mislukt:', r.error.message);
fs.writeFileSync(path.join(OUT, 'run.log'), `${r.stdout || ''}\n${r.stderr || ''}`);
fs.rmSync(profile, { recursive: true, force: true });
const lines = (r.stdout || '').split('\n');
let full = {};
for (const l of lines) { const m = l.match(/^\[perf-script\] (.*)$/); if (m) try { full = JSON.parse(m[1]); } catch { /* laatste regel telt */ } }
const res = full.results || {};
for (const l of lines) { const m = l.match(/^\[fs-check\] (\S+) (.*)$/); if (m && !res[m[1]]) try { res[m[1]] = JSON.parse(m[2]); } catch { /* ingekort */ } }
fs.writeFileSync(path.join(OUT, 'features.json'), JSON.stringify(res, null, 1));
const renderer = lines.filter((l) => /^\[renderer\]/.test(l));
console.log(`checks: ${Object.keys(res).length}, exit ${r.status}${r.signal ? ' ' + r.signal : ''}, [renderer]-regels in log: ${renderer.length}, NaN-regels: ${lines.filter((l) => /NaN/i.test(l) && !/perf-script|fs-check/.test(l)).length}`);
console.log(`uitvoer: ${OUT}`);
process.exit(r.status === 0 && Object.keys(res).length ? 0 : 1);
