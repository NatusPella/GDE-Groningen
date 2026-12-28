// Releasegate: één commando dat vóór een release bewijst dat de build niet achteruit is gegaan
// in performance, graphics, design system, repo-regels of UI/UX/gameplay, en dat de AI-code-review
// op de diff is gedaan. De gate draait de bestaande metingen (geen nieuwe meetmethode), vat ze
// samen in één rapport en houdt de release tegen als iets verplichts niet gedraaid of rood is.
//
//   node scripts/release_gate.mjs --plan [--from=v0.60.7] [--all]
//   node scripts/release_gate.mjs --stage=auto [--out=<map>] [--from=v0.60.7] [--resume] [--geen-delta] [--perf-wacht=<min>]
//        (meldt vooraf het plan en een tijdschatting: wat draait, wat uit bewijs van een eerdere commit komt en waarom; ADR 0072)
//   node scripts/release_gate.mjs --stage=static|world|perf|visual
//   node scripts/release_gate.mjs --stage=ci [--vorige=<sha>]   (op ci/integratie na een groene merge: de niet-exclusieve fasen, bewijs per SHA, reviewpakket van alleen die merge)
//   node scripts/release_gate.mjs --stage=ci --finalize          (de reviews van die merge triëren)
//   node scripts/release_gate.mjs --stage=review                 (reviewpakket klaarzetten)
//   node scripts/release_gate.mjs --stage=review --finalize      (ingevulde reviews triëren)
//   node scripts/release_gate.mjs --verify [--out=<runmap>]      (poort voor desktop/release.sh)
//   node scripts/release_gate.mjs --verify --file=release/gate-bewijs.json   (poort voor release.yml in Actions, #1505)
//   node scripts/release_gate.mjs --export-evidence             (laatste rapport als bewijs naar release/gate-bewijs.json)
//
// Exitcodes, gelijk aan scripts/test_all.mjs: 0 groen, 1 rood, 2 crash, 3 niets/onvolledig gemeten.
// Een fase die niet kon draaien (geen wereld, geen Electron, geen beelden) heet onvolledig en is
// nooit stil groen. Uitvoer staat standaard in %TEMP%/gde-release/<stamp>-<commit>/ (buiten de repo).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  STAGES, STAGE_NAAM, planStages, requiredStages, mergeVerdict, verifyGate, beschrijfPlan,
} from './release/stages.mjs';
import {
  isVolledigeSha, zoekCiBewijs, lokaleRest, schrijfCiBewijs, leesCiBewijs, bewijsVoorFase,
} from './release/ci_evidence.mjs';
import { draaiFasen, EXCLUSIEVE_FASEN } from './release/fasen_run.mjs';
import {
  compileerAfh, planDelta, deltaStage, controleerDeltaBewijzen, beeldEenheden, schrijfFaseBewijs, leesAlleFaseBewijzen, schrijfCheckpoint,
  kiesResume, machineSleutel, wereldVingerafdruk, schatTijd,
} from './release/delta_bewijs.mjs';
import { controleerMachine } from './release/perf_preflight.mjs';
import { checkOwnerReview, OWNER_REVIEW_FILE } from './release/ownerreview.mjs';
import { checkBeeldregressieBekeken, BEELDREGRESSIE_FILE } from './release/beeldregressiebekeken.mjs';
import { checkVideoQaBewijs, VIDEOQA_FILE } from './release/videoqabewijs.mjs';
import { findWorld, worldPhaseVerdict } from './lib/worldlocator.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const BASIS = process.env.GDE_RELEASE_DIR || path.join(os.tmpdir(), 'gde-release');
const LATEST = path.join(BASIS, 'latest.json');
const SCHEMA = 1;

const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*$/, '').replace('T', '-');
const log = (...a) => console.log(...a);
const rel = (p) => { const r = path.relative(ROOT, p); return (r.startsWith('..') || path.isAbsolute(r) ? p : r).split(path.sep).join('/'); };

function git(args, opts = {}) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20, ...opts });
  return { code: r.status, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}
const head = () => git(['rev-parse', 'HEAD']).out || '';
const branch = () => git(['rev-parse', '--abbrev-ref', 'HEAD']).out || '';
function lastTag() {
  const r = git(['describe', '--tags', '--abbrev=0']);
  return r.code === 0 ? r.out : '';
}
function changedFiles(from) {
  if (!from) return null;
  const r = git(['diff', '--name-only', `${from}..HEAD`]);
  if (r.code !== 0) return null;
  return r.out.split(/\r?\n/).filter(Boolean);
}

function changedBetween(from, to) {
  const r = git(['diff', '--name-only', `${from}..${to}`]);
  return r.code === 0 ? r.out.split(/\r?\n/).filter(Boolean) : null;
}

const isVoorouder = (a, b) => git(['merge-base', '--is-ancestor', a, b]).code === 0;

// De afhankelijkheidsdata van het delta-bewijs (ADR 0072): welke bestanden raken welke fase of beeldeenheid.
let afhCache = null;
function afhankelijkheid() {
  if (!afhCache) afhCache = compileerAfh(JSON.parse(fs.readFileSync(path.join(HERE, 'release', 'fase-afhankelijkheid.json'), 'utf8')));
  return afhCache;
}
const FASE_BEWIJS_MAP = path.join(BASIS, 'fase-bewijs');
let wereldPrintCache;
const wereldPrint = () => (wereldPrintCache === undefined ? (wereldPrintCache = wereldVingerafdruk(findWorld(ROOT))) : wereldPrintCache);
const omgevingNu = () => ({ machine: machineSleutel(), wereld: wereldPrint() });

// ---------------------------------------------------------------- draaien

// Asynchroon (spawn) zodat de niet-exclusieve fasen en hun stappen tegelijk kunnen lopen (ADR 0071). Elke stap meldt
// begin en einde met [fase] ervoor; het label is de naam van de logmap (static, world, ...).
function runStep(naam, cmd, args, { cwd = ROOT, env = {}, ms = 60 * 60e3, logDir } = {}) {
  const t0 = Date.now();
  const label = logDir ? path.basename(logDir) : '';
  log(`[${label}] start ${naam}`);
  return new Promise((resolve) => {
    let out = '';
    let timedOut = false;
    let fout = '';
    let klaar = false;
    const CAP = 96 << 20;
    const einde = (code) => {
      if (klaar) return;
      klaar = true;
      clearTimeout(timer);
      if (logDir) {
        try { fs.mkdirSync(logDir, { recursive: true }); fs.writeFileSync(path.join(logDir, naam + '.log'), out); } catch { /* log mag ontbreken */ }
      }
      const secs = Math.round((Date.now() - t0) / 10) / 100;
      const r = { code: timedOut ? 124 : (typeof code === 'number' ? code : 2), timedOut, out, secs, fout };
      log(`[${label}] klaar ${naam} ${Math.round(secs)}s exit ${r.code}${timedOut ? ' (tijdslimiet)' : ''}`);
      resolve(r);
    };
    let child;
    try { child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); } catch (e) { resolve({ code: 2, timedOut: false, out: '', secs: 0, fout: e.message }); return; }
    const timer = setTimeout(() => { timedOut = true; try { child.kill('SIGKILL'); } catch { /* al weg */ } }, ms);
    const nemen = (d) => { if (out.length < CAP) out += d; };
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', nemen); child.stderr.on('data', nemen);
    child.on('error', (e) => { fout = e.message; einde(null); });
    child.on('close', (code) => einde(code));
  });
}

const MELDING = (r) => (r.timedOut ? 'tijdslimiet' : r.fout ? r.fout : `exit ${r.code}`);

// Een Electron-stap zonder Electron of wereld is niet "geslaagd" maar "niet gedraaid".
function electronPad() {
  const eigen = path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
  return process.env.ELECTRON_EXE || (fs.existsSync(eigen) ? eigen : '');
}
// Dezelfde zoeker als test_all (#1183): GDE_GAME_DIR, GDE_PREBUILT_WORLD, GAME_WORLD, game/world, desktop/build/game/world.
const wereldMap = () => findWorld(ROOT);

// De items van de nieuwste test_all-run in <rapportmap> (fase zwaar), of [] als er geen rapport is.
function zwaarItems(rapportMap) {
  try {
    const runs = fs.readdirSync(rapportMap).filter((n) => fs.existsSync(path.join(rapportMap, n, 'rapport.json'))).sort();
    if (!runs.length) return [];
    const r = JSON.parse(fs.readFileSync(path.join(rapportMap, runs[runs.length - 1], 'rapport.json'), 'utf8'));
    return (r.fases && r.fases.zwaar && r.fases.zwaar.items) || [];
  } catch { return []; }
}

// ---------------------------------------------------------------- fasen

// Is de uitslag van een script PASS, SKIP (exit 3) of FAIL? De meeste stappen kennen alleen groen of rood.
const itemVan = (naam, r, { skip3 = false, detail = '' } = {}) => {
  const code = r.code === 0 ? 0 : (skip3 && r.code === 3) ? 3 : 1;
  return { naam, status: code === 0 ? 'PASS' : code === 3 ? 'SKIP' : 'FAIL', code, secs: r.secs, detail: code === 0 ? detail : (typeof detail === 'function' ? detail(r) : '') || MELDING(r) };
};

// De tests die lokaal draaien naast een groene CI-run op dezelfde SHA (ADR 0071): wat CI oversloeg, wat de wereld nodig
// heeft en wat naar de wereld verwijst. De lijst staat in het rapport, zodat zichtbaar is wat CI wel en niet dekte.
function lokaleRestTests(ci) {
  const dir = path.join(ROOT, 'scripts');
  const alle = fs.readdirSync(dir).filter((n) => /_test\.mjs$/.test(n));
  let behoeften = {};
  try { behoeften = JSON.parse(fs.readFileSync(path.join(dir, 'test_behoeften.json'), 'utf8')).tests || {}; } catch { behoeften = {}; }
  return lokaleRest(alle, { ciSkips: ci && ci.ciSkips, behoeften, leesBron: (n) => { try { return fs.readFileSync(path.join(dir, n), 'utf8'); } catch { return ''; } } });
}

async function faseStatisch(ctx) {
  const d = path.join(ctx.out, 'static');
  const items = [];
  const wereld = wereldMap();
  const ci = ctx.ciTests && ctx.ciTests.ok ? ctx.ciTests : null; // een groene CI-run op deze SHA (ADR 0071)
  // De stappen zonder onderlinge afhankelijkheid starten tegelijk (elk eigen log en uitvoerbestand); de items komen
  // hieronder in de vaste volgorde. run_tests blijft de lange: de rest is in minuten klaar.
  // --gate: een wereldtest die om de wereld werd overgeslagen telt hier als rood (F4d, #1460); de release heeft alleen
  // desktop/build/game/world, dus die gaat als GAME_WORLD mee (anders stonden 83 wereldtests op SKIP en heette static groen).
  const rest = ci ? lokaleRestTests(ci) : [];
  const testsP = ci
    ? (rest.length ? runStep('run_tests_rest', process.execPath, ['scripts/run_tests.mjs', '--gate', `--tests=${rest.join(',')}`], { ms: 75 * 60e3, logDir: d, env: wereld ? { GAME_WORLD: wereld } : {} }) : Promise.resolve(null))
    : runStep('run_tests', process.execPath, ['scripts/run_tests.mjs', '--gate'], { ms: 75 * 60e3, logDir: d, env: wereldMap() ? { GAME_WORLD: wereldMap() } : {} });
  const geheimP = ci ? Promise.resolve(null) : runStep('secrets_scan', process.execPath, ['scripts/secrets_scan.mjs'], { ms: 20 * 60e3, logDir: d });
  const merkenP = runStep('merkenregister', process.execPath, ['scripts/merkenregister_check.mjs'], { ms: 120e3, logDir: d });
  // De dekking van Samen spelen (21-11): elk systeem een Samen-regel, nieuwe modules bij een systeem, opslagsleutels per speler of als wereldstaat; blokkeert bij een vondst.
  const coopP = runStep('coop_coverage_audit', process.execPath, ['scripts/coop_coverage_audit.mjs'], { ms: 5 * 60e3, logDir: d });
  // De cutscene-linter (regie-bijbel docs/CUTSCENE-REGIE-21-11.md): streng voor alle cutscenes, ook de bestaande (eigenaar-besluit 21-11); faalt bij elke blokkerende vondst zonder gedocumenteerde uitzondering in scripts/release/cutscene-uitzonderingen.json.
  // Het rapport (per cutscene en de globale score) komt in de map van de run; de blokkerende vondsten zijn ook als lijst te lezen.
  const cutP = runStep('cutscene_lint', process.execPath, ['scripts/cutscene_lint.mjs', '--strict', `--json=${path.join(d, 'cutscene-lint.json')}`], { ms: 10 * 60e3, logDir: d });
  // De scène-regie-audit (#1539): per scène zichtlijn, stem zonder bron, cast in een rekwisiet, dubbele voertuigen en dubbele gebaren; --strict faalt op elke vondst buiten de lijst met uitzonderingen.
  const regieP = runStep('cutscene_regie_audit', process.execPath, ['scripts/cutscene_regie_audit.mjs', '--strict'], { ms: 10 * 60e3, logDir: d });
  // Het audiomeetpunt (#1390): MB per audiomap, stemclips, zwaarste scène en de doorrekening naar 40 en 80 uur, tegen de
  // plafonds in scripts/audio_budget.json (uitleg en drempels: docs/AUDIO-BUDGET-28-11.md). Blokkeert als de huidige stand
  // over een budget gaat; de doorrekening is een signaal (--streng is een keuze voor de eigenaar). Het meetpunt staat in de run.
  const audioP = runStep('audio_budget', process.execPath, ['scripts/audio_budget.mjs', `--json=${path.join(d, 'audio-budget.json')}`], { ms: 10 * 60e3, logDir: d });
  // De ketenaudit van het verhaal (#1121): elke stap bereikbaar vanaf een nieuw spel, een uitgang, vlaggen eerder gezet, scenes aanwezig; de wereldcontrole slaat over zonder wereld.
  // De wereldcontroles (plekken op de kaart) lezen GAME_WORLD of game/world; een release heeft alleen de gestagede wereld
  // (desktop/build/game/world, geen game/world-koppeling: zie RELEASEN.md), dus geef de gevonden wereld mee (proef 10-12, #1460).
  const ketenP = runStep('verhaal_keten_audit', process.execPath, ['scripts/verhaal_keten_audit.mjs', `--json=${path.join(d, 'verhaal-keten.json')}`], { ms: 10 * 60e3, logDir: d, env: wereldMap() ? { GAME_WORLD: wereldMap() } : {} });
  // Regels en design op de diff sinds de vorige tag: CI draait dit alleen op de basis van de push (per merge), dus dit blijft lokaal.
  const regelsP = ctx.from ? runStep('rules_audit', process.execPath, ['scripts/release/rules_audit.mjs', `--from=${ctx.from}`, `--out=${path.join(d, 'rules')}`], { ms: 20 * 60e3, logDir: d }) : Promise.resolve(null);
  // Regel "geen branch zonder bekeken beelden" (#1304): raakt de diff sinds de vorige tag iets zichtbaars, dan staat er een regel "Beelden:" of "Geen visuele wijzigingen:" in een commit of een beeld onder docs/.
  const beeldenP = ctx.from ? runStep('branch_beelden_check', process.execPath, ['scripts/ci/branch_beelden_check.mjs', `--from=${ctx.from}`], { ms: 120e3, logDir: d }) : Promise.resolve(null);

  if (ci) {
    const w = ci.windows ? 'Linux en Windows' : 'Linux';
    items.push({ naam: 'run_tests, statische poorten en geheimenscan: groene CI-run op dezelfde SHA', status: 'PASS', code: 0, secs: 0, detail: `workflow "${ci.run.workflow}", run ${ci.run.id} (${ci.run.event}, ${ci.run.createdAt}), ${w} 4/4 delen groen, commit ${String(ctx.commit).slice(0, 10)}` });
    const tr = await testsP;
    if (tr) items.push(itemVan(`run_tests: lokale rest naast CI (${rest.length} tests: wereld nodig of door CI overgeslagen)`, tr, { skip3: true }));
    else items.push({ naam: 'run_tests: lokale rest naast CI', status: 'PASS', code: 0, secs: 0, detail: 'geen tests die CI oversloeg of die de wereld raken' });
  } else {
    const tests = await testsP;
    items.push({ naam: 'run_tests (lichte suite en CI-selectie)', status: tests.code === 0 ? 'PASS' : tests.code === 3 ? 'SKIP' : 'FAIL', code: tests.code === 0 ? 0 : tests.code === 3 ? 3 : 1, secs: tests.secs, detail: tests.code === 0 ? '' : MELDING(tests) });
    items.push(itemVan('geheimenscan (werkboom en geschiedenis)', await geheimP, { skip3: true }));
  }
  items.push(itemVan('merkenregister tegen de code', await merkenP));
  {
    const cd = await coopP;
    const cdFouten = cd.out.split(/\r?\n/).filter((l) => /^FOUT/.test(l)).slice(0, 3).join(' | ');
    items.push(itemVan('dekking Samen spelen (systemen, regels, opslagsleutels)', cd, { detail: () => cdFouten }));
  }
  {
    const cl = await cutP;
    items.push(itemVan('cutscene-linter (streng op de regie-bijbel)', cl, { detail: (r) => r.out.split(/\r?\n/).filter((l) => /^(FAIL|cutscene_lint strikt)/.test(l)).slice(0, 3).join(' | ') }));
  }
  {
    const rg = await regieP;
    items.push(itemVan('scène-regie-audit (zichtlijn, stem, cast, voertuigen, gebaren)', rg, { detail: (r) => r.out.split(/\r?\n/).filter((l) => /^\s*\[(1|2)\]|FAIL|strikt/i.test(l)).slice(0, 3).join(' | ') }));
  }
  {
    const ab = await audioP;
    let samen = '';
    try { const j = JSON.parse(fs.readFileSync(path.join(d, 'audio-budget.json'), 'utf8')); samen = `audio ${j.audioMB} MB, stem ${j.stem.MB} MB in ${j.stem.clips} clips; 80 uur: Opus-web ${j.doorrekening['80u'].webOpusMB} MB, installatie ${j.doorrekening['80u'].installatieMB} MB`; } catch { samen = ''; }
    items.push({ naam: 'audio-opslag en laadbudget (meetpunt)', status: ab.code === 0 ? 'PASS' : 'FAIL', code: ab.code === 0 ? 0 : 1, secs: ab.secs, detail: ab.code === 0 ? samen : (ab.out.split(/\r?\n/).filter((l) => /^ {2}\S/.test(l) && /budget|>/.test(l)).slice(0, 3).join(' | ') || MELDING(ab)) });
  }
  {
    const ka = await ketenP;
    items.push(itemVan('ketenaudit van het verhaal (opening tot aftitels)', ka, { detail: (r) => r.out.split(/\r?\n/).filter((l) => /^FAIL/.test(l)).slice(0, 3).join(' | ') }));
  }

  if (ctx.from) {
    items.push(itemVan('beelden bekeken (regel #1304: commitregel of beeld in de diff)', await beeldenP, { detail: (r) => r.out.split(/\r?\n/).filter(Boolean).slice(0, 2).join(' | ') }));
  }
  if (ctx.from) {
    const regels = await regelsP;
    const status = regels.code === 0 ? 'PASS' : regels.code === 3 ? 'SKIP' : 'FAIL';
    items.push({ naam: 'regels en design op de diff', status, code: regels.code === 0 ? 0 : regels.code === 3 ? 3 : 1, secs: regels.secs, detail: regels.code === 0 ? '' : MELDING(regels) });
    if (regels.code === 0 && fs.existsSync(path.join(d, 'rules', 'rules-gate.json'))) {
      try {
        const rg = JSON.parse(fs.readFileSync(path.join(d, 'rules', 'rules-gate.json'), 'utf8'));
        if (rg && rg.telling) items[items.length - 1].detail = `${rg.telling.toegevoegd || 0} toegevoegde regels bekeken`;
      } catch { /* samenvatting optioneel */ }
    }
  } else {
    items.push({ naam: 'regels en design op de diff', status: 'SKIP', code: 3, secs: 0, detail: 'geen vorige tag (--from) bekend' });
  }

  const u = samenVat(items, d);
  u.bron = ci ? 'ci-run+lokaal' : 'lokaal';
  return u;
}

async function faseWereld(ctx) {
  const d = path.join(ctx.out, 'world');
  const testDir = path.join(d, 'test_all');
  const r = await runStep('test_all-zwaar', process.execPath, ['scripts/test_all.mjs', '--fase=zwaar', `--rapport=${testDir}`], { ms: 4 * 60 * 60e3, logDir: d });
  let samenvatting = '';
  try {
    const md = fs.readFileSync(path.join(testDir, 'laatste-rapport.md'), 'utf8').split('\n').filter(Boolean);
    samenvatting = md.slice(0, 12).join(' | ');
  } catch { /* rapport kan ontbreken als de fase niet startte */ }
  // #1183: een wereld die er wel is maar door de audits niet gevonden werd, maakt de fase onvolledig, niet PASS.
  const u = worldPhaseVerdict(r.code, zwaarItems(testDir), Boolean(wereldMap()));
  const gemist = u.gemist && u.status !== 'FAIL' && r.code === 0 ? `${u.gemist} items niet gedraaid terwijl er een wereld is (${wereldMap()}); ` : '';
  return { status: u.status, code: u.code, secs: r.secs, detail: r.code === 0 ? gemist + samenvatting : `${MELDING(r)}${samenvatting ? `: ${samenvatting}` : ''}`, log: d };
}

async function fasePerf(ctx) {
  const d = path.join(ctx.out, 'perf');
  let json = (ctx.perfJson || '').split(',').map((s) => s.trim()).filter(Boolean);
  let voorcontrole = null; // de stille-machine-controle (ADR 0072): alleen een eigen meting heeft die; hergebruikte perf-json niet
  if (!json.length) {
    if (!electronPad()) return { status: 'SKIP', code: 3, secs: 0, detail: 'geen Electron gevonden (desktop/node_modules ontbreekt en ELECTRON_EXE leeg)', log: d };
    // Een fps-meting naast andere zware processen meet die processen. Weiger vooraf, met PID's; nooit stil groen (SKIP = onvolledig).
    voorcontrole = await controleerMachine({ wachtMin: Number(ctx.perfWacht) || 0, log });
    if (!voorcontrole.ok) return { status: 'SKIP', code: 3, secs: 0, detail: voorcontrole.tekst, log: d, voorcontrole };
    log(`[perf] ${voorcontrole.tekst}`);
    const perfOut = path.join(d, 'runs');
    fs.mkdirSync(perfOut, { recursive: true });
    // Het wegwerpprofiel van de perf-run binnen de uitvoermap: %TEMP% is niet overal
    // schrijfbaar (sandbox, strak ingestelde machine) en dan weigert Electron zijn
    // GPUCache en stopt de run na 1 s zonder meting. Zie PERF_PROFILE_DIR in perf/run.mjs.
    const profileDir = path.join(d, 'profiles');
    fs.mkdirSync(profileDir, { recursive: true });
    const env = { PERF_OUT: perfOut, PERF_PROFILE_DIR: profileDir };
    const slotDir = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
    if (fs.existsSync(slotDir)) env.PERF_LOCKS = slotDir;
    const perfArgs = (process.env.GDE_RELEASE_PERF_ARGS || '--hitch').split(/\s+/).filter(Boolean);
    const r = await runStep('perf-run', process.execPath, ['scripts/perf/run.mjs', 'release', ...perfArgs], { ms: 60 * 60e3, env, logDir: d });
    json = fs.existsSync(perfOut) ? fs.readdirSync(perfOut).filter((n) => n.endsWith('.json')).map((n) => path.join(perfOut, n)) : [];
    if (!json.length) return { status: r.code === 0 ? 'SKIP' : 'FAIL', code: r.code === 0 ? 3 : 1, secs: r.secs, detail: `geen perf-json: ${MELDING(r)}`, log: d };
  }
  // ADR 0079: de 30-fps-norm op de mediane Steam-pc (gemeten met CPU-throttle, GPU geëxtrapoleerd, plus de pop-in-meting) is de poort.
  // Hij meet zelf (zonder hitchsonde, met de framereeks) of beoordeelt een bewaarde meting (--norm30-dir). Ontbreekt hij, dan is de fase onvolledig.
  const n30 = await fasePerfNorm30(ctx, d, voorcontrole);
  const args = ['scripts/release/perf_gate.mjs', `--json=${json.join(',')}`, `--out=${d}`, '--set=release'];
  if (ctx.updateBaseline) args.push('--update');
  const r = await runStep('perf-gate', process.execPath, args, { ms: 5 * 60e3, logDir: d });
  // de oude poort (37/35/1000 ms en de baseline) blijft als regressiewacht; de 30-fps-norm beslist mee: rood wint, onvolledig is nooit groen
  const code = r.code !== 0 && r.code !== 3 ? 1 : n30.code === 1 ? 1 : r.code === 3 || n30.code !== 0 ? 3 : 0;
  const status = code === 0 ? 'PASS' : code === 3 ? 'SKIP' : 'FAIL';
  // ADR 0075: het budgetrapport per deelsysteem naast de norm; nog NIET blokkerend (een fout hier verandert de uitslag niet)
  let budgetTekst = '';
  try {
    const br = await runStep('budget-report', process.execPath, ['scripts/perf/budget_report.mjs', ...json, `--out=${d}`], { ms: 2 * 60e3, logDir: d });
    if (br.code === 0 && fs.existsSync(path.join(d, 'budget-report.json'))) {
      const rep = JSON.parse(fs.readFileSync(path.join(d, 'budget-report.json'), 'utf8'));
      const routes = Object.values(rep.runs || {}).flatMap((x) => Object.values(x));
      budgetTekst = `; budgetrapport (niet blokkerend): ${routes.filter((x) => x.over.length).length} van ${routes.length} routes met een systeem boven budget, zie ${path.join(d, 'budget-report.txt')}`;
    }
  } catch { /* geen rapport: geen gevolg voor de uitslag */ }
  // Tijdelijk herijkte routes (geel) mogen niet stilzwijgend groen worden: noem ze in het detail.
  let herijkt = '';
  try {
    const rep = JSON.parse(fs.readFileSync(path.join(d, 'perf-gate.json'), 'utf8'));
    const namen = Object.entries(rep.routes || {}).filter(([, v]) => v && v.status === 'herijkt').map(([n]) => `${n} (${(rep.tijdelijkeNormen && rep.tijdelijkeNormen[n] && rep.tijdelijkeNormen[n].issue) || '?'})`);
    if (namen.length) herijkt = `; GEEL, tijdelijk herijkt: ${namen.join(', ')}`;
  } catch { /* geen rapport: de gate zelf meldt dat */ }
  const oud = r.code === 0 ? `${json.length} perf-run(s) binnen de oude norm en de baseline${herijkt}` : `oude norm/baseline: ${MELDING(r)}`;
  return { status, code, secs: r.secs + (n30.secs || 0), detail: `30-fps-norm: ${n30.detail}; ${oud}${budgetTekst}${voorcontrole ? `; ${voorcontrole.tekst}` : ''}`, log: d, rust: Boolean(voorcontrole && voorcontrole.ok) };
}

// De 30-fps-norm (ADR 0079, scripts/perf/norm30.mjs): exit 0 groen, 1 rood, 3 onvolledig. Met --norm30-dir een bewaarde meting opnieuw beoordelen;
// met --perf-json (hergebruik) en zonder --norm30-dir is er geen meting: onvolledig. GDE_RELEASE_NORM30_ARGS geeft extra argumenten mee.
export function norm30Args(ctx, d) {
  const extra = (process.env.GDE_RELEASE_NORM30_ARGS || '').split(/\s+/).filter(Boolean);
  if (ctx.norm30Dir) return ['scripts/perf/norm30.mjs', '--rapport', `--out=${path.resolve(ctx.norm30Dir)}`, ...extra];
  if (ctx.perfJson) return null;
  return ['scripts/perf/norm30.mjs', `--out=${path.join(d, 'norm30')}`, ...extra];
}
async function fasePerfNorm30(ctx, d, voorcontrole) {
  const args = norm30Args(ctx, d);
  if (!args) return { code: 3, secs: 0, detail: 'niet gemeten (bewaarde perf-json zonder --norm30-dir): onvolledig' };
  if (!ctx.norm30Dir && !voorcontrole) return { code: 3, secs: 0, detail: 'niet gemeten (geen stille machine)' };
  const r = await runStep('norm30', process.execPath, args, { ms: 90 * 60e3, logDir: d });
  let tekst = '';
  try {
    const rep = JSON.parse(fs.readFileSync(path.join(ctx.norm30Dir ? path.resolve(ctx.norm30Dir) : path.join(d, 'norm30'), 'norm30-rapport.json'), 'utf8'));
    tekst = `${rep.verdict.status} op stand ${rep.stand}${rep.verdict.reasons.length ? ` (${rep.verdict.reasons.slice(0, 4).join('; ')})` : ''}`;
  } catch { tekst = MELDING(r); }
  return { code: r.code === 0 ? 0 : r.code === 1 ? 1 : 3, secs: r.secs, detail: tekst };
}

function leesVisualSets() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(HERE, 'release', 'visual-sets.json'), 'utf8'));
    return Array.isArray(j.sets) ? j.sets : [];
  } catch { return []; }
}

async function faseBeeld(ctx) {
  const d = path.join(ctx.out, 'visual');
  let images = (ctx.images || '').split(',').map((s) => s.trim()).filter(Boolean);
  const notities = [];
  const afwijkingen = []; // sets met "streng": een afwijking van de goedgekeurde referenties (exit 1) laat de stage falen
  const gedraaid = {}; // beeldeenheid -> secs, alleen wat echt draaide en groen was (bewijs per eenheid, ADR 0072)
  const sets = leesVisualSets();
  const eenheden = beeldEenheden(afhankelijkheid(), sets.map((x) => x.naam));
  const draaiKeys = Array.isArray(ctx.beeldDraai) ? ctx.beeldDraai : null; // null: alle eenheden
  if (!images.length) {
    const hebben = { wereld: Boolean(wereldMap()), electron: Boolean(electronPad()) };
    for (const set of sets) {
      const nodig = Array.isArray(set.nodig) ? set.nodig : [];
      const mist = nodig.filter((n) => !hebben[n]);
      // Welke eenheden van deze set moeten draaien? Geen enkele: de set blijft liggen (hergebruikt); een deel van de groepen: --groep= wordt ingekort.
      const van = eenheden.filter((e) => e.set === set.naam);
      const gekozen = draaiKeys ? van.filter((e) => draaiKeys.includes(e.key)) : van;
      if (van.length && !gekozen.length) continue;
      if (mist.length) { notities.push(`${set.naam}: niet gedraaid (geen ${mist.join(', ')})`); continue; }
      let args = [...(set.args || [])];
      const groepen = gekozen.map((e) => e.groep).filter(Boolean);
      if (groepen.length && gekozen.length < van.length) args = args.map((a) => (a.startsWith('--groep=') ? `--groep=${groepen.join(',')}` : a));
      const uit = path.join(ctx.out, set.out || path.join('beelden', set.naam));
      fs.mkdirSync(uit, { recursive: true });
      const r = await runStep(`beelden-${set.naam}`, process.execPath, [set.script, ...args, `--out=${uit}`], { ms: (Number(set.timeoutS) || 2700) * 1000, logDir: path.join(d, set.naam) });
      if (r.code !== 0) { notities.push(`${set.naam}: ${MELDING(r)}`); if (set.streng && r.code === 1) afwijkingen.push(set.naam); continue; }
      images.push(set.beelden ? path.join(uit, set.beelden) : uit); // beelden: alleen die submap naar de beeldgate (de camerapunten: nieuw/, niet ref/ en diff/)
      for (const e of gekozen) gedraaid[e.key] = Math.round(r.secs / Math.max(1, gekozen.length));
    }
  }
  images = images.filter((p) => fs.existsSync(p));
  if (afwijkingen.length) {
    return { status: 'FAIL', code: 1, secs: 0, detail: `beeldregressie wijkt af van de referenties (${afwijkingen.join(', ')}); diffbeelden in <uitvoer>-diff; ${notities.join('; ')}`, log: d };
  }
  if (!images.length) {
    return { status: 'SKIP', code: 3, secs: 0, detail: `geen beelden${notities.length ? ` (${notities.join('; ')})` : ''}`, log: d };
  }
  const args = ['scripts/release/visual_gate.mjs', `--images=${images.join(',')}`, `--out=${d}`];
  if (ctx.updateBaseline) args.push('--update');
  const r = await runStep('visual-gate', process.execPath, args, { ms: 30 * 60e3, logDir: d });
  let detail = r.code === 0 ? `${images.length} beeldmap(pen) gecontroleerd` : MELDING(r);
  try {
    const vis = JSON.parse(fs.readFileSync(path.join(d, 'visual-gate.json'), 'utf8'));
    const review = (vis.reviewset && vis.reviewset.length) || 0;
    if (review) detail += `; ${review} beelden voor de AI-review`;
  } catch { /* samenvatting optioneel */ }
  if (notities.length) detail += `; ${notities.join('; ')}`;
  const status = r.code === 0 ? 'PASS' : r.code === 3 ? 'SKIP' : 'FAIL';
  // Per eenheid: wat nu groen draaide (met de eigen duur) en wat uit eerder bewijs komt (met de basis), zodat --verify elke eenheid narekent.
  const uitEenheden = {};
  if (status === 'PASS') for (const [k, secs] of Object.entries(gedraaid)) uitEenheden[k] = { status: 'PASS', code: 0, secs, detail: 'gedraaid in deze run' };
  for (const [k, st] of Object.entries(ctx.beeldHergebruik || {})) uitEenheden[k] = st;
  const hergebruikt = Object.keys(ctx.beeldHergebruik || {}).length;
  if (hergebruikt) detail += `; ${hergebruikt} eenheid/eenheden hergebruikt van eerder bewijs (${Object.keys(ctx.beeldHergebruik).join(', ')})`;
  return { status, code: r.code === 0 ? 0 : r.code === 3 ? 3 : 1, secs: r.secs, detail, log: d, eenheden: uitEenheden };
}

// Het beeldreviewpakket hoort bij dezelfde triage: voeg het aspect vision toe als er beelden klaarstaan. Geeft terug of het gelukt is.
function voegVisionToe(ctx, pakket) {
  const batches = path.join(ctx.out, 'visual', 'vision', 'vision-batches.json');
  if (!fs.existsSync(batches)) return false;
  pakket.aspecten = [...new Set([...(pakket.aspecten || []), 'vision'])];
  pakket.visionPack = path.relative(ROOT, path.join(ctx.out, 'visual', 'vision', 'vision-pack.md')).split(path.sep).join('/');
  pakket.visionBatches = path.relative(ROOT, batches).split(path.sep).join('/');
  return true;
}

// Het reviewpakket start al naast static en world (ADR 0072); als de beeldfase daarna beelden maakte, komt het beeldpakket erbij.
async function faseReviewAanvulling(ctx, oud) {
  const d = path.join(ctx.out, 'review');
  const bestand = path.join(d, 'review-required.json');
  let pakket = null;
  try { pakket = JSON.parse(fs.readFileSync(bestand, 'utf8')); } catch { return oud; }
  if (!voegVisionToe(ctx, pakket)) return oud;
  fs.writeFileSync(bestand, JSON.stringify(pakket, null, 1) + '\n');
  const aspecten = [...new Set(pakket.aspecten || [])];
  return { ...oud, detail: `${oud && oud.detail ? oud.detail + '; ' : ''}beeldpakket toegevoegd, verplichte aspecten nu: ${aspecten.join(', ')}` };
}

async function faseReview(ctx) {
  const d = path.join(ctx.out, 'review');
  fs.mkdirSync(d, { recursive: true });
  const reviewMap = path.join(ctx.out, 'reviews');
  fs.mkdirSync(reviewMap, { recursive: true });
  const reviews = fs.existsSync(reviewMap) ? fs.readdirSync(reviewMap).filter((n) => /\.json$/i.test(n)) : [];
  if (!ctx.finalize) {
    if (!ctx.from) return { status: 'SKIP', code: 3, secs: 0, detail: 'geen vorige tag (--from) bekend; reviewpakket kan niet worden gemaakt', log: d };
    const r = await runStep('review-pack', process.execPath, ['scripts/release/review_pack.mjs', `--from=${ctx.from}`, `--to=${ctx.commit || 'HEAD'}`, `--out=${d}`], { ms: 10 * 60e3, logDir: d });
    if (r.code !== 0) return { status: 'FAIL', code: 1, secs: r.secs, detail: `reviewpakket mislukt: ${MELDING(r)}`, log: d };
    // Het beeldreviewpakket hoort bij dezelfde triage: voeg het aspect vision toe als er beelden klaarstaan.
    let pakket = {};
    try { pakket = JSON.parse(fs.readFileSync(path.join(d, 'review-required.json'), 'utf8')); } catch { pakket = {}; }
    voegVisionToe(ctx, pakket);
    // ADR 0071: per merge al beoordeeld via --stage=ci. De release-review blijft over de hele diff gaan (ADR 0034); dit zegt
    // de reviewers alleen welke merges al een eigen review hadden, zodat ze op samenspel en op de rest letten.
    if (!ctx.ciMerge) {
      const merges = perMergeReviews(ctx.from, ctx.commit || 'HEAD');
      if (merges.length) {
        const gedekt = merges.filter((m) => m.review === 'groen').length;
        pakket.perMerge = { gedekt, totaal: merges.length, merges };
        try {
          fs.appendFileSync(path.join(d, 'review-pack.md'), `\n## Per merge al gereviewd (ADR 0071)\n\n${gedekt} van ${merges.length} merges sinds ${ctx.from} hadden een eigen groene review van alleen hun diff (\`--stage=ci\`). Dat vervangt deze review niet: let op het samenspel van de merges en op de ${merges.length - gedekt} zonder groene review.\n\n${merges.map((m) => `- ${m.commit.slice(0, 10)}: ${m.review}`).join('\n')}\n`);
        } catch { /* het pakket is er ook zonder deze bijlage */ }
      }
    }
    fs.writeFileSync(path.join(d, 'review-required.json'), JSON.stringify(pakket, null, 1) + '\n');
    const aspecten = [...new Set(pakket.aspecten || [])];
    return {
      status: 'WACHT',
      code: 3,
      secs: r.secs,
      detail: reviews.length
        ? `reviewpakket klaar; ${reviews.length} reviewrapport(en) gevonden, draai --stage=review --finalize`
        : `reviewpakket klaar in ${rel(d)}; verplichte aspecten: ${aspecten.join(', ') || '(geen)'}; laat per aspect een reviewer het reviewrapport-JSON naar ${rel(reviewMap)}/<aspect>.json schrijven (prompts: scripts/release/prompts/${aspecten.includes('vision') ? 'vision.md, ' : ''}code-review.md e.a.)`,
      log: d,
    };
  }

  // Auto-bevindingen (regels, perf, beeld) als reviewrapport klaarzetten, zodat één triage alles dekt.
  const autoMap = path.join(d, 'auto');
  fs.mkdirSync(autoMap, { recursive: true });
  const wrap = (naam, onderwerp, reviewer, bestand) => {
    let inhoud;
    try { inhoud = JSON.parse(fs.readFileSync(bestand, 'utf8')); } catch { return; }
    const bevindingen = Array.isArray(inhoud) ? inhoud : (inhoud.bevindingen || []);
    if (!bevindingen.length) return;
    const rapport = { onderwerp, reviewer, commit: ctx.commit || head(), dekking: { bestanden: [], beelden: [] }, bevindingen };
    fs.writeFileSync(path.join(autoMap, naam + '.json'), JSON.stringify(rapport, null, 1) + '\n');
  };
  wrap('auto-rules', 'rules', 'rules_audit.mjs', path.join(ctx.out, 'static', 'rules', 'findings', 'auto-rules.json'));
  wrap('auto-perf', 'perf', 'perf_gate.mjs', path.join(ctx.out, 'perf', 'perf-gate.json'));
  wrap('auto-visual', 'vision', 'visual_gate.mjs', path.join(ctx.out, 'visual', 'findings', 'auto-visual.json'));

  const invoer = [reviewMap, autoMap].filter((p) => fs.existsSync(p));
  if (!invoer.length) return { status: 'SKIP', code: 3, secs: 0, detail: 'geen reviewrapporten; eerst --stage=review (pakket) en de reviewers laten invullen', log: d };
  const args = ['scripts/release/findings.mjs', `--dir=${invoer.join(',')}`, `--required=${path.join(d, 'review-required.json')}`, `--out=${d}`];
  if (ctx.commit) args.push(`--commit=${ctx.commit}`);
  if (ctx.issues) args.push('--issues');
  if (ctx.createIssues) args.push('--issues', '--create');
  const r = await runStep('findings', process.execPath, args, { ms: 10 * 60e3, logDir: d });
  let gate = null;
  try { gate = JSON.parse(fs.readFileSync(path.join(d, 'gate.json'), 'utf8')); } catch { gate = null; }
  const status = r.code === 0 ? 'PASS' : r.code === 3 ? 'SKIP' : 'FAIL';
  const samenvatting = gate ? `${(gate.blocking || []).length} blokkerend, ${(gate.belangrijk || []).length} belangrijk, ${(gate.nits || []).length} nit` : MELDING(r);
  return { status, code: r.code === 0 ? 0 : r.code === 3 ? 3 : 1, secs: r.secs, detail: samenvatting, log: d, gate };
}

// ---------------------------------------------------------------- verslag

function samenVat(items, logDir) {
  const rood = items.filter((i) => i.code === 1);
  const onvolledig = items.filter((i) => i.code === 3);
  const code = rood.length ? 1 : onvolledig.length ? 3 : 0;
  return {
    status: code === 0 ? 'PASS' : code === 1 ? 'FAIL' : 'SKIP',
    code,
    secs: items.reduce((s, i) => s + (i.secs || 0), 0),
    detail: code === 0 ? 'alle onderdelen groen' : rood.length ? `${rood.length} rood` : `${onvolledig.length} niet gedraaid`,
    items,
    log: logDir,
  };
}

function uitslagenVoorVerdict(stages, plan) {
  const uit = {};
  for (const fase of STAGES) {
    const u = stages[fase];
    const nodig = plan && plan.stages && plan.stages[fase] && plan.stages[fase].nodig;
    if (!u || !nodig) continue;
    uit[fase] = u;
  }
  return uit;
}

function schrijfVerslag(gate) {
  const regels = [];
  regels.push(`# Releasegate ${gate.commit ? gate.commit.slice(0, 10) : '(geen commit)'} - ${gate.verdict.status}`, '');
  regels.push(`Gestart: ${gate.gestart}${gate.vanaf ? `, sinds ${gate.vanaf}` : ''}. Duur: ${gate.duurSecs} s.`, '');
  regels.push('## Uitslag', '', '| fase | status | duur | detail |', '|---|---|---|---|');
  for (const fase of STAGES) {
    const u = gate.stages[fase];
    const verplicht = gate.plan && gate.plan.stages && gate.plan.stages[fase] && gate.plan.stages[fase].verplicht;
    regels.push(`| ${STAGE_NAAM[fase]}${verplicht ? ' (verplicht)' : ''}${EXCLUSIEVE_FASEN.includes(fase) ? ' [exclusief]' : ''} | ${u ? u.status : 'NIET GEDRAAID'} | ${u && u.secs != null ? Math.round(u.secs) + ' s' : '-'} | ${u && u.detail ? String(u.detail).slice(0, 300) : '-'} |`);
  }
  regels.push('');
  if (gate.review) regels.push(`Review: ${gate.review.status}${gate.review.commit ? ` op ${String(gate.review.commit).slice(0, 10)}` : ''}.`, '');
  regels.push('## Plan', '');
  for (const r of beschrijfPlan(gate.plan)) regels.push(`- ${r}`);
  if (gate.redenen && gate.redenen.length) regels.push('', gate.verdict.status === 'groen' ? '## Aandachtspunten' : '## Waarom dit geen groen is', '', ...gate.redenen.map((r) => `- ${r}`));
  regels.push('', '## Wat nu', '');
  if (gate.verdict.status === 'groen') regels.push('- Klaar: de releasepoort is groen. `desktop/release.sh` controleert dit rapport met `--verify`.');
  else regels.push(
    '- Repareer de rode of niet-gedraaide fase en draai de gate opnieuw.',
    '- Review: laat de reviewers (scripts/release/prompts/) het pakket invullen in de reviewmap en draai daarna `--stage=review --finalize`.',
    '- Een bewuste deelrun voor ontwikkelen kan met `--allow-skip`; dat maakt de gate nooit bewijsbaar groen voor een release.',
  );
  regels.push('', '## Bewijs', '', `- Map: \`${gate.out}\``, `- Machineleesbaar: \`release-gate.json\` (zelfde map)`, '');
  return regels.join('\n');
}

function bewaar(gate) {
  fs.mkdirSync(gate.out, { recursive: true });
  fs.writeFileSync(path.join(gate.out, 'release-gate.json'), JSON.stringify(gate, null, 1) + '\n');
  fs.writeFileSync(path.join(gate.out, 'rapport.md'), schrijfVerslag(gate));
  fs.mkdirSync(BASIS, { recursive: true });
  fs.writeFileSync(LATEST, JSON.stringify({ run: gate.out, commit: gate.commit, verdict: gate.verdict, tijd: gate.gestart }, null, 1) + '\n');
}

function leesLatest() {
  try { return JSON.parse(fs.readFileSync(LATEST, 'utf8')); } catch { return null; }
}

// ---------------------------------------------------------------- bewijs per SHA (ADR 0071)

const CI_BEWIJS_MAP = path.join(BASIS, 'ci-bewijs');

// Een schone werkboom (tracked): alleen dan hoort een uitslag bij precies de SHA.
function schoneBoom() {
  const r = git(['status', '--porcelain', '--untracked-files=no']);
  return r.code === 0 && r.out === '';
}

function ghBin() {
  if (process.env.GH_BIN) return process.env.GH_BIN;
  const win = 'C:\\Program Files\\GitHub CLI\\gh.exe';
  return process.platform === 'win32' && fs.existsSync(win) ? win : 'gh';
}
function gh(args) {
  const r = spawnSync(ghBin(), args, { cwd: ROOT, encoding: 'utf8', timeout: 120e3, maxBuffer: 32 << 20 });
  return { code: typeof r.status === 'number' ? r.status : 1, out: r.stdout || '' };
}

// De JSON-rapporten van run_tests uit het artifact "testrapport" van een run; null als dat niet lukt.
function ciRapporten(runId) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-ci-rapport-'));
  try {
    const r = gh(['run', 'download', String(runId), '-n', 'testrapport', '-D', dir]);
    if (r.code !== 0) return null;
    const lees = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lees(path.join(d, e.name)) : /\.json$/.test(e.name) ? [path.join(d, e.name)] : []));
    const uit = [];
    for (const f of lees(dir)) { try { uit.push(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { /* een kapot bestand telt niet */ } }
    return uit.length ? uit : null;
  } catch { return null; } finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* tijdelijke map */ } }
}

function zoekCiRun(sha, { eisWindows }) {
  try { return zoekCiBewijs({ sha, gh, eisWindows, leesRapporten: ciRapporten }); } catch (e) { return { ok: false, problemen: [`CI-bewijs zoeken mislukte: ${e && e.message || e}`], waarschuwingen: [] }; }
}

// Per merge al beoordeeld (--stage=ci): de merges tussen de vorige tag en de releasecommit en wat hun eigen review zei.
function perMergeReviews(from, commit) {
  if (!from) return [];
  const r = git(['rev-list', '--first-parent', '--reverse', `${from}..${commit}`]);
  if (r.code !== 0) return [];
  return r.out.split(/\r?\n/).filter(isVolledigeSha).slice(-500).map((sha) => {
    const rec = leesCiBewijs(CI_BEWIJS_MAP, sha);
    return { commit: sha, review: rec && rec.review ? rec.review.status : 'geen bewijs', vorige: rec && rec.review ? rec.review.vorige : null };
  });
}

// `--stage=ci` (ADR 0071): op ci/integratie na een groene merge. Draait de niet-exclusieve fasen (static, en world als de
// wereld geraakt is), bewaart de uitslag per SHA in <BASIS>/ci-bewijs/<sha>.json en zet het reviewpakket van alleen
// DEZE merge klaar (diff vorige..sha). `--finalize` trieert daarna de reviews van die merge. Exclusieve fasen (perf,
// beeld, verhaaltest) draaien nooit hier: die meten fps of starten Electron en blijven bij de release.
async function mainCi(ctx, fases) {
  const sha = ctx.commit;
  if (!isVolledigeSha(sha) || sha !== head()) { console.error('--stage=ci werkt op HEAD (een volledige SHA); geef geen andere --commit.'); return 2; }
  const runDir = path.join(CI_BEWIJS_MAP, sha);
  const vorige = arg('vorige', '') || git(['rev-parse', 'HEAD^1']).out;
  fs.mkdirSync(runDir, { recursive: true });
  const rctx = { ...ctx, out: runDir, from: vorige, commit: sha, ciMerge: true };
  if (flag('finalize')) {
    const rec = leesCiBewijs(CI_BEWIJS_MAP, sha);
    if (!rec) { console.error(`Geen bewijs voor ${sha.slice(0, 10)}; draai eerst --stage=ci.`); return 3; }
    const u = await faseReview({ ...rctx, finalize: true });
    rec.review = { status: u.gate ? u.gate.status : 'onvolledig', commit: sha, vorige, detail: u.detail };
    schrijfCiBewijs(CI_BEWIJS_MAP, rec);
    log(`Merge-review ${sha.slice(0, 10)}: ${rec.review.status} (${u.detail})`);
    return u.code;
  }
  if (!schoneBoom()) { console.error('De werkboom heeft niet-gecommitte wijzigingen: bewijs per SHA kan alleen voor een schone commit.'); return 2; }
  const gewijzigd = changedFiles(ctx.from);
  if (gewijzigd === null) { console.error(`Geen bruikbare diff sinds ${ctx.from || '(geen tag)'}; geef --from=<tag> op.`); return 2; }
  const plan = planStages(gewijzigd, { force: [], skip: (arg('skip', '') || '').split(',').filter(Boolean) });
  const teDraaien = ['static', ...(plan.stages.world.nodig ? ['world'] : [])];
  const t0 = Date.now();
  // static schrijft in <runDir>/static; de regelsaudit blijft sinds de laatste tag (ctx.from), de review sinds de vorige merge.
  const ci = zoekCiRun(sha, { eisWindows: false });
  log(ci.ok ? `CI-bewijs: groene "Tests"-run ${ci.run.id} op ${sha.slice(0, 10)}` : `Geen CI-bewijs (${ci.problemen.join('; ')}): static draait de volledige lokale suite`);
  const stages = await draaiFasen(teDraaien, fases, { ...ctx, out: runDir, ciTests: ci }, { log, STAGES });
  const uitslagen = Object.fromEntries(teDraaien.map((f) => [f, stages[f]]));
  const verdict = mergeVerdict(uitslagen);
  const rec = {
    commit: sha, branch: branch(), gestart: new Date(t0).toISOString(), from: ctx.from || null, vorige,
    duurSecs: Math.round((Date.now() - t0) / 1000),
    plan: { geselecteerd: teDraaien, bestanden: gewijzigd.length },
    ciRun: ci.ok ? { ...ci.run, windows: Boolean(ci.windows) } : null,
    stages: Object.fromEntries(teDraaien.map((f) => [f, stages[f]])),
    verdict,
  };
  schrijfCiBewijs(CI_BEWIJS_MAP, rec);
  // De wereldfase op deze merge is ook bewijs voor een latere release op een commit waarin de wereld niet is geraakt (ADR 0072).
  bewaarFaseBewijs({ commit: sha, from: ctx.from }, stages, {});
  if (!flag('no-review') && vorige) {
    const u = await faseReview({ ...rctx, finalize: false });
    rec.review = { status: u.status, commit: sha, vorige, detail: u.detail };
    schrijfCiBewijs(CI_BEWIJS_MAP, rec);
    log(`Merge-review (alleen ${String(vorige).slice(0, 10)}..${sha.slice(0, 10)}): ${u.status} - ${u.detail}`);
  }
  log(`\nBewijs per SHA: ${verdict.status.toUpperCase()} voor ${sha.slice(0, 10)} (${path.join(CI_BEWIJS_MAP, sha + '.json')})`);
  for (const r of verdict.redenen) log('  - ' + r);
  return verdict.code;
}

// ---------------------------------------------------------------- hergebruik op bewijs van eerdere commits (ADR 0072)

// Wat uit eerder bewijs mag komen (world, perf en de beeldeenheden) en waarom wel of niet. Muteert `hergebruikt` (fase -> stage) en
// zet in ctx welke beeldeenheden draaien (beeldDraai) en welke uit bewijs komen (beeldHergebruik). Alleen voor HEAD met een schone boom.
function berekenDelta(ctx, teDraaien, hergebruikt, { schoon, wegens = '' }) {
  const notities = [];
  const kandidaten = teDraaien.filter((f) => ['world', 'perf', 'visual'].includes(f) && !hergebruikt[f]
    && !(f === 'perf' && ctx.perfJson) && !(f === 'visual' && ctx.images));
  if (!kandidaten.length) return { plan: null, notities };
  if (flag('geen-delta')) { notities.push('hergebruik van eerder bewijs staat uit (--geen-delta): world, perf en beeld draaien volledig'); return { plan: null, notities }; }
  if (!schoon) { notities.push(`geen hergebruik van eerder bewijs: ${wegens}`); return { plan: null, notities }; }
  const bewijzen = leesAlleFaseBewijzen(FASE_BEWIJS_MAP);
  if (!bewijzen.length) { notities.push(`geen eerder bewijs in ${FASE_BEWIJS_MAP}: world, perf en beeld draaien volledig (dit run maakt het bewijs voor de volgende)`); return { plan: null, notities }; }
  const cache = new Map();
  const tussen = (a, b) => { const k = a + '..' + b; if (!cache.has(k)) cache.set(k, changedBetween(a, b)); return cache.get(k); };
  const plan = planDelta({
    afh: afhankelijkheid(), teDraaien: kandidaten, head: ctx.commit, bewijzen, isVoorouder, bestandenTussen: tussen,
    omgeving: omgevingNu(), beeldSets: leesVisualSets().map((x) => x.naam), geforceerd: (arg('force', '') || '').split(',').filter(Boolean),
  });
  for (const fase of ['world', 'perf']) {
    const f = plan.fasen[fase];
    if (!f) continue;
    if (f.actie === 'hergebruik') { hergebruikt[fase] = deltaStage(f.uitslag, { basis: f.basis, head: ctx.commit, bestanden: f.bestanden, fase, eenheid: fase }); notities.push(`${fase}: hergebruikt - ${f.reden}`); }
    else notities.push(`${fase}: draait - ${f.reden}`);
  }
  const v = plan.fasen.visual;
  if (v) {
    for (const [k, e] of Object.entries(v.eenheden)) notities.push(`beeld ${k}: ${e.actie === 'hergebruik' ? 'hergebruikt' : 'draait'} - ${e.reden}`);
    const hergebruik = Object.fromEntries(v.hergebruik.map((k) => [k, deltaStage(v.eenheden[k].uitslag, { basis: v.eenheden[k].basis, head: ctx.commit, bestanden: v.eenheden[k].bestanden, fase: 'visual', eenheid: k })]));
    if (!v.draai.length) hergebruikt.visual = { status: 'PASS', code: 0, secs: 0, detail: `alle ${v.hergebruik.length} beeldeenheden hergebruikt van eerder bewijs`, eenheden: hergebruik };
    else { ctx.beeldDraai = v.draai; ctx.beeldHergebruik = hergebruik; }
  }
  return { plan, notities };
}

// Het bewijs van wat nu vers en groen gemeten is, bewaard voor volgende runs (alleen voor een schone HEAD).
function bewaarFaseBewijs(ctx, stages, hergebruikt) {
  const eenheden = {};
  for (const fase of ['world', 'perf']) {
    const u = stages[fase];
    if (u && !hergebruikt[fase] && u.status === 'PASS' && u.code === 0 && !(u.bewijs && u.bewijs.soort)) eenheden[fase] = u;
  }
  const vis = stages.visual;
  if (vis && !hergebruikt.visual && vis.status === 'PASS') for (const [k, e] of Object.entries(vis.eenheden || {})) if (e && !e.bewijs) eenheden[k] = e;
  if (!Object.keys(eenheden).length) return null;
  try { return schrijfFaseBewijs(FASE_BEWIJS_MAP, { commit: ctx.commit, from: ctx.from, omgeving: omgevingNu(), eenheden }); } catch (e) { log(`fase-bewijs bewaren mislukte: ${e.message}`); return null; }
}

// De tijdschatting en de regels "wat draait, wat wordt hergebruikt of overgeslagen en waarom" (vooraf getoond bij --stage=auto en --plan).
function planRegels(plan, teDraaien, hergebruikt, deltaNotities, { staticMetCi = false } = {}) {
  const delta = { fasen: { ...(plan && plan.fasen) } };
  for (const f of ['world', 'perf', 'visual']) if (hergebruikt[f]) delta.fasen[f] = { actie: 'hergebruik' };
  const draai = teDraaien.filter((f) => !hergebruikt[f] || !['world', 'perf', 'visual', 'static'].includes(f));
  const hist = {};
  const t = schatTijd({ teDraaien: teDraaien.filter((f) => !(hergebruikt[f] && f === 'static')), delta, staticMetCi, historie: hist });
  const regels = [];
  for (const f of teDraaien) {
    const h = hergebruikt[f];
    if (h) regels.push(`${f}: overgeslagen, bewijs hergebruikt - ${String(h.detail).slice(0, 160)}`);
    else regels.push(`${f}: draait${t.per[f] != null ? ` (ca. ${t.per[f]} min${f === 'static' && !staticMetCi ? ', ca. 15 min met een groene CI-run op deze SHA' : ''})` : ''}`);
  }
  for (const n of deltaNotities) regels.push(`  ${n}`);
  regels.push(`Verwachte duur: ca. ${t.totaalMin} min (static en world tegelijk ${t.parallelMin}, perf en beeld achter elkaar ${t.exclusiefMin}, rest van de review ${t.reviewRestMin}); een schatting uit standaardwaarden`);
  return { regels, schatting: t, draai };
}

// ---------------------------------------------------------------- main

const HELP = `Releasegate voor GDE Groningen.

  node scripts/release_gate.mjs --plan [--from=<tag>] [--all]   (met hergebruik en tijdschatting)
  node scripts/release_gate.mjs --stage=auto|all|static|world|perf|visual|review [--out=<map>]
  node scripts/release_gate.mjs --stage=review --finalize
  node scripts/release_gate.mjs --stage=ci [--vorige=<sha>] [--finalize] [--no-review]
  node scripts/release_gate.mjs --verify [--out=<runmap>|--file=release/gate-bewijs.json]
  node scripts/release_gate.mjs --export-evidence [--out=<runmap>]

Opties:
  --from=<tag>        diff sinds deze tag (standaard: laatste tag)
  --out=<map>         uitvoermap (standaard: %TEMP%/gde-release/<stamp>-<commit>)
  --perf-json=<paden> bestaande perf-runs hergebruiken (komma)
  --norm30-dir=<map>  een bewaarde meting van de 30-fps-norm (scripts/perf/norm30.mjs --out=<map>) opnieuw beoordelen (ADR 0079)
  --images=<paden>    bestaande beeldmappen hergebruiken (komma)
  --force=<fases>     fases forceren (komma)
  --skip=<fases>      fases overslaan (komma; wordt als niet-gemeten gemeld)
  --all               alle fases
  --allow-skip        deelrun toestaan (exit 3 wordt 0; het rapport blijft onvolledig)
  --update-baseline   perf-/beeldbaseline bijwerken (alleen na een bewuste, goedgekeurde meting)
  --issues            issue-concepten maken (droge run)
  --create-issues     issue-concepten ook echt aanmaken (gh)
  --commit=<sha>      commit voor de review (standaard HEAD)
  --finalize          reviewrapporten triëren
  --no-ci-bewijs      geen groene CI-run of --stage=ci-bewijs gebruiken: alles lokaal draaien
  --geen-delta        geen world, perf of beeld uit het bewijs van een eerdere commit overnemen (ADR 0072): alles draait
  --resume            (met --stage=auto) de nieuwste run van deze commit hervatten: groene fasen met checkpoint draaien niet opnieuw
  --perf-wacht=<min>  wacht tot zoveel minuten tot de machine stil genoeg is voor de perf-meting (anders weigert de fase met de PID's)
  --vorige=<sha>      bij --stage=ci: de vorige merge (standaard HEAD^1), voor het reviewpakket van alleen deze merge
  --verify            een bewaard rapport keuren (voor desktop/release.sh)
  --file=<pad>        bij --verify: een vastgelegd bewijsbestand (release/gate-bewijs.json)
  --export-evidence   het laatste rapport (zonder lokale paden) naar release/gate-bewijs.json schrijven
`;

async function main() {
  const stageArg = arg('stage', '');
  const outArg = arg('out', '');
  const from = arg('from', '') || lastTag();
  const commit = arg('commit', '') || head();
  // Een volgende fase in dezelfde release hoort bij dezelfde runmap: `--stage=review` na
  // `--stage=auto`, en `--finalize` daarna, vullen het rapport aan in plaats van een nieuwe
  // map te beginnen. Met --out kies je zelf een map; met --stage=auto/all begin je een run.
  let outPad = outArg ? path.resolve(outArg) : '';
  const deelrun = Boolean(stageArg) && !['auto', 'all', 'verify'].includes(stageArg);
  // --resume: hervat de nieuwste run van dezelfde commit; elke groene fase die daar klaar kwam (checkpoint) draait niet opnieuw.
  if (!outPad && flag('resume') && stageArg === 'auto') {
    try {
      const kort = '-' + commit.slice(0, 8);
      const mappen = fs.readdirSync(BASIS).filter((n) => n.endsWith(kort) && fs.existsSync(path.join(BASIS, n, 'fasen'))).sort();
      if (mappen.length) outPad = path.join(BASIS, mappen[mappen.length - 1]);
    } catch { /* geen eerdere run: een nieuwe map */ }
  }
  if (!outPad) {
    const laatste = leesLatest();
    if (deelrun && laatste && laatste.commit === commit && laatste.run && fs.existsSync(path.join(laatste.run, 'release-gate.json'))) outPad = laatste.run;
    else outPad = path.join(BASIS, `${stamp()}-${commit.slice(0, 8)}`);
  }
  const ctx = {
    out: outPad,
    from,
    commit,
    perfJson: arg('perf-json', ''),
    norm30Dir: arg('norm30-dir', ''),
    images: arg('images', ''),
    updateBaseline: flag('update-baseline'),
    issues: flag('issues') || flag('create-issues'),
    createIssues: flag('create-issues'),
    finalize: flag('finalize'),
    perfWacht: arg('perf-wacht', ''),
  };
  ctx.out = path.resolve(ctx.out);

  if (flag('help') || process.argv.includes('--help')) { console.log(HELP); return 0; }

  // --stage=ci: de niet-exclusieve fasen per merge met bewijs per SHA (ADR 0071)
  if (stageArg === 'ci') return mainCi(ctx, { static: faseStatisch, world: faseWereld, review: faseReview });

  // --export-evidence: het laatste gate-rapport als bewijs in de repo zetten (release/gate-bewijs.json). De coördinator
  // voert de AI-review lokaal uit (de sleutel mag niet in Actions) en commit dit bestand; release.yml keurt het
  // vóór de tag met --verify --file (#1505). Lokale paden worden eruit gehaald.
  if (flag('export-evidence')) {
    let run = outArg ? ctx.out : '';
    if (!run) { try { run = JSON.parse(fs.readFileSync(LATEST, 'utf8')).run; } catch { console.error('Geen bewaard gate-rapport gevonden; draai eerst de gate.'); return 3; } }
    let gate = null;
    try { gate = JSON.parse(fs.readFileSync(path.join(run, 'release-gate.json'), 'utf8')); } catch { console.error(`Geen leesbaar gate-rapport op ${run}`); return 3; }
    const schoon = JSON.parse(JSON.stringify(gate, (k, v) => (k === 'out' || k === 'log' ? undefined : v)));
    const doel = path.join(ROOT, 'release', 'gate-bewijs.json');
    fs.mkdirSync(path.dirname(doel), { recursive: true });
    fs.writeFileSync(doel, JSON.stringify(schoon, null, 1) + '\n');
    console.log(`Bewijs geschreven: ${path.relative(ROOT, doel)} (commit ${String(gate.commit).slice(0, 10)}, ${gate.verdict && gate.verdict.status}). Commit dit bestand; het mag na de gate-run veranderen zonder de gate te herhalen.`);
    return 0;
  }

  // --verify: het bewaarde rapport tegen de huidige commit keuren.
  if (stageArg === 'verify' || flag('verify')) {
    // --file=<pad>: een vastgelegd bewijsbestand (release/gate-bewijs.json), zoals release.yml in Actions het keurt (#1505)
    const fileArg = arg('file', '');
    let run = ctx.out;
    if (!outArg && !fileArg) {
      try { run = JSON.parse(fs.readFileSync(LATEST, 'utf8')).run; } catch { console.error('Geen bewaard gate-rapport gevonden; draai eerst de gate.'); return 3; }
    }
    const bestand = fileArg ? path.resolve(fileArg) : path.join(run, 'release-gate.json');
    let gate = null;
    try { gate = JSON.parse(fs.readFileSync(bestand, 'utf8')); } catch { console.error(`Geen leesbaar gate-rapport op ${bestand}`); return 3; }
    const v = verifyGate(gate, {
      commit,
      allowReleaseCommit: flag('allow-release-commit'),
      filesSinds: gate.commit && gate.commit !== commit ? changedBetween(gate.commit, commit) : null,
      // Een fase of beeldeenheid uit eerder bewijs (ADR 0072): reken na dat het verschil met de basis hem niet raakt.
      deltaCheck: (g) => controleerDeltaBewijzen(g, { afh: afhankelijkheid(), isVoorouder, bestandenTussen: changedBetween }),
    });
    // --doel=godot (ADR 0114): a report of the gate of the JavaScript game does not count for the Godot release
    if (arg('doel', '') === 'godot' && gate.doel !== 'godot') { v.ok = false; v.code = v.code || 1; v.problemen = [...(v.problemen || []), 'het bewijs is niet van de Godot-gate (scripts/release/godot_gate.mjs)']; }
    // Laatste stap vóór release.sh: de eigenaar-review met 20 screenshots (scripts/release/ownerreview.mjs, docs/RELEASEGATE.md).
    let bewijs = null;
    try { bewijs = JSON.parse(fs.readFileSync(path.join(ROOT, OWNER_REVIEW_FILE), 'utf8')); } catch { /* geen bewijs */ }
    const or = checkOwnerReview(bewijs, { skip: process.env.GDE_RELEASE_SKIP_OWNERREVIEW === '1' });
    if (arg('doel', '') === 'godot' && !or.skipped && bewijs?.doel !== 'godot') { or.ok = false; or.problemen = [...or.problemen, 'owner-review.json is niet van het Godot-spel ("doel": "godot")']; }
    if (!or.ok) { v.ok = false; v.code = v.code || 1; v.problemen = [...(v.problemen || []), ...or.problemen]; }
    const orRegel = or.samenvatting;
    // Stap 'beeldregressie bekeken' (kwaliteitsmachine): alleen een waarschuwing, blokkeert niet (scripts/release/beeldregressiebekeken.mjs).
    let brBewijs = null;
    try { brBewijs = JSON.parse(fs.readFileSync(path.join(ROOT, BEELDREGRESSIE_FILE), 'utf8')); } catch { /* geen bewijs */ }
    const br = checkBeeldregressieBekeken(brBewijs);
    if (!br.ok) v.waarschuwingen = [...(v.waarschuwingen || []), ...br.waarschuwingen];
    // Stap 'video-QA 30 minuten' (#1302): een afgekeurd bewijs voor deze commit blokkeert; ontbreken is een waarschuwing (GDE_VIDEOQA_VERPLICHT=1: blokkeert ook).
    let vqBewijs = null;
    try { vqBewijs = JSON.parse(fs.readFileSync(path.join(ROOT, VIDEOQA_FILE), 'utf8')); } catch { /* geen bewijs */ }
    const vq = checkVideoQaBewijs(vqBewijs, { commit: gate.commit || commit, verplicht: process.env.GDE_VIDEOQA_VERPLICHT === '1' });
    if (vq.blokkeert) { v.ok = false; v.code = v.code || 1; v.problemen = [...(v.problemen || []), ...vq.problemen]; }
    if (vq.waarschuwingen.length) v.waarschuwingen = [...(v.waarschuwingen || []), ...vq.waarschuwingen];
    console.log(`Releasegate ${v.ok ? 'GROEN' : 'NIET GROEN'} (${bestand})`);
    for (const w of v.waarschuwingen || []) console.log('  let op: ' + w);
    if (!v.ok) for (const p of v.problemen) console.log('  - ' + p);
    console.log('  '+orRegel);
    console.log('  ' + br.samenvatting);
    console.log('  ' + vq.samenvatting);
    if (v.ok) console.log(`  commit ${commit.slice(0, 10)}, ${gate.verdict.status}, ${gate.stages ? Object.values(gate.stages).filter((s) => s && s.status === 'PASS').length : 0} fase(n) groen`);
    return v.code;
  }

  // --plan: alleen tonen wat deze release nodig heeft.
  const gewijzigd = changedFiles(from);
  const gekozen = stageArg && stageArg !== 'auto' && stageArg !== 'all' && stageArg !== 'verify' ? stageArg.split(',') : null;
  if (flag('plan')) {
    if (gewijzigd === null) { console.error(`Geen bruikbare diff sinds ${from || '(geen tag)'}; geef --from=<tag> op.`); return 2; }
    const plan = planStages(gewijzigd, { all: flag('all'), force: (arg('force', '') || '').split(',').filter(Boolean), skip: (arg('skip', '') || '').split(',').filter(Boolean) });
    console.log(JSON.stringify({ schema: SCHEMA, commit, from, aantalBestanden: gewijzigd.length, plan }, null, 1));
    for (const r of beschrijfPlan(plan)) console.log('  ' + r);
    if (isVolledigeSha(commit) && commit === head()) {
      const schoonNu = schoneBoom();
      const h = {};
      const d = berekenDelta({ commit, from }, plan.geselecteerd, h, { schoon: schoonNu, wegens: 'de werkboom heeft niet-gecommitte wijzigingen' });
      console.log('\nWat draait en wat wordt overgeslagen (schatting, zonder CI-opvraag):');
      for (const r of planRegels(d.plan, plan.geselecteerd, h, d.notities).regels) console.log('  ' + r);
    }
    return 0;
  }

  if (!stageArg) { console.log(HELP); return 2; }

  const stappen = stageArg === 'auto' || stageArg === 'all'
    ? (() => {
      if (gewijzigd === null) return null;
      return planStages(gewijzigd, { all: stageArg === 'all', force: (arg('force', '') || '').split(',').filter(Boolean), skip: (arg('skip', '') || '').split(',').filter(Boolean) });
    })()
    : planStages(gewijzigd || [], { force: gekozen || [], skip: (arg('skip', '') || '').split(',').filter(Boolean) });
  if (!stappen) { console.error(`Geen bruikbare diff sinds ${from || '(geen tag)'}; geef --from=<tag> op.`); return 2; }

  const teDraaien = (() => {
    if (stageArg === 'auto' || stageArg === 'all') return stappen.geselecteerd;
    return (gekozen || []).filter((f) => STAGES.includes(f));
  })();
  if (!teDraaien.length) { console.error(`Onbekende of lege fase: ${stageArg}`); return 2; }

  fs.mkdirSync(ctx.out, { recursive: true });
  const gestartNu = new Date().toISOString();
  const t0 = Date.now();
  const fases = {
    static: faseStatisch,
    world: faseWereld,
    perf: fasePerf,
    visual: faseBeeld,
    review: faseReview,
  };
  // Bewijs per SHA (ADR 0071): wat `--stage=ci` of een groene CI-run op precies deze commit al bewezen heeft, draait hier
  // niet opnieuw. Alleen voor HEAD met een schone werkboom; elke andere commit of een vuile boom draait alles lokaal.
  const hergebruikt = {};
  const bewijsNotities = [];
  const evidenceKandidaat = teDraaien.some((f) => ['static', 'world'].includes(f)) && !flag('no-ci-bewijs');
  if (evidenceKandidaat) {
    const wegens = ctx.commit !== head() ? '--commit wijkt af van HEAD' : !isVolledigeSha(ctx.commit) ? 'geen volledige SHA' : !schoneBoom() ? 'de werkboom heeft niet-gecommitte wijzigingen' : '';
    if (wegens) bewijsNotities.push(`geen bewijs per SHA gebruikt: ${wegens}; alles draait lokaal`);
    else {
      const rec = leesCiBewijs(CI_BEWIJS_MAP, ctx.commit);
      for (const fase of ['static', 'world']) {
        if (!teDraaien.includes(fase)) continue;
        const b = bewijsVoorFase(rec, fase, { sha: ctx.commit, from: ctx.from, eisWindows: true });
        if (b.stage) { hergebruikt[fase] = b.stage; bewijsNotities.push(`${fase}: bewijs per SHA van --stage=ci gebruikt`); }
        else if (rec) bewijsNotities.push(`${fase}: bewijs per SHA niet gebruikt (${b.reden})`);
      }
      if (teDraaien.includes('static') && !hergebruikt.static) {
        ctx.ciTests = zoekCiRun(ctx.commit, { eisWindows: true });
        if (ctx.ciTests.ok) bewijsNotities.push(`static: groene CI-run ${ctx.ciTests.run.id} op dezelfde SHA; lokaal alleen de rest en de audits die CI niet dekt`);
        else bewijsNotities.push(`static: geen CI-bewijs, de volledige lokale suite draait (${ctx.ciTests.problemen.join('; ')})`);
      }
    }
    for (const n of bewijsNotities) log('Bewijs: ' + n);
  }
  const volledigAuto = stageArg === 'auto';
  const schoonNu = ctx.commit === head() && isVolledigeSha(ctx.commit) && schoneBoom();
  const wegensNiet = ctx.commit !== head() ? '--commit wijkt af van HEAD' : !isVolledigeSha(ctx.commit) ? 'geen volledige SHA' : 'de werkboom heeft niet-gecommitte wijzigingen';
  // --resume: groene fasen van een onderbroken run op dezelfde commit en dezelfde --from
  if (flag('resume') && volledigAuto) {
    if (!schoonNu) log(`Bewijs: geen hervatting: ${wegensNiet}`);
    else {
      const r = kiesResume(ctx.out, { commit: ctx.commit, from: ctx.from, fasen: teDraaien.filter((f) => !hergebruikt[f]) });
      for (const [fase, u] of Object.entries(r.stages)) { hergebruikt[fase] = u; log(`Bewijs: ${fase}: hervat uit de eerdere run (${u.detail})`); }
      for (const a of r.afgewezen) log(`Bewijs: hervatten niet gebruikt - ${a}`);
    }
  }
  // Bewijs van een eerdere commit (ADR 0072): alleen bij een volledige run, nooit bij een bewust gekozen deelrun
  let deltaUit = { plan: null, notities: [] };
  if (volledigAuto) deltaUit = berekenDelta(ctx, teDraaien, hergebruikt, { schoon: schoonNu, wegens: wegensNiet });
  if (volledigAuto) {
    const pr = planRegels(deltaUit.plan, teDraaien, hergebruikt, deltaUit.notities, { staticMetCi: Boolean(ctx.ciTests && ctx.ciTests.ok) || Boolean(hergebruikt.static) });
    log('\nPlan van deze run:');
    for (const r of pr.regels) log('  ' + r);
  }
  const teRunnen = teDraaien.filter((f) => !hergebruikt[f]);
  const onKlaar = schoonNu ? (fase, u) => schrijfCheckpoint(ctx.out, { fase, commit: ctx.commit, from: ctx.from, stage: u }) : undefined;
  const gedraaid = await draaiFasen(teRunnen, { ...fases, reviewAanvulling: faseReviewAanvulling }, ctx, { log, STAGES, onKlaar, reviewVroeg: volledigAuto && !ctx.finalize });
  if (schoonNu) bewaarFaseBewijs(ctx, gedraaid, hergebruikt);
  const stages = {};
  for (const fase of STAGES) stages[fase] = hergebruikt[fase] || gedraaid[fase];
  for (const fase of Object.keys(hergebruikt)) log(`${'PASS'.padEnd(7)} ${fase} hergebruikt - ${String(hergebruikt[fase].detail).slice(0, 240)}`);

  // Vul een bestaand rapport in dezelfde runmap aan: eerdere fasen blijven bewijs, en de
  // review of een fixronde hoeft de releasegate niet opnieuw vanaf nul te draaien.
  let oud = null;
  try {
    const j = JSON.parse(fs.readFileSync(path.join(ctx.out, 'release-gate.json'), 'utf8'));
    if (j && j.schema === SCHEMA && j.commit === commit) oud = j;
  } catch { oud = null; }
  const volledigeRun = stageArg === 'auto' || stageArg === 'all';
  const planVoorVerdict = oud && oud.plan && !volledigeRun ? oud.plan : stappen;
  if (oud) {
    for (const fase of STAGES) {
      if (!teDraaien.includes(fase) && oud.stages && oud.stages[fase]) stages[fase] = oud.stages[fase];
    }
  }
  // Elke verplichte fase moet een echte uitslag hebben; ontbreekt die, dan is de gate
  // onvolledig (exit 3) en niet stil groen.
  const uitslagen = {};
  for (const fase of requiredStages(planVoorVerdict)) {
    const u = stages[fase];
    uitslagen[fase] = u && u.status !== 'NIET GEDRAAID' ? u : { status: 'NIET GEDRAAID', code: 3, detail: 'nog niet gedraaid' };
  }
  const verdict = mergeVerdict(uitslagen, { allowSkip: flag('allow-skip') });
  const reviewGate = stages.review && stages.review.gate ? stages.review.gate : null;
  const review = reviewGate
    ? { status: reviewGate.status, commit: reviewGate.commit || commit, blocking: (reviewGate.blocking || []).length, belangrijk: (reviewGate.belangrijk || []).length, nits: (reviewGate.nits || []).length }
    : (oud && oud.review ? oud.review : { status: 'onvolledig', commit, blocking: 0, belangrijk: 0, nits: 0 });
  const gate = {
    schema: SCHEMA,
    commit,
    branch: branch(),
    gestart: oud && oud.gestart ? oud.gestart : gestartNu,
    vanaf: from || (oud && oud.vanaf) || null,
    duurSecs: Math.round(((oud && oud.duurSecs) || 0) + (Date.now() - t0) / 1000),
    out: ctx.out,
    plan: planVoorVerdict,
    stages,
    review,
    verdict,
  };
  bewaar(gate);
  log(`\nReleasegate: ${verdict.status.toUpperCase()} (exit ${verdict.code})`);
  for (const r of verdict.redenen) log('  - ' + r);
  log(`Rapport: ${path.join(gate.out, 'rapport.md')}`);
  if (verdict.status !== 'groen') {
    log('Let op: een niet-groene of onvolledige gate houdt desktop/release.sh tegen (nooduitgang: GDE_RELEASE_SKIP_GATE=1).');
  }
  return verdict.code;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try { process.exit(await main()); } catch (e) { console.error('release_gate crashte:', e && e.stack || e); process.exit(2); }
}

export { main, runStep, schrijfVerslag, uitslagenVoorVerdict, faseStatisch, faseWereld, fasePerf, faseBeeld, faseReview, faseReviewAanvulling };
