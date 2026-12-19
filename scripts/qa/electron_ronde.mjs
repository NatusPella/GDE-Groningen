// Orkestratie van de grote Electron-ronde aan het eind van een bouwgolf (draaiboek: docs/ELECTRON-RONDE-19-12.md).
// Eén commando draait de onderdelen na elkaar, op een stille machine, met één exclusief slot, tijdslimieten, wegwerpprofielen
// en opruimen van alleen de eigen PID's (nooit op naam). Alle bestaande scripts worden hergebruikt; dit script kent alleen het plan.
//
//   node scripts/qa/electron_ronde.mjs --onderdeel=smoke|bot|samen|perf|beeld|doorloop|alles   (alles = zonder doorloop: dat duurt uren en vraagt er om) [--stage=<gestagede game-map>] [--out=<map>] [--droog]
//     [--bouw-stage] [--wereld=<desktop/build/game/world van een recente bouw>]   stage eerst bouwen met GDE_PREBUILT_WORLD (20 s)
//     [--electron=<electron.exe>] [--bot=kort|volledig] [--samen=basis|volledig] [--samen-suites=id,id] [--codes=M02,M03,M05]
//     [--perf-schakelaars=standvast,werkerbouw,framesnijder,simkern,wasm] [--perf-routes=a7,spoor] [--perf-stand=ultra[,hoog]] [--perf-rondes=5]
//     [--opwarm=<s>] [--stil-min=<min>] [--beeld-ab=standvast,...|geen] [--beeld-zwaar] [--max-min=<totaal>] [--prioriteit=onder|normaal]
//     [--bewaar-profielen] [--zonder-slot] [--zonder-verhaaltest] [--force]
//   doorloop: de volledige game met de spelbot op host + 2 gasten (en een dedicated server + 2 gasten), met opname per instantie (docs/ELECTRON-RONDE-19-12.md, onderdeel g):
//     [--dl-matrix=samen@1,eigen@2,twee@3,dedicated@4] [--dl-uur=3] [--dl-gasten=2] [--dl-interval=30] [--dl-speed=2] [--dl-max-beelden=600]
//     [--dl-venster-gasten=960x540] [--dl-venster-host=1280x720] [--dl-geen-comprimeer] [--dl-geen-video] [--dl-hoofdmenu]
//   --droog     print alleen het plan (stappen, limieten, commando's, wat ontbreekt) en start niets.
//   Uitvoer: <out>/rapport.md, <out>/resultaat.json, <out>/<onderdeel>/<stap>/ (logs en beelden), <out>/beelden.html (alle beelden op één pagina).
//   Exit 0: geen FAIL of TIMEOUT. 1: er is een fout. 2: verkeerd gebruik. 3: niets gedraaid.
// Slot: de ronde neemt alle Electron-sloten in GDE_LOCKS (~/gde-locks, electron-1 t/m 4) en het perf-slotbestand (.scr-electron.lock), en geeft de
// stappen een eigen slotenmap onder <out>/locks; zo is de ronde exclusief en blijven de testbank en de bot hun eigen sloten gewoon nemen.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { Worker } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { neemSlot, STANDAARD_SLOT } from '../perf/perfdoel.mjs';
import * as R from '../lib/testrapport.mjs';
import { controleerMachine, meetCpu, leesProcessen, beoordeelProcessen } from '../release/perf_preflight.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const require = createRequire(import.meta.url);
const WIN = process.platform === 'win32';

export const ONDERDELEN = ['stage', 'smoke', 'bot', 'samen', 'perf', 'beeld', 'doorloop'];
// Nieuwe perfoff-schakelaars van de v0.77-squads; alleen wat in de gestagede game staat telt mee (bestaatSchakelaar).
export const PERF_SCHAKELAARS = ['standvast', 'werkerbouw', 'framesnijder', 'simkern', 'wasm'];

// Wat de testbank dekt (id, suite, vlaggen, geschatte minuten, wat het dekt). `ontbreekt`: er is geen Electron-suite voor; dan staat er een
// handmatige stap in het rapport met wat er node-matig al dekt. Zie het draaiboek, onderdeel (c).
export const SAMEN_SUITES = [
  { id: 'opening-menu', suite: 'opening', args: ['--hoofdmenu', '--gemengd', '--gasten=2'], min: 15, basis: true, dekt: 'serverbrowser, wachtkamer, laden, opening samen; gast 1 via code, gast 2 via de lijst' },
  { id: 'joinlaad', suite: 'opening', args: ['--hoofdmenu', '--tegelijk', '--gasten=2'], min: 15, basis: true, dekt: 'joinen tijdens het laden (benadering: alle gasten sluiten tegelijk na de host aan)' },
  { id: 'missiesamen', suite: 'missiesamen', args: ['--gasten=2', '--codes=@codes'], min: 22, basis: true, dekt: 'verhaalmissies samen: J, beloning en verhaalstap per gast' },
  { id: 'vier', suite: 'vier', args: ['--gasten=3'], min: 12, basis: true, dekt: 'late aansluiter, wegvallende gast, vier vensters' },
  { id: 'net', suite: 'net', args: ['--gasten=2'], min: 10, basis: true, dekt: 'slecht netwerk, uitval, herverbinden, nieuwe gast, vertrek' },
  { id: 'langweg', suite: 'langweg', args: ['--gasten=1'], min: 8, basis: false, dekt: 'gast terug na het hervatvenster van 120 s' },
  { id: 'overname', suite: 'overname', args: ['--gasten=3'], min: 12, basis: true, dekt: 'host valt hard weg midden in een bijbaan, opvolger neemt over' },
  { id: 'overdracht', suite: 'overdracht', args: ['--gasten=3'], min: 12, basis: false, dekt: 'hostwissel midden in een bijbaan' },
  { id: 'rijden', suite: 'rijden', args: ['--gasten=2'], min: 6, basis: true, dekt: 'auto samen rijden: elk een eigen auto, daarna als passagier' },
  { id: 'meerijdengast', suite: 'meerijdengast', args: [], min: 4, basis: true, dekt: 'gast bestuurt, tweede gast rijdt mee in zijn auto en stapt uit (#1560)' },
  { id: 'samenbaan', suite: 'samenbaan', args: ['--gasten=2'], min: 8, basis: false, dekt: 'taxi samen: de rit betaalt elke meespeler' },
  { id: 'venster', suite: 'venster', args: ['--gasten=2'], min: 45, basis: true, dekt: 'minigames en activiteiten per gast, alles na elkaar (fatbikes, penaltyserie, duivenspot, aanhanger, plaatsbord, filmpjes)' },
  { id: 'alles', suite: 'alles', args: ['--gasten=2'], min: 8, basis: false, dekt: 'rooktest: ping, waypoint, outfit, tuning, bezit, winkel, bijbaan, cutscene' },
  { id: 'boeren', suite: 'boeren', args: ['--gasten=1'], min: 6, basis: false, dekt: 'host en gast elk een eigen perceel, de gast laadt en lost met E (#1476)' },
  { id: 'samenqa', suite: 'samenqa', args: ['--gasten=1'], min: 25, basis: false, dekt: 'groepswarp, wolf, levende stad, bushalte, zitpose' },
  { id: 'treinrit', suite: 'treinrit', args: ['--gasten=2'], min: 10, basis: false, dekt: 'de host rijdt als machinist, de gasten rijden mee' },
  { id: 'ovgast', suite: 'ovgast', args: ['--gasten=1'], min: 8, basis: false, dekt: 'bus en trein met een echte gast' },
];
// Geen Electron-suite aanwezig; de eerste regel van `node` is wat er al dekt.
export const SAMEN_ONTBREEKT = [
  { id: 'groepen', titel: 'groepen met verschillende missies ({A,B} en {C}, splitsen en samenvoegen)', node: ['storygroups_test.mjs', 'storygroups_live_test.mjs', 'coop/samenmissies_parallel_tcp_test.mjs'], issue: '#1710' },
  { id: 'kickstem', titel: 'stem om een speler te verwijderen (kick-stem), ook tegen de host', node: ['coop/kickstem_test.mjs', 'coop/stopstem_test.mjs'], issue: '#1569' },
  { id: 'fiets-e', titel: 'E bij een startpunt op een fiets, boot of heli stapt uit zonder scène (gast)', node: ['gastinteractie_test.mjs', 'coopgast_uitstappen_test.mjs'], issue: '#1707' },
  { id: 'host-meerijden', titel: 'de host rijdt mee in het voertuig van een gast (nog niet gebouwd)', node: [], issue: 'vervolgissue' },
];
// Node-controles die vóór de Electron-ronde snel groen moeten zijn (geen Electron). Wat niet bestaat, wordt overgeslagen.
export const SAMEN_VOORCONTROLE = ['coop/kickstem_test.mjs', 'coop/verbinding_hostval_test.mjs', 'coop/voorstroom_integratie_test.mjs', 'gastinteractie_test.mjs',
  'storygroups_live_test.mjs', 'coop/samenmissies_alle_tcp_test.mjs', 'coopmeerijden_gastbestuurder_test.mjs', 'openingstart_test.mjs'];

const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
const tail = (t, n = 8) => String(t || '').split(/\r?\n/).filter(Boolean).slice(-n).join('\n');
const stempel = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const log = (t) => console.log(`[${new Date().toTimeString().slice(0, 8)}] ${t}`);

export function leesOpties(argv) {
  const arg = (k, d) => { const a = argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const vlag = (k) => argv.includes(`--${k}`);
  const lijst = (k, d) => String(arg(k, d) || '').split(',').map((s) => s.trim()).filter(Boolean);
  const gevraagd = lijst('onderdeel', '');
  const onderdelen = gevraagd.includes('alles') ? ONDERDELEN.filter((o) => o !== 'doorloop' && (o !== 'stage' || vlag('bouw-stage'))) : gevraagd;
  for (const g of gevraagd) if (g !== 'alles' && !onderdelen.includes(g)) onderdelen.push(g);
  if (vlag('bouw-stage') && !onderdelen.includes('stage')) onderdelen.unshift('stage');
  return {
    onderdelen, droog: vlag('droog'), out: path.resolve(arg('out', path.join(ROOT, '.scr', 'electron-ronde', stempel()))), stage: arg('stage', ''),
    bouwStage: vlag('bouw-stage'), wereld: arg('wereld', ''), electron: arg('electron', ''), bot: arg('bot', 'volledig'), samen: arg('samen', 'basis'),
    samenSuites: lijst('samen-suites', ''), codes: arg('codes', 'M02,M03,M05'), perfSchakelaars: lijst('perf-schakelaars', PERF_SCHAKELAARS.join(',')),
    perfRoutes: arg('perf-routes', 'a7,spoor'), perfStand: lijst('perf-stand', 'ultra'), perfRondes: Number(arg('perf-rondes', 5)), opwarm: Number(arg('opwarm', 60)),
    stilMin: Number(arg('stil-min', 20)), beeldAb: arg('beeld-ab', PERF_SCHAKELAARS.join(',')) === 'geen' ? [] : lijst('beeld-ab', PERF_SCHAKELAARS.join(',')),
    beeldZwaar: vlag('beeld-zwaar'), zonderVerhaal: vlag('zonder-verhaaltest'), maxMin: Number(arg('max-min', 0)), prioriteit: arg('prioriteit', 'onder'), bewaarProfielen: vlag('bewaar-profielen'),
    zonderSlot: vlag('zonder-slot'), force: vlag('force'),
    dlHoofdmenu: vlag('dl-hoofdmenu'), dlMatrix: lijst('dl-matrix', 'samen@1,eigen@2,twee@3,dedicated@4'), dlUur: Number(arg('dl-uur', 3)), dlGasten: Number(arg('dl-gasten', 2)), dlInterval: Number(arg('dl-interval', 30)), dlSpeed: Number(arg('dl-speed', 2)),
    dlMaxBeelden: Number(arg('dl-max-beelden', 600)), dlVensterGasten: arg('dl-venster-gasten', '960x540'), dlVensterHost: arg('dl-venster-host', '1280x720'), dlComprimeer: !vlag('dl-geen-comprimeer'), dlVideo: !vlag('dl-geen-video'),
  };
}

// Is de perfoff-schakelaar aanwezig in de gestagede game? Zoekt `perfOff('naam')` of `perfoff=naam` in de js-bestanden.
export function bestaatSchakelaar(gameDir, naam) {
  const re = new RegExp(`perfOff\\(\\s*['"]${naam}['"]|perfoff[=:]${naam}\\b`, 'i');
  const stapel = [path.join(gameDir, 'js')];
  while (stapel.length) {
    const d = stapel.pop();
    let ent; try { ent = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ent) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) stapel.push(p);
      else if (e.name.endsWith('.js')) { try { if (re.test(fs.readFileSync(p, 'utf8'))) return true; } catch { /* onleesbaar */ } }
    }
  }
  return false;
}

export function zoekElectron(o, env = process.env) {
  const hoofd = path.resolve(ROOT, '..', '..', '..');
  const kand = [o.electron, env.ELECTRON_EXE, path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', WIN ? 'electron.exe' : 'electron'),
    path.join(hoofd, 'desktop', 'node_modules', 'electron', 'dist', WIN ? 'electron.exe' : 'electron')].filter(Boolean);
  return kand.find((p) => fs.existsSync(p)) || kand[0] || '';
}
export function zoekWereld(o) {
  const hoofd = path.resolve(ROOT, '..', '..', '..');
  const kand = [o.wereld, process.env.GDE_PREBUILT_WORLD, path.join(hoofd, '.claude', 'worktrees', 'integratie-0.74', 'desktop', 'build', 'game', 'world'), path.join(ROOT, 'desktop', 'build', 'game', 'world')].filter(Boolean);
  return kand.find((p) => fs.existsSync(p)) || '';
}


// Volgorde van de ronde: stage, de twee snelle poorten (smoke en wereldpoort: bewijs dat het spel start), dan perf op de koudste en stilste machine,
// daarna de rest van smoke (verhaaltest), Samen spelen, de spelbot en als laatste de beelden.
export const volgorde = (s) => (s.onderdeel === 'stage' ? 0 : s.onderdeel === 'smoke' && ['smoke', 'wereldpoort'].includes(s.id) ? 1 : { perf: 2, smoke: 3, samen: 4, bot: 5, beeld: 6, doorloop: 7 }[s.onderdeel]);

// Het plan: een lijst stappen. Een stap is { onderdeel, id, titel, cmd, args, env, ms, cwd, controle } of { handmatig: true, detail }.
// Alles is puur (geen Electron, geen schrijven); `ctx` bevat de afgeleide paden.
export function maakPlan(o, ctx = {}) {
  const out = o.out;
  const game = ctx.gameDir || (o.stage ? path.resolve(o.stage) : o.bouwStage ? path.join(out, 'game') : path.join(ROOT, 'desktop', 'build', 'game'));
  const exe = ctx.electron || zoekElectron(o);
  const desktop = path.join(ROOT, 'desktop');
  const node = process.execPath;
  const dir = (onderdeel, id) => path.join(out, onderdeel, id);
  const basisEnv = (id) => ({ GDE_GAME_DIR: game, ELECTRON_EXE: exe, GDE_ELECTRON: exe, GDE_LOCKS: path.join(out, 'locks'), GDE_MAX_ELECTRON: '3',
    GDE_TEST_PROFILE: `gde-ronde-${process.pid}-${id}`, GDE_COOP_PROFILE_DIR: path.join(out, 'coopprof'), PERF_PROFILE_DIR: path.join(out, 'prof'), GDE_STORY_WERELDCONTROLES: '0' });
  const { electronArgs } = require('../lib/electronrunner.cjs');
  const basis = electronArgs(['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1280x720']);
  const stappen = [];
  const voeg = (s) => { stappen.push({ env: {}, args: [], ms: 10 * 60e3, ...s, env: { ...basisEnv(s.id), ...(s.env || {}) }, dir: dir(s.onderdeel, s.id) }); };
  const wil = (x) => o.onderdelen.includes(x);

  if (wil('stage')) {
    const wereld = ctx.wereld !== undefined ? ctx.wereld : zoekWereld(o);
    voeg({ onderdeel: 'stage', id: 'stage', titel: 'eindversie stagen met een bestaande wereld (GDE_PREBUILT_WORLD)', cmd: node, args: ['build.mjs'], cwd: desktop, ms: 40 * 60e3,
      env: { GDE_STAGE_OUT: game, ...(wereld ? { GDE_PREBUILT_WORLD: wereld } : {}) }, opmerking: wereld ? [] : ['een wereld (--wereld=<map> of GDE_PREBUILT_WORLD): zonder wereld bouwt build.mjs de provincie, 10-25 min'],
      controle: (r) => (r.code === 0 && fs.existsSync(path.join(game, 'index.html')) ? { status: 'PASS', detail: game } : { status: 'FAIL', detail: R.eersteFout(r.out) }) });
  }

  if (wil('smoke')) {
    const el = (id, extra, ms, controle, titel, env = {}) => voeg({ onderdeel: 'smoke', id, titel, cmd: exe, args: [...basis, ...extra], cwd: desktop, ms, controle, env });
    el('smoke', [`--smoke-test=${path.join(dir('smoke', 'smoke'), 'smoke.png')}`], 5 * 60e3, (r, d) => (r.code === 0 && fs.existsSync(path.join(d, 'smoke.png')) ? { status: 'PASS', detail: '' } : { status: 'FAIL', detail: `code ${r.code}; ${R.eersteFout(r.out)}` }), 'smoke-run (wegwerpprofiel)');
    el('wereldpoort', [`--smoke-test=${path.join(dir('smoke', 'wereldpoort'), 'wereldpoort.png')}`, `--perf-script=${path.join(ROOT, 'scripts', 'perf', 'wereldpoort.js')}`], 8 * 60e3,
      (r) => { const b = R.beoordeelWereldpoort(R.parseWereldpoort(r.out)); return { status: b.status === 'PASS' ? 'PASS' : 'FAIL', detail: b.detail }; }, 'poort zwarte wereld en fouten per frame');
    el('geocheck', [`--smoke-test=${path.join(dir('smoke', 'geocheck'), 'geocheck.png')}`, `--perf-script=${path.join(ROOT, 'scripts', 'perf', 'geocheck.js')}`], 10 * 60e3,
      (r) => (/"ok":\s*true/.test(r.out) ? { status: 'PASS', detail: '' } : { status: 'FAIL', detail: R.eersteFout(r.out) }), 'geometrie-worker byte voor byte');
    if (!o.zonderVerhaal) el('verhaaltest', [`--story-test=${dir('smoke', 'verhaaltest')}`], 45 * 60e3, (r) => {
      const p = R.parseStoryLog(r.out);
      const ok = p.gehaald && p.result === 'PASS' && !p.nanWaarschuwingen && !p.timeout;
      return { status: ok ? 'PASS' : 'FAIL', detail: ok ? `${p.steps} stappen` : (p.timeout ? 'de verhaaltest meldde zelf een timeout' : !p.gehaald ? 'geen uitslag: ' + R.eersteFout(r.out) : `${p.result}: ${p.failedChecks} mislukte checks, ${p.nanWaarschuwingen} NaN-waarschuwingen\n${p.fails.slice(0, 6).join('\n')}`) };
    }, 'Electron-verhaaltest (--story-test, NaN-waarschuwingen laten hem falen)', { GDE_STORY_TIMEOUT_MIN: '42' });
  }

  if (wil('bot')) {
    const kort = o.bot === 'kort';
    const bot = (id, mode, extra, ms) => voeg({ onderdeel: 'bot', id, titel: `spelbot-doorloop ${mode}${kort && mode === 'missions' ? ' (M01 t/m M03)' : ''}`, cmd: node, cwd: ROOT, ms,
      args: ['scripts/bot/run.mjs', `--mode=${mode}`, `--out=${dir('bot', id)}`, '--force', ...extra],
      controle: (r, d) => {
        let analyse = '';
        if (fs.existsSync(path.join(d, 'events.jsonl'))) { const a = spawnSync(node, ['scripts/bot/analyse.mjs', d], { cwd: ROOT, encoding: 'utf8', timeout: 5 * 60e3 }); analyse = tail(a.stdout, 8); }
        return { status: r.code === 0 ? 'PASS' : 'FAIL', detail: r.code === 0 ? analyse : `code ${r.code}: ${R.eersteFout(r.out)}\n${analyse}` };
      } });
    bot('bot-missies', 'missions', kort ? ['--only=M01,M02,M03', '--max-wall=1500', '--max-game=3000', '--speed=2'] : ['--max-wall=4800', '--max-game=30000', '--speed=2'], (kort ? 30 : 110) * 60e3);
    bot('bot-minigames', 'minigames', [], 45 * 60e3);
  }

  if (wil('samen')) {
    for (const rel of SAMEN_VOORCONTROLE) {
        voeg({ onderdeel: 'samen', id: 'voor-' + path.basename(rel, '.mjs'), titel: `voorcontrole (node, geen Electron): ${rel}`, cmd: node, cwd: ROOT, ms: 8 * 60e3, args: [path.join('scripts', rel)],
        controle: (r) => ({ status: r.code === 0 ? 'PASS' : 'FAIL', detail: r.code === 0 ? '' : R.eersteFout(r.out) }) });
    }
    const gekozen = SAMEN_SUITES.filter((s) => (o.samenSuites.length ? o.samenSuites.includes(s.id) : o.samen === 'volledig' || s.basis));
    for (const s of gekozen) {
      const d = dir('samen', s.id);
      voeg({ onderdeel: 'samen', id: s.id, titel: `samen spelen, suite ${s.suite}: ${s.dekt}`, cmd: node, cwd: ROOT, ms: (s.min * 2 + 12) * 60e3,
        args: ['scripts/coop/testbank.mjs', `--stage=${game}`, `--suite=${s.suite}`, `--out=${d}`, ...s.args.map((a) => a.replace('@codes', o.codes)).map((a) => a.replace(/^--codes=$/, '--codes=M02'))],
        controle: (r, dd) => keurTestbank(r, dd) });
    }
    if (!o.samenSuites.length) for (const m of SAMEN_ONTBREEKT) voeg({ onderdeel: 'samen', id: 'handmatig-' + m.id, handmatig: true, titel: m.titel, detail: `geen Electron-suite (${m.issue}); node-dekking: ${m.node.join(', ') || 'geen'}. Zie draaiboek, onderdeel (c).` });
  }

  if (wil('perf')) {
    const schak = o.perfSchakelaars.filter((s) => (ctx.heeftSchakelaar ? ctx.heeftSchakelaar(s) : bestaatSchakelaar(game, s)));
    const weg = o.perfSchakelaars.filter((s) => !schak.includes(s));
    voeg({ onderdeel: 'perf', id: 'stil', titel: `machine stil? (geen Electron, CPU < 15%, wacht tot ${o.stilMin} min)`, fn: 'stil', ms: (o.stilMin + 3) * 60e3 });
    if (o.opwarm > 0) voeg({ onderdeel: 'perf', id: 'opwarm', titel: `CPU-belasting vooraf (${o.opwarm} s op alle kernen, daarna 15 s rust) tegen koude klokken`, fn: 'opwarm', ms: (o.opwarm + 60) * 1000 });
    for (const stand of o.perfStand) {
      const builds = ['aan:' + game, ...schak.map((s) => `${s}:${game}|off=${s}`)].join(',');
      voeg({ onderdeel: 'perf', id: 'ab-' + stand, titel: `gepaarde A/B-routes (${o.perfRoutes}, stand ${stand}, ${o.perfRondes} rondes, volgorde wisselt) voor: ${schak.join(', ') || '(geen schakelaar aanwezig)'}`,
        cmd: node, cwd: ROOT, ms: Math.max(30, (schak.length + 1) * o.perfRondes * 2 * 2) * 60e3,
        args: ['scripts/perf/abroutes.mjs', `--builds=${builds}`, `--routes=${o.perfRoutes}`, `--stand=${stand}`, `--rounds=${o.perfRondes}`, '--dur=20000', `--out=${dir('perf', 'ab-' + stand)}`, `--tag=ronde-${stand}`,
          `--slot=${path.join(out, 'perf-ab.lock')}`, '--wacht=5'],
        opmerking: schak.length ? [] : ['geen perfoff-schakelaar uit de lijst in deze stage; de aan-meting draait wel'], controle: (r) => ({ status: r.code === 0 ? 'PASS' : 'FAIL', detail: `${weg.length ? `ontbreekt in de stage: ${weg.join(', ')}\n` : ''}${tail(r.out, 14)}` }) });
    }
    const census = (id, vlag) => voeg({ onderdeel: 'perf', id, titel: `scene-census (__scene3d.census) ${vlag ? 'met ' + vlag : 'standaard'}`, cmd: exe, cwd: desktop, ms: 8 * 60e3,
      args: [...basis, `--smoke-test=${path.join(dir('perf', id), 'census.png')}`, `--perf-script=${path.join(HERE, 'electron_ronde_census.page.js')}`, ...(vlag ? [`--url-flags=${vlag}`] : [])],
      controle: (r, d) => keurCensus(r, d) });
    census('census-aan', '');
    if (schak.includes('standvast')) census('census-standvast-uit', 'perfoff=standvast');
    voeg({ onderdeel: 'perf', id: 'diag', titel: 'PERF_DIAG=1 op de vaste routes (draw calls per eigenaar, hitches)', cmd: node, cwd: ROOT, ms: 30 * 60e3,
      args: ['scripts/perf/run.mjs', 'ronde-diag', '--preset=quality:hoog', '--hitch'],
      env: { PERF_DIAG: '1', PERF_OUT: dir('perf', 'diag'), PERF_ONLY: o.perfRoutes, PERF_DUR: '20000', PERF_SIM: '0' }, controle: (r) => ({ status: r.code === 0 ? 'PASS' : 'FAIL', detail: tail(r.out, 12) }) });
    voeg({ onderdeel: 'perf', id: 'stille-meting', titel: 'fps en laadtijd op vaste fasen (stille_meting, drempels uit stille_meting_drempels.json)', cmd: node, cwd: ROOT, ms: 45 * 60e3,
      args: ['scripts/perf/stille_meting.mjs', `--game-dir=${game}`, `--out=${dir('perf', 'stille-meting')}`, '--profiel=gpu', '--rounds=2', '--slot'],
      controle: (r) => ({ status: r.code === 0 ? 'PASS' : 'FAIL', detail: tail(r.out, 12) }) });
  }

  if (wil('beeld')) {
    const br = (id, extra, titel, ms = 40 * 60e3) => voeg({ onderdeel: 'beeld', id, titel, cmd: node, cwd: ROOT, ms,
      args: ['scripts/kwaliteit/beeldregressie.mjs', '--run', `--out=${dir('beeld', id)}`, `--game-dir=${game}`, ...extra],
      controle: (r, d) => ({ status: r.code === 0 ? 'PASS' : 'FAIL', detail: r.code === 0 ? '' : `afwijkend of mislukt (code ${r.code}); bekijk ${path.join(d, 'afwijkingen.html')}\n${tail(r.out, 6)}` }) });
    br('camerapunten', [], 'camerapunten tegen de goedgekeurde referenties (1920x1080)');
    const ab = o.beeldAb.filter((s) => (ctx.heeftSchakelaar ? ctx.heeftSchakelaar(s) : bestaatSchakelaar(game, s)));
    if (ab.length) br('ab-aan', ['--geen-vergelijk'], 'camerapunten zonder schakelaar (voor de A/B-paginas)');
    for (const s of ab) br('ab-' + s, ['--geen-vergelijk', `--url-flags=perfoff=${s}`], `camerapunten met ?perfoff=${s} (A/B-pagina: moet er gelijk uitzien)`);
    const qa = (id, script, extra = [], titel, ms = 45 * 60e3) => voeg({ onderdeel: 'beeld', id, titel, cmd: node, cwd: ROOT, ms, args: [script, ...extra, `--out=${dir('beeld', id)}`],
      controle: (r) => ({ status: r.code === 0 ? 'PASS' : 'FAIL', detail: r.code === 0 ? '' : `code ${r.code}: ${R.eersteFout(r.out)}` }) });
    qa('ui-shots', 'scripts/ui_shots.mjs', [], 'schermen en menu\'s (ui_shots)');
    qa('visueel', 'scripts/qa/visual_issues.mjs', [], 'visuele problemen (zwart, leeg, kapot)');
    if (o.beeldZwaar) { qa('features', 'scripts/qa/feature_smoke.mjs', [], 'feature_smoke (250+ beelden)', 100 * 60e3); qa('provincie-1', 'scripts/qa/province_shots.mjs', ['--ronde=1'], 'provincie ronde 1'); qa('provincie-2', 'scripts/qa/province_shots.mjs', ['--ronde=2'], 'provincie ronde 2'); }
    voeg({ onderdeel: 'beeld', id: 'pagina', titel: 'één HTML-pagina met alle beelden (beelden.html) en de A/B-paren', fn: 'pagina', ms: 5 * 60e3 });
  }

  for (const s of stappen) if (!s.handmatig && !s.fn && s.cmd && s.args[0] && /\.(mjs|js)$/.test(s.args[0]) && s.cmd === node) {
    const p = path.resolve(s.cwd || ROOT, s.args[0]);
    if (!fs.existsSync(p)) (s.vereist ||= []).push(`${path.relative(ROOT, p).split(path.sep).join('/')} bestaat nog niet op deze basis`);
  }
  if (wil('doorloop')) {
    const cap = capaciteit(o);
    for (const m of o.dlMatrix) {
      const [lk, zaad = '1'] = m.split('@'); const dedicated = /dedicated/.test(lk); const modus = dedicated ? 'eigen' : lk;
      const id = `run-${lk.replace(/[^a-z]/g, '')}-s${zaad}`;
      const d = dir('doorloop', id);
      voeg({ onderdeel: 'doorloop', id, titel: `doorloop ${dedicated ? 'dedicated server' : 'host'} + ${o.dlGasten} gasten, groepen ${modus}, zaad ${zaad}, ${o.dlUur} u spelbot, beeld elke ${o.dlInterval} s (ca. ${cap.perRun.mbJpg} MB na compressie)`,
        cmd: node, cwd: ROOT, ms: (o.dlUur * 3600 + 25 * 60) * 1000,
        args: ['scripts/coop/testbank.mjs', `--stage=${game}`, '--suite=doorloop', `--gasten=${o.dlGasten}`, `--dl-modus=${modus}`, `--dl-seed=${zaad}`, `--dl-s=${Math.round(o.dlUur * 3600)}`, `--dl-interval=${o.dlInterval}`, `--dl-speed=${o.dlSpeed}`,
          `--dl-max-beelden=${o.dlMaxBeelden}`, ...(o.dlHoofdmenu ? ['--hoofdmenu'] : []), `--venster-gasten=${o.dlVensterGasten}`, ...(dedicated ? ['--dedicated'] : []), `--out=${d}`],
        // elke venster een opname, ook als hij door een ander venster bedekt wordt: zonder deze vlaggen knijpt Chromium de timers af tot één keer per minuut
        env: { GDE_COOP_WINDOW: o.dlVensterHost, GDE_COOP_ELECTRON_ARGS: '--disable-background-timer-throttling,--disable-renderer-backgrounding,--disable-backgrounding-occluded-windows' },
        controle: (r, dd) => keurDoorloop(r, dd, o) });
    }
    voeg({ onderdeel: 'doorloop', id: 'samenvatting', titel: 'één index.html en één issues.json over alle doorloop-runs', fn: 'dl-samenvatting', ms: 10 * 60e3 });
  }
  stappen.sort((a, b) => volgorde(a) - volgorde(b)); // stabiel: binnen een onderdeel blijft de volgorde van het plan
  return { stappen, game, exe };
}

// De testbank zegt "ALLES OK" ook als er niets te zien was (geheugen boeren): meld daarom ook wat er te beoordelen overblijft.
export function keurTestbank(r, d) {
  const ok = r.code === 0 && /ALLES OK/.test(r.out);
  const shots = fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.png')).length : 0;
  const events = fs.existsSync(path.join(d, 'events.jsonl'));
  const probleem = (r.out.match(/PROBLEMEN:\n((?:- .*\n?)+)/) || [])[1] || '';
  const detail = ok ? `${shots} beelden, events.jsonl ${events ? 'aanwezig' : 'ONTBREEKT'}; nog door een mens te beoordelen: de beelden en events.jsonl` : `code ${r.code}\n${probleem || tail(r.out, 8)}`;
  return { status: ok && events ? 'PASS' : 'FAIL', detail };
}
export function keurCensus(r, d) {
  const m = r.out.split(/\r?\n/).map((l) => /^\[perf-script\]\s*(\{.*\})\s*$/.exec(l.trim())).find(Boolean);
  if (!m) return { status: 'FAIL', detail: 'geen census in de uitvoer: ' + R.eersteFout(r.out) };
  let o; try { o = JSON.parse(m[1]); } catch { return { status: 'FAIL', detail: 'census onleesbaar' }; }
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'census.json'), JSON.stringify(o, null, 1));
  if (!o.censusBeschikbaar) return { status: 'SKIP', detail: '__scene3d.census() bestaat niet in deze stage (v077-b-scene nog niet gemerged)' };
  const limieten = path.join(ROOT, 'scripts', 'perf', 'scenebudget_limits.json');
  let tekst = `walk ${o.census && o.census.walk}, totaal ${o.census && o.census.nodes}`;
  if (fs.existsSync(limieten) && fs.existsSync(path.join(ROOT, 'scripts', 'perf', 'nodecensus.mjs'))) {
    const c = spawnSync(process.execPath, ['scripts/perf/nodecensus.mjs', `--check=${path.join(d, 'census.json')}`], { cwd: ROOT, encoding: 'utf8', timeout: 120e3 });
    tekst += `; nodecensus --check: ${c.status === 0 ? 'binnen de grenzen' : 'BOVEN DE GRENS\n' + tail(c.stdout + c.stderr, 6)}`;
    return { status: c.status === 0 ? 'PASS' : 'FAIL', detail: tekst };
  }
  return { status: 'PASS', detail: tekst };
}

// Opname-capaciteit van een doorloop (schatting, niet gemeten): hoeveel beelden en schijf per run, en wat een venster kost.
export function capaciteit(o) {
  const instanties = o.dlGasten + 1; // host (of server) + gasten
  const electron = (o.dlMatrix.length && o.dlMatrix.every((m) => /dedicated/.test(m)) ? Math.max(o.dlGasten, 1) : instanties); // vensters tegelijk in een run
  const periodiek = Math.min(o.dlMaxBeelden, Math.ceil(o.dlUur * 3600 / o.dlInterval));
  const beelden = periodiek + 400; // plus het plafond voor gebeurtenissen (maxGebeurtenis)
  const mbPng = (res) => { const [w, h] = String(res).split('x').map(Number); return (w * h) / (1280 * 720) * 0.9; }; // ca. 0,9 MB per PNG op 1280x720 (schatting)
  const mbPngRun = Math.round(beelden * (mbPng(o.dlVensterHost) + (instanties - 1) * mbPng(o.dlVensterGasten)));
  return { instanties, electron, perRun: { beelden, mbPng: mbPngRun, mbJpg: Math.round(mbPngRun / 9) }, capturesPerMinuut: Math.round(electron * 60 / o.dlInterval * 10) / 10 };
}

// Een doorloop-run: de testbank moet iets hebben opgenomen; dan de analyse (tijdlijn, rapport.html, issues.json, video, compressie).
export function keurDoorloop(r, d, o) {
  const dl = path.join(HERE, 'doorloop.mjs');
  const a = spawnSync(process.execPath, [dl, `--run=${d}`, ...(o.dlVideo ? [] : ['--geen-video']), ...(o.dlComprimeer ? ['--comprimeer'] : [])], { cwd: ROOT, encoding: 'utf8', timeout: 120 * 60e3 });
  const uit = String(a.stdout || '').trim().split(/\r?\n/).pop() || '';
  let problemen = [];
  try { problemen = JSON.parse(fs.readFileSync(path.join(d, 'analyse.json'), 'utf8')).problemen; } catch { /* geen analyse */ }
  if (!fs.existsSync(path.join(d, 'rapport.html'))) return { status: 'FAIL', detail: `geen rapport (testbank code ${r.code}): ${R.eersteFout(r.out)}\n${tail(a.stderr, 4)}` };
  const hoog = problemen.filter((p) => p.ernst === 'hoog');
  const top = problemen.slice(0, 6).map((p) => `${p.id} ${p.ernst} ${p.titel}`).join('\n');
  return { status: hoog.length || r.code ? 'FAIL' : 'PASS', detail: `${uit}${r.code ? `\ntestbank-code ${r.code}` : ''}\n${top}` };
}

// ------------------------------------------------------------------ de beeldpagina
export function bouwBeeldPagina(out) {
  const pngs = [];
  const loop = (d) => { let ent; try { ent = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of ent) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!['locks', 'prof', 'coopprof', 'game'].includes(e.name)) loop(p); } else if (/\.png$/i.test(e.name)) pngs.push(path.relative(out, p).split(path.sep).join('/')); } };
  loop(out);
  const groepen = new Map();
  for (const p of pngs) { const k = p.split('/').slice(0, 2).join('/'); (groepen.get(k) || groepen.set(k, []).get(k)).push(p); }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // A/B-paren: beeld/ab-aan/<naam>.png tegenover beeld/ab-<schakelaar>/<naam>.png
  const abMappen = [...groepen.keys()].filter((k) => /^beeld\/ab-(?!aan$)/.test(k));
  const aan = new Map((groepen.get('beeld/ab-aan') || []).map((p) => [path.basename(p), p]));
  const delen = [];
  for (const k of abMappen) {
    const rijen = (groepen.get(k) || []).filter((p) => aan.has(path.basename(p))).map((p) => `<tr><td>${esc(path.basename(p))}</td><td><img loading="lazy" src="${esc(aan.get(path.basename(p)))}"></td><td><img loading="lazy" src="${esc(p)}"></td></tr>`);
    if (rijen.length) delen.push(`<h2 id="${esc(k)}">A/B: ${esc(k.replace('beeld/ab-', '?perfoff='))} tegenover standaard</h2><table><tr><th>punt</th><th>aan (standaard)</th><th>uit</th></tr>${rijen.join('')}</table>`);
  }
  for (const [k, lijst] of groepen) {
    if (/^beeld\/ab-/.test(k)) continue;
    delen.push(`<h2 id="${esc(k)}">${esc(k)} (${lijst.length})</h2><div class="rij">${lijst.map((p) => `<figure><img loading="lazy" src="${esc(p)}"><figcaption>${esc(p.split('/').slice(2).join('/') || p)}</figcaption></figure>`).join('')}</div>`);
  }
  const links = [];
  const afw = path.join(out, 'beeld', 'camerapunten', 'afwijkingen.html');
  if (fs.existsSync(afw)) links.push('<a href="beeld/camerapunten/afwijkingen.html">afwijkingen camerapunten</a>');
  const html = `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Electron-ronde: alle beelden</title><style>body{font:14px system-ui;margin:16px;background:#111;color:#eee}a{color:#8cf}.rij{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;width:320px}img{max-width:100%;display:block}table img{width:480px}td,th{padding:4px;vertical-align:top;border-bottom:1px solid #333}figcaption{font-size:11px;color:#999;word-break:break-all}</style>
<h1>Electron-ronde: alle beelden (${pngs.length})</h1><p>${links.join(' | ')}</p><p>${[...groepen.keys()].map((k) => `<a href="#${esc(k)}">${esc(k)}</a>`).join(' | ')}</p>${delen.join('\n')}</html>`;
  fs.writeFileSync(path.join(out, 'beelden.html'), html);
  return { beelden: pngs.length, groepen: groepen.size, ab: abMappen.length };
}

// ------------------------------------------------------------------ uitvoeren
const eigenPids = new Set();
function dood(pid) {
  if (!pid) return;
  try { if (WIN) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }); else process.kill(pid, 'SIGKILL'); } catch { /* al weg */ }
}
export function opruimenProcessen() { for (const p of eigenPids) dood(p); eigenPids.clear(); }

export function draai(s, o) {
  return new Promise((res) => {
    fs.mkdirSync(s.dir, { recursive: true });
    const env = { ...process.env, ...s.env }; delete env.ELECTRON_RUN_AS_NODE;
    const t0 = Date.now();
    let out = '', timedOut = false;
    const c = spawn(s.cmd, s.args, { cwd: s.cwd || ROOT, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    eigenPids.add(c.pid);
    if (o.prioriteit !== 'normaal') { try { os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* geen recht */ } }
    const ontvang = (b) => { out += b; if (out.length > 12e6) out = out.slice(-8e6); };
    c.stdout.on('data', ontvang); c.stderr.on('data', ontvang);
    const timer = setTimeout(() => { timedOut = true; dood(c.pid); }, s.ms);
    const klaar = (code) => { clearTimeout(timer); eigenPids.delete(c.pid); dood(c.pid); try { fs.writeFileSync(path.join(s.dir, 'stap.log'), out); } catch { /* geen map */ } res({ code, out, timedOut, secs: Math.round((Date.now() - t0) / 1000) }); };
    c.on('exit', (code) => klaar(code)); c.on('error', (e) => { out += String(e); klaar(-1); });
  });
}

async function opwarmen(s) {
  const n = Math.max(1, os.cpus().length - 1);
  const ws = Array.from({ length: n }, () => new Worker('const t=Date.now()+' + (s * 1000) + ';let x=0;while(Date.now()<t){for(let i=0;i<1e6;i++)x+=Math.sqrt(i)}', { eval: true }));
  await slaap(s * 1000 + 500);
  await Promise.all(ws.map((w) => w.terminate()));
  await slaap(15000);
}

export function maakRapport(o, items, meta) {
  const tel = (st) => items.filter((i) => i.status === st).length;
  const r = [`# Electron-ronde ${meta.stempel}`, '', `Stage: ${meta.game}`, `Commit: ${meta.commit}`, `Onderdelen: ${o.onderdelen.join(', ')}`, `Machine vooraf: ${meta.machine}`, '',
    `Samenvatting: ${tel('PASS')} geslaagd, ${tel('FAIL')} mislukt, ${tel('TIMEOUT')} tijdslimiet, ${tel('SKIP')} overgeslagen, ${tel('HANDMATIG')} handmatig.`, ''];
  for (const on of ONDERDELEN) {
    const lijst = items.filter((i) => i.onderdeel === on);
    if (!lijst.length) continue;
    r.push(`## ${on}`, '', '| status | stap | tijd | detail |', '|---|---|---|---|');
    for (const i of lijst) r.push(`| ${i.status} | ${i.id}: ${i.titel} | ${i.secs}s | ${String(i.detail || '').replace(/\|/g, '/').replace(/\r?\n/g, '<br>').slice(0, 700)} |`);
    r.push('');
  }
  r.push('## Eerlijk', '', 'Een groene stap betekent: het script slaagde. Beelden en events.jsonl van de Samen-spelen-suites zijn niet door het script beoordeeld; open beelden.html en kijk. Alles wat HANDMATIG of SKIP is, staat als "niet getest" in het issue.', '');
  return r.join('\n');
}

export async function main(argv) {
  const o = leesOpties(argv);
  if (!o.onderdelen.length || o.onderdelen.some((x) => !ONDERDELEN.includes(x))) { console.error('gebruik: --onderdeel=smoke|bot|samen|perf|beeld|alles (komma-gescheiden)'); return 2; }
  const plan = maakPlan(o);
  if (o.droog) { printPlan(o, plan); return 0; }
  if (!fs.existsSync(path.join(plan.game, 'index.html')) && !o.onderdelen.includes('stage')) { console.error(`stage ontbreekt: ${plan.game} (geef --stage=<map> of --bouw-stage)`); return 2; }
  if (!plan.exe || !fs.existsSync(plan.exe)) { console.error('electron.exe niet gevonden (--electron=<pad> of ELECTRON_EXE)'); return 2; }
  fs.mkdirSync(path.join(o.out, 'locks'), { recursive: true });
  try { os.setPriority(0, o.prioriteit === 'normaal' ? os.constants.priority.PRIORITY_NORMAL : os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* geen recht */ }
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { opruimenProcessen(); process.exit(1); });
  process.on('exit', opruimenProcessen);

  const items = [];
  const gelockt = [];
  let geefPerf = null;
  const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  let machine = '';
  try {
    const procs = leesProcessen();
    const probleem = procs ? beoordeelProcessen(procs, { eigenPid: process.pid }).filter((p) => /Electron/.test(p.reden)) : [];
    const cpu = await meetCpu();
    machine = `CPU ${JSON.stringify(cpu).slice(0, 80)}; andere Electron-processen: ${probleem.length}`;
    if (probleem.length && !o.force) { console.error('er draait een andere Electron (pid ' + probleem.map((p) => p.pid).join(',') + '); stop of gebruik --force'); return 1; }
    if (!o.zonderSlot) {
      const locks = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
      fs.mkdirSync(locks, { recursive: true });
      const einde = Date.now() + 90 * 60e3;
      for (const k of [1, 2, 3, 4]) {
        const d = path.join(locks, 'electron-' + k);
        for (;;) { try { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'eigenaar.json'), JSON.stringify({ pid: process.pid, sinds: new Date().toISOString(), taak: 'electron-ronde' })); gelockt.push(d); break; } catch (e) { if (e.code !== 'EEXIST') throw e; if (Date.now() > einde) throw new Error('slot ' + d + ' bleef bezet'); log('wacht op ' + d); await slaap(4000); } }
      }
      geefPerf = await neemSlot(STANDAARD_SLOT, { maxWachtMs: 30 * 60e3, info: { taak: 'electron-ronde' } });
    }
    const t0 = Date.now();
    let perfStil = true;
    for (const s of plan.stappen) {
      const basisItem = { onderdeel: s.onderdeel, id: s.id, titel: s.titel };
      if (s.handmatig) { items.push({ ...basisItem, status: 'HANDMATIG', secs: 0, detail: s.detail }); continue; }
      if (o.maxMin && (Date.now() - t0) / 60e3 > o.maxMin) { items.push({ ...basisItem, status: 'SKIP', secs: 0, detail: `totaalbudget van ${o.maxMin} min op` }); continue; }
      if (s.vereist && s.vereist.length && s.cmd) { items.push({ ...basisItem, status: 'SKIP', secs: 0, detail: 'ontbreekt: ' + s.vereist.join('; ') }); continue; }
      if (s.onderdeel === 'perf' && !perfStil && s.id !== 'stil') { items.push({ ...basisItem, status: 'SKIP', secs: 0, detail: 'machine was niet stil: perf zegt dan niets' }); continue; }
      log(`${s.onderdeel}/${s.id}: ${s.titel}`);
      let item;
      try {
        if (s.fn === 'stil') { const t = Date.now(); const m = await controleerMachine({ wachtMin: o.stilMin }); perfStil = !!m.ok || o.force; machine += ` | perf-stil: ${m.tekst || m.ok}`; item = { ...basisItem, status: m.ok ? 'PASS' : 'FAIL', secs: Math.round((Date.now() - t) / 1000), detail: String(m.tekst || '') }; }
        else if (s.fn === 'opwarm') { const t = Date.now(); await opwarmen(o.opwarm); item = { ...basisItem, status: 'PASS', secs: Math.round((Date.now() - t) / 1000), detail: '' }; }
        else if (s.fn === 'dl-samenvatting') { const { samenvatting } = await import('./doorloop.mjs'); const root = path.join(o.out, 'doorloop'); const mappen = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith('run-')).map((e) => path.join(root, e.name)) : []; const sm = samenvatting(mappen, root); item = { ...basisItem, status: sm.runs ? 'PASS' : 'FAIL', secs: 0, detail: `${sm.runs} runs, ${sm.issues} issues: doorloop/index.html, doorloop/issues.json` }; }
        else if (s.fn === 'pagina') { const p = bouwBeeldPagina(o.out); item = { ...basisItem, status: p.beelden ? 'PASS' : 'FAIL', secs: 0, detail: `${p.beelden} beelden, ${p.ab} A/B-paren: beelden.html` }; }
        else {
          const r = await draai(s, o);
          const k = r.timedOut ? { status: 'TIMEOUT', detail: `tijdslimiet van ${Math.round(s.ms / 60e3)} min overschreden` } : (s.controle ? s.controle(r, s.dir) : { status: r.code === 0 ? 'PASS' : 'FAIL', detail: '' });
          item = { ...basisItem, status: k.status, secs: r.secs, detail: k.detail };
        }
      } catch (e) { item = { ...basisItem, status: 'FAIL', secs: 0, detail: 'stap crashte: ' + (e && e.message || e) }; }
      items.push(item);
      log(`  ${item.status} ${item.id} ${item.secs}s`);
      if (s.onderdeel === 'stage' && item.status !== 'PASS') break;
    }
  } finally {
    opruimenProcessen();
    for (const d of gelockt) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* al weg */ } }
    if (geefPerf) geefPerf();
    if (!o.bewaarProfielen) for (const p of ['prof', 'coopprof']) fs.rmSync(path.join(o.out, p), { recursive: true, force: true });
    for (const n of fs.readdirSync(os.tmpdir())) if (n.startsWith(`gde-ronde-${process.pid}-`)) fs.rmSync(path.join(os.tmpdir(), n), { recursive: true, force: true });
  }
  const meta = { stempel: path.basename(o.out), game: plan.game, commit, machine };
  const status = { PASS: 0, FAIL: 0, TIMEOUT: 0, SKIP: 0, HANDMATIG: 0 };
  for (const i of items) status[i.status] = (status[i.status] || 0) + 1;
  try { bouwBeeldPagina(o.out); } catch { /* geen beelden */ }
  fs.writeFileSync(path.join(o.out, 'rapport.md'), maakRapport(o, items, meta));
  fs.writeFileSync(path.join(o.out, 'resultaat.json'), JSON.stringify({ ...meta, opties: o, telling: status, items }, null, 1));
  console.log(`\nRapport: ${path.join(o.out, 'rapport.md')}\n${JSON.stringify(status)}`);
  return status.FAIL || status.TIMEOUT ? 1 : (status.PASS ? 0 : 3);
}

function printPlan(o, plan) {
  console.log(`DROGE RUN: er wordt niets gestart.\nuitvoer: ${o.out}\nstage:   ${plan.game}${fs.existsSync(path.join(plan.game, 'index.html')) ? '' : '  (bestaat nog niet)'}\nelectron: ${plan.exe}\nonderdelen: ${o.onderdelen.join(', ')}\nprioriteit: ${o.prioriteit === 'normaal' ? 'normaal' : 'BelowNormal'}; sloten: alle electron-1..4 in GDE_LOCKS plus ${path.basename(STANDAARD_SLOT)}\n`);
  let totaal = 0;
  for (const s of plan.stappen) {
    if (s.handmatig) { console.log(`HANDMATIG ${s.onderdeel}/${s.id}: ${s.titel}\n          ${s.detail}`); continue; }
    totaal += s.ms || 0;
    const reg = s.fn ? `(intern: ${s.fn})` : [path.basename(s.cmd), ...s.args].join(' ').slice(0, 260);
    console.log(`${s.vereist && s.vereist.length && s.cmd ? 'OVERSLAAN' : 'STAP     '} ${s.onderdeel}/${s.id}  limiet ${Math.round((s.ms || 0) / 60e3)} min\n          ${s.titel}\n          ${reg}${[...(s.vereist||[]),...(s.opmerking||[])].length ? '\n          let op: ' + [...(s.vereist||[]),...(s.opmerking||[])].join('; ') : ''}`);
  }
  if (o.onderdelen.includes('doorloop')) { const c = capaciteit(o); console.log(`\nOPNAME-CAPACITEIT doorloop (schatting): ${c.instanties} instanties per run (${c.electron} Electron-vensters tegelijk), ${c.capturesPerMinuut} periodieke captures per minuut totaal, ca. ${c.perRun.beelden} beelden per instantie per run;\n  schijf per run ca. ${c.perRun.mbPng} MB als PNG, ca. ${c.perRun.mbJpg} MB na compressie (JPEG q4); venster host ${o.dlVensterHost}, gasten ${o.dlVensterGasten}; BelowNormal; RAM ca. 1 tot 1,5 GB per venster.`); }
  console.log(`\n${plan.stappen.length} stappen; som van de limieten ${Math.round(totaal / 60e3)} min (de echte duur is korter).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); opruimenProcessen(); process.exit(1); });
