// De Spelbot-driver (#186): start één Electron-instantie met wegwerpprofiel, laat
// bot.page.js de game spelen en bouwt uit de gebeurtenissen het rapport.
//   node scripts/bot/run.mjs [--out=<map>] [--part=kop|all] [--seed=1] [--stuck=30]
//        [--until=<stap-id>] [--max-game=3600] [--max-wall=1800] [--shots=80] [--invuln] [--speed=1..8] [--wait=45] [--audio] [--reizen] [--force] [--slot]
//   --part=all speelt akte 1 t/m 5 achter elkaar; --wait=<s> is het wachtbudget (een gesprek, banner of laadscherm dat zo lang blijft staan is een bevinding en krijgt de ladder)
//   node scripts/bot/run.mjs --mode=minigames [--only=kartbaan,duif] [--play=40]   (fase 3: elke minigame kort spelen)
//   node scripts/bot/run.mjs --mode=missions --only=M03,M04 [--per-step=600] [--skip-stages=N|M24:2,M26:7]   (elke stap los, via een sprong; --skip-stages voltooit eerst de eerste N stappen van de missie met de objective-cheat, om een latere stap los te testen)
//   --hitch-max=<n> --hitch-ms=<ms>   het aantal hapers dat de frametijdmeter logt (standaard 300) en de drempel (standaard 50 ms): de eerste minuut op een belaste machine vult 300 al; kies bv. --hitch-max=2000 --hitch-ms=100
//   --annuleer=<s>   stopt de eerste lopende missie na s seconden speltijd uit het pauzemenu (Esc, Missie stoppen, Ja, stoppen) en laat de bot hem opnieuw spelen (#390); logt 'annuleer'
//   --mens   het menselijke profiel (opt-in): reactietijd, stuurruis, HUD-route, nooit een cheat, --pogingen=<n> (standaard 3) en dan opgeven; oogmomenten in events.jsonl (zie scripts/bot/proef.mjs en docs/PROEFSPELER.md)
//   --watch=<s>   kijkt elke cutscene (hooguit s seconden) in plaats van hem over te slaan, met een beeld om de 2,5 s (shots-<stap>-szene<n>-<k>.png)
//   --page=<bestand>   een eigen paginascript in plaats van bot.page.js (een meting in het echte spel, bv. waar water ligt); het krijgt window.__botCfg en window.__bot
//   --chase-top=<m/s>   de hoogste snelheid van de bot in een achtervolging of race ver van het doel (standaard 26), om een stevig maar menselijk rijdende speler na te doen (F4k)
//   --chase-stil   in een achtervolging of race stapt de bot in en doet hij niets (wie niets doet hoort te verliezen); log 'stil' met de rivaal (F4k)
//   --zonder-water   schakelt waterAhead (water voor de auto als hindernis) uit, om het rijgedrag met en zonder te vergelijken
//   --zonder-startplek   laat de bot zelf naar de start van M01 reizen (standaard zet hij zich er in één keer heen: de nieuwe-spelplek is
//                        willekeurig en die rit van 2 tot 15 minuten zegt niets over akte 1, #387)
//   --openingfilm   speelt de echte openingsfilm (--autoplay zet hem anders uit, devflags.js); met --watch kijkt de bot hem uit, anders slaat hij hem over
//   --reizen zet de reisbeats aan (standaard uit in de bot; de bot kiest dan de eerste optie, Meerijden)
//   --from=T1 springt eerst naar die stap en speelt dan door (de sprong van een sweep slaat reisstappen over, dit niet)
//   --skip-from slaat die stap na de sprong over (cheat): de volgende stap, bv. een reisstap, begint dan bij jouw plek
//   node scripts/bot/run.mjs --report=<map>           (rapport opnieuw uit events.jsonl)
//   node scripts/bot/run.mjs --mode=cheatsweep [--only=M03,M04] [--stappen=3] [--events=<events.jsonl>]
//        (code-only, geen Electron: print het cheatplan per missie en met --events de cheattabel van een run)
//   --detect / --geen-detect   de detectoren (scripts/bot/detect/, docs/PROEFSPELER.md): standaard aan met --mens. Variatie (scripts/bot/matrix.mjs): --klok=<uur> zet de klok vast,
//        --weer=regenbui|onweer|mist, --scherm=<B>x<H> (venstergrootte), --invoer=controller (prompts), --chaos=<sterf|voertuig-uit|gebied-uit|save-load|snelreis>:<s>, --flikker=<n> (a/b/c-beelden bij stilstand)
//   --stage-vehicle=<naam>   kies bij een board-stage dat voertuig (quad, limo, frituur) in plaats van de dichtstbijzijnde
//   node scripts/bot/run.mjs --replay=<events.jsonl> [--out=<map>]   (invoer terugspelen)
// GDE_ELECTRON_FLAGS="--in-process-gpu" geeft extra Electron-vlaggen mee. Sinds 23-11 start Electron via scripts/lib/electronrunner.cjs
// (slot in ~/gde-locks, --no-sandbox, TEMP in de uitvoermap, runner.log met hartslag); --slot neemt het slot zelf zoals vroeger.
// ELECTRON_EXE=<pad> als desktop/node_modules/electron/dist ontbreekt. Vereist
// `cd desktop && npm run stage` (game/world; stage opnieuw na elke wijziging aan game/js, de app draait de gestagede kopie). Geen netwerkpoorten: de pagina wordt
// aangestuurd via --perf-script (executeJavaScript) en de uitvoer loopt via
// console-regels naar <out>/events.jsonl. Start niet als er al een Electron loopt (--force).
// Uitvoer in <out>: events.jsonl (tijdlijn en invoer), replay.jsonl (alleen invoer),
// report.md, result.json, run.log, shots-<naam>.png.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectPrelude } from './detect/prelude.mjs';
import { profileDirFor } from '../lib/testprofile.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT = path.resolve(arg('out', path.join(ROOT, '.tmp-qa', 'spelbot', stamp))); // binnen de worktree: de runner weigert de systeem-temp
const L = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'botlogic.js')).href);

// #186: `--mode=cheatsweep` is code-only: geen Electron, geen stage. Het print het sweep-plan per missie
// (cheatplan.mjs) en, met `--events=<events.jsonl>` van een echte run, de cheattabel voor het analysecommentaar.
if (arg('mode', '') === 'cheatsweep') {
  const C = await import(pathToFileURL(path.join(HERE, 'cheatplan.mjs')).href);
  const missies = (arg('only', '') || 'M01,M02,M03,M04,M05').split(',').filter(Boolean);
  const stappen = Math.max(1, Number(arg('stappen', 3)) || 3);
  console.log('# Cheats-sweep (droog, geen Electron)');
  console.log(`Missies: ${missies.join(', ')} · ${stappen} stap(pen) per missie · ladder ${C.SWEEP_RUNGS.join(' → ')}`);
  for (const p of C.sweepPlan(missies, { stappen })) console.log(`- ${p.missie}: stappen ${p.stappen.join(', ')}; cheats ${p.cheats.join(' → ')}; ${p.waarom}`);
  const evPad = arg('events', '');
  if (evPad) {
    const events = fs.readFileSync(path.resolve(evPad), 'utf8').trim().split('\n').filter(Boolean).map((r) => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean);
    console.log('\n## Cheats per missie uit de run\n');
    console.log(C.cheatSweepTable(events));
  }
  console.log('\nGeen Electron gestart: dit is het plan en de analyse van de cheats-sweep.');
  process.exit(0);
}

function buildFiles(out, meta) {
  const text = fs.readFileSync(path.join(out, 'events.jsonl'), 'utf8');
  const log = L.RunLog.parse(text);
  // console lines carry no game time: give them the one of the event before
  let t = 0;
  for (const e of log.events) { if (Number.isFinite(e.t) && e.type !== 'console') t = e.t; else e.t = t; }
  log.meta = { ...log.meta, ...meta };
  const replay = new L.RunLog(log.meta);
  replay.events = log.events.filter((e) => e.type === 'key' || e.type === 'axis');
  fs.writeFileSync(path.join(out, 'replay.jsonl'), replay.toJsonl());
  const missing = log.events.filter((e) => e.type === 'shot').map((e) => e.name).filter((n) => !fs.existsSync(path.join(out, `shots-${n}.png`)));
  const notes = [...(meta.notes || [])];
  if (missing.length) notes.push(`Screenshot niet op schijf: ${missing.join(', ')}`);
  const md = L.buildReport(log.events, { ...log.meta, notes, title: meta.title || 'run', shotPrefix: 'shots-' });
  fs.writeFileSync(path.join(out, 'report.md'), md);
  return { log, md };
}

if (arg('report')) {
  const out = path.resolve(arg('report'));
  const r = fs.existsSync(path.join(out, 'result.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'result.json'), 'utf8')) : {};
  buildFiles(out, { result: r.result, gameSeconds: r.gameSeconds, wallSeconds: r.wallSeconds, seed: r.seed, arc: r.arc });
  console.log(`rapport: ${path.join(out, 'report.md')}`);
  process.exit(0);
}

// één Electron-instantie tegelijk (AGENTS.md)
if (flag('oude-check') && !flag('force') && !flag('slot') && process.platform === 'win32') { // vervangen door het slot van de runner (23-11)
  const t = spawnSync('tasklist', ['/FI', 'IMAGENAME eq electron.exe', '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
  if (/electron\.exe/i.test(t.stdout || '')) { console.error('Er draait al een Electron-instantie; de bot wacht niet. Sluit hem of gebruik --force.'); process.exit(3); }
}

// --slot: een Electron-slot nemen volgens <GDE_LOCKS>/README.txt (mkdir electron-1..3) en altijd vrijgeven
let slot = null;
const release = () => { if (slot) { try { fs.rmdirSync(slot); } catch { /* al weg */ } slot = null; } };
process.on('exit', release);
if (flag('slot')) {
  const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
  for (let tries = 0; tries < 720 * (20000 / (Number(process.env.GDE_LOCK_POLL_MS) || 20000)) && !slot; tries++) {
    for (const n of [1, 2, 3]) { try { fs.mkdirSync(path.join(LOCKS, `electron-${n}`)); slot = path.join(LOCKS, `electron-${n}`); console.log(`slot electron-${n}`); break; } catch { /* bezet */ } }
    if (!slot) await new Promise((r) => setTimeout(r, Number(process.env.GDE_LOCK_POLL_MS) || 20000));
  }
  if (!slot) { console.error('geen Electron-slot gekregen'); process.exit(4); }
}
fs.mkdirSync(OUT, { recursive: true });
const seed = Number(arg('seed', 1)) || 1;
const replayFile = arg('replay');
const profile = profileDirFor(`gde-test-spelbot-${process.pid}`, OUT); // absoluut: %TEMP% is op deze machine voor Electron soms niet schrijfbaar
const script = path.join(OUT, '_page.js');
const cfg = { hitchMax: Number(arg('hitch-max', 300)) || 300, hitchMs: Number(arg('hitch-ms', 50)) || 50, part: arg('part', 'kop'), maxGameS: Number(arg('max-game', 3600)), maxWallS: Number(arg('max-wall', 1800)), stuckS: Number(arg('stuck', 30)), only: arg('only', ''), from: arg('from', ''), skipFrom: flag('skip-from'), playS: Number(arg('play', 40)), perS: Number(arg('per', 60)), mode: arg('mode', 'story'), sweep: arg('mode') === 'missions' ? arg('only', '').split(',').filter(Boolean) : [], perStepS: Number(arg('per-step', 600)), watch: Number(arg('watch', 0)) || 0, annuleer: Number(arg('annuleer', 0)) || 0, zonderWater: flag('zonder-water'), chaseTop: Number(arg('chase-top', 0)) || 0, chaseStil: flag('chase-stil'), zonderStartplek: flag('zonder-startplek'), stageVehicle: arg('stage-vehicle', ''), skipStages: /:/.test(arg('skip-stages', '')) ? Object.fromEntries(arg('skip-stages', '').split(',').map((q) => q.split(':')).map(([k, v]) => [k, Number(v) || 0])) : Number(arg('skip-stages', 0)) || 0, shots: Number(arg('shots', 80)), speed: Number(arg('speed', 1)) || 1, waitS: Number(arg('wait', 45)) || 45, until: arg('until', ''), invulnerable: flag('invuln'), mens: flag('mens'), detect: (flag('mens') || flag('detect')) && !flag('geen-detect'), klok: arg('klok', '') === '' ? null : Number(arg('klok')), weer: arg('weer', ''), invoer: arg('invoer', ''), flikker: Number(arg('flikker', 0)) || 0, chaos: /^[\w-]+(:\d+)?$/.test(arg('chaos', '')) ? { soort: arg('chaos').split(':')[0], na: Number(arg('chaos').split(':')[1]) || 20 } : null, seed, pogingen: Number(arg('pogingen', 3)) || 3 };
let pre = `window.__botCfg = ${JSON.stringify(cfg)};\n`;
// #312: de pure heli- en zeilbesturing staat in scripts/bot/nav.mjs (buiten game/js) en gaat
// als window.__botNav mee de pagina in; bot.page.js gebruikt hem voor de toetsen en de timing.
{
  const nav = fs.readFileSync(path.join(HERE, 'nav.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botNav = (() => {\n${nav}\nreturn { heliKeys, sailControls, rowDue, wrap, polair, besteTrim, windHoek, zeilRendement, bearing };\n})();\n`;
}
// #312: de board-stage met een voertuig (welk voertuig, waar instappen, time-out per poging) staat
// in scripts/bot/board.mjs, om dezelfde reden buiten game/js.
{
  const board = fs.readFileSync(path.join(HERE, 'board.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botBoard = (() => {\n${board}\nreturn { BOARD, bodyDistance, approachPoint, deurPunt, pickVehicle, boardStep, driveStep, pressed, missed };\n})();\n`;
}
// #312: de fietsrace van M05 (de KEI-route volgen, mikken, sprinten, time-out) staat in
// scripts/bot/bikerace.mjs, om dezelfde reden buiten game/js.
{
  const bikerace = fs.readFileSync(path.join(HERE, 'bikerace.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botBikeRace = (() => {\n${bikerace}\nreturn { BIKE_RACE, wrap, routeInfo, aimAlong, nearestAhead, rivalBoundS, raceStep };\n})();\n`;
}
// #312: de kartrace (sturen, gas, drift en de time-outs) staat in scripts/bot/race.mjs; de
// minigame-run van de kartbaan gebruikt hem.
{
  const race = fs.readFileSync(path.join(HERE, 'race.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botRace = (() => {\n${race}\nreturn { RACE, wrap, locate, pointAhead, cornerAhead, kartStep, raceResult };\n})();\n`;
}
// #312: de stuntavond van M01 (aanloop, drift, time-out) staat in scripts/bot/stunt.mjs.
{
  const stunt = fs.readFileSync(path.join(HERE, 'stunt.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botStunt = (() => {\n${stunt}\nreturn { STUNT, stuntStep };\n})();\n`;
}
// #312: het Ommeland (een droog tussenpunt om sloten heen), de bootachtervolging, de menu's en de
// cheat-ladder (#186) gaan als dezelfde soort vensters mee de pagina in.
{
  const land = fs.readFileSync(path.join(HERE, 'landroute.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botLandRoute = (() => {\n${land}\nreturn { LAND, landOmweg, landRecht };\n})();\n`;
}
{
  const boat = fs.readFileSync(path.join(HERE, 'boat.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botBoat = (() => {\n${boat}\nreturn { BOOT, bootAchtervolgStap };\n})();\n`;
}
{
  const menu = fs.readFileSync(path.join(HERE, 'menu.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botMenu = (() => {\n${menu}\nreturn { MENU, menuStap, menuIndex };\n})();\n`;
}
{
  const cheat = fs.readFileSync(path.join(HERE, 'cheatplan.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botCheat = (() => {\n${cheat}\nreturn { SWEEP_RUNGS, cheatVoor, sweepPlan, cheatSweep, cheatSweepTable };\n})();\n`;
}
// de proefspeler (--mens, docs/PROEFSPELER.md): de pure menselijke regels en de waarneming (scripts/bot/mens.mjs) als window.__botMens
{
  const mens = fs.readFileSync(path.join(HERE, 'mens.mjs'), 'utf8').replace(/^export (const|function|class) /gm, '$1 ');
  pre += `window.__botMens = (() => {\n${mens}\nreturn { MENS, rng, mensProfiel, situatieSleutel, pogingenOp, cameraUitMatrix, doelZichtbaarheid, bewegingsSpreiding, TekstDuur, OogRem, bouwOogMoment };\n})();\n`;
}
// de detectoren (detect/*.mjs: dom, console, frametijd) en hun page-kant (detect/page.js) als window.__botDetect en window.__botDetectPage
if (cfg.detect) pre += detectPrelude();
if (replayFile) {
  const rl = L.RunLog.parse(fs.readFileSync(path.resolve(replayFile), 'utf8'));
  pre += `window.__botReplay = ${JSON.stringify(rl.inputs())};\n`;
}
fs.writeFileSync(script, pre + fs.readFileSync(arg('page') ? path.resolve(arg('page')) : path.join(HERE, replayFile ? 'replay.page.js' : cfg.mode === 'minigames' ? 'minigames.page.js' : cfg.mode === 'bruggen' ? 'bruggen.page.js' : 'bot.page.js'), 'utf8'));
const events = path.join(OUT, 'events.jsonl');
fs.writeFileSync(events, JSON.stringify({ type: 'meta', replay: L.REPLAY_VERSION, seed, ...cfg, started: new Date().toISOString() }) + '\n');

const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_NIEUW_VERHAAL: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const t0 = Date.now();
// uitvoer rechtstreeks naar run.log: wordt de run afgebroken (time-out, kill, de testrun zelf onderbroken), dan blijven de details staan (#255)
// op een overvolle machine start het spel soms niet binnen de tijd ('Failed to fetch dynamically imported module': de pagina was er nog niet): dan één keer opnieuw
// 23-11: Electron start via de veilige runner (scripts/lib/electronrunner.cjs): een slot in ~/gde-locks (tenzij --slot er al een nam),
// altijd --no-sandbox, TEMP in de uitvoermap, een logboek met hartslag (runner.log), en bij een time-out stopt alleen het eigen kind.
const R = (await import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'electronrunner.cjs')).href)).default;
const rdirs = R.prepareRunDir(OUT);
const rlog = R.makeLog(OUT, 'runner.log', { echo: false });
const electronExe = fs.existsSync(electron) ? electron : R.findElectron(ROOT);
const botArgs = ['.', ...(process.env.GDE_ELECTRON_FLAGS ? process.env.GDE_ELECTRON_FLAGS.split(' ').filter(Boolean) : []), '--windowed', '--stil', '--force-device-scale-factor=1', `--window-size=${/^\d{3,4}x\d{3,4}$/.test(arg('scherm', '')) ? arg('scherm') : '1280x720'}`, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', `--autoplay=${seed}`, ...(flag('audio') ? ['--audio-graph'] : []), ...(flag('reizen') ? ['--reizen'] : []), ...(flag('openingfilm') ? ['--url-flags=openingfilm'] : []),
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`, `--bot-events=${events}`];
let r;
for (let poging = 1; poging <= 2; poging++) {
  fs.rmSync(path.join(OUT, 'electron.log'), { force: true });
  let res;
  try {
    res = await R.runElectron({ electron: electronExe, args: botArgs, cwd: path.join(ROOT, 'desktop'), env: R.electronEnv({ base: env, tmp: rdirs.tmp }), out: OUT, log: rlog, slot: slot ? null : { label: 'spelbot', maxOthers: 2 }, timeoutMin: (cfg.maxWallS + 240) / 60 });
  } catch (e) { res = { code: null, signal: null, timedOut: false, fout: e }; }
  if (fs.existsSync(path.join(OUT, 'electron.log'))) fs.copyFileSync(path.join(OUT, 'electron.log'), path.join(OUT, 'run.log'));
  else fs.writeFileSync(path.join(OUT, 'run.log'), res.fout ? String(res.fout.message || res.fout) : '');
  r = { status: res.code, signal: res.signal, error: res.timedOut ? { code: 'ETIMEDOUT' } : res.fout ? { code: res.fout.code || 'START', message: res.fout.message } : null };
  const boot = fs.readFileSync(path.join(OUT, 'run.log'), 'utf8');
  if (poging === 1 && /Failed to fetch dynamically imported module/.test(boot) && !/\[perf-script\]/.test(boot)) {
    console.error('het spel startte niet (overvolle machine?): nog een poging');
    fs.rmSync(profile, { recursive: true, force: true });
    fs.writeFileSync(events, JSON.stringify({ type: 'meta', replay: L.REPLAY_VERSION, seed, ...cfg, started: new Date().toISOString(), poging: 2 }) + '\n');
    continue;
  }
  break;
}
R.removeProfile(rdirs.profile);
if (r.error && r.error.code !== 'ETIMEDOUT') console.error('Electron starten mislukt (niet geïnstalleerd? zet ELECTRON_EXE):', r.error.message);
r.stdout = fs.readFileSync(path.join(OUT, 'run.log'), 'utf8');
fs.rmSync(profile, { recursive: true, force: true });
const timedOut = !!(r.error && r.error.code === 'ETIMEDOUT');

let res = { result: timedOut ? 'ONDERBROKEN' : r.status === 0 ? 'ONBEKEND' : 'ELECTRON-FOUT', reason: timedOut ? `Electron na ${Math.round((Date.now() - t0) / 1000)} s gestopt (time-out)` : `exit ${r.status}${r.signal ? ' ' + r.signal : ''}` };
for (const l of (r.stdout || '').split(/\r?\n/)) { const m = l.match(/^\[perf-script\] (.*)$/); if (m) try { res = JSON.parse(m[1]); } catch { /* geen JSON */ } }
const smokeErr = (r.stdout || '').split(/\r?\n/).find((l) => l.startsWith('[smoke error]'));
if (smokeErr &&!['KLAAR', 'TIMEOUT', 'REPLAY'].includes(res.result)) res = { result: 'FOUT', reason: smokeErr.slice(14) };
res.seed = seed;
res.wallSeconds = res.wallSeconds ?? Math.round((Date.now() - t0) / 1000);
res.arc = 'nieuw';
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(res, null, 1));
buildFiles(OUT, { result: `${res.result}${res.reason ? ` (${res.reason})` : ''}`, gameSeconds: res.gameSeconds, wallSeconds: res.wallSeconds, seed, arc: 'nieuw', title: `${cfg.part}, seed ${seed}` });
console.log(`${res.result}: ${res.reason || ''}`);
// de details blijven ook bij een afgebroken run: wat klaar was, waar het stopte (#255)
{
  const evs = fs.readFileSync(events, 'utf8').split(/\r?\n/).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const mgs = evs.filter((e) => e.type === 'minigame');
  if (cfg.mode === 'minigames') {
    const planned = (evs.find((e) => e.type === 'start' && e.mode === 'minigames') || {}).activities || [];
    const done = new Set(mgs.map((m) => m.id));
    const rest = planned.filter((i) => !done.has(i));
    console.log(`minigames klaar: ${mgs.length}/${planned.length}; gestart ${mgs.filter((m) => m.started).length}; niet gestart zonder reden: ${mgs.filter((m) => !m.started && !m.reden).map((m) => m.id).join(', ') || '-'}; ontwerp: ${mgs.filter((m) => !m.started && m.reden).map((m) => m.id).join(', ') || '-'}${rest.length ? `; niet aan toe gekomen: ${rest.join(', ')}` : ''}`);
  }
  const last = evs.filter((e) => e.type !== 'console').slice(-1)[0];
  if (res.result !== 'KLAAR' && res.result !== 'REPLAY' && last) console.log(`laatste gebeurtenis: ${JSON.stringify(last).slice(0, 300)}`);
  // waar de run stopte, ook als de tijd op was: de stap en de plek uit de laatste regel van het paginascript (#387)
  const einde = evs.filter((e) => e.type === 'einde').slice(-1)[0];
  const begins = evs.filter((e) => e.type === 'step' && e.event === 'begin');
  res.lastStep = (einde && einde.step) || (begins[begins.length - 1] || {}).id || '';
  if (res.result !== 'KLAAR' && res.result !== 'REPLAY') {
    const waar = einde && Number.isFinite(einde.x) ? ` op (${Math.round(einde.x)}, ${Math.round(einde.y)})${einde.goalDist != null ? `, ${Math.round(einde.goalDist)} m van doel` : ''}` : '';
    const stil = einde && Number.isFinite(einde.inStepS) ? `, ${Math.round(einde.inStepS)} s in deze stap` : '';
    console.log(`stopte bij stap ${res.lastStep || '?'}${waar}${stil}${einde && einde.reason ? `: ${einde.reason}` : ''}`);
  }
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ ...res, minigames: mgs.map((m) => [m.id, m.started, m.stuck, m.how, m.reden || '']) }, null, 1));
}
console.log(`uitvoer: ${OUT}`);
process.exit(res.result === 'KLAAR' || res.result === 'REPLAY' ? 0 : 1);
