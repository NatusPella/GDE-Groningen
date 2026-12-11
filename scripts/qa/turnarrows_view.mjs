// De routepijlen bij afslagen in beeld (G41, #1460): één Electron (wegwerpprofiel) zet de speler een eindje voor een afslag op een
// route in de stad, met de camera naar de pijl, en maakt een beeld met de pijlen aan en uit, plus het aantal draw calls van beide.
//   node scripts/qa/turnarrows_view.mjs [--out=<map>]
// GDE_GAME_DIR=<gestagede game-map> (anders desktop/build/game), ELECTRON_EXE=<pad>. Neem zelf een vrij slot (~/gde-locks/electron-N)
// en zet --out binnen je eigen worktree (de sandbox). Uitvoer: <out>/shots-ta-*.png, result.json, run.log.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'turnarrows')));
fs.mkdirSync(OUT, { recursive: true });
// plaatsen in RD New (stad.json meta.landmarks): van de Grote Markt en het Hoofdstation naar een doel met een paar afslagen
const scen = [
  { naam: 'grotemarkt-oosterpark', van: [100.6, 76.2], naar: [1697.9, -673.0] },
  { naam: 'hoofdstation-noorderplantsoen', van: [-45.2, 955.7], naar: [168.0, -707.1] },
];
const profile = path.join(OUT, `profiel-${process.pid}`);
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__taCfg = ${JSON.stringify({ scen, settle: 4000 })};\n` + fs.readFileSync(path.join(HERE, 'turnarrows_view.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NO_THROTTLE: '1' };
if (process.env.GDE_GAME_DIR) env.GDE_GAME_DIR = path.resolve(process.env.GDE_GAME_DIR);
delete env.ELECTRON_RUN_AS_NODE;
const r = spawnSync(electron, electronArgs(['.', '--no-sandbox', '--in-process-gpu', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1280x720',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`]),
{ cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 15 * 60 * 1000, killSignal: 'SIGKILL' });
if (r.error) console.error('Electron starten mislukt:', r.error.message);
fs.writeFileSync(path.join(OUT, 'run.log'), `${r.stdout || ''}\n${r.stderr || ''}`);
fs.rmSync(profile, { recursive: true, force: true });
const l = (r.stdout || '').split('\n').find((x) => x.startsWith('[perf-script] '));
if (l) fs.writeFileSync(path.join(OUT, 'result.json'), l.slice(14));
console.log(l ? l.slice(14, 4000) : 'geen [perf-script]-resultaat', `\nexit ${r.status}; uitvoer: ${OUT}`);
process.exit(l ? 0 : 1);
