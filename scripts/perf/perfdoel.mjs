// Prestatiedoel gemiddelde Steam-pc (ADR 0074): meet de vaste perf-routes (run.mjs) op kwaliteit High en/of Ultra, 1080p vast,
// met een optionele CPU-throttle (CDP Emulation.setCPUThrottlingRate), en schrijft een rapport "doel gehaald ja/nee per route".
//   node scripts/perf/perfdoel.mjs --out=<map> [--kwaliteiten=vlot,hoog] [--throttles=1,1.5] [--only=a7,spoor] [--dur=20000]
//     [--game-dir=<gestagede game>] [--sim=0|auto] [--profiel-dir=<map>] [--slot=<lockbestand>] [--wacht=30] [--stil=<min>] [--hitch] [--zonder-gpu] [--profile=a7,spoor]
//   node scripts/perf/perfdoel.mjs --rapport --out=<map>        (alleen het rapport opnieuw uit de bewaarde runs in <map>)
// Kwaliteit: de interne namen van qualityladder.js (vlot = High, hoog = Ultra). Autoresolutie en de adaptieve simulatie staan UIT
// (autoResolution:false, PERF_SIM=0): een meting die zichzelf terugschroeft zegt niets over of het doel gehaald wordt.
// Slot: maximaal één Electron tegelijk over alle squads; het lockbestand wordt per run exclusief aangemaakt (flag wx), met een
// wachttijd van maximaal --wacht minuten (standaard 30) en altijd opgeruimd. Uitvoer: <out>/doel-<kwaliteit>-x<throttle>.json,
// <out>/perfdoel-meta.json, <out>/perfdoel-rapport.json en .md. Exit 0: gemeten (ook als het doel niet gehaald is: het is een rapport).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { levelSettings } from '../../game/js/qualityladder.js';
import { maakRapport, rapportMarkdown, DOEL, KWALITEIT_LABEL } from './perfdoel_rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
export const STANDAARD_SLOT = path.resolve(ROOT, '..', '..', '..', '.scr-electron.lock');

/** Preset voor een meting: het niveau van de ladder met vaste resolutie (geen adaptieve terugval). */
export function presetVoor(kwaliteit) {
  const s = levelSettings(kwaliteit);
  if (!s) throw new Error(`onbekende kwaliteit '${kwaliteit}'`);
  return Object.entries({ ...s, resolution: 1, autoResolution: false }).map(([k, v]) => `${k}:${v}`).join(',');
}
export const runNaam = (kwaliteit, throttle) => `doel-${kwaliteit}-x${String(throttle).replace('.', '_')}`;

const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
const leef = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/** Neemt het Electron-slot (wx). Geeft een functie die het opruimt. Wacht tot maxWachtMs; gooit daarna. Haalt nooit andermans slot weg. */
export async function neemSlot(pad, { maxWachtMs = 30 * 60e3, pollMs = 15e3, info = {}, slaapFn = slaap, nu = Date.now } = {}) {
  const einde = nu() + maxWachtMs;
  for (;;) {
    try {
      const fd = fs.openSync(pad, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, sinds: new Date().toISOString(), ...info }));
      fs.closeSync(fd);
      let vrij = false;
      const geef = () => { if (vrij) return; vrij = true; try { fs.unlinkSync(pad); } catch { /* al weg */ } };
      return geef;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (nu() >= einde) {
        let wie = '';
        try { const h = JSON.parse(fs.readFileSync(pad, 'utf8')); wie = ` (pid ${h.pid}${leef(h.pid) ? '' : ', dood?'}, sinds ${h.sinds})`; } catch { /* onleesbaar */ }
        throw new Error(`Electron-slot ${pad} na ${Math.round(maxWachtMs / 60e3)} min nog bezet${wie}`);
      }
      await slaapFn(pollMs);
    }
  }
}

const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const vlag = (k) => process.argv.includes(`--${k}`);

function leesRuns(out, meta) {
  const runs = [];
  for (const m of meta.runs || []) {
    const p = path.join(out, `${m.naam}.json`);
    if (!fs.existsSync(p)) continue;
    try { runs.push({ kwaliteit: m.kwaliteit, throttle: m.throttle, json: JSON.parse(fs.readFileSync(p, 'utf8')), bestand: p, andereElectron: m.andereElectron }); } catch { /* onleesbaar */ }
  }
  return runs;
}

function schrijfRapport(out, meta) {
  const runs = leesRuns(out, meta);
  const rapport = maakRapport(runs);
  const m0 = (runs[0] && runs[0].json && runs[0].json.machine) || {};
  rapport.meta = { datum: meta.datum, commit: meta.commit, gameDir: meta.gameDir, machine: { cpu: m0.cpu, cpus: m0.cpus, memGB: m0.memGB }, runs: (meta.runs || []).map(({ naam, kwaliteit, throttle, andereElectron, stil, exit, seconden }) => ({ naam, kwaliteit, throttle, andereElectron, stil, exit, seconden })) };
  fs.writeFileSync(path.join(out, 'perfdoel-rapport.json'), JSON.stringify(rapport, null, 1));
  const metaRegels = [`Machine: ${m0.cpu || '?'} (${m0.cpus || '?'} threads, ${m0.memGB || '?'} GB), 1080p, dpr 1`, `Commit: ${meta.commit || '?'}; datum ${meta.datum || '?'}`,
    `Runs: ${(meta.runs || []).map((r) => `${KWALITEIT_LABEL[r.kwaliteit] || r.kwaliteit} x${r.throttle} (andere Electron tijdens meting: ${r.andereElectron ? (r.andereElectron.aantal ? `JA, ${r.andereElectron.aantal}x` : 'nee') : 'niet gecontroleerd'})`).join('; ')}`];
  fs.writeFileSync(path.join(out, 'perfdoel-rapport.md'), rapportMarkdown(rapport, { meta: metaRegels }));
  return rapport;
}

async function main() {
  const out = path.resolve(arg('out', ''));
  if (!arg('out')) { console.error('gebruik: node scripts/perf/perfdoel.mjs --out=<map> [--kwaliteiten=vlot,hoog] [--throttles=1,1.5] [--only=..] [--rapport]'); process.exit(2); }
  fs.mkdirSync(out, { recursive: true });
  const metaPad = path.join(out, 'perfdoel-meta.json');
  let meta = { datum: new Date().toISOString(), runs: [] };
  if (fs.existsSync(metaPad)) { try { meta = JSON.parse(fs.readFileSync(metaPad, 'utf8')); } catch { /* nieuw */ } }
  if (vlag('rapport')) { const r = schrijfRapport(out, meta); console.log(fs.readFileSync(path.join(out, 'perfdoel-rapport.md'), 'utf8')); process.exit(r ? 0 : 3); }

  const kwaliteiten = arg('kwaliteiten', DOEL.kwaliteiten.join(',')).split(',').filter(Boolean);
  const throttles = arg('throttles', '1,1.5').split(',').map(Number).filter((n) => n >= 1);
  const gameDir = arg('game-dir', process.env.GDE_GAME_DIR);
  const slotPad = path.resolve(arg('slot', STANDAARD_SLOT));
  const { leesProcessen, beoordeelProcessen, controleerMachine } = await import('../release/perf_preflight.mjs');
  let commit = ''; try { commit = (await import('node:child_process')).spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim(); } catch { /* geen git */ }
  meta.commit = commit; meta.gameDir = gameDir || 'desktop/build/game'; meta.datum = new Date().toISOString();

  for (const kw of kwaliteiten) for (const thr of throttles) {
    const naam = runNaam(kw, thr);
    console.log(`\n=== ${naam}: ${KWALITEIT_LABEL[kw] || kw}, CPU-throttle ${thr}x ===`);
    const geef = await neemSlot(slotPad, { maxWachtMs: Number(arg('wacht', 30)) * 60e3, info: { werkboom: ROOT, taak: naam }, nu: Date.now });
    // --stil=<min>: wacht (met het slot vast) tot de machine stil is (ADR 0072: geen andere Electron, CPU < 15%); is ze het daarna niet, dan slaat deze run over.
    let stil = null;
    if (Number(arg('stil', 0)) > 0) {
      stil = await controleerMachine({ wachtMin: Number(arg('stil')), log: console.log });
      if (!stil.ok) { console.log('machine niet stil, run overgeslagen: ' + stil.tekst); geef(); meta.runs = (meta.runs || []).filter((r) => r.naam !== naam); meta.overgeslagen = [...(meta.overgeslagen || []), { naam, reden: stil.tekst }]; fs.writeFileSync(metaPad, JSON.stringify(meta, null, 1)); continue; }
    }
    const t0 = Date.now();
    const andere = { aantal: 0, pids: [] };
    let timer = null;
    try {
      const env = { ...process.env, PERF_OUT: out, PERF_SIM: arg('sim', '0') === 'auto' ? '' : arg('sim', '0'), PERF_PROFILE_DIR: arg('profiel-dir', path.join(ROOT, '.scr', 'profielen')) };
      if (vlag('zonder-gpu')) env.PERF_NOGPU = '1';
      if (arg('only')) env.PERF_ONLY = arg('only');
      if (arg('dur')) env.PERF_DUR = arg('dur');
      if (arg('profile')) { env.PERF_PROFILE = arg('profile'); env.GDE_PROFILE_OUT = path.join(out, `profiel-${naam}`); env.GDE_PROFILE_INTERVAL = '500'; }
      if (gameDir) env.GDE_GAME_DIR = path.resolve(gameDir);
      // Het venster kan op een 1080p-scherm niet groter dan 1904x993 binnenmaat worden (Windows begrenst het; een groter --venster helpt niet, gemeten): het rapport meldt de afwijking.
      const extra = [...(vlag('hitch') ? ['--hitch'] : []), `--window-size=${arg('venster', '1920x1080')}`, `--preset=${presetVoor(kw)}`];
      if (thr > 1) extra.push(`--cpu-throttle=${thr}`);
      // Elke 60 s de processen lezen (zwaar genoeg om te sparen): is er een Electron die niet van deze run is?
      const kijk = () => { const procs = leesProcessen(); if (!procs) return; for (const p of beoordeelProcessen(procs, { eigenPid: process.pid })) if (/Electron/.test(p.reden) && !andere.pids.includes(p.pid)) { andere.pids.push(p.pid); andere.aantal++; } };
      kijk();
      timer = setInterval(kijk, 60e3);
      const code = await new Promise((res) => { const c = spawn(process.execPath, [path.join(HERE, 'run.mjs'), naam, ...extra], { env, stdio: 'inherit' }); c.on('exit', res); c.on('error', () => res(-1)); });
      clearInterval(timer); timer = null;
      kijk();
      meta.runs = (meta.runs || []).filter((r) => r.naam !== naam);
      meta.runs.push({ naam, kwaliteit: kw, throttle: thr, andereElectron: andere, stil: stil ? { ok: stil.ok, cpu: stil.cpu.gemiddeld, pogingen: stil.pogingen } : null, exit: code, seconden: Math.round((Date.now() - t0) / 1000) });
      fs.writeFileSync(metaPad, JSON.stringify(meta, null, 1));
    } finally {
      if (timer) clearInterval(timer);
      geef();
    }
  }
  const rapport = schrijfRapport(out, meta);
  console.log('\n' + fs.readFileSync(path.join(out, 'perfdoel-rapport.md'), 'utf8'));
  process.exit(rapport.rijen.length ? 0 : 3);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
void os;
