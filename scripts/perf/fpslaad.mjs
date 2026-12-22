// Gepaarde fps- en laadtijdmeting tussen gestagede builds (#1460, F4l): per ronde draait elke build één keer (de volgorde schuift per
// ronde op, fpslaad_lib.mjs orderFor), elke run een verse Electron met een wegwerpprofiel, de echte opwarm (?warm) en een vaste route
// (fpslaad.page.js: stad dag en nacht te voet, platteland met de auto, water met een boot, een binnenset). Per fase fps gemiddeld, p5,
// p1, de langste frametijd en beelden boven 50 ms; daarnaast de laadtijd tot spel-gestart (__loadMarks.gameStart).
//   node scripts/perf/fpslaad.mjs --variant=main=<gamemap> --variant=oud=<gamemap> [...] [--rounds=3] [--dur=15000] [--out=<map>]
//     [--exclusief | --slot] [--wacht-min=240] [--only=stad-dag,binnen] [--preset=<preset>]
// --exclusief (fps-metingen zijn exclusief, AGENTS.md): wacht (elke 60 s) tot geen enkel Electron-slot in ~/gde-locks bezet is en er
// geen electron.exe draait, neemt dan alle drie de sloten en geeft ze aan het eind (ook bij een fout of Ctrl+C) weer vrij.
// --slot (een proefrun van het harnas, geen fps-meting): één gewoon slot.
// Een gamemap is een gestagede game (desktop/build/game of GDE_STAGE_OUT). De uitvoermap ligt binnen de worktree (sandbox).
// Uitvoer: <out>/runs/<ronde>-<variant>.json, <out>/fpslaad.json (runs, samenvatting, verslechteringen) en een tabel op het scherm.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { orderFor, summarize, regressions } from './fpslaad_lib.mjs';

const require = createRequire(import.meta.url);
const runner = require('../lib/electronrunner.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
// --variant=<naam>=<gamemap>[::<url-vlaggen>], bv. main-zonder=desktop/build/game::perfoff=binnensnede (dezelfde build met een ?perfoff-stap uit)
const variants = process.argv.filter((v) => v.startsWith('--variant=')).map((v) => { const s = v.slice(10), i = s.indexOf('='), [dir, flags = ''] = s.slice(i + 1).split('::'); return { name: s.slice(0, i), dir: path.resolve(dir), flags }; });
if (variants.length < 1) { console.error('gebruik: node scripts/perf/fpslaad.mjs --variant=<naam>=<gamemap> --variant=<naam>=<gamemap> [...]'); process.exit(2); }
for (const v of variants) if (!fs.existsSync(path.join(v.dir, 'index.html'))) { console.error(`geen gestagede game in ${v.dir}`); process.exit(2); }
// G20 (#1460): de meetbestanden gaan soms de repo in: geen thuispad (de gebruikersnaam) en geen machinenaam erin, alleen paden relatief aan de repo
const repoPath = (p) => { const rel = path.relative(ROOT, p); return path.isAbsolute(rel) || rel.startsWith('..') ? '<buiten-repo>/' + p.split(/[\\/]+/).slice(-4).filter((s) => s.toLowerCase() !== path.basename(os.homedir()).toLowerCase()).join('/') : '<repo>/' + rel.split(path.sep).join('/'); };
const ROUNDS = Number(arg('rounds', 3));
const DUR = Number(arg('dur', 15000));
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'fpslaad')));
const PRESET = arg('preset', 'quality:hoog,autoResolution:false');
const ONLY = arg('only', '');
fs.mkdirSync(path.join(OUT, 'runs'), { recursive: true });
const electron = runner.findElectron(ROOT);
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const log = (t) => console.log(`[${new Date().toTimeString().slice(0, 8)}] ${t}`);

const electronCount = () => {
  if (process.platform !== 'win32') { const o = spawnSync('pgrep', ['-c', 'electron'], { encoding: 'utf8' }).stdout; return Number(o) || 0; }
  const o = spawnSync('tasklist', ['/FI', 'IMAGENAME eq electron.exe', '/NH'], { encoding: 'utf8' }).stdout || '';
  return (o.match(/electron\.exe/gi) || []).length;
};

// ---- alle sloten (exclusief) ----
const held = [];
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
const releaseAll = () => { while (held.length) { const h = held.pop(); try { h.release(); log(`slot ${h.name} vrijgegeven`); } catch (e) { /* weg */ } } };
process.on('exit', releaseAll);
process.on('SIGINT', () => { releaseAll(); process.exit(130); });
let beat = null;
if (flag('exclusief')) {
  const maxMin = Number(arg('wacht-min', 240));
  const t0 = Date.now();
  for (;;) {
    runner.cleanStale({ dir: LOCKS, log });
    const bezet = runner.inspectSlots({ dir: LOCKS }).filter((s) => s.held).map((s) => s.name);
    const n = electronCount();
    if (!bezet.length && n === 0) {
      for (let i = 0; i < 3; i++) {
        const h = runner.tryTakeSlot({ dir: LOCKS, label: 'fpslaad F4l (exclusief)', maxOthers: 2 });
        if (h) held.push(h);
      }
      if (held.length === 3) break;
      releaseAll(); // iemand was net eerder: opnieuw wachten
    }
    if (Date.now() - t0 > maxMin * 60000) { console.error(`na ${maxMin} min nog geen vrije machine (sloten ${bezet.join(',') || 'vrij'}, electron ${n})`); process.exit(3); }
    log(`wacht: sloten bezet ${bezet.join(',') || 'geen'}, electron.exe ${n}`);
    await sleep(60000);
  }
  log(`alle drie de sloten genomen na ${Math.round((Date.now() - t0) / 60000)} min`);
  beat = setInterval(() => { for (const h of held) { try { h.beat(); } catch (e) { /* */ } } }, 60000);
} else if (flag('slot')) {
  held.push(await runner.takeSlot({ dir: LOCKS, label: 'fpslaad F4l (proef)', waitMin: Number(arg('wacht-min', 240)), pollMs: 60000, log }));
  beat = setInterval(() => { for (const h of held) { try { h.beat(); } catch (e) { /* */ } } }, 60000);
}

const hook = path.join(HERE, 'hook.js');
const page = fs.readFileSync(path.join(HERE, 'fpslaad.page.js'), 'utf8');
const runs = [];
const cpuBusy = async () => { const s = await runner.sampleMachine(1000); return Math.round(s.cpu * 100); };
for (let k = 0; k < ROUNDS; k++) {
  for (const v of orderFor(k, variants)) {
    const tag = `${k + 1}-${v.name}`;
    const dir = path.join(OUT, `run-${tag}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const profile = path.join(dir, 'profiel');
    fs.mkdirSync(profile, { recursive: true });
    const script = path.join(dir, '_page.js');
    fs.writeFileSync(script, `window.__fl = ${JSON.stringify({ dur: DUR, only: ONLY })};\n` + page);
    const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NO_THROTTLE: '1', GDE_GAME_DIR: v.dir, GDE_SMOKE_WAIT_S: '300', TEMP: profile, TMP: profile };
    delete env.GDE_MENU_TEST;
    const args = ['.', '--windowed', '--stil', ...(process.env.GDE_ELECTRON_GPU === 'apart' ? [] : ['--in-process-gpu']), '--force-device-scale-factor=1', '--window-size=1920x1080',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
      `--url-flags=${['warm', v.flags].filter(Boolean).join(',')}`, `--preset=${PRESET}`, `--smoke-test=${path.join(dir, 'eind.png')}`, `--bench-eval=${hook}`, `--perf-script=${script}`];
    const before = { electron: electronCount(), cpu: await cpuBusy(), freeGB: +(os.freemem() / 2 ** 30).toFixed(1) };
    log(`ronde ${k + 1}/${ROUNDS}: ${v.name} (electron ${before.electron}, CPU ${before.cpu}%, vrij ${before.freeGB} GB)`);
    const t0 = Date.now();
    let res = null;
    try {
      res = await runner.runElectron({ electron, args, cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, out: dir, slot: false, quiet: false, timeoutMin: 20, below: false });
    } catch (e) { log(`Electron starten mislukt: ${e.message}`); }
    runner.removeProfile(profile);
    let line = res && res.perfScript;
    try {
      const l = fs.readFileSync(path.join(dir, 'electron.log'), 'utf8').split(/\r?\n/).filter((x) => x.startsWith('[perf-script] '));
      if (l.length) line = l[l.length - 1].slice(14);
    } catch (e) { /* geen log */ }
    let data = null;
    try { data = JSON.parse(line); } catch (e) { data = { error: 'geen resultaat' }; }
    const run = { round: k, variant: v.name, dir: repoPath(v.dir), wallS: Math.round((Date.now() - t0) / 1000), before, after: { cpu: await cpuBusy() }, exit: res && res.code, ...data };
    fs.writeFileSync(path.join(OUT, 'runs', `${tag}.json`), JSON.stringify(run, null, 1));
    runs.push(run);
    const ph = Object.entries(run.phases || {}).map(([n, x]) => (x.error ? `${n} FOUT ${x.error}` : `${n} ${(1000 / x.avg).toFixed(1)}/${(1000 / x.p95).toFixed(1)} fps`)).join(', ');
    log(`  laadtijd ${run.bootMs} ms; ${ph || run.error}`);
  }
}
if (beat) clearInterval(beat);
releaseAll();

const names = variants.map((v) => v.name);
const sum = summarize(runs, names);
const reg = regressions(sum);
fs.writeFileSync(path.join(OUT, 'fpslaad.json'), JSON.stringify({ datum: new Date().toISOString(), varianten: variants.map((v) => ({ ...v, dir: repoPath(v.dir) })), rounds: ROUNDS, dur: DUR, preset: PRESET, machine: { cpu: os.cpus()[0].model, cpus: os.cpus().length, memGB: Math.round(os.totalmem() / 2 ** 30) }, summary: sum, regressions: reg, runs }, null, 1));
console.log('\nmediaan per variant (fps gem / p5 / p1, piek ms, >50 ms, hoofdthread ms per beeld)');
for (const n of names) {
  const b = sum.byVar[n];
  console.log(`${n}: laadtijd ${b.bootMs} ms (${b.bootAll.join(', ')})`);
  for (const [ph, x] of Object.entries(b.phases)) console.log(`  ${ph.padEnd(11)} ${x.fps} / ${x.p5} / ${x.p1} fps, piek ${x.maxMs} ms, >50 ${x.over50}, cpu ${x.cpuAvg} ms (n ${x.n})`);
}
console.log(`\ngepaard tegen ${sum.ref} (positief: ${sum.ref} beter; laadtijd positief: ${sum.ref} langzamer)`);
for (const [v, d] of Object.entries(sum.paired)) {
  console.log(`${sum.ref} - ${v}: laadtijd ${d.boot ? `${d.boot.meanMs} ± ${d.boot.seMs} ms` : '-'}`);
  for (const [ph, x] of Object.entries(d.phases)) console.log(`  ${ph.padEnd(11)} p5 ${x.p5 ? `${x.p5.mean} ± ${x.p5.se} %` : '-'}, fps ${x.fps ? `${x.fps.mean} ± ${x.fps.se} %` : '-'}, p1 ${x.p1 ? `${x.p1.mean} ± ${x.p1.se} %` : '-'}, cpu ${x.cpuAvg ? `${x.cpuAvg.mean} ± ${x.cpuAvg.se} ms` : '-'}`);
}
console.log(reg.length ? `\nVERSLECHTERING: ${reg.map((x) => `${x.wat} tegen ${x.tegen} (${x.verschil})`).join('; ')}` : '\ngeen verslechtering boven de drempel (p5 > 3%, laadtijd > 1 s)');
console.log(`uitvoer: ${OUT}`);
