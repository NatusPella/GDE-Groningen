// G40 (kwaliteitsronde 0.70, besluiten eigenaar 11-12): een politieachtervolging in beeld. Eén Electron (wegwerpprofiel) rijdt met
// sterren over een rechte weg bij de Grote Markt (dag, nacht, Uitdagend) en logt politie, afsnijders, wegversperringen en het zoeken
// (politie_achtervolging.page.js).
//   node scripts/qa/politie_achtervolging.mjs [--out=<map>] [--runs=dag-3:3:14:standaard,nacht-3:3:23.5:standaard,pittig-2:2:14:uitdagend]
// GDE_GAME_DIR=<gestagede game-map> (anders desktop/build/game), ELECTRON_EXE=<pad>. Uitvoer: <out>/shots-*.png, politie_achtervolging.json, run.log.
// Neem zelf een vrij slot (~/gde-locks/electron-N) en zet --out binnen je eigen worktree (de sandbox).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'politie_achtervolging')));
fs.mkdirSync(OUT, { recursive: true });
const runs = arg('runs', 'dag-3:3:14:standaard,nacht-3:3:23.5:standaard,pittig-2:2:14:uitdagend').split(',').map((s) => { const [n, st, h, lv] = s.split(':'); return [n, Number(st) || 1, Number(h) || 14, lv || 'standaard']; });
const profile = path.join(OUT, `profiel-${process.pid}`);
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__g40 = ${JSON.stringify({ runs })};\n` + fs.readFileSync(path.join(HERE, 'politie_achtervolging.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NO_THROTTLE: '1' };
if (process.env.GDE_GAME_DIR) env.GDE_GAME_DIR = path.resolve(process.env.GDE_GAME_DIR);
delete env.ELECTRON_RUN_AS_NODE;
const r = spawnSync(electron, electronArgs(['.', '--no-sandbox', '--in-process-gpu', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1280x720',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`]),
{ cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 30 * 60 * 1000, killSignal: 'SIGKILL' });
if (r.error) console.error('Electron starten mislukt:', r.error.message);
fs.writeFileSync(path.join(OUT, 'run.log'), `${r.stdout || ''}\n${r.stderr || ''}`);
fs.rmSync(profile, { recursive: true, force: true });
const l = (r.stdout || '').split('\n').find((x) => x.startsWith('[perf-script] '));
if (l) fs.writeFileSync(path.join(OUT, 'politie_achtervolging.json'), l.slice(14));
console.log(l ? l.slice(14, 6000) : 'geen [perf-script]-resultaat', `\nexit ${r.status}; uitvoer: ${OUT}`);
process.exit(l ? 0 : 1);
