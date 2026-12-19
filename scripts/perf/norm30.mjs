// (Naast het oordeel: de aparte uitkomst "geen freeze", ADR 0079 aanvulling: geen frame > 100 ms, p99.9 < 50 ms, geen reeks van 3 frames > 50 ms.)
// The 30-fps norm in the release gate (ADR 0079): measures the fixed perf routes on this pc with the CPU throttled to each profile of
// scripts/perf/referentie.json, with the frame series per route (PERF_FRAMES=1) and the GPU timer on, extrapolates the GPU part, runs the
// pop-in check (scripts/qa/popin.mjs) on the same stand and writes the verdict (scripts/perf/norm30_rules.mjs).
//   node scripts/perf/norm30.mjs --out=<map> [--stand=vlot] [--profielen=referentie,zwak] [--zonder-popin] [--popin-json=<pad>]
//        [--kandidaten] (meet de kandidaten van standaardStand op het referentieprofiel tot er één groen is) [--game-dir=<map>]
//        [--regelaar] (adaptieve kwaliteitsregeling aan, voor het freeze-oordeel zoals de speler het krijgt; gebruik een eigen --out)
//        [--slot=<lockbestand>] [--wacht=30] [--stil=<min>] [--config=<pad>]
//   node scripts/perf/norm30.mjs --rapport --out=<map>    (alleen het oordeel opnieuw uit de bewaarde runs)
//   node scripts/perf/norm30.mjs --dry-run [...]          (het meetplan, zonder Electron)
// Exit: 0 groen, 1 rood, 2 fout (config, argumenten), 3 onvolledig (niets of niet alles gemeten). Nooit stil groen.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateConfig, profileFactors, judgeProfile, judgePopin, overallVerdict, candidateSettings, meetsFloors, chooseDefaultStand, reportMarkdown, REPORT_SCHEMA, STATUS } from './norm30_rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
export const DEFAULT_CONFIG = path.join(HERE, 'referentie.json');

export function loadConfig(p = DEFAULT_CONFIG) {
  const cfg = JSON.parse(fs.readFileSync(p, 'utf8'));
  const v = validateConfig(cfg);
  if (!v.ok) throw new Error(`referentie.json ongeldig:\n- ${v.errors.join('\n- ')}`);
  return cfg;
}

export const runName = (stand, profile) => `norm30-${stand}-${profile}`;
const presetOf = (settings) => Object.entries(settings).map(([k, v]) => `${k}:${v}`).join(',');

/**
 * The measuring plan (pure): per profile the run name, the throttle, the GPU factor, the environment and the Electron arguments; and the
 * pop-in run. The dry run prints it and the test checks it.
 */
export function plan(cfg, { stand = cfg.standaardStand.voorlopig, profiles = Object.keys(cfg.profielen), popin = true, out = '.scr/norm30', regelaar = false } = {}) {
  const settings = { ...candidateSettings(cfg, stand) };
  if (regelaar) settings.autoResolution = true; // de adaptieve regelaar (qualitygovernor.js) aan: meet wat de speler echt krijgt
  if (!settings) throw new Error(`onbekende stand ${stand}`);
  const floors = meetsFloors(settings, cfg.kijkafstand.ondergrens);
  const only = [...cfg.routes, ...(cfg.informatief || [])].join(',');
  const runs = profiles.map((name) => {
    const f = profileFactors(cfg, name);
    const args = [`--window-size=${cfg.meting.venster}`, `--preset=${presetOf(settings)}`];
    if (f.throttle > 1) args.push(`--cpu-throttle=${f.throttle}`);
    return { name: runName(stand, name), profile: name, role: f.role, throttle: f.throttle, gpuFactor: f.gpuFactor,
      env: { PERF_FRAMES: '1', PERF_ONLY: only, PERF_DUR: String(cfg.meting.routeDurMs), PERF_SIM: cfg.meting.sim }, args };
  });
  const popinRun = popin ? { tag: `norm30-${stand}`, args: [`--tag=norm30-${stand}`, `--out=${path.join(out, 'popin')}`, `--only=${cfg.popin.routes.join(',')}`, `--settings=${presetOf(settings)}`, '--quiet'] } : null;
  return { stand, settings, floors, runs, popin: popinRun };
}

const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);

function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }

/** The verdict of one stand from the saved runs in <out>. */
export function judgeStand(cfg, out, stand, profiles, popinJson) {
  const settings = candidateSettings(cfg, stand);
  const floors = meetsFloors(settings, cfg.kijkafstand.ondergrens);
  const profs = [];
  for (const name of profiles) {
    const j = readJson(path.join(out, `${runName(stand, name)}.json`));
    if (!j) continue;
    profs.push(judgeProfile(j.routes || {}, profileFactors(cfg, name), cfg));
  }
  const popin = popinJson ? judgePopin(popinJson, cfg) : null;
  return { stand, floors, profiles: profs, popin, verdict: overallVerdict({ profiles: profs, popin, floors }) };
}

async function runOne(r, out, { gameDir, slot, wachtMin }) {
  const { neemSlot } = await import('./perfdoel.mjs');
  const geef = await neemSlot(slot, { maxWachtMs: wachtMin * 60e3, info: { werkboom: ROOT, taak: r.name } });
  try {
    const env = { ...process.env, ...r.env, PERF_OUT: out, PERF_PROFILE_DIR: path.join(out, 'profielen') };
    if (gameDir) env.GDE_GAME_DIR = path.resolve(gameDir);
    return await new Promise((res) => { const c = spawn(process.execPath, [path.join(HERE, 'run.mjs'), r.name, ...r.args], { env, stdio: 'inherit' }); c.on('exit', res); c.on('error', () => res(-1)); });
  } finally { geef(); }
}

async function runPopin(p, out, { gameDir, slot, wachtMin }) {
  const { neemSlot } = await import('./perfdoel.mjs');
  const geef = await neemSlot(slot, { maxWachtMs: wachtMin * 60e3, info: { werkboom: ROOT, taak: p.tag } });
  try {
    const env = { ...process.env };
    if (gameDir) env.GDE_GAME_DIR = path.resolve(gameDir);
    await new Promise((res) => { const c = spawn(process.execPath, [path.join(ROOT, 'scripts', 'qa', 'popin.mjs'), ...p.args], { env, stdio: 'inherit' }); c.on('exit', res); c.on('error', () => res(-1)); });
  } finally { geef(); }
  return readJson(path.join(out, 'popin', `popin-${p.tag}.json`));
}

function writeReport(out, rep) {
  fs.writeFileSync(path.join(out, 'norm30-rapport.json'), JSON.stringify(rep, null, 1));
  fs.writeFileSync(path.join(out, 'norm30-rapport.md'), reportMarkdown(rep));
}

async function main() {
  let cfg;
  try { cfg = loadConfig(arg('config', DEFAULT_CONFIG)); } catch (e) { console.error(e.message); return 2; }
  const out = path.resolve(arg('out', path.join(ROOT, '.scr', 'norm30')));
  const profiles = arg('profielen', Object.keys(cfg.profielen).join(',')).split(',').filter(Boolean);
  for (const p of profiles) if (!cfg.profielen[p]) { console.error(`onbekend profiel ${p}`); return 2; }
  const stands = flag('kandidaten') ? cfg.standaardStand.kandidaten : [arg('stand', cfg.standaardStand.voorlopig)];
  for (const s of stands) if (!candidateSettings(cfg, s)) { console.error(`onbekende stand ${s}`); return 2; }
  const withPopin = !flag('zonder-popin');

  if (flag('dry-run')) {
    for (const s of stands) console.log(JSON.stringify(plan(cfg, { stand: s, profiles, popin: withPopin, out, regelaar: flag('regelaar') }), null, 1));
    return 0;
  }
  fs.mkdirSync(out, { recursive: true });
  const opts = { gameDir: arg('game-dir', process.env.GDE_GAME_DIR), slot: path.resolve(arg('slot', (await import('./perfdoel.mjs')).STANDAARD_SLOT)), wachtMin: Number(arg('wacht', 30)) };
  let commit = '';
  try { commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim(); } catch { /* geen git */ }

  const results = [];
  const verdicts = {};
  for (const stand of stands) {
    const p = plan(cfg, { stand, profiles, popin: withPopin, out, regelaar: flag('regelaar') });
    if (!p.floors.ok) console.log(`let op: stand ${stand} haalt de kijkafstanden niet (${p.floors.short.join('; ')})`);
    if (!flag('rapport')) {
      if (Number(arg('stil', 0)) > 0) {
        const { controleerMachine } = await import('../release/perf_preflight.mjs');
        const stil = await controleerMachine({ wachtMin: Number(arg('stil')), log: console.log });
        if (!stil.ok) { console.log(`machine niet stil: ${stil.tekst}`); return 3; }
      }
      for (const r of p.runs) { console.log(`\n=== ${r.name}: CPU-throttle ${r.throttle}x, GPU-factor ${r.gpuFactor} ===`); await runOne(r, out, opts); }
    }
    let popinJson = arg('popin-json') ? readJson(path.resolve(arg('popin-json'))) : readJson(path.join(out, 'popin', `popin-norm30-${stand}.json`));
    if (withPopin && !popinJson && !flag('rapport') && p.popin) popinJson = await runPopin(p.popin, out, opts);
    const j = judgeStand(cfg, out, stand, profiles, withPopin ? popinJson : null);
    results.push(j);
    const ref = j.profiles.find((q) => q.role === 'norm');
    verdicts[stand] = ref ? (j.floors.ok && (!j.popin || j.popin.status !== STATUS.RED) ? ref.status : STATUS.RED) : undefined;
    if (flag('kandidaten') && verdicts[stand] === STATUS.GREEN) break; // de eerste (mooiste) groene stand is het antwoord
  }
  const main0 = results[0];
  const rep = { schema: REPORT_SCHEMA, commit, datum: new Date().toISOString(), config: path.relative(ROOT, arg('config', DEFAULT_CONFIG)), stand: main0.stand, floors: main0.floors, profiles: main0.profiles, popin: main0.popin, verdict: main0.verdict, freeze: (main0.profiles.find((q) => q.role === 'norm') || {}).freeze || null,
    standaard: flag('kandidaten') ? chooseDefaultStand(cfg, verdicts) : null, kandidaten: flag('kandidaten') ? results.map((r) => ({ stand: r.stand, verdict: r.verdict, floors: r.floors.ok })) : null };
  if (flag('kandidaten') && rep.standaard.stand) { const best = results.find((r) => r.stand === rep.standaard.stand); Object.assign(rep, { stand: best.stand, floors: best.floors, profiles: best.profiles, popin: best.popin, verdict: best.verdict }); }
  writeReport(out, rep);
  console.log('\n' + reportMarkdown(rep));
  return rep.verdict.exit;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = await main();
