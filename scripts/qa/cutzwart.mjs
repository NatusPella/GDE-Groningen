// Het zwart aan het begin van cutscenes meten in het echte spel (#1460, F4b): één Electron (wegwerpprofiel, een slot uit ~/gde-locks) speelt
// een paar representatieve scènes (Bourtange: kruitkelder en ophaalbrug, de keuken van de opening, het kantoor, een straatscène, Oma's
// keuken, de treinrit), koud (net gesprongen) en voorgeladen. De pagina-probe (cutzwart.page.js) meet per beeld de zwarte lagen, de
// scènetijd en de GPU-taken; uitvoer: <out>/cutzwart-<tag>.json en kleine stills (jpg, 640 breed) als --shots.
//   node scripts/qa/cutzwart.mjs --tag=voor|na [--out=<map>] [--cases=M20.3,trein] [--modes=koud,voor] [--shots] [--flags=perfoff=...]
// GDE_GAME_DIR=<gestagede game-map> (optioneel), ELECTRON_EXE=<pad>. De uitvoermap staat binnen de worktree (sandbox).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const runner = require('../lib/electronrunner.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'cutzwart')));
const TAG = arg('tag', 'voor');
fs.mkdirSync(OUT, { recursive: true });
const profile = path.join(OUT, `profiel-${TAG}-${process.pid}`);
const script = path.join(OUT, `_page-${TAG}.js`);
const cfg = { cases: arg('cases', ''), modes: arg('modes', 'koud,voor'), shots: flag('shots') };
fs.writeFileSync(script, `window.__cutzwart = ${JSON.stringify(cfg)};\n` + fs.readFileSync(path.join(HERE, 'cutzwart.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NO_THROTTLE: '1', TEMP: profile, TMP: profile };
if (process.env.GDE_GAME_DIR) env.GDE_GAME_DIR = path.resolve(process.env.GDE_GAME_DIR);
const args = ['.', '--windowed', '--stil', '--in-process-gpu', '--force-device-scale-factor=1', '--window-size=1280x720',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  ...(arg('flags', '') ? [`--url-flags=${arg('flags', '')}`] : []),
  `--smoke-test=${path.join(OUT, `shots-${TAG}.png`)}`, `--perf-script=${script}`];
let res = null;
try {
  res = await runner.runElectron({
    electron, args, cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, out: OUT,
    slot: { label: 'cutzwart' }, quiet: false, timeoutMin: 14,
  });
} catch (e) { console.error('Electron starten mislukt:', e.message); }
runner.removeProfile ? runner.removeProfile(profile) : fs.rmSync(profile, { recursive: true, force: true });
let l = res && res.perfScript;
try {
  const log = fs.readFileSync(path.join(OUT, 'electron.log'), 'utf8').split(/\r?\n/).filter((x) => x.startsWith('[perf-script] '));
  if (log.length) l = log[log.length - 1].slice(14);
} catch (e) { /* geen log */ }
if (l) fs.writeFileSync(path.join(OUT, `cutzwart-${TAG}.json`), l);
// een korte tabel op het scherm
try {
  const r = JSON.parse(l);
  for (const [k, v] of Object.entries(r.cases || {})) console.log(k.padEnd(30), v.fout ? 'FOUT ' + v.fout : `stil ${v.holdMs} ms, zwart ${v.blackMs} ms, donker ${v.darkMs} ms, sprong ${v.maxStep}, gpu0 ${v.gpu0}, nieuwe programma's ${v.newProgs}${v.quietMs != null ? ', rustig na ' + v.quietMs + ' ms' : ''}`);
  if (r.errs && r.errs.length) console.log('fouten:', r.errs.join(' | '));
} catch (e) { /* geen json */ }
console.log(l ? `resultaat ${l.length} tekens` : 'geen [perf-script]-resultaat', `\nexit ${res && res.code}; uitvoer: ${OUT}`);
process.exit(l ? 0 : 1);
