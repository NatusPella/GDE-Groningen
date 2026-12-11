// De nieuwe bijbanen van G42 in beeld (#1460): snackwagen met bakspel, dienstklok, nachtklussen en de landklussen. Eén Electron
// (wegwerpprofiel onder de uitvoermap, neemt zelf een vrij slot uit ~/gde-locks en geeft het weer vrij) loopt
// bijbanen_g42_beeld.page.js af.
//   node scripts/qa/bijbanen_g42_beeld.mjs [--out=<map>] [--size=1600x900]
// GDE_GAME_DIR=<gestagede game-map> (met backslashes), ELECTRON_EXE=<pad>; uitvoer: <out>/shots-*.png, g42_beeld.json, run.log.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { runElectron } = require('../lib/electronrunner.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-qa-g42')));
fs.mkdirSync(OUT, { recursive: true });
const profile = path.join(OUT, `profiel-${process.pid}`);
fs.mkdirSync(profile, { recursive: true });
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, fs.readFileSync(path.join(HERE, 'bijbanen_g42_beeld.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_PROFILE_DIR: profile, GDE_NO_THROTTLE: '1' };
if (process.env.GDE_GAME_DIR) env.GDE_GAME_DIR = path.resolve(process.env.GDE_GAME_DIR);
delete env.ELECTRON_RUN_AS_NODE;
const NL = String.fromCharCode(10);
const logLine = (t) => fs.appendFileSync(path.join(OUT, 'run.log'), String(t).slice(0, 400) + NL);
const r = await runElectron({ log: logLine, onLine: (t) => { if (/\[(capture|fout|perf-script)\]/.test(t)) logLine(t); },
  electron, cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, out: OUT, slot: { label: 'g42-bijbanen' }, timeoutMin: 20,
  args: ['.', '--windowed', '--stil', '--force-device-scale-factor=1', `--window-size=${arg('size', '1600x900')}`,
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
    `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`],
});
fs.rmSync(profile, { recursive: true, force: true });
const ps = r && r.perfScript;
if (ps) fs.writeFileSync(path.join(OUT, 'g42_beeld.json'), ps);
console.log(ps ? ps.slice(0, 4000) : 'geen [perf-script]-resultaat', `exit${r && r.code}; slot ${r && r.slot}; uitvoer: ${OUT}`);
process.exit(ps ? 0 : 1);
