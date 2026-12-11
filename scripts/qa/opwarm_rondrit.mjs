// Shaderprogramma's die na het laadscherm pas bij het tekenen linken, tijdens een vaste rondrit (#1460, F4g): één Electron
// (wegwerpprofiel, een slot uit ~/gde-locks) start een nieuw spel zoals een speler (laadscherm met de opwarm), slaat de film over en
// doet de rondrit van opwarm_rondrit.page.js (stad dag/avond/nacht te voet en met de auto, platteland dag en nacht, een boot, dageraad,
// een tweede ronde). Per fase: hoeveel programma's erbij kwamen en welke bij het tekenen linkten (voorwerp, materiaal, parameters).
//   node scripts/qa/opwarm_rondrit.mjs --tag=voor|na [--out=<map>] [--kort] [--flags=perfoff=...] [--limiet=<min>, standaard 20]
// GDE_GAME_DIR=<gestagede game-map> (optioneel), ELECTRON_EXE=<pad>. De uitvoermap staat binnen de worktree (sandbox).
// Uitvoer: <out>/opwarm-<tag>.json; op het scherm de laadtijd en een tabel per fase en per voorwerp.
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
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'opwarm')));
const TAG = arg('tag', 'voor');
fs.mkdirSync(OUT, { recursive: true });
const profile = path.join(OUT, `profiel-${TAG}-${process.pid}`);
const script = path.join(OUT, `_page-${TAG}.js`);
fs.writeFileSync(script, `window.__ow = ${JSON.stringify({ fase: flag('kort') ? 'kort' : 'vol' })};\n` + fs.readFileSync(path.join(HERE, 'opwarm_rondrit.page.js'), 'utf8'));
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NO_THROTTLE: '1', TEMP: profile, TMP: profile };
delete env.GDE_MENU_TEST; // gewone start, zoals een speler
if (process.env.GDE_GAME_DIR) env.GDE_GAME_DIR = path.resolve(process.env.GDE_GAME_DIR);
const urlFlags = ['warm', arg('flags', '')].filter(Boolean).join(',');
const args = ['.', '--windowed', '--stil', '--in-process-gpu', '--force-device-scale-factor=1', '--window-size=1280x720',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--url-flags=${urlFlags}`, `--smoke-test=${path.join(OUT, `shots-${TAG}.png`)}`, `--perf-script=${script}`];
let res = null;
// G21: een log van een vorige run in dezelfde map gold anders als resultaat van een run die vastliep of de tijdslimiet haalde
fs.rmSync(path.join(OUT, 'electron.log'), { force: true });
try {
  res = await runner.runElectron({
    electron, args, cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, out: OUT,
    slot: { label: 'opwarm-rondrit F4g' }, quiet: false, timeoutMin: Number(arg('limiet', 20)),
  });
} catch (e) { console.error('Electron starten mislukt:', e.message); }
runner.removeProfile(profile);
let l = res && res.perfScript;
try {
  const log = fs.readFileSync(path.join(OUT, 'electron.log'), 'utf8').split(/\r?\n/).filter((x) => x.startsWith('[perf-script] '));
  if (log.length) l = log[log.length - 1].slice(14);
} catch (e) { /* geen log */ }
if (l) fs.writeFileSync(path.join(OUT, `opwarm-${TAG}.json`), l);
try {
  const r = JSON.parse(l);
  const m = r.marks || {};
  console.log(`laadtijd tot game-started ${r.bootMs} ms (startWarm ${m.startWarm}, filmLicht ${m.filmLicht}, variantlijst ${m.variantlijst}, shaders ${m.shaders})`);
  console.log(`programma's bij de start ${r.programsAtStart}, aan het eind ${r.programsEnd}; bij het tekenen gelinkt: ${r.draws}`);
  for (const s of r.steps || []) {
    const c = (r.counts || {})[s.fase] || {};
    console.log(`  ${s.fase.padEnd(20)} +${String(s.programmas).padStart(3)}  tekenen ${c.draw || 0}, compile ${c.compile || 0}, opwarm-stand-in ${c.proxy || 0}, vliegtuigen ${s.vlieg || 0}  ${s.note || ''}`);
  }
  for (const [k, n] of Object.entries(r.byObj || {}).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}x ${k}`);
  if (r.errs && r.errs.length) console.log('fouten:', r.errs.join(' | '));
} catch (e) { /* geen json */ }
console.log(l ? `resultaat ${l.length} tekens` : 'geen [perf-script]-resultaat', `\nexit ${res && res.code}; uitvoer: ${OUT}`);
process.exit(l ? 0 : 1);
