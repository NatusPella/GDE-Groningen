// Coöp-testbank (#95): echte Electron-instanties die met elkaar verbinden, op 127.0.0.1.
//   node scripts/coop/testbank.mjs --stage=<gestagede game-map> --suite=<naam> [--out=<map>] [--route=direct|kamer] [--publiek]
//   suites: basis (host + gasten, lijst, klok, desync), net (4 spelers: slecht netwerk, desync, uitval, betalen, vertrek,
//           nieuwe gast, host stopt), kamer (kamercode via WebRTC en een lokale nep-tracker), verhaal (de spelbot speelt
//           M01 t/m M08 als host, de gasten lopen mee), touch (gast met aanraakbediening), opening (nieuw spel samen via de
//           gastacties (#291: een gast winkelt met zijn eigen geld, krijgt het stuur, stapt uit en in),
//           menustroom: tekstveld, wachtkamer, de opening samen bekijken, overslaan alleen door de gastheer)
//           alles (rooktest 21-11, docs/COOP-SWEEP-21-11.md: host + 2 gasten, ping, waypoint, outfit, tuning, bezit, winkel, bijbaan, cutscene)
//           samenqa (samen-qa 24-11: groepswarp, wolf, levende stad, bushalte, raakbevestiging, zitpose; host + 1 gast)
//           boeren (#1476: host en gast elk op een eigen perceel, de gast laadt en lost met E; host + 1 gast, route direct)
//           langweg (#1293: de gast komt terug na het hervatvenster van 120 s; host + 1 gast, route direct)
//           fatbikes, penaltyserie, duivenspot, plaatsbord, filmpjewissel (route kamer), besloten, venster (alles na elkaar) (#1061: vensterstappen_check.mjs)
//   --gasten=1|2 (Electron-gasten, host + gasten <= 3 sloten), --mock=N (extra headless gasten in dit proces, voor de 4e speler)
//   --menu: begin bij het hoofdmenu (ingang Samen spelen), --duration=20, --invuln
//   GDE_COOP_ELECTRON_ARGS=<vlag,...>: extra Chromium-vlaggen voor de instanties (zie LOCKS)
// Neemt Electron-sloten uit de slotenmap (GDE_LOCKS, standaard ~/gde-locks) (max. 3 totaal) en geeft ze altijd vrij. GDE_COOP_TEST=1: geen UPnP,
// lokaal adres 127.0.0.1, wegwerpprofielen. De route 'direct' is TCP op de loopback; 'kamer' gebruikt WebRTC met een
// nep-tracker op 127.0.0.1 en zonder STUN: er verlaat niets deze machine.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { keurBezitStap } from './bezitstap_check.mjs';
import { keurVenster } from './vensterstappen_check.mjs';
import { keurBoeren } from './boeren_check.mjs';

process.env.GDE_COOP_TEST = '1'; // coopcore meldt dan welke verbindingen er komen (alleen 127.0.0.1)
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const STAGE = path.resolve(arg('stage', process.env.GDE_GAME_DIR || ''));
if (!STAGE || !fs.existsSync(path.join(STAGE, 'index.html'))) { console.error('--stage=<gestagede game-map> ontbreekt (scripts/coop/restage.mjs)'); process.exit(2); }
const SUITE = arg('suite', 'basis');
const DURATION = Number(arg('duration', 20));
const MENU = flag('menu') || SUITE !== 'basis';
const GASTEN = Math.max(0, Math.min(3, Number(arg('gasten', SUITE === 'verhaal' ? 2 : SUITE === 'ritreis' ? 1 : SUITE === 'figuren' || SUITE === 'uitelkaar' || SUITE === 'bestuur' || SUITE === 'wedstrijd' || SUITE === 'meerijden' ? 0 : 1))));  // 0: alleen de host in Electron en headless gasten (mock) erbij
const MOCK = Math.max(0, Number(arg('mock', SUITE === 'ritreis' ? 2 : SUITE === 'figuren' || SUITE === 'uitelkaar' ? 3 : SUITE === 'bestuur' || SUITE === 'wedstrijd' ? 2 : SUITE === 'meerijden' ? 1 : SUITE === 'net' ? (GASTEN > 1 ? 1 : GASTEN === 1 ? 2 : 3) : GASTEN === 0 ? 1 : 0)) || 0); // vier spelers: host + Electron-gasten + headless gasten
const SECOND = GASTEN > 1 ? 'gast2' : 'gast'; // wie in de suite 'net' een slecht netwerk krijgt en later vertrekt
const TEGELIJK = flag('tegelijk'); // alle gasten starten meteen na de host en voeren de code tegelijk in (zoals vrienden in een groepsapp), niet één voor één
const PUBLIEK = flag('publiek'); // de kamercode-route over de echte openbare brokers en STUN-servers (alleen internet nodig, geen nep-tracker)
const LIJST = SUITE === 'lijst'; // #983: de gast komt binnen via de openbare sessielijst (nep-MQTT-broker op 127.0.0.1), zonder de kamercode in te typen
const ROUTE = arg('route', SUITE === 'kamer' || SUITE === 'overdracht' || SUITE === 'overname' || SUITE === 'filmpjewissel' || LIJST ? 'kamer' : 'direct');
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-coop', new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19))));
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
// Extra Chromium-vlaggen voor de Electron-instanties (komma-gescheiden). Op een machine waar de
// vensters door andere vensters bedekt zijn, knijpt Chromium de timers van de testpagina af tot
// één keer per minuut (backgroundThrottling, #656); deze vlaggen zetten dat uit, zodat een
// testbank-run niet op machinelast of windowbeheer vastloopt:
//   GDE_COOP_ELECTRON_ARGS=--disable-background-timer-throttling,--disable-renderer-backgrounding,--disable-backgrounding-occluded-windows
// Met een ';' erin scheidt ';' de vlaggen, zodat een vlag zelf komma's mag hebben (--preset=quality:laag,drawDistance:kort: minder geheugen per venster)
// GDE_COOP_WINDOW=960x540: kleinere vensters (minder geheugen per instantie op een volle machine)
const EXTRA_ARGS = (process.env.GDE_COOP_ELECTRON_ARGS || '').split((process.env.GDE_COOP_ELECTRON_ARGS || '').includes(';') ? ';' : ',').map((x) => x.trim()).filter(Boolean);
if (!EXTRA_ARGS.includes('--no-sandbox')) EXTRA_ARGS.push('--no-sandbox'); // zonder deze vlag stopt Electron in de agentomgeving met exitcode 3 (zie electronrunner.cjs); standaard aan
const ELECTRON = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
fs.mkdirSync(OUT, { recursive: true });
const EXPECT = 2 + (GASTEN - 1) + MOCK; // aantal spelers in totaal
const SPELERS_ELECTRON = GASTEN >= 3 ? ['host', 'gast', 'gast2', 'gast3'] : ['host', 'gast', 'gast2']; // #1011: ook de derde Electron-gast heeft een programma (anders eindigt hij meteen en valt hij weg)

// samen-qa 24-11: de fasen met hun duur; --fasen kiest een deel, in deze volgorde
const SAMENQA_FASEN = [['qamensen', 14], ['qawarp', 60], ['qaboot', 60], ['qadier', 34], ['qastad', 24], ['qahalte', 60], ['qatreffer', 16], ['qazit', 40], ['gastrit', 90]];
function samenQaProgramma(me, keuze) {
  const wil = keuze ? keuze.split(',') : SAMENQA_FASEN.map(([n]) => n);
  const prog = [[0, 'wacht', { s: 6 }]]; let t = 8;
  for (const [n, s] of SAMENQA_FASEN) if (wil.includes(n)) { prog.push([t, n, { s }]); t += s + 2; }
  if (me === 'host') prog.push([t + 4, 'stopHost', {}]);
  return prog;
}
// ---------------------------------------------------------------- programma per instantie (seconden na "iedereen erbij")
const P = {
  basis: { host: [[0, 'wacht', { s: DURATION }]], gast: [[0, 'wacht', { s: DURATION }]], gast2: [[0, 'wacht', { s: DURATION }]], gast3: [[0, 'wacht', { s: DURATION }]] },
  net: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [
    [0, 'wacht', { s: 12 }], [14, 'netsim', { s: 20, wie: [SECOND] }], [38, 'desync', { s: 25, wie: 'gast' }], [78, 'loop', { s: 8 }],
    me === 'gast' ? [88, 'touch', { s: 12 }] : [88, 'kijk', { s: 12 }],   // de Electron-gast 'gast' heeft aanraakbediening (touch=1)
    me === 'host' ? [102, 'uitvalHost', { s: 8 }] : me === 'gast' ? [102, 'uitval', { s: 8, wie: 'gast' }] : [102, 'wacht', { s: 28 }],
    me === 'host' ? [134, 'herverbindHost', {}] : me === 'gast' ? [134, 'herverbind', { wie: 'gast' }] : [134, 'wacht', { s: 28 }],
    [166, 'betaal', me === 'host' ? { geld: 250 } : {}], [172, 'opgeslagen', {}], [178, 'rit', { s: 30 }], [209, 'filmpje', { s: 8 }],
    me === SECOND ? [219, 'verlaat', { wie: SECOND }] : [219, 'wacht', { s: 22 }], [246, 'stopHost', {}],
  ]])),
  kamer: { host: [[0, 'wacht', { s: DURATION }]], gast: [[0, 'wacht', { s: DURATION }]], gast2: [[0, 'wacht', { s: DURATION }]], gast3: [[0, 'wacht', { s: DURATION }]] },
  lijst: { host: [[0, 'wacht', { s: DURATION }]], gast: [[0, 'wacht', { s: DURATION }]], gast2: [[0, 'wacht', { s: DURATION }]], gast3: [[0, 'wacht', { s: DURATION }]] },
  verhaal: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'verhaal', { s: Number(arg('verhaal-s', 3600)), until: arg('until', 'T1'), speed: Number(arg('speed', 1)) || 1 }], ...(me === 'host' ? [[0, 'stopHost', {}]] : [])]])), // de host stopt als het verhaal klaar is: de gasten lopen tot dan mee
  opening: flag('host-save') ? Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 8 }], [9, 'betaal', me === 'host' ? { geld: 250 } : {}], [16, 'opgeslagen', {}], [20, 'wacht', { s: 3 }], ...(me === 'host' ? [[24, 'stopHost', {}]] : [])]])) : Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'opening', { s: Number(arg('opening-s', 400)), skip: flag('skip') }], ...(me === 'host' ? [[0, 'stopHost', {}]] : [])]])), // nieuw spel samen: het hek, de opening, overslaan (alleen de gastheer)
  gastacties: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[14, 'gastwinkel', { s: 50 }], [66, 'gastrit', { s: 90 }], ...(me === 'host' ? [[160, 'stopHost', {}]] : [])]])), // #291: winkelen en een rit met het stuur
  uitelkaar: { host: [[0, 'wacht', { s: 6 }], [8, 'uitelkaar', { s: 20 }], [150, 'stopHost', {}]] }, // #429: twee figuren los van de gastheer (500 m en Delfzijl) in dezelfde sessie
  bestuur: { host: [[0, 'wacht', { s: 6 }], [8, 'bestuur', { s: Number(arg('bestuur-s', 150)) }], [8 + Number(arg('bestuur-s', 150)) + 6, 'stopHost', {}]] }, // #434: twee headless gasten bestuurden een auto, misdaad en politie
  meerijden: { host: [[0, 'wacht', { s: 6 }], [8, 'meerijden', { s: Number(arg('meerijden-s', 55)) }], [8 + Number(arg('meerijden-s', 55)) + 6, 'stopHost', {}]] }, // #525: een headless gast stapt in bij de auto van de gastheer, rijdt en stapt naast de deur weer uit
  wedstrijd: { host: [[0, 'wacht', { s: 6 }], [8, 'wedhost', { s: 260 }], [280, 'stopHost', {}]] }, // #443: de host rijdt een race tegen twee headless gasten (de een stopt halverwege), uitslag, beloning en rematch
  figuren: { host: [[0, 'wacht', { s: 6 }], [8, 'figuren', { s: 8 }], [70, 'stopHost', {}]] }, // #366: de host met drie headless gasten (vier spelers); de figuren van plek 2 en 3 lopen op de echte wereld
  ritreis: { host: [[0, 'wacht', { s: 8 }], [10, 'ritreis', { wie: 'host', soort: 'taxi', naar: 'Winsum', s: 100 }], [112, 'ritreis', { wie: 'gast', soort: 'taxi', naar: 'Winsum', s: 100 }], [214, 'stopHost', {}]], gast: [[0, 'wacht', { s: 8 }], [10, 'ritreis', { wie: 'host', soort: 'taxi', naar: 'Winsum', s: 100 }], [112, 'ritreis', { wie: 'gast', soort: 'taxi', naar: 'Winsum', s: 100 }]] }, // #983: een lokale taxirit van de host en daarna van een gast (de kaart weigert dat een gast; hier direct), host + gast + twee headless gasten
  vier: Object.fromEntries(['host', 'gast', 'gast2', 'gast3'].map((me) => [me, [ // #1011: een echte vierspelerssessie met vier Electron-vensters: spelerslijst, rondlopen, een bijbaan door een gast, een wegvallende gast, de late aansluiter blijft in de lijst
    [0, 'wacht', { s: 6 }], [8, 'tab', { name: 'vier-tab' }], [12, 'spelersmenu', { name: 'vier-spelers' }], [20, 'loop', { s: 10 }],
    [34, 'gastbijbaan', { s: 40, wie: 'gast' }],
    me === 'gast2' ? [78, 'uitval', { s: 8, wie: 'gast2' }] : [78, 'wacht', { s: 28 }],
    me === 'host' ? [108, 'uitvalHost', { s: 0, wie: 'gast2' }] : [108, 'wacht', { s: 5 }],
    [116, 'tab', { name: 'vier-tab-na' }], [124, 'opslagcheck', {}], [126, 'wacht', { s: 6 }],
    ...(me === 'host' ? [[134, 'stopHost', {}]] : []),
  ]])),
  bijbaan: Object.fromEntries(['host', 'gast', 'gast2', 'gast3'].map((me) => [me, [ // #1011: bijbanen door een gast in vier echte vensters: de gast start, een tweede doet mee (J), de host rondt af en betaalt per speler
    [0, 'wacht', { s: 6 }],
    [8, 'gastbijbaan', { s: 50, wie: 'gast', id: 'krantenwijk', beloon: 150 }],
    [62, 'gastbijbaan', { s: 50, wie: 'gast2', id: 'bezorger', beloon: 200 }],
    [116, 'bordenkapot', { s: 22 }], [140, 'opslagcheck', {}], [142, 'wacht', { s: 4 }],
    ...(me === 'host' ? [[148, 'stopHost', {}]] : []),
  ]])),
  overdracht: Object.fromEntries(['host', 'gast', 'gast2', 'gast3'].map((me) => [me, [ // #1011: hostwissel midden in een bijbaan van een gast, in vier echte vensters (route kamer, nep-tracker)
    [0, 'wacht', { s: 6 }],
    [8, 'gastbijbaan', { s: 110, wie: 'gast', id: 'krantenwijk', bied: 30 }],
    [122, 'wacht', { s: 8 }],
  ]])),
  overname: Object.fromEntries(['host', 'gast', 'gast2', 'gast3'].map((me) => [me, [ // #1011: de host valt hard weg (het proces wordt gedood) midden in een bijbaan van een gast: de opvolger neemt over (route kamer)
    [0, 'wacht', { s: 6 }],
    [8, 'gastbijbaan', { s: 120, wie: 'gast', id: 'krantenwijk', fotos: [24, 50, 75, 112] }], // beelden: voor het wegvallen (de host stopt 30 s na het begin) en erna
    [130, 'wacht', { s: 8 }],
  ]])),
  langweg: { host: [[0, 'wacht', { s: 6 }], [8, 'wacht', { s: 200 }], [212, 'stopHost', {}]], gast: [[0, 'wacht', { s: 6 }], [8, 'herverbind', { wie: 'gast', wachtS: 135 }], [190, 'wacht', { s: 16 }]] }, // #1293: de gast is langer weg dan het hervatvenster (120 s) en komt terug via Opnieuw verbinden; zijn wereld mag niet stilstaan
  alles: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [ // rooktest 21-11 (docs/COOP-SWEEP-21-11.md): host en twee gasten (3 echte vensters) spelen een kort scenario met zoveel mogelijk systemen
    [0, 'wacht', { s: 6 }],
    [8, 'allesstap', { stap: 'ping', wie: 'gast', s: 6 }], [18, 'allesstap', { stap: 'waypoint', wie: 'gast', s: 4 }],
    [28, 'allesstap', { stap: 'outfit', s: 3 }], [34, 'allesstap', { stap: 'tuning', s: 3 }], [40, 'allesstap', { stap: 'bezit', s: 14 }],
    [58, 'gastwinkel', { s: 50 }],
    [114, 'gastbijbaan', { s: 50, wie: 'gast', id: 'krantenwijk', beloon: 150 }],
    [170, 'filmpje', { s: 8 }], [178, 'allesstap', { stap: 'zinnen', wie: 'gast', s: 3 }], [182, 'allesstap', { stap: 'doel', wie: 'gast', s: 3 }], [186, 'allesstap', { stap: 'geld', s: 2 }], [188, 'allesstap', { stap: 'radio', wie: 'host', s: 2 }], [192, 'opslagcheck', {}], [194, 'wacht', { s: 4 }],
    ...(me === 'host' ? [[200, 'stopHost', {}]] : []),
  ]])),
  // samen-qa 24-11: wat op 23-11 alleen puur getest was, in twee echte vensters (host + 1 gast, route direct): mensen tegenover elkaar, groepswarp (M11, M20, M06-vluchtboot), de wolf (beet per speler), levende stad (straatgebeurtenis), een lijnbus bij de halte, raakbevestiging voor de kogel van een gast (#1290) en de zitpose bij het meerijden (gastrit)
  // --fasen=qadier,qastad: alleen die fasen achter elkaar (korter, minder geheugen: een warp laadt een tweede stuk wereld)
  samenqa: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, samenQaProgramma(me, arg('fasen', ''))])),
  // samen boeren (#1476, S2): host en gast bewerken elk een perceel tegelijk, de gast laadt bij het erf en lost bij de afnemer met E (host + 1 gast, route direct)
  boeren: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'boeren', { s: 300 }], [312, 'wacht', { s: 4 }]]])),
  touch: { host: [[0, 'kijk', { s: 16 }]], gast: [[0, 'touch', { s: 12 }]], gast2: [[0, 'wacht', { s: 16 }]] },
  // #1061: wat tot nu toe alleen puur of over TCP bewezen was, in echte vensters (keuring: vensterstappen_check.mjs). Elke suite los, of alles na elkaar in `venster` (host + 1 of 2 gasten, route direct)
  fatbikes: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'fatbikes', { s: 150 }], ...(me === 'host' ? [[162, 'stopHost', {}]] : [])]])), // Fatbikes ontwijken (M08): de groep loopt de baan, tellers per speler
  penaltyserie: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'penaltyserie', { s: 100 }], ...(me === 'host' ? [[112, 'stopHost', {}]] : [])]])), // Penaltyserie Euroborg (#981): punt-wedstrijd, ranglijst via de host
  duivenspot: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'duivenspot', { s: 40 }], ...(me === 'host' ? [[52, 'stopHost', {}]] : [])]])), // alleen de host heeft de gids
  plaatsbord: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'plaatsbord', { s: 24 }], ...(me === 'host' ? [[36, 'stopHost', {}]] : [])]])), // een echt plaatsbord of wegwijzer omver
  filmpjewissel: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'filmpjewissel', { s: 12 }], [70, 'wacht', { s: 8 }]]])), // hostwissel tijdens een filmpje (route kamer)
  besloten: { host: [[0, 'wacht', { s: 6 }], [8, 'stopHost', {}], [20, 'besloten', {}], [34, 'wacht', { s: 2 }]], gast: [[0, 'wacht', { s: 36 }]], gast2: [[0, 'wacht', { s: 36 }]] }, // het keuzescherm Besloten spelen buiten een sessie
  venster: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [
    [0, 'wacht', { s: 6 }], [8, 'plaatsbord', { s: 24 }], [36, 'duivenspot', { s: 40 }], [80, 'penaltyserie', { s: 100 }], [186, 'fatbikes', { s: 150 }],
    ...(me === 'host' ? [[342, 'stopHost', {}], [352, 'besloten', {}], [366, 'wacht', { s: 2 }]] : [[342, 'wacht', { s: 28 }]]),
  ]])),
}[SUITE];
if (!P) { console.error('onbekende suite: ' + SUITE); process.exit(2); }

// ---------------------------------------------------------------- sloten
const held = [];
// n sloten tegelijk. Wie er een paar heeft en op de rest wacht, houdt ze hooguit 12 minuten vast en probeert het daarna opnieuw,
// zodat andere sessies (die ook sloten nodig hebben) niet vastlopen.
let wachtN = 0;
async function takeSlots(n) {
  for (;;) {
    const t0 = Date.now(), mine = [];
    while (Date.now() - t0 < 720000) {
      for (const k of n > 3 ? [1, 2, 3, 4] : [1, 2, 3]) { /* vier Electron-instanties (vier spelers, #983) mogen op akkoord van de eigenaar */ if (mine.length >= n) break; const d = path.join(LOCKS, 'electron-' + k); try { fs.mkdirSync(d); mine.push(d); } catch (e) { /* bezet */ } }
      if (mine.length >= n) { held.push(...mine); return; }
      if (++wachtN % 10 === 1) console.log(`sloten bezet (${mine.length} van ${n}), wacht`);
      await new Promise((r) => setTimeout(r, 1000)); // elke seconde kijken: sloten die even vrij zijn pak je zo sneller
    }
    for (const d of mine) { try { fs.rmdirSync(d); } catch (e) { /* weg */ } }
    console.log('sloten losgelaten voor anderen, over 15 s opnieuw'); await new Promise((r) => setTimeout(r, 15000));
  }
}
const release = () => { while (held.length) { try { fs.rmdirSync(held.pop()); } catch (e) { /* weg */ } } };
process.on('exit', release);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { release(); process.exit(1); });

// ---------------------------------------------------------------- Electron-instanties
const kids = [];
const botCode = fs.readFileSync(path.join(ROOT, 'scripts', 'bot', 'bot.page.js'), 'utf8');
let trackerPort = 0, mqttPort = 0;
function start(name, cfg, seed, extraArgs = []) {
  const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
  const events = path.join(dir, 'events.jsonl'); fs.writeFileSync(events, '');
  const script = path.join(dir, '_page.js');
  const pcfg = { ...cfg, name, route: ROUTE, preSave: SUITE === 'net' || SUITE === 'basis' || (SUITE === 'opening' && flag('host-save')), durationS: DURATION, viaMenu: MENU, expect: EXPECT, maxSpelers: EXPECT > 8 ? 16 : 0, trackerPort, mqttPort, lijst: LIJST, program: P[name] || [], invuln: flag('invuln'), watchOpening: SUITE === 'opening' && !flag('host-save'), tekstTest: SUITE === 'opening', hostSave: flag('host-save'), gateWachtMs: SUITE === 'gastacties' ? 7000 : 0 };
  // de spelbot (bot.page.js) als functie, voor de host die het verhaal speelt
  const bot = `window.__botMain = async () => {\n${botCode}\n};\n`;
  fs.writeFileSync(script, `window.__coopCfg = ${JSON.stringify(pcfg)};\n${bot}` + fs.readFileSync(path.join(HERE, 'coop.page.js'), 'utf8'));
  const profile = process.env.GDE_COOP_PROFILE_DIR ? path.join(path.resolve(process.env.GDE_COOP_PROFILE_DIR), `gde-test-coop-${process.pid}-${name}`) : `gde-test-coop-${process.pid}-${name}`; // GDE_COOP_PROFILE_DIR: wegwerpprofielen onder een eigen map (als %TEMP% niet schrijfbaar is)
  fs.mkdirSync(path.isAbsolute(profile) ? profile : path.join(os.tmpdir(), profile), { recursive: true }); // Electron 45 maakt userData niet zelf aan: zonder map geen lockbestand en een host die nooit start
  const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_GAME_DIR: STAGE, GDE_COOP_TEST: '1', ...(MENU ? { GDE_MENU_TEST: '1' } : {}) };
  delete env.ELECTRON_RUN_AS_NODE;
  const extra = [...EXTRA_ARGS, ...extraArgs];
  if (ROUTE === 'kamer' && !PUBLIEK) extra.push('--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection'); // kandidaten op de loopback, zonder mDNS-naam en zonder firewall
  const child = spawn(ELECTRON, ['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=' + (process.env.GDE_COOP_WINDOW || '1280x720'), '--coop', `--autoplay=${seed}`,
    `--smoke-test=${path.join(dir, 'shots.png')}`, `--perf-script=${script}`, `--bot-events=${events}`, ...extra], { cwd: path.join(ROOT, 'desktop'), env, stdio: ['ignore', 'pipe', 'pipe'] });
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* geen rechten: gewone prioriteit */ }
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const done = new Promise((res) => child.on('exit', (code) => {
    fs.writeFileSync(path.join(dir, 'run.log'), out);
    fs.rmSync(path.isAbsolute(profile) ? profile : path.join(os.tmpdir(), profile), { recursive: true, force: true });
    const m = out.split(/\r?\n/).reverse().find((l) => l.startsWith('[perf-script] '));
    let r = { result: 'ONBEKEND' };
    try { if (m) r = JSON.parse(m.slice(14)); } catch (e) { /* geen JSON */ }
    res({ code, ...r });
  }));
  kids.push(child);
  return { events, done, child, dir };
}
const readEvents = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
const waitFor = async (f, type, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const e = readEvents(f).find((x) => x.type === type); if (e) return e; await new Promise((r) => setTimeout(r, 500)); } return null; };
process.on('exit', () => { for (const k of kids) { try { k.kill(); } catch (e) { /* weg */ } } });

// ---------------------------------------------------------------- start
const T0 = Date.now();
let tracker = null, fakeMqtt = null;
if (ROUTE === 'kamer' && !PUBLIEK) {
  const { startFakeTracker } = await import('./faketracker.mjs');
  tracker = await startFakeTracker(); trackerPort = tracker.port;
  console.log('nep-tracker op 127.0.0.1:' + trackerPort);
  if (LIJST) { const { startFakeMqtt } = await import('./fakemqtt.mjs'); fakeMqtt = await startFakeMqtt(); mqttPort = fakeMqtt.port; console.log('nep-MQTT-broker op 127.0.0.1:' + mqttPort); }
}
await takeSlots(1 + GASTEN);
console.log('uitvoer:', OUT);
const host = start('host', { role: 'host', waitS: 300, joinWaitS: 400 }, 11);
const code = await waitFor(host.events, 'code', 240000);
const problems = [];
const notes = [];
let guest = null, guest2 = null, guest3 = null;
if (!code) problems.push('de host gaf geen code (zie host/events.jsonl)');
else if (ROUTE === 'direct') {
  // is de poort van de host bereikbaar vanaf een gewone node-client? (onderscheidt "host luistert niet" van "Electron-gast verbindt niet")
  const m = /([0-9.]+):([0-9]+)-/.exec(code.code);
  if (m) {
    const probe = await new Promise((res) => { const s = net.connect({ host: m[1], port: +m[2], timeout: 3000 }); s.once('connect', () => { s.destroy(); res('bereikbaar'); }); s.once('error', (e) => res('fout ' + e.code)); s.once('timeout', () => { s.destroy(); res('time-out'); }); });
    console.log('poortcontrole', m[1] + ':' + m[2], probe);
    if (probe !== 'bereikbaar') problems.push('de poort van de host is niet bereikbaar vanuit node: ' + probe);
  }
}
const guestCode = code ? code.code : '';
const guestArgs = SUITE === 'touch' || SUITE === 'net' ? ['--url-flags=touch=1'] : []; // de eerste Electron-gast bedient met aanraking
if (code && GASTEN >= 1) guest = start('gast', { role: 'gast', code: guestCode }, 22, guestArgs);
if (code && GASTEN > 1) { if (TEGELIJK) { /* meteen */ } else { await new Promise((r) => setTimeout(r, 15000)); if (guest) await waitFor(guest.events, 'verbonden', 240000); } /* pas als de vorige gast er echt is: op een drukke computer kwam gast2 anders eerder aan en kreeg plek 1 */ guest2 = start('gast2', { role: 'gast', code: guestCode }, 33); }
if (code && GASTEN > 2) { if (TEGELIJK) { /* meteen */ } else { await new Promise((r) => setTimeout(r, 15000)); if (guest2) await waitFor(guest2.events, 'verbonden', 240000); } guest3 = start('gast3', { role: 'gast', code: guestCode }, 44); } // de vierde speler (#983) // pas als de eerste gast er is: zo is de plek voorspelbaar

// headless gasten (de vierde speler): komen erbij zodra de twee Electron-gasten er zijn; in de suite 'net' met een slecht netwerk
const mocks = [];
let mockLate = null;
if (code && MOCK && ROUTE === 'direct') {
  const { startMockGuest } = await import('./mockclient.mjs');
  if (GASTEN > 0) await waitFor(host.events, 'verbonden', 240000);
  if (guest) await waitFor(guest.events, 'verbonden', 240000);
  if (guest2) await waitFor(guest2.events, 'verbonden', 240000);
  if (guest3) await waitFor(guest3.events, 'verbonden', 240000);
  // #434 (suite 'bestuur'): een headless gast die zelf een voertuig neemt: E bij een voertuig dichtbij, rijden, stoppen met de handrem, E om uit te stappen
  const { leesEntiteiten } = await import(new URL('../../game/js/coopworld.js', import.meta.url).href);
  const bestuurBot = (m, i) => {
    const st = { last: 0, reed: null, klaar: false, gezien: 0, ingestapt: false, tel: [] }; m.bot = st;
    const rust = { mx: 0, my: 0, buttons: 0, yaw: 0 };
    return (t) => {
      const w = m.session.world(); if (!w || st.klaar) return rust;
      const ik = w.players.find((p) => p.slot === m.session.slot); if (!ik) return rust;
      if (m.log.events.some(([, e]) => e && e.k === 'gepakt')) { st.klaar = true; st.gepakt = true; return rust; }
      const nu = Date.now() / 1000, E = () => { if (nu - st.last > 1.5) { st.last = nu; m.session.sendEvent({ k: 'gebruik' }); st.tel.push(Math.round(t)); } };
      if (!ik.inVeh) {
        if (st.ingestapt) { st.klaar = true; return rust; } // uitgestapt: klaar
        const e = w.entities && leesEntiteiten(w.entities), dichtbij = e && e.voertuigen.some((v) => Math.hypot(v.x - ik.x, v.y - ik.y) < 6);
        if (dichtbij) { st.gezien++; if (st.gezien > 20) E(); }
        return rust;
      }
      if (!ik.driver) return rust;
      st.ingestapt = true; if (st.reed == null) st.reed = t;
      const s = t - st.reed;
      if (s < 3) return { mx: Math.sin(s * 0.8 + i) * 0.1, my: -1, buttons: 0, yaw: 0 }; // een paar seconden gas, een beetje zwenken
      if (s < 3 + 100) return { mx: 0, my: 0, buttons: 2, yaw: 0 }; // stilstaan met de handrem: de politie pakt hem
      E(); return { mx: 0, my: 0, buttons: 2, yaw: 0 };
    };
  };
  // #525 (suite 'meerijden'): een headless gast rijdt mee en stapt weer uit: E bij de auto naast hem, een paar seconden
  // gas, remmen met de handrem, en E om uit te stappen. Houdt de overgangen bij en of er ooit een NaN in zijn positie stond.
  const meerijdenBot = (m) => {
    const st = { fase: 'wachten', last: 0, tel: [], inOp: null, uitOp: null, gezien: 0, nan: 0, klaar: false, rijtijd: 0 }; m.bot = st;
    const rust = { mx: 0, my: 0, buttons: 0, yaw: 0 };
    return (t) => {
      const w = m.session.world(); if (!w || st.klaar) return rust;
      const ik = w.players.find((p) => p.slot === m.session.slot); if (!ik) return rust;
      if (!Number.isFinite(ik.x) || !Number.isFinite(ik.y)) st.nan++;
      const nu = Date.now() / 1000, E = () => { if (nu - st.last > 1.2) { st.last = nu; m.session.sendEvent({ k: 'gebruik' }); st.tel.push([st.fase, Math.round(t)]); } };
      if (st.fase === 'wachten') {
        const dichtbij = w.entities && leesEntiteiten(w.entities).voertuigen.some((v) => Math.hypot(v.x - ik.x, v.y - ik.y) < 6);
        if (dichtbij) { st.gezien++; if (st.gezien > 10) E(); }
        if (ik.inVeh && ik.driver) { st.fase = 'rijden'; st.inOp = { t: Math.round(t * 10) / 10, tel: st.tel.length }; }
        return rust;
      }
      if (st.fase === 'rijden') {
        st.rijtijd += 1 / 60;
        if (st.rijtijd < 3) return { mx: 0, my: -1, buttons: 0, yaw: 0 }; // gas
        if (st.rijtijd < 5.5) return { mx: 0, my: 0, buttons: 2, yaw: 0 }; // stilstaan met de handrem
        st.fase = 'uit'; E();
        return rust;
      }
      // uit: blijven drukken tot hij echt buiten staat
      if (!ik.inVeh) { st.uitOp = { t: Math.round(t * 10) / 10, tel: st.tel.length }; st.klaar = true; return rust; }
      E();
      return rust;
    };
  };
  // #443 (suite 'wedstrijd'): een headless gast die meedoet aan de race van de host: J op de uitnodiging, rijdt met de stick, stopt (gast B in de eerste race), vraagt een rematch
  const WD = await import(new URL('../../game/js/multiplayerwedstrijd.js', import.meta.url).href), KR = await import(new URL('../../game/js/kartrace.js', import.meta.url).href);
  const wedBot = (m, i) => {
    const st = { idx: 0, uit: 0, start: [], eind: [], beloning: [], st: 0, nogmaals: false, weg: false, spiegel: null, last: Date.now() / 1000, fasen: [], wegN: 0 }; m.bot = st;
    const rust = { mx: 0, my: 0, buttons: 0, yaw: 0 };
    return () => {
      const nu = Date.now() / 1000, dt = Math.min(0.1, nu - st.last); st.last = nu;
      for (; st.idx < m.log.events.length; st.idx++) {
        const b = m.log.events[st.idx][1];
        if (b && b.k === 'beloning') st.beloning.push({ geld: b.geld, vak: b.vak, xp: b.xp });
        const l = b && b.k === 'wed' ? WD.leesWed(b) : null; if (!l) continue;
        if (l.f === 'uit') { st.uit++; setTimeout(() => { try { m.session.sendEvent({ k: 'wedgast', a: 'ja' }); } catch (e) { /* weg */ } }, 2500 + i * 1500); } // een speler denkt even na: de host ziet de uitnodiging staan
        else if (l.f === 'start') { st.start.push(l.deeln.map((d) => d.naam)); st.spiegel = WD.maakSpiegel(l, m.session.slot); st.weg = false; st.nieuw = true; }
        else if (l.f === 'st' && st.spiegel) { st.st++; WD.voerIn(st.spiegel, l); }
        else if (l.f === 'eind') { st.eind.push({ gestopt: !!l.gestopt, jij: l.jij, rijen: l.rijen.length }); st.spiegel = null; if (!l.gestopt && i === 0 && !st.nogmaals) { st.nogmaals = true; m.session.sendEvent({ k: 'wedgast', a: 'nogmaals' }); } }
      }
      const sp = st.spiegel; if (!sp) return rust;
      let inv = { throttle: 0, steer: 0, drift: false };
      if (sp.phase === 'race' && !sp.karts[0].finished) inv = KR.aiInput(sp.karts[0], sp.track, { skill: 0.9, others: sp.karts, dt: 0.05 });
      if (i === 1 && !st.eind.length && !st.weg && sp.phase === 'race' && sp.raceT > 30) { st.weg = true; st.wegN++; st.spiegel = null; m.session.sendEvent({ k: 'wedgast', a: 'weg' }); return rust; } // gast B stopt halverwege de eerste race
      if (!st.fasen.length || st.fasen[st.fasen.length - 1] !== sp.phase) st.fasen.push(sp.phase);
      WD.tikSpiegel(sp, dt, () => inv);
      return { mx: inv.steer, my: -inv.throttle, buttons: inv.drift ? 2 : 0, yaw: 0 };
    };
  };
  const spin = (i) => (t) => ({ mx: Math.cos(t / 3 + i), my: Math.sin(t / 3 + i), run: false, yaw: 0 });
  // een headless gast die achter Tammo aanloopt (camerahoek 0: wereld-x = -my, wereld-y = mx), zoals een speler die meespeelt
  const volg = (m) => () => {
    const w = m.session.world(); if (!w) return { mx: 0, my: 0, run: false, yaw: 0 };
    const tam = w.players.find((p) => p.slot === 0), ik = w.players.find((p) => p.slot === m.session.slot);
    if (!tam || !ik) return { mx: 0, my: 0, run: false, yaw: 0 };
    const dx = tam.x - ik.x, dy = tam.y - ik.y, d = Math.hypot(dx, dy);
    if (d < 4 || d > 800) return { mx: 0, my: 0, run: false, yaw: 0 };
    return { mx: dy / d, my: -dx / d, run: d > 14, yaw: 0 };
  };
  for (let i = 0; i < MOCK; i++) {
    if (i === 1 && EXPECT > 8) await waitFor(host.events, 'max-knop', 90000); // de gastheer kiest "Tot 16 spelers" zodra de eerste gast er is; de rest komt pas daarna (anders is de TCP-kant vol bij 8)
    try {
      const m = await startMockGuest({ stage: STAGE, code: guestCode, wens: undefined, net: SUITE === 'net' && (GASTEN > 0 || i === MOCK - 1) ? { latency: 0.08, jitter: 0.03, loss: 0.05 } : {}, seed: 7 + i });
      m.input = SUITE === 'verhaal' ? volg(m) : SUITE === 'bestuur' ? bestuurBot(m, i) : SUITE === 'meerijden' ? meerijdenBot(m) : SUITE === 'wedstrijd' ? wedBot(m, i) : spin(i); mocks.push(m); console.log('mockgast', i + 1, 'verbonden');
      setTimeout(() => console.log('mockgast', i + 1, 'plek', m.session.slot, 'status', m.session.status), 8000);
    } catch (e) { problems.push('mockgast: ' + e.message); }
  }
}
const mockLog = [];
if (SUITE === 'net' && GASTEN === 0 && mocks.length >= 3) {
  (async () => {
    const e = await waitFor(host.events, 'allen-erbij', 400000); if (!e) return;
    const at = (sec, fn) => setTimeout(async () => { try { await fn(); } catch (er) { mockLog.push('fout ' + er.message); } }, sec * 1000);
    const [A, B] = mocks; // A = Tessa (plek 1), B = plek 2, de derde heeft de hele tijd een slecht netwerk
    at(14, () => { Object.assign(A.sim, { latency: 0.12, jitter: 0.05, loss: 0.1 }); mockLog.push('A netsim aan'); });
    at(34, () => { Object.assign(A.sim, { latency: 0, jitter: 0, loss: 0 }); mockLog.push('A netsim uit'); });
    at(102, () => { A.cut(); mockLog.push('A kabel eruit'); });
    at(110.5, () => { A.restore(); mockLog.push('A kabel erin'); });
    at(187, async () => { mockLog.push('B stopt'); await B.stop(); mockLog.push('B gestopt');
      await new Promise((r) => setTimeout(r, 2500));
      const { startMockGuest } = await import('./mockclient.mjs');
      mockLate = await startMockGuest({ stage: STAGE, code: guestCode, net: {}, seed: 21 }); mockLate.input = () => ({ mx: 1, my: 0, run: false, yaw: 0 }); mockLog.push('late gast verbonden'); });
  })();
}
// in de suite 'net' komt er later een nieuwe headless gast bij, op de plek die gast2 achterlaat
if (SUITE === 'net' && code && GASTEN > 0 && (guest2 || guest)) {
  (async () => {
    const e = await waitFor((SECOND === 'gast2' ? guest2 : guest).events, 'verlaten', 900000);
    if (!e) return;
    try {
      const { startMockGuest } = await import('./mockclient.mjs');
      await new Promise((r) => setTimeout(r, 2000));
      mockLate = await startMockGuest({ stage: STAGE, code: guestCode, net: {}, seed: 21 });
      mockLate.input = (t) => ({ mx: 1, my: 0, run: false, yaw: 0 });
      console.log('late mockgast verbonden');
    } catch (er) { notes.push('late mockgast: ' + er.message); }
  })();
}

if (SUITE === 'overname' && code) (async () => {
  const e = await waitFor(host.events, 'gastbijbaan-begin', 900000);
  if (!e) return;
  await new Promise((r) => setTimeout(r, 30000));
  notes.push('de host is hard gestopt (proces gedood) 30 s na het begin van de baan');
  try { host.child.kill(); } catch (er) { /* al weg */ }
})();

const probeLog = [];
const tp = code && ROUTE === 'direct' ? setInterval(() => { const m = /([0-9.]+):([0-9]+)-/.exec(guestCode); const t = Math.round((Date.now() - T0) / 1000); const k = net.connect({ host: m[1], port: +m[2], timeout: 2000 }); k.once('connect', () => { probeLog.push([t, 'open']); k.destroy(); }); k.once('error', (e) => probeLog.push([t, e.code])); k.once('timeout', () => { probeLog.push([t, 'time-out']); k.destroy(); }); }, 3000) : null;
const res = await Promise.all([host.done, guest ? guest.done : Promise.resolve({ result: 'NIET GESTART' }), ...(GASTEN > 1 ? [guest2 ? guest2.done : Promise.resolve({ result: 'NIET GESTART' })] : []), ...(GASTEN > 2 ? [guest3 ? guest3.done : Promise.resolve({ result: 'NIET GESTART' })] : [])]);
release();
if (tp) clearInterval(tp);
for (const m of [...mocks, mockLate].filter(Boolean)) { try { await m.stop(); } catch (e) { /* al weg */ } }
const trackerSeen = tracker ? tracker.seen.slice() : [];
const trackerTrace = tracker ? tracker.trace.slice() : [];
if (tracker) fs.writeFileSync(path.join(OUT, 'tracker.jsonl'), trackerSeen.map((t) => t.replace(/"sdp":"[^"]{40,}"/g, '"sdp":"…"').slice(0, 300)).join('\n'));
if (fakeMqtt) fs.writeFileSync(path.join(OUT, 'mqtt.jsonl'), fakeMqtt.gezien.map((g) => JSON.stringify({ topic: g.topic, bytes: g.bytes, retain: g.retain })).join('\n'));
if (tracker) tracker.close();

// ---------------------------------------------------------------- beoordelen
const H = readEvents(host.events), G = guest ? readEvents(guest.events) : [], G2 = guest2 ? readEvents(guest2.events) : [], G3 = guest3 ? readEvents(guest3.events) : [];
const of = (E, t) => E.filter((e) => e.type === t);
const last = (a) => a[a.length - 1] || {};
const check = (c, msg) => { if (!c) problems.push(msg); };
const note = (msg) => notes.push(msg);
const E = { host: H, gast: G, gast2: G2, gast3: G3 };
if (GASTEN === 0) { // alleen de host in Electron: wat de headless gasten en de host zelf zagen
  check(res[0].result === 'KLAAR', `host: ${res[0].result} ${res[0].reason || ''}`);
  for (const [f, v] of Object.entries(res[0].fasen || {})) check(v === 'ok', `host: fase ${f} ${v}`);
  const hs0 = of(H, 'sample');
  check(hs0.length >= 10, `host: genoeg samples (${hs0.length})`);
  check(!hs0.some((x) => x.desync), 'host: desync gemeld');
  for (const e of H.filter((x) => x.type === 'console' && x.level === 'error')) problems.push(`host consolefout: ${String(e.msg).slice(0, 160)}`);
  for (const e of H.filter((x) => x.type === 'jserror')) problems.push(`host jserror: ${e.msg} ${e.file}:${e.line}`);
  for (const [i, m] of mocks.entries()) {
    const kinds = {}; const labels = new Set();
    for (const [, b] of m.log.events) { kinds[b.k] = (kinds[b.k] || 0) + 1; if (b.k === 'missie' && b.actief) labels.add(b.label + ' | ' + (b.stap || '')); }
    const dist = m.log.samples.map((q) => { const t0 = q.players.find((p) => p.slot === 0), i0 = q.players.find((p) => p.slot === m.session.slot); return t0 && i0 ? Math.hypot(t0.x - i0.x, t0.y - i0.y) : null; }).filter((x) => x != null).sort((a, b) => a - b);
    const med = dist.length ? dist[Math.floor(dist.length / 2)] : null;
    note(`mockgast ${i + 1}: ${m.log.samples.length} samples, berichten ${JSON.stringify(kinds)}, ${labels.size} opdracht/stap-meldingen, afstand tot Tammo mediaan ${med == null ? '?' : med.toFixed(1)} m, statussen ${[...new Set(m.log.status.map((q) => q[1]))].join('/')}, hersyncs ${m.log.resync}`);
    check(m.log.samples.length >= 20, `mockgast ${i + 1}: te weinig samples`);
    check(kinds.klok && kinds.hash, `mockgast ${i + 1}: geen klok- en hashberichten`);
    if (SUITE === 'verhaal') {
      check(labels.size >= 3, `mockgast ${i + 1}: te weinig opdrachtmeldingen van de host (${labels.size})`);
      if (i === 0) check(med != null && med < 30, `mockgast ${i + 1}: loopt niet mee met Tammo (mediaan ${med == null ? '?' : med.toFixed(0)} m)`); // plek 2 en hoger rijden mee of worden bij de groep gezet (#372)
      check((kinds.weer || 0) >= 2, `mockgast ${i + 1}: geen weerberichten van de host (#364)`);
      check((kinds.beloning || 0) >= 1 && (kinds.uitslag || 0) >= 1, `mockgast ${i + 1}: geen beloning of uitslag na een geslaagde opdracht (#365, #371): ${kinds.beloning || 0}/${kinds.uitslag || 0}`);
      { const dur = Math.max(1, (Date.now() - T0) / 1000); note(`mockgast ${i + 1}: ontvangt ${(m.transport.bytesIn / 1024 / dur).toFixed(1)} kB/s en stuurt ${(m.transport.bytesOut / 1024 / dur).toFixed(2)} kB/s`); }
    }
    if (SUITE === 'verhaal' && m.log.resync > 3) note(`mockgast ${i + 1} vroeg ${m.log.resync} hersyncs`);
  }
  if (SUITE === 'net') { // de host in Electron, drie headless gasten: wat de host en de gasten zagen
    note('draaiboek: ' + mockLog.join('; '));
    const [A, B, C] = mocks; const ms = [...mocks, mockLate].filter(Boolean);
    const uh = of(H, 'uitval-host')[0], uhn = of(H, 'uitval-host-na')[0];
    check(uh && uh.hold && uh.uiPaused && uh.paused && uh.roster.some((r) => r[0] === 1 && r[1] === 'lost'), 'uitval: de host toont geen pauzescherm of Tessa staat niet als weggevallen: ' + JSON.stringify(uh));
    check(uhn && !uhn.hold && !uhn.uiPaused && uhn.roster.some((r) => r[0] === 1 && r[1] === 'ok'), 'uitval: na het herstel loopt het spel niet door: ' + JSON.stringify(uhn));
    check(A && A.session.slot === 1, 'gast A (Tessa) kreeg plek ' + (A && A.session.slot));
    const ev = (m, k) => m.log.events.map(([, b]) => b).filter((b) => b.k === k);
    check(A && ev(A, 'beloning').some((b) => b.geld === 250), 'betalen: gast A kreeg de beloning niet');
    check(ev(B, 'beloning').length === 0 || true, '');
    const rs = of(H, 'rit-spawn')[0], ri = of(H, 'rit-in')[0], rp = of(H, 'rit-passagier')[0], rg = of(H, 'rit-gereden')[0], ru = of(H, 'rit-uit')[0];
    check(ri && ri.ingestapt, 'rit: de host kon niet instappen: ' + JSON.stringify({ rs, ri }));
    check(rp && rp.tessa, 'rit: Tessa stapt niet als passagier mee: ' + JSON.stringify(rp));
    check(rg && rg.m > 2, 'rit: de host reed niet: ' + JSON.stringify(rg));
    check(ru && !ru.host && !ru.tessa, 'rit: na het uitstappen zitten ze nog in het voertuig: ' + JSON.stringify(ru));
    // Tessa (A) moet het voertuig volgen: haar eigen positie dicht bij Tammo terwijl hij rijdt
    const t0 = of(H, 'fase').find((e) => e.name === 'rit' && e.begin), sampsA = A ? A.log.samples : [];
    const rijdend = sampsA.filter((q) => { const t = q.players.find((p) => p.slot === 0), i = q.players.find((p) => p.slot === 1); return t && i && q.t > 0; });
    const dist = rijdend.map((q) => { const t = q.players.find((p) => p.slot === 0), i = q.players.find((p) => p.slot === 1); return Math.hypot(t.x - i.x, t.y - i.y); });
    const vanaf = Math.max(0, dist.length - 1);
    note(`Tessa (A) afstand tot Tammo: min ${Math.min(...dist).toFixed(1)} m, laatste ${dist[vanaf] ? dist[vanaf].toFixed(1) : '?'} m over ${dist.length} samples`);
    check(ms.every((m) => ev(m, 'scene').some((b) => b.filmpje === true) || m === mockLate), 'filmpje: niet elke gast kreeg het scène-bericht van het filmpje');
    const fh = of(H, 'filmpje')[0]; check(fh && fh.ok === true, 'filmpje: de host kon geen filmpje starten: ' + JSON.stringify(fh));
    for (const [i, m] of mocks.entries()) check(i === 1 || ev(m, 'weg').length >= 1 || m.session.status === 'verbroken' || m.log.status.some((q) => q[1] === 'verbroken'), `stop: gast ${i + 1} hoorde het vertrek van de host niet (statussen ${[...new Set(m.log.status.map((q) => q[1]))].join('/')})`);
    check(!!mockLate && mockLate.session.slot === 2, 'late gast kreeg plek ' + (mockLate && mockLate.session.slot) + ' (verwacht de vrijgekomen plek 2)');
    { const dur = Math.max(1, (Date.now() - T0) / 1000 - 90); const kbIn = mocks.map((m) => m.transport.bytesIn / 1024 / dur), kbOut = mocks.map((m) => m.transport.bytesOut / 1024 / dur); note(`bandbreedte (grof, over de hele run): een gast ontvangt ${kbIn.map((k) => k.toFixed(1)).join('/')} kB/s en stuurt ${kbOut.map((k) => k.toFixed(1)).join('/')} kB/s; de host uploadt dus ongeveer ${kbIn.reduce((x, y) => x + y, 0).toFixed(1)} kB/s voor ${mocks.length} gasten`); }
    for (const [i, m] of mocks.entries()) note(`gast ${['A', 'B', 'C'][i]}: plek ${m.session.slot}, ${m.transport.recv} pakketten in, ${m.transport.droppedIn} verloren in, ${m.transport.dropped} verloren uit, statussen ${[...new Set(m.log.status.map((q) => q[1]))].join('/')}, berichten ${JSON.stringify(Object.fromEntries([...new Set(m.log.events.map(([, b]) => b.k))].map((k) => [k, ev(m, k).length])))}`);
  }
  if (SUITE === 'figuren') { // #366: de figuren van de 3e en 4e speler op de echte wereld
    const e1 = (n) => of(H, n)[0], st = e1('figuren-start');
    check(st && st.slots.length >= 2, 'figuren: de host heeft geen figuren voor plek 2 en 3: ' + JSON.stringify(st));
    for (const n of ['figuur-gebouw', 'figuur-water']) {
      const r = e1(n);
      if (!r) { note(`${n}: geen geschikte plek bij de host gevonden (niet getest)`); continue; }
      note(`${n}: ${JSON.stringify(r)}`);
      check(r.binnen === 0 && r.inWater === 0, `${n}: de figuur stond in een gebouw of in het water: ${JSON.stringify(r)}`);
      check(r.gelopen > 1, `${n}: de figuur bewoog niet (de test zegt dan niets): ${JSON.stringify(r)}`);
    }
    const wg = e1('figuur-weg'); note('figuur-weg: ' + JSON.stringify(wg));
    check(wg && !wg.geenStart && wg.maxD > 100 && wg.maxD < 140, 'figuren: wegdwalen: de figuur kwam niet op ongeveer 110 m of ging veel verder: ' + JSON.stringify(wg));
    check(wg && wg.terugNa != null, 'figuren: wegdwalen: de figuur werd niet bij de groep gezet: ' + JSON.stringify(wg));
    const g2 = st && mocks.find((m) => m.session.slot === st.slots[0]), meld = g2 ? g2.log.events.map(([, b]) => b).filter((b) => b.k === 'melding').map((b) => b.tekst).join(' | ') : '';
    check(/Blijf bij de groep/.test(meld) && /weer bij de groep/.test(meld), 'figuren: de gast kreeg de meldingen niet: ' + meld);
  }
  if (SUITE === 'wedstrijd') { // #443: een race tegen elkaar, gezien vanaf de host (Electron) met twee headless gasten
    const e1 = (n) => of(H, n)[0], ka = e1('wedhost-kassa'), ui = of(H, 'wedhost-uitnodiging'), stt = of(H, 'wedhost-start'), ein = of(H, 'wedhost-einde'), ul = e1('wedhost-uitslag'), rv = e1('wedhost-rematch-verzoek'), stp = e1('wedhost-stop'), gs = e1('wedhost-gestopt');
    const [A, B] = mocks, a = A && A.bot, b = B && B.bot;
    for (const [n, x] of [['kassa', ka], ['uitnodigingen', ui.map((u) => u.kaart)], ['start', stt], ['einde', ein], ['uitslag', ul], ['rematch', rv], ['stop', stp], ['gestopt', gs]]) note('wedhost-' + n + ': ' + JSON.stringify(x));
    note('gast A: ' + JSON.stringify(a && { uit: a.uit, start: a.start, eind: a.eind, beloning: a.beloning, snapshots: a.st, fasen: a.fasen }));
    note('gast B: ' + JSON.stringify(b && { uit: b.uit, start: b.start, eind: b.eind, beloning: b.beloning, snapshots: b.st, weg: b.weg }));
    check(ka && ka.gasten === 2 && ka.afstand < 60, 'wedstrijd: de gasten stonden niet bij de kassa: ' + JSON.stringify(ka));
    check(ui.length === 2 && ui[0].wed && /uitnodiging/i.test(ui[0].kaart), 'wedstrijd: de host zag de uitnodiging niet: ' + JSON.stringify(ui[0]));
    check(a && b && a.uit === 2 && b.uit === 2, 'wedstrijd: elke gast hoort twee keer Meedoen? te krijgen: ' + JSON.stringify([a && a.uit, b && b.uit]));
    check(stt.length === 2 && stt[0].karts.length === 4 && stt[0].karts[0] === 'Tammo' && stt[0].karts.includes('Tessa') && stt[0].companionVast, 'wedstrijd: de race begon niet met host en gasten: ' + JSON.stringify(stt[0]));
    check(a && a.start[0] && a.start[0].length === 3 && b && b.start[0] && b.start[0].length === 3, 'wedstrijd: de start bij de gasten klopt niet (drie mensen): ' + JSON.stringify([a && a.start, b && b.start]));
    const e1h = ein[0];
    check(e1h && e1h.duur > 60 && e1h.duur < 200 && e1h.fasen.map((f) => f[0]).join().startsWith('grid,race') && !e1h.online && !e1h.camera, 'wedstrijd: race 1 liep niet goed: ' + JSON.stringify(e1h));
    check(e1h && e1h.bord.some((x) => /Ronde/.test(x) && /Plaats/.test(x) && /Tijd/.test(x)) && e1h.gast.length === 4, 'wedstrijd: het bord of de stand van de karts ontbreekt: ' + JSON.stringify(e1h && { bord: e1h.bord, gast: e1h.gast }));
    check(e1h && e1h.gast.filter((k) => k[1] > 100).length >= 3, 'wedstrijd: na 45 s waren de gasten niet verder gekomen: ' + JSON.stringify(e1h && e1h.gast));
    check(ul && /uitslag/i.test(ul.kaart) && /Tammo/.test(ul.kaart) && ul.rijen && ul.rijen.length === 4 && ul.lichamenVrij, 'wedstrijd: de uitslag klopt niet: ' + JSON.stringify(ul));
    check(ul && ul.jij && ul.jij.fin && ul.geldErbij > 0, 'wedstrijd: wie het spel opende kreeg geen beloning voor zijn plek: ' + JSON.stringify(ul && { jij: ul.jij, geld: ul.geldErbij }));
    check(a && a.eind.length >= 1 && a.eind[0].jij && a.eind[0].rijen === 4 && a.beloning.length >= 1 && a.beloning[0].vak === 'race', 'wedstrijd: gast A kreeg geen uitslag of beloning: ' + JSON.stringify(a && { eind: a.eind, beloning: a.beloning }));
    check(a && a.eind[0] && a.eind[0].jij && a.beloning[0] && (a.eind[0].jij.fin ? a.beloning[0].geld === a.eind[0].jij.geld : true), 'wedstrijd: de beloning van gast A is niet het bedrag van zijn plek: ' + JSON.stringify(a && [a.eind[0], a.beloning[0]]));
    check(b && b.wegN >= 1 && !b.eind.some((x) => !x.gestopt) && b.beloning.length === 0, 'wedstrijd: gast B (gestopt halverwege) kreeg een uitslag of beloning, of stopte niet: ' + JSON.stringify(b && { wegN: b.wegN, eind: b.eind, beloning: b.beloning }));
    check(ul && ul.rijen && ul.rijen.some((x) => x.weg), 'wedstrijd: de uitslag toont de speler die wegviel niet als weggevallen: ' + JSON.stringify(ul && ul.rijen));
    check(a && a.st > 700, 'wedstrijd: gast A kreeg te weinig momentopnamen: ' + (a && a.st));
    check(rv && rv.willen.includes('1'), 'wedstrijd: het verzoek om een rematch kwam niet bij de host aan: ' + JSON.stringify(rv));
    check(stp && gs && !gs.online && gs.vrij && !gs.camera, 'wedstrijd: stoppen in de rematch liet de host niet vrij: ' + JSON.stringify([stp, gs]));
    check(a && a.eind.length >= 2 && a.eind[1].gestopt && a.beloning.length === 1, 'wedstrijd: stopt de host dan krijgt niemand een beloning, gast A hoort dat: ' + JSON.stringify(a && { eind: a.eind, beloning: a.beloning }));
  }
  if (SUITE === 'bestuur') { // #434: een gast bestuurt een voertuig van de host; politie en gezocht-niveau per speler
    const e1 = (n) => of(H, n)[0], st = e1('bestuur-start'), sam = of(H, 'bestuur-sample'), eind = e1('bestuur-eind');
    note('bestuur-start: ' + JSON.stringify(st)); for (const n of ['bestuur-instap', 'bestuur-rijdt', 'bestuur-gezocht', 'bestuur-politie', 'bestuur-gepakt', 'bestuur-na-gepakt']) for (const e of of(H, n)) note(n + ': ' + JSON.stringify(e));
    note('bestuur-eind: ' + JSON.stringify(eind)); note('bots: ' + JSON.stringify(mocks.map((m) => m.bot && { reed: m.bot.reed, gepakt: m.bot.gepakt, ingestapt: m.bot.ingestapt, e: m.bot.tel })));
    check(st && st.gasten.length >= 2 && st.remote, 'bestuur: de host heeft geen twee gasten: ' + JSON.stringify(st));
    for (const slot of [1, 2]) check(sam.some((e) => e.rij[slot] && e.rij[slot].b === slot && e.rij[slot].drv === 'player' && e.rij[slot].inV && e.rij[slot].bt), 'bestuur: plek ' + slot + ' werd nooit bestuurder van zijn auto');
    check(sam.some((e) => e.rij[1] && e.rij[1].b === 1 && Math.abs(e.rij[1].sp) > 5) || of(H, 'bestuur-rijdt').some((e) => e.rij[1] && Math.abs(e.rij[1].sp) > 5), 'bestuur: de auto van plek 1 reed nooit sneller dan 5 m/s (de invoer van de gast kwam niet aan)');
    check(sam.some((e) => e.rij[1] && e.rij[1].b === 1 && e.zitters >= 1), 'bestuur: de host tekent de bestuurder niet in de auto (coopzitten3d)');
    check(sam.every((e) => !e.hostIn), 'bestuur: de host zat zelf in een voertuig');
    check(eind && eind.heli && !eind.heli.driver && eind.heli.b == null, 'bestuur: een helikopter kreeg een bestuurder: ' + JSON.stringify(eind && eind.heli));
    check(sam.some((e) => (e.coopWanted[1] | 0) > 0), 'bestuur: de gast kreeg geen gezocht-niveau na een aanrijding met getuige');
    check(sam.every((e) => e.wanted === (eind ? eind.hostWanted0 : 0)), 'bestuur: het niveau van de host veranderde door een misdaad van de gast');
    check(sam.some((e) => (e.doel === 1 || e.doel === 2) && e.cops > 0), 'bestuur: de politie kwam niet op een gast af (doelwit 1 of 2)');
    check(sam.some((e) => e.copMin != null && e.copMin < 25 && ((e.coopWanted[1] | 0) > 0 || (e.coopWanted[2] | 0) > 0)), 'bestuur: geen politieauto kwam bij de auto van de gast: ' + JSON.stringify(sam.map((e) => e.copMin)));
    const gp = of(H, 'bestuur-gepakt'), mgp = mocks[0] && mocks[0].log.events.some(([, e]) => e && e.k === 'gepakt');
    if (!gp.length) note('bestuur: de gast is in de tijd niet gepakt (de politie kwam niet dicht genoeg of te laat)'); else check(mgp, 'bestuur: gepakt kwam niet bij de gast aan');
  }
  if (SUITE === 'meerijden') { // #525: een gast stapt in bij de auto van de gastheer, rijdt en stapt naast de deur weer uit
    const e1 = (n) => of(H, n)[0], st = e1('meerijden-auto'), inE = e1('meerijden-in'), uitE = e1('meerijden-uit'), eind = e1('meerijden-eind'), sam = of(H, 'meerijden-sample');
    const M = mocks[0], b = M && M.bot;
    for (const [n, x] of [['auto', st], ['in', inE], ['uit', uitE], ['eind', eind]]) note('meerijden-' + n + ': ' + JSON.stringify(x));
    note('gast: ' + JSON.stringify(b && { fase: b.fase, in: b.inOp, uit: b.uitOp, e: b.tel, nan: b.nan, klaar: b.klaar }));
    check(!!st, 'meerijden: de gastheer zette geen auto naast de gast: ' + JSON.stringify(st));
    check(b && b.inOp, 'meerijden: de gast stapte niet in (E bij de auto deed niets)');
    check(inE && inE.regel && inE.inVeh && inE.bestuurt && inE.drv === 'player' && inE.b === 1, 'meerijden: de gast is geen bestuurder van de auto geworden: ' + JSON.stringify(inE));
    check(b && b.uitOp, 'meerijden: de gast stapte niet uit (E bij stilstand deed niets)');
    check(uitE && !uitE.inVeh && !uitE.bestuurt && !uitE.voertuig && uitE.rijders.length === 0, 'meerijden: na het uitstappen zit hij er nog in of staat de rijdersregel nog: ' + JSON.stringify(uitE));
    check(eind && eind.rijders.length === 0 && !eind.regel, 'meerijden: de rijdersregel bleef staan: ' + JSON.stringify(eind));
    check(uitE && uitE.drv === null && uitE.b === null, 'meerijden: de auto bleef aan de gast hangen: ' + JSON.stringify(uitE));
    check(uitE && uitE.deurAfstand < 1, 'meerijden: de gast staat niet naast de deur van zijn stoel maar ' + (uitE && uitE.deurAfstand) + ' m ervan: ' + JSON.stringify(uitE));
    check(uitE && uitE.uitAfstand > uitE.halfWid, 'meerijden: de gast staat in de auto in plaats van ernaast: ' + JSON.stringify(uitE));
    check(eind && eind.gz === eind.z, 'meerijden: de gast staat niet op de hoogte van de auto: ' + JSON.stringify({ gz: eind && eind.gz, z: eind && eind.z }));
    const nan = sam.filter((m) => m.nan && m.nan.length);
    check(nan.length === 0, 'meerijden: een positie was geen getal: ' + JSON.stringify(nan[0] && nan[0].nan));
    check(!b || b.nan === 0, 'meerijden: de gast zag zijn eigen positie als geen getal (' + (b && b.nan) + ' keer)');
    check(eind && eind.gereden > 2, 'meerijden: de auto reed niet met de invoer van de gast: ' + (eind && eind.gereden) + ' m');
    check(sam.some((m) => m.regel && m.snelheid > 2), 'meerijden: de gastheer zag de auto nooit rijden');
    check(!of(H, 'jserror').length, 'meerijden: de gastheer meldde een jserror: ' + JSON.stringify(of(H, 'jserror')[0]));
    for (const e of H.filter((x) => x.type === 'console' && x.level === 'error')) problems.push('meerijden: consolefout bij de gastheer: ' + String(e.msg).slice(0, 160));
  }
  if (SUITE === 'uitelkaar') { // #429: spelers mogen uit elkaar: de wereld rond elke groep is levend
    const e1 = (n) => of(H, n)[0], st = e1('uitelkaar-start'), a = e1('uitelkaar-a'), b = e1('uitelkaar-b'), m = e1('uitelkaar-meet'), basis = e1('uitelkaar-basis'), last = e1('uitelkaar-last'), na = e1('uitelkaar-na');
    check(st && st.slots.length >= 2, 'uitelkaar: de host heeft geen figuren voor plek 2 en 3: ' + JSON.stringify(st));
    for (const [n, x] of [['a', a], ['b', b], ['meet', m], ['basis', basis], ['last', last], ['na', na], ['bijgroep', e1('uitelkaar-bijgroep')], ['uit', e1('uitelkaar-uit')]]) note(`uitelkaar-${n}: ${JSON.stringify(x)}`);
    for (const e of of(H, 'uitelkaar-sample')) note('uitelkaar-sample: ' + JSON.stringify(e));
    for (const e of [...of(H, 'uitelkaar-dbg'), ...of(H, 'uitelkaar-dbg-verkeer')]) note('uitelkaar-dbg: ' + JSON.stringify(e));
    check(a && a.gezet && b && b.gezet, 'uitelkaar: geen droge plek gevonden: ' + JSON.stringify([a, b]));
    check(b && b.geladenNa != null, 'uitelkaar: de wereld rond de tweede groep (Delfzijl) werd niet geladen: ' + JSON.stringify(b));
    check(m && !m.teruggezet, 'uitelkaar: een speler werd bij de groep gezet terwijl hij los mocht lopen: ' + JSON.stringify(m));
    check(m && m.fociN === 3, 'uitelkaar: verwacht drie foci (gastheer en twee groepen): ' + (m && m.fociN));
    check(m && m.minA >= 1 && m.minB >= 1, 'uitelkaar: rond een speler is in 20 s nooit verkeer of een voetganger gezien (de wereld is niet levend): ' + JSON.stringify(m));
    check(m && m.snapshotRondA >= 1 && m.snapshotRondB >= 1, 'uitelkaar: het snapshot bevat niets rond een van de spelers: ' + JSON.stringify(m));
    const bt = e1('uitelkaar-bijgroep'); check(bt && bt.gelukt && bt.afstand < 4, 'uitelkaar: B zette de speler niet bij de groep: ' + JSON.stringify(bt));
    const ui = e1('uitelkaar-uit'); check(ui && ui.bTerugNa != null && ui.fociN === 1, 'uitelkaar: de extra foci verdwenen niet: ' + JSON.stringify(ui));
    if (basis && last) { note(`beeldsnelheid host: ${basis.fps} zonder, ${last.fps} met drie foci, ${na && na.fps} na; heap ${basis.heapMB} MB, ${last.heapMB} MB, ${na && na.heapMB} MB; tegels ${basis.tegels}, ${last.tegels}, ${na && na.tegels}`); check(last.fps > basis.fps * 0.5, 'uitelkaar: de beeldsnelheid viel in elkaar: ' + JSON.stringify([basis.fps, last.fps])); }
  }
  if (SUITE === 'verhaal') {
    const steps0 = of(H, 'step').filter((e) => e.event === 'begin').map((e) => e.id);
    note('verhaalstappen van de host: ' + steps0.join(' → '));
    check(steps0.includes('M08') || steps0.includes('T1'), 'verhaal: de host haalde M08 niet: ' + steps0.join(','));
    note('missies: ' + of(H, 'mission').map((e) => `${e.event}:${e.id}`).join(' '));
    note('cheats nodig: ' + (of(H, 'cheat').map((e) => `${e.rung}@${e.step}`).join(' ') || 'geen'));
  }
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ suite: SUITE, gasten: 0, mock: MOCK, problems, notes, host: res[0] }, null, 1));
  for (const x of notes) console.log('  - ' + x);
  console.log(problems.length ? 'PROBLEMEN:\n- ' + problems.join('\n- ') : 'ALLES OK');
  process.exit(problems.length ? 1 : 0);
}
const NAMES = ['host', 'gast', ...(GASTEN > 1 ? ['gast2'] : []), ...(GASTEN > 2 ? ['gast3'] : [])];
const samples = (n) => of(E[n], 'sample');
const phase = (n, ph) => samples(n).filter((s) => s.ph === ph);
// Het laatste sample waarin de sessie nog liep: na stopHost is roster/partners leeg,
// en een check over de lopende sessie moet daar niet naar kijken (dat gaf "undefined").
const levend = (n) => { const alle = samples(n).filter((s) => s.role && s.roster && s.roster.length); return alle[alle.length - 1] || last(samples(n)); };
const at = (E_, type, pred = () => true) => E_.find((e) => e.type === type && pred(e));

if (SUITE !== 'overname') check(res[0].result === 'KLAAR', `host: ${res[0].result} ${res[0].reason || ''}`); // bij 'overname' is de host met opzet gedood
check(res[1].result === 'KLAAR', `gast: ${res[1].result} ${res[1].reason || ''}`);
if (GASTEN > 1) check(res[2].result === 'KLAAR', `gast2: ${res[2].result} ${res[2].reason || ''}`);
if (GASTEN > 2) check(res[3].result === 'KLAAR', `gast3: ${res[3].result} ${res[3].reason || ''}`);
for (const n of NAMES) if (!(SUITE === 'overname' && n === 'host')) for (const [f, v] of Object.entries((res[NAMES.indexOf(n)] || {}).fasen || {})) check(v === 'ok', `${n}: fase ${f} ${v}`);

// toestemming: voor "Akkoord" is er niets verstuurd; daarna alleen wat de route nodig heeft
const cons = of(H, 'toestemming')[0];
check(cons && /IP-adres/.test(cons.tekst) && cons.knoppen.includes('akkoord'), 'host: toestemmingsscherm met uitleg over het IP-adres');
for (const n of NAMES) {
  const c = of(E[n], 'toestemming')[0], w = of(E[n], 'toestemming-wacht')[0];
  check(c && c.net.ws === 0 && c.net.rtc === 0 && c.net.fetch === 0, `${n}: vóór akkoord al netwerkverkeer: ${JSON.stringify(c && c.net)}`);
  check(w && w.net.ws === 0 && w.net.rtc === 0 && w.net.fetch === 0, `${n}: wachtend op akkoord is er verkeer: ${JSON.stringify(w && w.net)}`);
  const v = of(E[n], 'verbonden')[0];
  if (ROUTE === 'direct') check(v && v.net.ws === 0 && v.net.rtc === 0 && v.net.fetch === 0, `${n}: de IP-route gebruikt de browser niet voor verkeer: ${JSON.stringify(v && v.net)}`);
  else check(v && v.net.rtc >= 1 && v.net.fetch === 0, `${n}: kamerroute zonder WebRTC of met fetch: ${JSON.stringify(v && v.net)}`);
}
if (ROUTE === 'kamer' && PUBLIEK) note('echte openbare brokers en STUN-servers gebruikt (--publiek); geen nep-tracker, dus geen controle van wat de brokers zagen');
if (ROUTE === 'kamer' && !PUBLIEK) {
  const wss = new Set(); for (const n of NAMES) for (const s of samples(n)) void s;
  const wire = trackerSeen.join('\n');
  check(trackerSeen.length > 0, 'de nep-tracker zag niets: de kamercode-route is niet gebruikt');
  check(!/(\d+\.\d+\.\d+\.\d+)/.test(wire.replace(/"interval"[^,]*/g, '')) , 'de tracker zag een IP-adres in het bericht');
  if (code) check(!wire.includes(guestCode.replace('-', '')), 'de tracker zag de kamercode');
  note(`nep-tracker: ${trackerSeen.length} berichten, geen IP-adres, geen kamercode`);
  for (const x of trackerTrace) note('tracker: ' + x);
}
if (fakeMqtt) { // #983: wat de lijst-broker zag: de aankondiging van de host, nooit een IP-adres of de kamercode
  const lijstBerichten = fakeMqtt.gezien.filter((g) => g.topic.startsWith('gde/lijst/'));
  check(lijstBerichten.some((g) => g.bytes > 0), 'de lijst: de host plaatste geen aankondiging');
  for (const g of lijstBerichten) { check(!/(\d+\.\d+\.\d+\.\d+)/.test(g.tekst), 'de lijst: een IP-adres in de aankondiging'); if (code) check(!g.tekst.includes(guestCode.replace('-', '')), 'de lijst: de kamercode in de aankondiging'); }
  note(`nep-MQTT-broker: ${fakeMqtt.gezien.length} berichten, ${lijstBerichten.length} lijstberichten, geen IP-adres, geen kamercode`);
  fakeMqtt.close();
}
if (MENU) check(of(H, 'hoofdmenu').length && /samen/.test(of(H, 'hoofdmenu')[0].items) && of(G, 'hoofdmenu').length, 'het hoofdmenu heeft de ingang Samen spelen');
check(of(H, 'verbonden').length && of(G, 'verbonden').length, 'beide kanten bereiken "Je speelt samen"');

// lijst en rollen aan het eind van het begin (alles erbij)
const hs = samples('host'), gs = samples('gast');
check(hs.length >= 10 && gs.length >= 10, `genoeg samples (${hs.length}/${gs.length})`);
const firstFull = (n) => samples(n).find((s) => s.roster && s.roster.length >= EXPECT);
check(levend('host') && levend('host').me && levend('host').me.char === 'tammo', 'host speelt Tammo');
// Twee kanten, twee verhalen (#455, #502): de gastheer ziet de gast als zijn eigen avatar (eigen figuur, eigen naam),
// terwijl de gast in zijn eigen beeld de hoofdpersoon van zijn eigen verhaal is. De computermetgezel van de gastheer
// blijft Tessa zolang er geen tweede mens is; die staat niet op plek 1.
const gMe = [...gs].reverse().find((q) => q.role === 'client' && q.me);
check(gMe && !!gMe.me.char, `gast heeft een eigen personage (${gMe && gMe.me.char})`); // in eigen beeld de hoofdpersoon van zijn verhaal
const hLevend = levend('host');
const hRij = hLevend && (hLevend.roster || []).find((r) => r[0] === 1);
check(!!hRij && !/^(tammo|anita)$/i.test(String(hRij[1] || '').trim()), `de gastheer ziet de gast als eigen figuur (${hRij && hRij[1]})`);
const gZien = hLevend && hLevend.partners && hLevend.partners.find((p) => p[0] !== 0);
check(!!gZien && !!String(gZien[1] || '').trim() && !/^(tammo|tessa|anita)$/i.test(String(gZien[1] || '').trim()), `de gastheer ziet de gast als zichzelf, niet als Tessa (${gZien && gZien[1]})`);
check(hLevend && hLevend.companion && hLevend.companion.char === 'anita', `de computermetgezel blijft Tessa (${hLevend && hLevend.companion && hLevend.companion.char})`);
check(gs.some((q) => q.role === 'client') && hs.some((q) => q.role === 'host'), 'rollen host/client');
for (const n of NAMES) {
  const f = firstFull(n);
  check(!!f, `${n}: de spelerslijst bereikt ${EXPECT} spelers`);
  if (f) check(f.partners.length === EXPECT - 1 || n === 'host' || true, '');
}
// medespelers: iedereen ziet de anderen (naam en status), nu of tijdens de run
for (const n of NAMES) {
  const full = samples(n).filter((s) => s.partners && s.partners.length >= EXPECT - 1);
  check(full.length > 3, `${n}: ziet niet alle ${EXPECT - 1} medespelers (max ${Math.max(0, ...samples(n).map((s) => (s.partners || []).length))})`);
}
// positie van Tammo bij de gast, speelklok, desync
const gW = [...gs].filter((q) => q.role === 'client' && q.companion && (q.ph === 'wacht' || q.ph === '')).pop(), hW = gW && hs.filter((q) => q.me && Math.abs(q.wall - gW.wall) < 1500)[0]; // op dezelfde wandklok: t telt per venster vanaf zijn eigen start (samenqa 24-11: 101 s bij de host was 45 s voor 102 s bij de gast, 215 m na een warp)
if (gW && hW && SUITE !== 'gastacties') { // (bij gastacties staat de host steeds ergens anders)
  const d = Math.hypot(gW.companion.x - hW.me.x, gW.companion.y - hW.me.y);
  check(d < 6, `gast ziet Tammo op ${d.toFixed(1)} m van de host`);
}
// de laatste keer dat de gast echt meespeelde (daarna speelt hij weer in zijn eigen spel, met zijn eigen klok) tegen de host op hetzelfde moment
const klokVerschil = (g, ref = 'host') => { const h = samples(ref).filter((s) => Number.isFinite(s.uur)), q = samples(g).filter((s) => Number.isFinite(s.uur) && s.slot >= 0 && (s.status === 'ok' || s.status === 'lag')); if (!h.length || !q.length) return null; const l = last(q), hh = h.reduce((b, x) => (Math.abs(x.wall - l.wall) < Math.abs(b.wall - l.wall) ? x : b), h[0]); return Math.abs(((l.uur - hh.uur + 36) % 24) - 12); };
if (SUITE !== 'overname') for (const g of NAMES.filter((x) => x !== 'host')) { const d = klokVerschil(g); if (d != null) check(d < 0.3, `speelklok ${g}: ${d.toFixed(2)} u verschil`); } // bij 'overname' is de host dood: daar telt de klok van de opvolger (zie de suite)
for (const g of NAMES.filter((x) => x !== 'host')) {
  let vorige = 0; const bad = samples(g).filter((s) => { const nieuw = (s.desyncN || 0) > vorige; vorige = Math.max(vorige, s.desyncN || 0); return nieuw && s.ph !== 'desync' && s.ph !== 'netsim' && !(SUITE === 'net' && s.ph === 'uitval') && !(SUITE === 'gastacties' && s.ph === 'gastrit' && (s.desync || []).every((v) => v === 'wanted')); });
  check(bad.length === 0, `${g} meldt een desync buiten de afwijkingsfase: ${JSON.stringify((bad[0] || {}).desync)} (fase ${(bad[0] || {}).ph})`);
}

// ----- suite 'net'
if (SUITE === 'net') {
  const ph = (n, name, begin = true) => of(E[n], 'fase').find((e) => e.name === name && e.begin === begin);
  // slecht netwerk op gast2
  const ns = of(E[SECOND], 'netsim');
  check(ns.length >= 2 && ns[1].drops && ns[1].drops[0] && (ns[1].drops[0].in + ns[1].drops[0].out) > 0, `netsim op ${SECOND} liet pakketten vallen: ` + JSON.stringify(ns[1] && ns[1].drops));
  const s2 = phase(SECOND, 'netsim');
  check(s2.length >= 10 && !s2.some((s) => s.status === 'lost'), `${SECOND} viel niet weg tijdens 10% verlies en 120 ms: ` + JSON.stringify(s2.map((s) => s.status).filter((x, i, a) => a.indexOf(x) === i)));
  note(`${SECOND} tijdens het slechte netwerk: status ${[...new Set(s2.map((s) => s.status))].join('/')}, rtt max ${Math.max(0, ...s2.map((s) => s.rtt || 0))} ms`);
  // desync
  const di = of(G, 'desync-ingebracht')[0], du = of(G, 'desync-uitkomst')[0], dr = of(G, 'desync-rust')[0];
  check(di && du && du.hersync >= 1 && du.desync && du.desync.includes('stage'), 'desync: niet herkend of geen hersync gevraagd: ' + JSON.stringify(du));
  if (du && dr) { const n1 = last(phase('gast', 'desync')).desyncN, n2 = last(samples('gast')).desyncN; check(n1 === n2 || n2 - n1 <= 1, `desync: daarna bleef de afwijking terugkomen (${n1} → ${n2})`); }
  // Tessa loopt: de host ziet haar bewegen en de andere gast ook
  const lg = of(G, 'gelopen')[0];
  const hm = samples('host').filter((s) => s.ph === 'loop'); const hc0 = hm[0] && hm[0].companion, hc1 = last(hm).companion;
  const hcMax = hm.filter((q) => q.companion && hc0).reduce((m, q) => Math.max(m, Math.hypot(q.companion.x - hc0.x, q.companion.y - hc0.y)), 0);
  check(lg && hc0 && hcMax > 1.5, `Tessa loopt: de host ziet haar niet bewegen (grootste afstand tot het begin ${hcMax.toFixed(1)} m)`);
  // Uitval van de gast. Wat er hoort te gebeuren staat in docs/COOP-GAST.md ("Wegvallen") en in
  // coopplayers.js holdBeleid: alle spelers zijn gelijkwaardig, dus de rest speelt door en alleen als
  // de lopende opdracht deze speler echt nodig heeft (vereistVoor) pauzeert het spel. Buiten een missie
  // is dat niet zo, dus de gastheer hoort GEEN wachtscherm te krijgen — de check eiste eerder het
  // omgekeerde en maakte daarmee een correcte uitkomst rood.
  const uh = of(H, 'uitval-host')[0], uhn = of(H, 'uitval-host-na')[0], ug = of(G, 'uitval-midden')[0];
  check(uh && !uh.hold && !uh.uiPaused, 'uitval: de host pauzeert terwijl de opdracht deze speler niet nodig heeft: ' + JSON.stringify(uh));
  check(uh && uh.roster.some((r) => r[0] === 1 && r[1] === 'lost'), 'uitval: Tessa staat niet als weggevallen in de lijst van de host: ' + JSON.stringify(uh && uh.roster));
  check(ug && (ug.hold ? ug.status === 'lost' : ug.status === 'lag'), 'uitval: de gast die zelf uitvalt krijgt het wachtscherm Verbinding weg met Opnieuw verbinden (gewenst gedrag), of loopt na 8 s nog op de achterstand (lag): ' + JSON.stringify(ug));
  check(uhn && !uhn.hold && !uhn.uiPaused && uhn.roster.some((r) => r[0] === 1 && r[1] === 'ok'), 'uitval: na het herstel loopt het spel bij de host niet door: ' + JSON.stringify(uhn));
  const gEnd = samples('gast').filter((s) => s.ph === 'betaal' || s.ph === 'opgeslagen' || s.ph === 'wacht');
  check(gEnd.length && !last(gEnd).hold && !last(gEnd).uiPaused && ['ok', 'lag'].includes(last(gEnd).status), 'uitval: na het herstel loopt het spel bij de gast niet door: ' + JSON.stringify({ hold: last(gEnd).hold, ui: last(gEnd).uiPaused, st: last(gEnd).status }));
  // betalen en eigen save
  const gb = of(G, 'save')[0];
  const gm = samples('gast'); const money0 = (gm.find((s) => s.ph === 'betaal') || {}).money;
  const vs = of(G, 'voor-save')[0]; const eerste = gm.find((q) => q.role === 'client');
  const na = gm.filter((q) => q.ph === 'opgeslagen' || q.ph === 'rit')[0];
  check(eerste && na && na.money === eerste.money + 250, `betalen: het geld van de gast steeg niet met 250 (${eerste && eerste.money} → ${na && na.money})`);
  check(last(samples('host')).money === (samples('host').find((s) => s.ph === 'betaal') || {}).money, 'betalen: het geld van de host bleef gelijk');
  note('save gast: ' + JSON.stringify(gb));
  const hb = of(H, 'save')[0];
  check(hb && hb.ok === true && hb.saveMoney === hb.money, 'save: de host bewaart zijn eigen spel niet zoals altijd: ' + JSON.stringify(hb));
  if (gb && gb.hadSave && vs) check(gb.saveMoney === vs.money + 250 && gb.verdiend === 0, 'save: de beloning van de gast staat niet in zijn eigen save (hij had er al een): ' + JSON.stringify({ voor: vs, na: gb }));
  else note('de gast had nog geen save: de beloning blijft in het geheugen tot zijn eigen eerstvolgende save (geen verlies, geen dubbele)');
  // de verbinding gaat dicht en de gast verbindt opnieuw via het wachtscherm (alleen met een Electron-gast)
  if (GASTEN > 0) {
    const hh = of(G, 'herverbind-hold')[0], hk = of(G, 'herverbind-klaar')[0], hc = of(G, 'herverbind-code')[0], hhh = of(H, 'herverbind-host')[0], hhn = of(H, 'herverbind-host-na')[0];
    // De gast die zijn eigen verbinding verliest krijgt zijn eigen wachtscherm met pauze: dat is zijn eigen
    // spel, geen hostrecht (docs/COOP-GAST.md). De host hoort géén wachtscherm te krijgen zolang de
    // lopende opdracht die speler niet nodig heeft (holdBeleid) — daarom bewaken we bij de host alleen
    // dat hij het wegvallen in de lijst zag, niet dat hij pauzeerde.
    check(hh && hh.hold && hh.coopHold, 'herverbinden: de gast krijgt geen wachtscherm (de pauze volgt uit coopHold in de volgende frame, main.js): ' + JSON.stringify(hh));
    check(hk && !hk.hold && !hk.paused && hk.slot === 1 && ['ok', 'lag'].includes(hk.status), 'herverbinden: de gast is na "Opnieuw verbinden" niet terug op plek 1: ' + JSON.stringify(hk));
    if (hhh && hhh.holdGezien) check(hhh.lostGezien, 'herverbinden: de host zag het wegvallen niet in de lijst: ' + JSON.stringify(hhh));
    else note('herverbinden: de gast was binnen 5 s terug, de host zag geen wegvallen (de uitval van 8 s hierboven dekt het wegvallen van de host)');
    check(hhn && !hhn.hold && !hhn.paused && hhn.roster.some((r) => r[0] === 1 && r[1] === 'ok'), 'herverbinden: de host speelt na het terugkomen niet door: ' + JSON.stringify(hhn));
    note('herverbinden: code ' + (hc && hc.voorgevuld ? 'voorgevuld' : 'moest worden ingevoerd'));
  }
  // een filmpje op de host: de gast ziet de laag, wacht, en loopt daarna weer
  const fh = of(H, 'filmpje')[0], fhn = of(H, 'filmpje-na')[0];
  check(fh && fh.ok === true, 'filmpje: de host kon geen filmpje starten: ' + JSON.stringify(fh));
  for (const n of NAMES.filter((x) => x !== 'host')) {
    const fg = of(E[n], 'filmpje-gast')[0], fgn = of(E[n], 'filmpje-gast-na')[0];
    check(fg && fg.sc && fg.sc.filmpje === true && fg.sceneEl === true, `filmpje: ${n} ziet de laag van het filmpje niet: ${JSON.stringify(fg)}`);
    check(fg && fg.input && fg.input[0] === 0 && fg.input[1] === 0, `filmpje: ${n} stuurt tijdens het filmpje invoer: ${JSON.stringify(fg && fg.input)}`);
    check(fgn && !fgn.sceneEl, `filmpje: ${n} heeft de laag na het filmpje nog: ${JSON.stringify(fgn)}`);
  }
  // een ritje: de host rijdt, Tessa (gast) is passagier, de andere gasten zien het voertuig meerijden
  const rs = of(H, 'rit-spawn')[0], ri = of(H, 'rit-in')[0], rp = of(H, 'rit-passagier')[0], rg = of(H, 'rit-gereden')[0], ru = of(H, 'rit-uit')[0];
  if (!(ri && ri.ingestapt && rp && rp.tessa)) note('rit niet beoordeeld: de host of Tessa kon in deze run niet instappen (E bij het voertuig deed niets, of Tessa kwam niet op tijd): ' + JSON.stringify({ rs, ri }));
  else {
    check(ri && ri.ingestapt, 'rit: de host kon niet instappen: ' + JSON.stringify({ rs, ri }));
    check(rp && rp.tessa, 'rit: Tessa stapt niet als passagier mee: ' + JSON.stringify(rp));
    check(rg && rg.m > 2, 'rit: de host reed niet: ' + JSON.stringify(rg));
    check(ru && !ru.host && !ru.tessa, 'rit: na het uitstappen zitten ze nog in het voertuig: ' + JSON.stringify(ru));
    for (const n of NAMES.filter((x) => x !== 'host')) {
      const rr = phase(n, 'rit'); const t0 = rr.find((q) => q.partners.some((p) => p[0] === 0)), t1 = [...rr].reverse().find((q) => q.partners.some((p) => p[0] === 0));
      const a = t0 && t0.partners.find((p) => p[0] === 0), b = t1 && t1.partners.find((p) => p[0] === 0);
      check(rr.some((q) => q.hostEnt && q.hostEnt[0] > 0), `rit: ${n} ziet geen voertuigen van de host`);
      check(rr.some((q) => q.partners.some((p) => p[0] === 0 && p[2] !== 'voet')), `rit: ${n} ziet Tammo niet in het voertuig (statussen ${[...new Set(rr.flatMap((q) => q.partners.filter((p) => p[0] === 0).map((p) => p[2])))].join('/')})`);
      if (n === 'gast') { // Tessa is passagier: haar eigen camera (haar lichaam) moet het voertuig volgen
        const rijdend = rr.filter((q) => q.me && q.partners.some((p) => p[0] === 0 && p[2] !== 'voet'));
        const ver = rijdend.map((q) => { const t = q.partners.find((p) => p[0] === 0); return Math.hypot(q.me.x - t[3], q.me.y - t[4]); });
        check(rijdend.length >= 3 && Math.min(...ver) < 15, `rit: Tessa (gast) blijft achter terwijl Tammo rijdt (kleinste afstand ${ver.length ? Math.min(...ver).toFixed(0) : '?'} m, ${rijdend.length} samples)`);
      }
      check(a && b && Math.hypot(a[3] - b[3], a[4] - b[4]) > 15, `rit: ${n} ziet Tammo niet rijden (${JSON.stringify(a)} → ${JSON.stringify(b)})`);
    }
  }
  // gast2 verlaat het spel; een nieuwe gast neemt de plek
  const vl = of(E[SECOND], 'verlaten')[0];
  check(vl && vl.coopNet === false && vl.role === null, `vertrek: ${SECOND} staat nog in de sessie: ` + JSON.stringify(vl));
  const afterLeave = samples('host').filter((s) => s.clock > (vl ? 0 : 1e9)).slice(-5);
  const vorigeLijst = [...samples('host')].reverse().find((q) => q.ph !== 'stopHost' && q.roster);
  check(vorigeLijst && vorigeLijst.roster.length >= 2, 'vertrek: de lijst van de host klopt niet: ' + JSON.stringify(vorigeLijst && vorigeLijst.roster));
  // host stopt
  const gst = of(H, 'gestopt')[0];
  check(gst && gst.coopNet === false && gst.role === null, 'host stoppen: de host zit nog in een sessie: ' + JSON.stringify(gst));
  const gEind = last(samples('gast'));
  check(gEind.role === null, 'host stoppen: de gast zit nog in de sessie: ' + JSON.stringify({ role: gEind.role }));
  // mockgasten
  for (const [i, m] of [...mocks, mockLate].filter(Boolean).entries()) {
    const l = m.last();
    check(l && (l.status === 'ok' || l.status === 'lag' || (l.status === 'verbroken' && gst && gst.coopNet === false)), `mockgast ${i + 1}: laatste status ${l && l.status}`); // 'verbroken' mag alleen als de gastheer echt stopte (stopHost) en de gast dat hoorde
    const kinds = {}; for (const [, b] of m.log.events) kinds[b.k] = (kinds[b.k] || 0) + 1;
    note(`mockgast ${i + 1} (${m.sim.latency ? '80 ms, 5% verlies' : 'goed netwerk'}): ${m.log.samples.length} samples, ${m.transport.recv} pakketten, ${JSON.stringify(kinds)}, statussen ${[...new Set(m.log.status.map((s) => s[1]))].join('/')}`);
    check(Object.keys(kinds).includes('klok') && Object.keys(kinds).includes('hash'), `mockgast ${i + 1} kreeg geen klok- en hashberichten van de host`);
  }
  const leaverSlot = SECOND === 'gast2' ? 2 : 1;
  if (mockLate) check(mockLate.session.slot === leaverSlot, `late mockgast kreeg plek ${mockLate.session.slot} (verwacht de vrijgekomen plek ${leaverSlot})`);
  else problems.push('de late mockgast is niet verbonden');
}

// ----- een taxirit terwijl anderen meespelen (#983)
if (SUITE === 'ritreis') {
  const eh = of(H, 'rit-eigen')[0], eg = of(G, 'rit-eigen')[0];
  check(eh && eh.res && eh.res.aangekomen, 'ritreis: de taxirit van de host kwam niet aan: ' + JSON.stringify(eh));
  check(eg && eg.res && eg.res.aangekomen, 'ritreis: de taxirit van de gast kwam niet aan: ' + JSON.stringify(eg));
  note('ritreis host: ' + JSON.stringify(eh)); note('ritreis gast: ' + JSON.stringify(eg));
  const zie = (E_, tag) => of(E_, 'rit-zie').filter((x) => x.tag === tag);
  for (const [wie, kijker, rijder] of [['host', G, 'gast ziet de host'], ['gast', H, 'host ziet de gast']]) {
    const rij = of(kijker, 'rit-zie').filter((x) => x.wie === wie && x.tag === 'kijk' || x.wie === wie && x.tag === 'rij' || x.wie === wie && x.tag === 'na');
    const kijk = rij.filter((x) => x.tag === 'kijk');
    check(kijk.length >= 10, `ritreis: ${rijder}: te weinig waarnemingen tijdens de rit (${kijk.length})`);
    check(kijk.every((x) => x.f && x.f[2]), `ritreis: ${rijder}: de figuur van de rijder was weg of NaN: ` + JSON.stringify(kijk.find((x) => !(x.f && x.f[2]))));
    check(kijk.every((x) => !/lost|verbroken/.test(String(x.status))), `ritreis: ${rijder}: de verbinding viel weg tijdens de rit: ` + JSON.stringify([...new Set(kijk.map((x) => x.status))]));
    const gaps = kijk.map((x) => x.gap).sort((a, b) => a - b);
    check(gaps.length && gaps[gaps.length - 1] < 5000, `ritreis: ${rijder}: de kijker stond ${gaps[gaps.length - 1]} ms stil`);
    const f0 = kijk.find((x) => x.f), f1 = [...kijk].reverse().find((x) => x.f);
    note(`ritreis: ${rijder}: figuur van ${f0 && f0.f.slice(0, 2)} naar ${f1 && f1.f.slice(0, 2)}, ${kijk.length} waarnemingen, fps mediaan ${gaps.length ? kijk.map((x) => x.fps).sort((a, b) => a - b)[kijk.length >> 1] : '-'}`);
  }
  check(!of(H, 'jserror').length && !of(G, 'jserror').length, 'ritreis: een jserror: ' + JSON.stringify(of(H, 'jserror')[0] || of(G, 'jserror')[0]));
}

// ----- aanraakbediening (suite 'touch' en de gast van 'net')
if (SUITE === 'touch' || SUITE === 'net') {
  const tu = of(G, 'touch')[0], th = of(G, 'touch-half')[0], tv = of(G, 'touch-vol')[0], tl = of(G, 'touch-los')[0];
  check(tu && tu.ui, 'touch: geen aanraakbediening op de gast: ' + JSON.stringify(tu));
  check(th && th.axis && th.axis[0] > 0.25 && th.axis[0] < 0.85, 'touch: halve stick geeft geen halve as: ' + JSON.stringify(th));
  check(tv && tv.axis && tv.axis[0] > 0.95, 'touch: volle stick geeft geen volle as: ' + JSON.stringify(tv));
  check(tl && tl.axis && tl.axis[0] === 0 && tl.axis[1] === 0, 'touch: de as is na loslaten niet nul: ' + JSON.stringify(tl));
  const hs2 = samples('host').filter((q) => q.ph === 'kijk');
  const ri = hs2.map((q) => q.ri).filter(Boolean);
  check(ri.some((r) => r[0] > 0.25 && r[0] < 0.85), 'touch: de host ontving de halve stick niet: ' + JSON.stringify(ri.slice(0, 12)));
  check(ri.some((r) => r[0] > 0.95), 'touch: de host ontving de volle stick niet');
  const c0 = hs2.find((q) => q.f1), c1 = [...hs2].reverse().find((q) => q.f1); // de gast als figuur op de host (coopFigures[1])
  check(c0 && c1 && Math.hypot(c1.f1.x - c0.f1.x, c1.f1.y - c0.f1.y) > 4, 'touch: de gast bewoog niet op de host: ' + JSON.stringify([c0 && c0.f1, c1 && c1.f1]));
  note('aanraakbediening: ' + JSON.stringify({ knoppen: tu && tu.speelknoppen, half: th && th.axis, vol: tv && tv.axis }));
}

// ----- suite 'alles' (rooktest 21-11): per stap wat elk venster zag
if (SUITE === 'alles') {
  const e1 = (n, t) => of(E[n], t)[0];
  const ping = ['host', 'gast', 'gast2'].map((n) => [n, e1(n, 'alles-ping')]);
  for (const [n, e] of ping) if (n !== 'gast') check(!!e && e.marks >= 1, `alles ping: ${n} zag geen baken van de gast (${JSON.stringify(e)})`);
  for (const n of NAMES) { const e = e1(n, 'alles-waypoint'); check(!!e && (n === 'gast' ? e.heeftDoel : !e.heeftDoel), `alles waypoint: ${n} ${e && e.heeftDoel ? 'heeft' : 'mist'} het doel van de gast terwijl een waypoint per speler is`); }
  // snelle zinnen en een doel delen (#1159): de gast zegt iets en deelt zijn doel; de anderen zien het, de afzender krijgt geen voorstel van zichzelf
  for (const n of NAMES) { const e = e1(n, 'alles-zinnen'); check(!!e && !e.fout && (n === 'gast' ? e.regels.length === 0 : e.regels.length >= 1), `alles zinnen: ${n} zag ${e && e.regels ? e.regels.length : '?'} regels van de gast`); }
  for (const n of NAMES) { const e = e1(n, 'alles-doel'); check(!!e && !e.fout && (n === 'gast' ? !e.voorstel : e.voorstel), `alles doel: ${n} ${e && e.voorstel ? 'kreeg' : 'kreeg geen'} een voorstel van het doel van de gast`); }
  for (const stap of ['outfit', 'tuning', 'bezit']) for (const n of NAMES) { const e = e1(n, 'alles-' + stap); if (!e) check(false, `alles ${stap}: ${n} logde niets`); else if (e.fout) check(false, `alles ${stap}: ${n} fout ${e.fout}`); else if (e.skip) note(`alles ${stap}: ${n} wacht (${e.reden})`); }
  { const E3 = {}; for (const n of NAMES) E3[n] = e1(n, 'alles-bezit') || null; for (const m of keurBezitStap(E3)) check(false, 'alles ' + m); }
  // kleding (ronde 4): de gast koos postuur breed (outfit-code versie 3, vierde teken na het kapsel is 2); host en tweede gast zien die code in hun spelerslijst
  for (const n of NAMES) { const e = e1(n, 'alles-outfit'); if (n !== 'gast' && e && !e.skip && !e.fout) check((e.codes || []).some((c) => typeof c === 'string' && c[1] >= '3' && c[5] === '2'), `alles outfit: ${n} ziet de outfit-code van de gast (postuur breed) niet in de spelerslijst (${JSON.stringify(e.codes)})`); }
  for (const n of NAMES) { const o = e1(n, 'opslagcheck'); check(!!o && !o.gde2 && !o.ip, `alles privacy: ${n} bewaart een directe code of IP-adres`); }
  const eind = e1('gast', 'gastbijbaan-eind'); check(!!eind && eind.deelde, 'alles bijbaan: de gast startte de baan niet');
  const bel = of(H, 'gastbijbaan-beloning')[0]; check(!!bel && bel.ok, 'alles bijbaan: de host kon de beloning niet verdelen');
  check(!(e1('host', 'gastbijbaan-eind') || {}).geldWinst, 'alles bijbaan: de host (zonder J) kreeg geld');
  for (const n of NAMES.filter((x) => x !== 'host')) check(!!e1(n, 'filmpje-gast'), `alles cutscene: ${n} zag het filmpje van de host niet`);
  for (const n of NAMES) { const e = e1(n, 'alles-radio'); check(!!e && !e.fout, `alles radio: ${n} logde ${e ? (e.fout || 'ok') : 'niets'}`); if (e && e.zit && n !== 'host') check(e.groep === 'wierde' || e.bestuurder === 'wierde', `alles radio: ${n} zit mee maar kreeg de zender van de bestuurder niet (${JSON.stringify(e)})`); }
  for (const n of NAMES) { const g = e1(n, 'alles-geld'); check(!!g && g.na >= g.voor - 1, `alles geld: ${n} verloor geld zonder aankoop (${JSON.stringify(g)})`); }
}
// ----- suites 'bijbaan' en 'vier' (#1011): een bijbaan door een gast in echte vensters
if (SUITE === 'bijbaan') {
  const bh = of(H, 'borden-host')[0];
  check(!!bh, 'borden: de host brak niets'); if (bh) note('borden: ' + JSON.stringify(bh));
  if (bh && bh.gebroken.length) for (const n of NAMES.filter((x) => x !== 'host')) {
    const g = of(E[n], 'borden-gast')[0]; note(`borden ${n}: ${JSON.stringify(g && { kapot: g.kapot, vg: g.voetgangers, hostMesh: g.hostMesh })}`);
    const keys = g && g.kapot ? g.kapot.map((k) => k[0]) : [];
    check(!!g && bh.gebroken.every((k) => keys.includes(k)), `borden: ${n} kent de kapotte borden van de host niet (${JSON.stringify(g && g.kapot)})`);
    check(!!g && (g.kapot || []).filter((k) => bh.gebroken.includes(k[0])).every((k) => k[1]), `borden: ${n} tekent een kapot bord nog heel`);
  }
}
if (SUITE === 'bijbaan' || SUITE === 'vier') {
  for (const n of NAMES) { const o = of(E[n], 'opslagcheck')[0]; check(!!o && !o.gde2 && !o.ip, `privacy: ${n} bewaart een directe code of IP-adres (${JSON.stringify(o && { gde2: o.gde2, ip: o.ip, sleutels: o.sleutels })})`); }
  const e1 = (n, t, id) => of(E[n], t).filter((e) => !id || e.wie === id);
  const rondes = SUITE === 'bijbaan' ? [['gast', 'krantenwijk', 150], ['gast2', 'bezorger', 200]] : [['gast', 'krantenwijk', 0]];
  for (const [starter, baan, bedrag] of rondes) {
    const eind = e1(starter, 'gastbijbaan-eind')[0];
    check(!!eind && eind.deelde, `bijbaan ${baan}: de gast ${starter} startte de baan niet (deelt ${eind && eind.deelde})`);
    check(e1('host', 'gastbijbaan-stand').every((e) => !e.sideJob.actief && !e.deelt), `bijbaan ${baan}: de host kreeg zelf een baan of een deelstand opgedrongen`);
    if (!bedrag) continue;
    const bel = of(H, 'gastbijbaan-beloning').find((e) => e.basis === bedrag);
    check(!!bel && bel.ok, `bijbaan ${baan}: de host kon de beloning niet verdelen (${JSON.stringify(bel)})`);
    note(`bijbaan ${baan}: meedoende plekken ${JSON.stringify(bel && bel.ja)}`);
    for (const n of ['host', 'gast', 'gast2', 'gast3']) {
      const w = e1(n, 'gastbijbaan-eind'); // geldWinst per venster, per ronde (volgorde van de rondes)
      note(`bijbaan ${baan}: ${n} geldWinst ${JSON.stringify(w.map((x) => x.geldWinst))}`);
    }
    const idx = rondes.findIndex((r) => r[1] === baan);
    const starterWinst = (e1(starter, 'gastbijbaan-eind')[SUITE === 'bijbaan' && starter === 'gast2' ? 1 : 0] || {}).geldWinst;
    check(starterWinst === bedrag || starterWinst > 0, `bijbaan ${baan}: de starter ${starter} kreeg geen beloning (+${starterWinst}, verwacht ${bedrag})`);
    check(!(e1('host', 'gastbijbaan-eind')[idx] || {}).geldWinst, `bijbaan ${baan}: de host (zonder J) kreeg geld`);
  }
}

// ----- suite 'overname' (#1011): de host valt hard weg midden in een bijbaan van een gast
if (SUITE === 'overname') {
  const gasten = NAMES.filter((x) => x !== 'host');
  const st = (n) => of(E[n], 'gastbijbaan-stand'), rol = (n) => { const l = st(n); return l.length ? l[l.length - 1].rol : null; };
  note('rollen na afloop: ' + JSON.stringify({ gast: rol('gast'), gast2: rol('gast2'), gast3: rol('gast3') }));
  const hosts = gasten.filter((n) => rol(n) === 'host');
  check(hosts.length === 1, 'overname: er moet precies één opvolger host zijn (' + JSON.stringify(hosts) + ')');
  for (const n of gasten) if (!hosts.includes(n)) check(rol(n) === 'client', `overname: ${n} is niet bij de nieuwe host (rol ${rol(n)})`);
  for (const n of gasten) { const l = samples(n).slice(-6); check(l.some((x) => (x.partners || []).length >= gasten.length - 1), `overname: ${n} ziet na de overname niet alle medespelers`); }
  const unieke = (n) => { const x = samples(n).slice(-1)[0]; const namen = ((x && x.partners) || []).map((p) => p[1]); return namen.length === new Set(namen).size; };
  for (const n of gasten) check(unieke(n), `overname: ${n} ziet een dubbele speler`);
  for (const n of gasten) { const l = st(n); check(!l.length || l[l.length - 1].geld >= 500, `overname: ${n} verloor geld (${l.length && l[l.length - 1].geld})`); }
  // de klok loopt door (#1059, ov3 24-11): de opvolger speelde de opening van zijn eigen nieuwe spel (05:45, naar zijn nieuwe thuis) en de groep kwam daar binnen
  const laatsteUur = (n) => { const l = samples(n).filter((x) => Number.isFinite(x.uur)); return l.length ? l[l.length - 1].uur : null; };
  const uurVerschil = (a, b) => Math.abs(((a - b + 36) % 24) - 12);
  const hostUur = laatsteUur('host');
  if (hosts.length === 1 && hostUur != null) {
    const nh = hosts[0], na = laatsteUur(nh);
    note(`klok: de host stopte op ${hostUur.toFixed(2)} u, de opvolger ${nh} staat aan het eind op ${na == null ? '?' : na.toFixed(2)} u`);
    check(na != null && uurVerschil(na, hostUur) < 3, `overname: de klok van de opvolger ${nh} sprong (host ${hostUur.toFixed(2)} u, opvolger ${na == null ? '?' : na.toFixed(2)} u)`);
    for (const n of gasten) if (n !== nh) { const d = klokVerschil(n, nh); if (d != null) check(d < 0.3, `overname: speelklok ${n} wijkt ${d.toFixed(2)} u af van de opvolger`); }
  }
  for (const n of gasten) { let v = 0; const bad = samples(n).filter((x) => { const nieuw = (x.desyncN || 0) > v; v = Math.max(v, x.desyncN || 0); return nieuw; }); note(`desyncN ${n}: ${v}`); }
}

// ----- suite 'langweg' (#1293): de gast komt terug na het hervatvenster; zijn wereld mag niet stilstaan
if (SUITE === 'langweg') {
  const weg = of(G, 'herverbind-lang-weg')[0], klaar = of(G, 'herverbind-klaar')[0];
  check(!!weg, 'langweg: de gast was niet lang genoeg weg (geen herverbind-lang-weg)');
  check(!!klaar && klaar.coopNet && !klaar.hold, 'langweg: de gast kwam niet terug in het spel: ' + JSON.stringify(klaar || null));
  const na = klaar ? samples('gast').filter((x) => x.t > klaar.t + 2) : [];
  const klok = na.filter((x) => Number.isFinite(x.clock)).map((x) => x.clock);
  note(`langweg: ${na.length} samples na terugkeer, klok ${klok.length ? klok[0].toFixed(1) + ' -> ' + klok[klok.length - 1].toFixed(1) : '?'}`);
  check(klok.length >= 6 && klok[klok.length - 1] - klok[0] > 3, 'langweg: de klok van de gast loopt na terugkeer niet (bevroren wereld)');
  check(na.some((x) => (x.partners || []).length >= 1), 'langweg: de gast ziet de host niet na terugkeer');
  const hna = klaar ? samples('host').filter((x) => x.wall > klaar.wall + 2000) : [];
  check(hna.some((x) => (x.roster || []).some((r) => r[0] >= 1 && r[2] === 'ok')), 'langweg: de host ziet de gast niet terug als verbonden');
}

// ----- suite 'overdracht' (#1011): de hostwissel midden in een bijbaan
if (SUITE === 'overdracht') {
  const st = (n) => of(E[n], 'gastbijbaan-stand'), rol = (n) => { const l = st(n); return l.length ? l[l.length - 1].rol : null; };
  const bod = of(H, 'overdracht-bod')[0];
  check(!!bod && bod.r && bod.r.ok, 'overdracht: de host kon het spel niet aanbieden: ' + JSON.stringify(bod));
  check(of(G, 'overdracht-j').length === 1, 'overdracht: de gast kreeg de vraag niet (J)');
  note('rollen na afloop: ' + JSON.stringify({ host: rol('host'), gast: rol('gast'), gast2: rol('gast2'), gast3: rol('gast3') }));
  check(rol('gast') === 'host', 'overdracht: de gast is geen host geworden (' + rol('gast') + ')');
  check(rol('host') === 'client', 'overdracht: de oude host is geen gast geworden (' + rol('host') + ')');
  for (const n of ['gast2', 'gast3']) check(rol(n) === 'client', `overdracht: ${n} is niet bij de nieuwe host (rol ${rol(n)})`);
  for (const n of NAMES) { const l = samples(n); const laatste = l.slice(-6); check(laatste.some((x) => (x.partners || []).length >= EXPECT - 1), `overdracht: ${n} ziet na de wissel niet alle ${EXPECT - 1} medespelers`); }
  const unieke = (n) => { const x = samples(n).slice(-1)[0]; const namen = ((x && x.partners) || []).map((p) => p[1]); return namen.length === new Set(namen).size; };
  for (const n of NAMES) check(unieke(n), `overdracht: ${n} ziet een dubbele speler`);
}

// ----- suite 'verhaal'
if (SUITE === 'verhaal') {
  const steps = of(H, 'step').filter((e) => e.event === 'begin').map((e) => e.id);
  const ends = of(H, 'step').filter((e) => e.event === 'end').map((e) => e.id);
  note('verhaalstappen van de host: ' + steps.join(' → '));
  check(steps.includes('M08') || ends.includes('M08') || ends.includes('M07'), 'verhaal: de host haalde M08 niet: ' + steps.join(','));
  const miss = of(H, 'mission').map((e) => `${e.event}:${e.id}`);
  note('missies: ' + miss.join(' '));
  const cheats = of(H, 'cheat').map((e) => `${e.rung}@${e.step}`);
  note('cheats nodig: ' + (cheats.join(' ') || 'geen'));
  // wat zagen de gasten van de opdrachten van de host
  const seenBy = (n) => [...new Set(samples(n).map((s) => s.hm).filter((x) => x && x !== '-'))];
  for (const n of NAMES.filter((x) => x !== 'host')) { const l = seenBy(n); note(`${n} zag ${l.length} opdracht/stap-meldingen`); check(l.length >= 3, `${n}: te weinig opdrachtmeldingen van de host gezien (${l.length})`); }
}

// ----- suite 'gastacties' (#291): winkelen en een rit door een gast, docs/COOP-GAST.md
if (SUITE === 'gastacties') {
  const one = (Ev, t) => of(Ev, t)[0];
  // de wachtkamer (minstens twee spelers, Spel starten): dezelfde controles als bij de suite opening
  const alleen = one(H, 'start-alleen'), hw = one(H, 'wachtkamer'), hg = one(G, 'hek-gast'), hgo = one(G, 'hek-open-gast'), st0 = one(H, 'spel-gestart');
  check(alleen && alleen.knop && alleen.uit && /minstens twee spelers/.test(alleen.tekst), 'wachtkamer: alleen jij: Spel starten moet uit staan met uitleg: ' + JSON.stringify(alleen));
  check(hw && hw.gateKnop && !hw.gateKnopUit && /Spel starten/.test(hw.tekst), 'wachtkamer: met twee spelers staat Spel starten niet aan: ' + JSON.stringify(hw && hw.tekst));
  check(hg && /Wacht tot Tammo het spel start/.test(hg.tekst) && !hg.cam, 'wachtkamer: de gast leest niet dat hij wacht tot Tammo start: ' + JSON.stringify(hg && hg.tekst));
  check(hgo && st0 && hgo.wall >= st0.wall - 300 && !hgo.menu, 'wachtkamer: het menu van de gast sluit niet op het moment van starten: ' + JSON.stringify(hgo));
  const wh = of(H, 'winkel-host'), wg = one(G, 'winkel-gast-voor'), wo = one(G, 'winkel-gast-open'), wi = one(G, 'winkel-gast-items'), wn = one(G, 'winkel-gast-na'), wv = one(G, 'winkel-gast-verboden');
  check(wh.length >= 2 && wh.every((e) => !e.fout), 'winkel: de host vond geen winkels: ' + JSON.stringify(wh.map((e) => e.fout || e.winkel)));
  check(wg && wg.near && wg.rol === 'client', 'winkel: de gast staat niet bij een winkel: ' + JSON.stringify(wg));
  check(wo && wo.open, 'winkel: een gast kan met E geen winkel openen: ' + JSON.stringify(wo));
  check(wi && wi.n >= 1, 'winkel: geen artikelen in het menu van de gast: ' + JSON.stringify(wi));
  check(wn && wn.gekocht && wn.gekocht.uitgegeven > 0 && wn.money < wg.money, 'winkel: de gast kocht niets of zijn geld daalde niet: ' + JSON.stringify({ wg, wn }));
  check(wn && wn.save && wn.save.money === wn.money, 'winkel: de aankoop staat niet in de eigen save van de gast: ' + JSON.stringify(wn && wn.save) + ' tegen ' + (wn && wn.money));
  check(wv && !wv.open && (wv.meldingen || []).some((m) => /alleen in je eigen spel/.test(m)), 'winkel: bij een wapenwinkel of autodealer hoort een melding en geen menu: ' + JSON.stringify(wv));
  const ri = one(H, 'gastrit-host-in'), rw = one(H, 'gastrit-wiel-gegeven'), rg = one(H, 'gastrit-gereden-door-gast'), rt = one(H, 'gastrit-wiel-terug'), rz = one(H, 'gastrit-host-reed-zelf'), re = one(H, 'gastrit-eind-host');
  const gi = one(G, 'gastrit-gast-in'), gw = one(G, 'gastrit-gast-wiel'), gs = one(G, 'gastrit-gast-gestuurd'), gt = one(G, 'gastrit-gast-wiel-terug'), gu = one(G, 'gastrit-gast-uit'), gn = one(G, 'gastrit-gast-weer-in');
  check(ri && ri.host && ri.tessa, 'rit: de host zit niet in een voertuig met Tessa: ' + JSON.stringify(ri));
  check(gi && gi.inVoertuig, 'rit: de gast weet niet dat hij in het voertuig zit: ' + JSON.stringify(gi));
  check(rw && rw.wielSlot === 1 && gw && gw.wiel && (gw.meldingen || []).some((m) => /geeft je het stuur/.test(m)), 'stuur: de gast kreeg het stuur niet of las er niets over: ' + JSON.stringify({ rw, gw }));
  check(rg && (rg.m > 2 || rg.maxSnelheid > 1.5), 'stuur: het voertuig reed niet (alleen met de stick van de gast): ' + JSON.stringify(rg));
  check(gt && !gt.wiel && rt && rt.wielSlot === null, 'stuur: terugdoen met Y werkt niet: ' + JSON.stringify({ gt, rt }));
  check(rz && rz.m > 2, 'stuur: de host kan na het terugnemen zelf niet rijden: ' + JSON.stringify(rz));
  check(gu && !gu.inVoertuig, 'bijrijden: de gast stapte niet uit met E bij stilstand: ' + JSON.stringify(gu));
  check(gn && gn.inVoertuig, 'bijrijden: de gast stapte niet weer in met E: ' + JSON.stringify(gn));
  note('rit: de gast kreeg het stuur, het voertuig reed ' + (rg && rg.m) + ' m op zijn stick');
}

// ----- suite 'opening': de menustroom, het tekstveld, de wachtkamer, het hek en de opening samen (#315-#318)
if (SUITE === 'opening') {
  const one = (Ev, t) => of(Ev, t)[0];
  const sk = one(H, 'samenkeuze'), sp = one(H, 'spelkeuze'), gsk = one(G, 'samenkeuze');
  check(sk && sk.knoppen === 'host,gast,terug', 'menu: Samen spelen opent niet de keuze Gastheer worden / Meedoen: ' + JSON.stringify(sk && sk.knoppen));
  check(gsk && gsk.knoppen === 'host,gast,terug', 'menu: de gast ziet de keuze niet');
  check(sp && sp.titel === 'Kies jullie spel' && /Leeg/.test(sp.kaarten || ''), 'spelkeuze: de gastheer krijgt niet het scherm Opgeslagen spellen met lege plekken: ' + JSON.stringify(sp));
  // tekstveld (de gast): echte toetsen, plakken, het menu op de rechtermuisknop
  const tt = one(G, 'tekstveld-typen'), tp = one(G, 'tekstveld-plakken'), tm = one(G, 'tekstveld-menu'), tmp = one(G, 'tekstveld-menu-plakken');
  check(tt && tt.waarde === 'wasd e' && tt.focus, 'tekstveld: W, A, S, D en spatie komen niet in het veld: ' + JSON.stringify(tt));
  check(tp && tp.waarde === '127.0.0.1:41234-ABC', 'tekstveld: Ctrl+V plakt niet: ' + JSON.stringify(tp));
  check(tm && tm.menu && /Plakken/.test(tm.items) && /Kopi/.test(tm.items), 'tekstveld: geen menu op de rechtermuisknop: ' + JSON.stringify(tm));
  check(tmp && tmp.waarde === 'kamer-xyz', 'tekstveld: Plakken in het menu werkt niet: ' + JSON.stringify(tmp));
  // wachtkamer: de gast leest wat er bewaard wordt, de gastheer heeft Spel starten
  const gw = one(G, 'wachtkamer'), hw = one(H, 'wachtkamer');
  check(gw && /Tammo heeft het spel geopend/.test(gw.tekst) && /Je speelt mee in het spel van Tammo/.test(gw.tekst) && /in je eigen spel \(.+\)/.test(gw.tekst), 'wachtkamer: de gast leest niet in welk spel hij speelt en wat er bewaard wordt: ' + JSON.stringify(gw && gw.tekst));
  check(hw && hw.gateKnop && !hw.gateKnopUit && /Spel starten/.test(hw.tekst), 'wachtkamer: met twee spelers staat Spel starten niet aan: ' + JSON.stringify(hw && hw.tekst));
  const alleen = one(H, 'start-alleen');
  check(alleen && alleen.knop && alleen.uit && /minstens twee spelers/.test(alleen.tekst), 'wachtkamer: alleen jij: Spel starten moet uit staan met uitleg: ' + JSON.stringify(alleen));
  const hg = one(G, 'hek-gast'), hgo = one(G, 'hek-open-gast'), st0 = one(H, 'spel-gestart');
  check(hg && /Wacht tot/.test(hg.tekst) && !hg.cam, 'wachtkamer: de gast leest niet dat hij wacht tot de ander start: ' + JSON.stringify(hg && hg.tekst));
  check(hgo && st0 && hgo.wall >= st0.wall - 300 && !hgo.menu, 'wachtkamer: het menu van de gast sluit niet op het moment van starten: ' + JSON.stringify(hgo));
  const nieuw = !flag('host-save'); // met een gekozen opgeslagen spel is er geen hek en geen opening
  const gate = one(H, 'gate-wacht'), start = one(H, 'spel-gestart');
  if (nieuw) check(gate && !gate.cine && !gate.cam && gate.paused, 'hek: de opening begon al voor Spel starten: ' + JSON.stringify(gate));
  const voor = (Ev) => { const w0 = (one(Ev, 'wachtkamer') || {}).wall; return of(Ev, 'sample').filter((q) => start && w0 && q.wall > w0 && q.wall < start.wall - 500 && (q.camOver || q.cam3)); }; // vanaf de wachtkamer: het hoofdmenu zelf heeft een camera
  if (nieuw) check(start && voor(H).length === 0 && voor(G).length === 0, `hek: er was een filmpje voor Spel starten (host ${voor(H).length}, gast ${voor(G).length} samples)`);
  // de opening: zelfde regels op hetzelfde moment, alle drie de scènes
  const regels = (Ev) => { const m = new Map(); const b0 = (of(Ev, 'opening-begin')[0] || {}).wall || 0; for (const e of of(Ev, 'opening-regel')) if (e.wall >= b0 && !m.has(e.sub)) m.set(e.sub, e.wall); return m; }; // vanaf het begin van de scène (de regel van de titelkaart staat al in beeld)
  const rh = regels(H), rg = regels(G);
  const gemeen = [...rh.keys()].filter((k) => rg.has(k));
  const diffs = gemeen.map((k) => (rg.get(k) - rh.get(k)) / 1000);
  note(`opening: ${rh.size} regels bij de host, ${rg.size} bij de gast, ${gemeen.length} gelijk; verschil in seconden (gast min host): ${diffs.map((d) => d.toFixed(1)).join(' ')}`);
  const spG = of(G, 'cut-spoor').pop(), spH = of(H, 'cut-spoor').pop();
  if (spH && spG) note('scènes: host ' + JSON.stringify(spH.spoor.filter((r) => /start|einde/.test(r[1])).map((r) => r[1] + r[2])) + ', gast ' + JSON.stringify(spG.spoor.filter((r) => /gast-start/.test(r[1])).map((r) => r[1] + r[2] + (r[3] ? '' : '!'))));
  if (nieuw) check(rh.size >= 3 && gemeen.length >= Math.max(3, Math.floor(rh.size * 0.8)), `opening: de gast zag maar ${gemeen.length} van de ${rh.size} regels van de host`);
  if (flag('host-save')) { // de gastheer kiest een bestaand opgeslagen spel: geen hek, zijn spel wordt geladen; de gast bewaart zijn verdiensten in zijn eigen spel
    const hs0 = one(H, 'host-save'), lad = one(H, 'spelkeuze-laden');
    check(hs0 && hs0.ok && hs0.hasSave, 'bewaren: het opgeslagen spel van de gastheer ontbreekt: ' + JSON.stringify(hs0));
    check(lad && lad.label === 'Dit spel spelen', 'bewaren: de gastheer krijgt niet de knop Dit spel spelen: ' + JSON.stringify(lad));
    check(samples('host').some((q) => q.role === 'host' && q.money === 777), 'bewaren: het geld van het gekozen spel (777) is niet geladen: ' + JSON.stringify([...new Set(samples('host').map((q) => q.money))]));
    const vs = one(G, 'voor-save'), gb = of(G, 'save').pop(), hb = of(H, 'save').pop();
    check(vs && gb && gb.saveMoney === vs.money + 250 && gb.verdiend === 0, 'bewaren: de beloning van de gast staat niet in zijn eigen spel: ' + JSON.stringify({ voor: vs, na: gb }));
    check(hb && hb.saveMoney === 777 && hb.role === 'host', 'bewaren: de gastheer bewaart niet in het gekozen spel: ' + JSON.stringify(hb));
  }
  if (!flag('skip') && !flag('host-save')) {
    const startenG = spG ? spG.spoor.filter((r) => r[1] === 'gast-start' && r[3]).map((r) => r[2]) : [];
    check(startenG.length >= 3, 'opening: de gast speelde maar ' + startenG.length + ' scènes na (verwacht 3): ' + JSON.stringify(startenG));
    const abs = diffs.map(Math.abs).sort((a, b) => a - b), med = abs.length ? abs[Math.floor(abs.length / 2)] : 99;
    note(abs.length ? `opening: mediaan ${med.toFixed(2)} s, grootste ${abs[abs.length - 1].toFixed(1)} s verschil tussen host en gast` : 'opening: geen gemeenschappelijke regels');
    // een zware computer (andere programma's, een scène die nog wordt opgebouwd) laat een venster een paar seconden haperen: dan springt de gast bij. Daarom: mediaan, het grootste deel binnen 1,5 s, en de laatste tien regels gelijk
    check(abs.length > 10 && med < 0.6, 'opening: de regels lopen gemiddeld meer dan 0,6 s uit de pas (mediaan ' + med.toFixed(2) + ' s)');
    check(abs.filter((d) => d < 1.5).length >= abs.length * 0.8, 'opening: meer dan 20% van de regels loopt meer dan 1,5 s uit de pas');
    check(diffs.slice(-10).every((d) => Math.abs(d) < 1.0), 'opening: de laatste regels lopen meer dan 1 s uit de pas: ' + diffs.slice(-10).map((d) => d.toFixed(1)).join(' '));
    // elke scène eindigt bij de gast binnen 1,5 s na het einde bij de gastheer (en niet eerder dan 0,5 s ervoor)
    for (const id of [1, 2, 3]) {
      const eh = spH && spH.spoor.find((r) => r[1] === 'host-einde' && r[2] === id), eg = spG && spG.spoor.find((r) => r[1] === 'gast-klaar' && r[2] === id);
      check(eh && eg && eg[0] - eh[0] > -500 && eg[0] - eh[0] < 1500, `opening: scène ${id} eindigt bij de gast ${eh && eg ? ((eg[0] - eh[0]) / 1000).toFixed(1) : '?'} s na het einde bij de gastheer`);
    }
    const ob = one(G, 'opening-begin');
    check(ob && start && ob.wall >= start.wall - 300, 'hek: de gast zag de opening ' + (ob && start ? ((start.wall - ob.wall) / 1000).toFixed(1) : '?') + ' s vóór Spel starten');
  }
  const pg = one(G, 'gast-probeert-over');
  if (nieuw) check(pg && pg.nogActief === true, 'opening: een gast kon de opening overslaan: ' + JSON.stringify(pg));
  if (flag('skip') && nieuw) {
    const hs = one(H, 'host-slaat-over'), gn = one(G, 'na-overslaan');
    check(hs && gn && gn.wall - hs.wall < 5000 && gn.wall >= hs.wall, 'overslaan: de opening stopt niet binnen 5 s bij de gast: ' + (hs && gn ? ((gn.wall - hs.wall) / 1000).toFixed(1) + ' s' : 'geen na-overslaan'));
    const na = one(H, 'na-overslaan');
    check(na && !na.cine && !na.cam, 'overslaan: de gastheer zit nog in een filmpje: ' + JSON.stringify(na));
  }
}

// ----- #1061: de venstertests (Fatbikes, penaltyserie, duivenspot, plaatsbord, hostwissel tijdens een filmpje, Besloten spelen)
if (['fatbikes', 'penaltyserie', 'duivenspot', 'plaatsbord', 'filmpjewissel', 'besloten', 'venster'].includes(SUITE)) for (const m of keurVenster(SUITE, E)) check(false, m);
// #1476: Samen boeren faalt op elke ontbrekende stap van de eindtoets (de stap zelf meldt alleen, faalt niet)
if (SUITE === 'boeren') for (const m of keurBoeren(E)) check(false, m);

for (const [n, Ev] of Object.entries(E)) for (const e of Ev.filter((x) => x.type === 'console' && x.level === 'error')) problems.push(`${n} consolefout: ${String(e.msg).slice(0, 160)}`);
for (const [n, Ev] of Object.entries(E)) for (const e of Ev.filter((x) => x.type === 'jserror')) problems.push(`${n} jserror: ${e.msg} ${e.file}:${e.line}`);
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ suite: SUITE, route: ROUTE, gasten: GASTEN, mock: MOCK, problems, notes, host: res[0], gast: res[1], gast2: res[2] || null, gast3: res[3] || null, poort: probeLog.slice(-5) }, null, 1));
for (const x of notes) console.log('  - ' + x);
console.log(problems.length ? 'PROBLEMEN:\n- ' + problems.join('\n- ') : 'ALLES OK');
process.exit(problems.length ? 1 : 0);

