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
//           voetbal (de host nodigt uit bij de spelerspoort van de Euroborg, de gast zegt J, drie ballen op doel, de gast stopt; host + 1 gast)
//           rijden (F3b: host en gast elk een eigen auto in hetzelfde gebied, daarna de gast als passagier met het stuur; host + 1 gast)
//           samenbaan (F3b: de taxi samen: de host rijdt, de gast zegt J en rijdt mee, de rit betaalt elke meespeler het volle loon; host + 1 of 2 gasten)
//           ovgast (F3z: bus en trein met een echte gast: de Streekbus met J, E-kaartjes en O-deuren, één halte mee en uit; de trein in, één station mee en uit; host + 1 gast)
//           treinrit (F4n: de host rijdt echt van Groningen naar Zuidhorn als machinist, de gasten rijden mee in hun wagen en stappen uit; host + 2 gasten, --gasten=1 kan;
//           met GDE_COOP_WINDOW=1920x1080 meet de host ook de wachtkamer bij scrollen)
//           samenradio (F4j: de radio in een gedeeld voertuig: de bestuurder kiest, de meerijder volgt na 1,6 s, aan/uit per speler, bestuurderswissel, uitstappen; host + 1 gast)
//           samenbeppe (F4j: Beppe's huis met twee spelers: de host binnen, de gast niet opgedrongen, de gast door de deur, soep per speler, gesprek alleen bij de gast; host + 1 gast)
//           langweg (#1293: de gast komt terug na het hervatvenster van 120 s; host + 1 gast, route direct)
//           fatbikes, penaltyserie, duivenspot, aanhanger (#1342), plaatsbord, filmpjewissel (route kamer), besloten, venster (alles na elkaar) (#1061: vensterstappen_check.mjs)
//   keuring: puur per suite in testbank_check.mjs (F3e), samen_check.mjs, vensterstappen_check.mjs en boeren_check.mjs; elk met een eigen test
//   --bewaar-fixture[=<pad>]: een groene run als fixture (events, context, uitslag) naar scripts/coop/fixtures/<suite>.json.gz; de keuring
//           draait daarop zonder Electron opnieuw in scripts/testbank_fixtures_test.mjs (borging, #1460). Elke run schrijft ook ctx.json.
//   --gasten=1|2 (Electron-gasten, host + gasten <= 3 sloten), --mock=N (extra headless gasten in dit proces, voor de 4e speler)
//   doorloop (scripts/qa/doorloop.mjs): de volledige game met de spelbot op elke instantie, host + 2 gasten (of --dedicated: een koploze server + 2 gasten), met een eigen tijdlijn en beelden per instantie;
//           --dl-modus=samen|eigen|twee --dl-s=14400 --dl-interval=30 --dl-seed=<n> --dl-speed=2 --dl-max-beelden=600 --venster-gasten=960x540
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
import zlib from 'node:zlib';
import { testbankContext, mockSamenvatting } from './testbank_check.mjs';
import { keurRun, maakFixture } from './testbank_keuring.mjs';
import { pageModules } from '../bot/pagemodules.mjs';

process.env.GDE_COOP_TEST = '1'; // coopcore meldt dan welke verbindingen er komen (alleen 127.0.0.1)
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const STAGE = path.resolve(arg('stage', process.env.GDE_GAME_DIR || ''));
if (!STAGE || !fs.existsSync(path.join(STAGE, 'index.html'))) { console.error('--stage=<gestagede game-map> ontbreekt (scripts/coop/restage.mjs)'); process.exit(2); }
const SUITE = arg('suite', 'basis');
const DURATION = Number(arg('duration', 20));
const HOOFDMENU_VLAG = flag('hoofdmenu');
const MENU = flag('menu') || (SUITE !== 'basis' && !flag('geen-menu') && !(SUITE === 'doorloop' && !HOOFDMENU_VLAG)); // --geen-menu: de gastheer opent Samen spelen vanuit het pauzemenu van de lopende wereld (zonder Serverbrowser en wachtkamer vóór het laden)
const HOOFDMENU = flag('hoofdmenu'); // docs/COOP-LOBBY-FLOW.md: het echte hoofdmenu (startkeuze=vraag) met de Serverbrowser, in plaats van het oude startscherm
const GASTEN = Math.max(0, Math.min(3, Number(arg('gasten', SUITE === 'verhaal' || SUITE === 'treinrit' || SUITE === 'doorloop' ? 2 : SUITE === 'ritreis' ? 1 : SUITE === 'figuren' || SUITE === 'uitelkaar' || SUITE === 'bestuur' || SUITE === 'wedstrijd' || SUITE === 'meerijden' || SUITE === 'meerijdengast' ? 0 : 1))));  // 0: alleen de host in Electron en headless gasten (mock) erbij
const MOCK = Math.max(0, Number(arg('mock', SUITE === 'ritreis' ? 2 : SUITE === 'figuren' || SUITE === 'uitelkaar' ? 3 : SUITE === 'bestuur' || SUITE === 'wedstrijd' || SUITE === 'meerijdengast' ? 2 : SUITE === 'meerijden' ? 1 : SUITE === 'net' ? (GASTEN > 1 ? 1 : GASTEN === 1 ? 2 : 3) : GASTEN === 0 ? 1 : 0)) || 0); // vier spelers: host + Electron-gasten + headless gasten
// doorloop: wie speelt zelf met de spelbot (bot) en wie loopt mee (volg), en in welke groep. samen: de host speelt, de gasten lopen mee; eigen: iedereen speelt zijn eigen verhaal;
// twee: host en gast 1 samen, gast 2 zijn eigen verhaal. Met --dedicated spelen beide gasten hun eigen verhaal op de koploze server.
function doorloopProgramma(me) {
  const modus = DEDICATED ? 'eigen' : arg('dl-modus', 'samen');
  const s = Number(arg('dl-s', 14400));
  const rol = me === 'host' ? 'bot' : modus === 'samen' ? 'volg' : modus === 'eigen' ? 'bot' : me === 'gast' ? 'volg' : 'bot';
  const groep = me === 'host' ? 'samen' : modus === 'samen' ? 'samen' : modus === 'eigen' ? 'eigen' : me === 'gast' ? 'samen' : 'eigen';
  const opties = { s, rol, groep, interval: Number(arg('dl-interval', 30)), maxBeelden: Number(arg('dl-max-beelden', 600)), speed: Number(arg('dl-speed', 2)), seed: 1 + SEEDOFF, until: arg('dl-until', 'T1'), part: arg('dl-part', 'all') };
  return [[0, 'wacht', { s: 6 }], [8, 'doorloop', opties], ...(me === 'host' ? [[8 + s + 40, 'stopHost', {}]] : [])];
}
const SECOND = GASTEN > 1 ? 'gast2' : 'gast'; // wie in de suite 'net' een slecht netwerk krijgt en later vertrekt
const DEDICATED = flag('dedicated'); // doorloop: een koploze server (nodehost.mjs) in plaats van een Electron-host
const SEEDOFF = Number(arg('dl-seed', 0)) || 0; // andere zaden voor de instanties van een volgende doorloop
const GASTVENSTER = arg('venster-gasten', ''); // bv. 960x540: kleinere vensters voor de gasten (minder CPU en geheugen bij 3+ vensters)
const TEGELIJK = flag('tegelijk'); // alle gasten starten meteen na de host en voeren de code tegelijk in (zoals vrienden in een groepsapp), niet één voor één
const PUBLIEK = flag('publiek'); // de kamercode-route over de echte openbare brokers en STUN-servers (alleen internet nodig, geen nep-tracker)
const GEMENGD = flag('gemengd'); // docs/COOP-LOBBY-FLOW.md (met --hoofdmenu): de host maakt de sessie openbaar, gast 1 sluit aan met de code, gast 2 via de lijst van de Serverbrowser (nep-MQTT, zonder internet)
const LIJST = SUITE === 'lijst' || GEMENGD; // #983: de gast komt binnen via de openbare sessielijst (nep-MQTT-broker op 127.0.0.1), zonder de kamercode in te typen
const ROUTE = arg('route', SUITE === 'kamer' || SUITE === 'overdracht' || SUITE === 'overname' || SUITE === 'filmpjewissel' || LIJST ? 'kamer' : (HOOFDMENU ? 'kamer' : 'direct'));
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
if (!EXTRA_ARGS.includes('--in-process-gpu') && process.env.GDE_COOP_GPU !== 'apart') EXTRA_ARGS.push('--in-process-gpu'); // sinds 10-12 start Electron op deze machine alleen zo (anders exit 0x80000003); GDE_COOP_GPU=apart laat hem weg (borging2, #1460)
const ELECTRON = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
fs.mkdirSync(OUT, { recursive: true });
const EXPECT = 2 + (GASTEN - 1) + MOCK; // aantal spelers in totaal
const SPELERS_ELECTRON = GASTEN >= 3 ? ['host', 'gast', 'gast2', 'gast3'] : ['host', 'gast', 'gast2']; // #1011: ook de derde Electron-gast heeft een programma (anders eindigt hij meteen en valt hij weg)

// samen-qa 24-11: de fasen met hun duur; --fasen kiest een deel, in deze volgorde
const SAMENQA_FASEN = [['qamensen', 14], ['qagroep', 30], ['qawarp', 60], ['qaboot', 60], ['qadier', 34], ['qastad', 24], ['qahalte', 60], ['qatreffer', 16], ['qazit', 40], ['gastrit', 90]];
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
  meerijdengast: { host: [[0, 'wacht', { s: 6 }], [8, 'meerijdengast', { s: Number(arg('meerijden-s', 50)) }], [8 + Number(arg('meerijden-s', 50)) + 6, 'stopHost', {}]] }, // #1560: gast 1 bestuurt, gast 2 rijdt mee in zijn auto en stapt weer uit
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
  // samen voetballen: de host nodigt uit bij de spelerspoort, de gast doet mee (J), schiet-scenario en de gast stapt uit (host + 1 gast, route direct)
  voetbal: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'voetbal', { s: 110, weg: 65 }], [130, 'wacht', { s: 30 }], ...(me === 'host' ? [[170, 'stopHost', {}]] : [])]])),
  // samen boeren (#1476, S2): host en gast bewerken elk een perceel tegelijk, de gast laadt bij het erf en lost bij de afnemer met E (host + 1 gast, route direct)
  boeren: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'boeren', { s: 300 }], [312, 'wacht', { s: 4 }]]])),
  // F3b (#1474): samen rijden (elk een eigen auto, daarna meerijden met het stuur) en een bijbaan samen (de taxi); keuring: samen_check.mjs
  rijden: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'eigenauto', { s: 44 }], [54, 'gastrit', { s: 90 }], ...(me === 'host' ? [[150, 'stopHost', {}]] : [])]])),
  samenbaan: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'samenbaan', { s: 110 }], ...(me === 'host' ? [[124, 'stopHost', {}]] : [])]])),
  // F3z (#1460): bus en trein met een echte gast-E (keuring: samen_check.mjs keurOvBus en keurOvTrein, plus de hint bij de grijze Spel starten)
  ovgast: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'ovbus', { s: 180 }], [192, 'ovtrein', { s: 170 }], ...(me === 'host' ? [[368, 'stopHost', {}]] : [])]])),
  // F4n (#1460): een echte treinrit van Groningen naar Zuidhorn met de gasten aan boord (keuring: samen_check.mjs keurTreinRit)
  treinrit: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'treinrit', { s: Number(arg('treinrit-s', 900)) }], ...(me === 'host' ? [[8 + Number(arg('treinrit-s', 900)) + 4, 'stopHost', {}]] : [])]])),
  // F4j (#1460): de radio in een gedeeld voertuig (keuring: samen_check.mjs keurSamenRadio) en Beppe's huis met twee spelers (keurSamenBeppe)
  samenbeppe: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'samenbeppe', { s: 135 }], ...(me === 'host' ? [[150, 'stopHost', {}]] : [])]])),
  samenradio: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'samenradio', { s: 120 }], ...(me === 'host' ? [[134, 'stopHost', {}]] : [])]])),
  touch: { host: [[0, 'kijk', { s: 16 }]], gast: [[0, 'touch', { s: 12 }]], gast2: [[0, 'wacht', { s: 16 }]] },
  // #1061: wat tot nu toe alleen puur of over TCP bewezen was, in echte vensters (keuring: vensterstappen_check.mjs). Elke suite los, of alles na elkaar in `venster` (host + 1 of 2 gasten, route direct)
  missiesamen: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'missiesamen', { s: Number(arg('ms-s', 900)), codes: arg('codes', 'M02,M03,M05'), wacht: Number(arg('ms-wacht', 22)) }], ...(me === 'host' ? [[8 + Number(arg('ms-s', 900)) + 12, 'stopHost', {}]] : [])]])), // #1460: alle verhaalmissies samen in echte vensters (J, beloning, verhaalstap per gast)
  fatbikes: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'fatbikes', { s: 270 }], ...(me === 'host' ? [[282, 'stopHost', {}]] : [])]])), // F3b: 270 s, zodat de groep de baan echt uitloopt en de beloning ziet. Fatbikes ontwijken (M08): de groep loopt de baan, tellers per speler
  penaltyserie: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'penaltyserie', { s: 100 }], ...(me === 'host' ? [[112, 'stopHost', {}]] : [])]])), // Penaltyserie Euroborg (#981): punt-wedstrijd, ranglijst via de host
  duivenspot: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'duivenspot', { s: 40 }], ...(me === 'host' ? [[52, 'stopHost', {}]] : [])]])), // alleen de host heeft de gids
  aanhanger: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'aanhanger', { s: 50 }], ...(me === 'host' ? [[66, 'stopHost', {}]] : [])]])), // #1342: de aanhanger van de host bij de gast
  plaatsbord: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'plaatsbord', { s: 24 }], ...(me === 'host' ? [[36, 'stopHost', {}]] : [])]])), // een echt plaatsbord of wegwijzer omver
  filmpjewissel: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'filmpjewissel', { s: 12 }], [70, 'wacht', { s: 8 }]]])), // hostwissel tijdens een filmpje (route kamer)
  figuurkeuze: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, [[0, 'wacht', { s: 6 }], [8, 'figuurkeuze', { s: 34 }], ...(me === 'host' ? [[46, 'stopHost', {}]] : [])]])), // #1502 (G48): wie speel je: bezet kan niet met reden, na het vrijgeven wel (keuring: vensterstappen_check.mjs keurFiguur)
  doorloop: Object.fromEntries(SPELERS_ELECTRON.map((me) => [me, doorloopProgramma(me)])), // scripts/qa/doorloop.mjs: de volledige game met de spelbot, per instantie een tijdlijn en beelden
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
  seed += SEEDOFF;
  const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
  const events = path.join(dir, 'events.jsonl'); fs.writeFileSync(events, '');
  const script = path.join(dir, '_page.js');
  const pcfg = { ...cfg, name, route: ROUTE, preSave: SUITE === 'net' || SUITE === 'basis' || (SUITE === 'opening' && flag('host-save')), durationS: DURATION, viaMenu: MENU, hoofdmenu: HOOFDMENU, expect: EXPECT, maxSpelers: EXPECT > 8 ? 16 : 0, trackerPort, mqttPort, lijst: LIJST && !(GEMENGD && name !== 'host' && name !== 'gast2'), program: P[name] || [], invuln: flag('invuln'), watchOpening: SUITE === 'opening' && !flag('host-save'), tekstTest: SUITE === 'opening', hostSave: flag('host-save'), gateWachtMs: SUITE === 'gastacties' ? 7000 : 0, wachtkamerMeet: SUITE === 'treinrit' };
  // de spelbot (bot.page.js) als functie, voor de host die het verhaal speelt
  const bot = (SUITE === 'verhaal' || SUITE === 'doorloop' ? pageModules() : '') + `window.__botMain = async () => {\n${botCode}\n};\n`;
  fs.writeFileSync(script, `window.__coopCfg = ${JSON.stringify(pcfg)};\n${bot}` + fs.readFileSync(path.join(HERE, 'coop.page.js'), 'utf8'));
  const profile = process.env.GDE_COOP_PROFILE_DIR ? path.join(path.resolve(process.env.GDE_COOP_PROFILE_DIR), `gde-test-coop-${process.pid}-${name}`) : `gde-test-coop-${process.pid}-${name}`; // GDE_COOP_PROFILE_DIR: wegwerpprofielen onder een eigen map (als %TEMP% niet schrijfbaar is)
  fs.mkdirSync(path.isAbsolute(profile) ? profile : path.join(os.tmpdir(), profile), { recursive: true }); // Electron 45 maakt userData niet zelf aan: zonder map geen lockbestand en een host die nooit start
  const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_GAME_DIR: STAGE, GDE_COOP_TEST: '1', ...(MENU && !HOOFDMENU ? { GDE_MENU_TEST: '1' } : {}), ...(HOOFDMENU ? { GDE_STARTKEUZE: 'vraag' } : {}) };
  delete env.ELECTRON_RUN_AS_NODE;
  const extra = [...EXTRA_ARGS, ...extraArgs];
  if (ROUTE === 'kamer' && !PUBLIEK) extra.push('--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection'); // kandidaten op de loopback, zonder mDNS-naam en zonder firewall
  const child = spawn(ELECTRON, ['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=' + (name !== 'host' && GASTVENSTER ? GASTVENSTER : (process.env.GDE_COOP_WINDOW || '1280x720')), '--coop', `--autoplay=${seed}`,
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
  fs.writeFileSync(path.join(dir, 'instantie.json'), JSON.stringify({ naam: name, startEpochMs: Date.now(), pid: child.pid, venster: name !== 'host' && GASTVENSTER ? GASTVENSTER : (process.env.GDE_COOP_WINDOW || '1280x720'), seed, suite: SUITE, rol: cfg.role })); // gedeelde klok voor de tijdlijn (doorloop)
  return { events, done, child, dir };
}
const readEvents = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
const waitFor = async (f, type, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const e = readEvents(f).find((x) => x.type === type); if (e) return e; await new Promise((r) => setTimeout(r, 500)); } return null; };
process.on('exit', () => { for (const k of kids) { try { k.kill(); } catch (e) { /* weg */ } } });

// Dedicated host (doorloop --dedicated): de koploze server van nodehost.mjs met een serverlog (server/events.jsonl: wie is er, elke 10 s).
async function startServer() {
  const { startKoplozeHost } = await import('./nodehost.mjs');
  let versie = ''; try { versie = (/VERSION\s*=\s*'([^']+)'/.exec(fs.readFileSync(path.join(STAGE, 'js', 'version.js'), 'utf8')) || [])[1] || ''; } catch (e) { /* geen stage-versie */ }
  kopl = await startKoplozeHost({ max: 4, clock: 12, localIp: '127.0.0.1', versie });
  const dir = path.join(OUT, 'server'); fs.mkdirSync(dir, { recursive: true });
  const events = path.join(dir, 'events.jsonl');
  const schrijf = (o) => fs.appendFileSync(events, JSON.stringify({ wall: Date.now(), who: 'server', ...o }) + '\n');
  fs.writeFileSync(path.join(dir, 'instantie.json'), JSON.stringify({ naam: 'server', startEpochMs: Date.now(), suite: SUITE, rol: 'server' }));
  schrijf({ type: 'code', code: kopl.code });
  kopl.logTimer = setInterval(() => { try { const l = kopl.spelers(); schrijf({ type: 'server-tik', spelers: l.length, verbindingen: l.map((r) => r.verbinding) }); } catch (e) { schrijf({ type: 'server-fout', msg: String(e && e.message || e) }); } }, 10000);
  let klaar; const done = new Promise((r) => { klaar = r; });
  kopl.klaar = async () => { clearInterval(kopl.logTimer); schrijf({ type: 'server-einde' }); try { await kopl.stop(); } catch (e) { /* al weg */ } klaar({ result: 'OK', code: 0, dedicated: true }); };
  return { events, done, child: { kill() {} }, dir };
}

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
let kopl = null;
const HOST_WAIT_S = GASTEN > 1 ? 600 : 360; // #1747: geef de gasten op een drukke machine genoeg tijd voordat de host de wachtkamer sluit
const JOIN_WAIT_S = GASTEN > 1 ? 600 : 400;
const host = DEDICATED ? await startServer() : start('host', { role: 'host', waitS: HOST_WAIT_S, joinWaitS: JOIN_WAIT_S }, 11);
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
if (code && GASTEN >= 1) guest = start('gast', { role: 'gast', code: guestCode, joinWaitS: GASTEN > 1 && !TEGELIJK ? JOIN_WAIT_S : 0 }, 22, guestArgs); // de latere gasten sluiten één voor één aan (elk na het 'verbonden' van de vorige): de eerste wacht langer op de volle lijst
if (code && GASTEN > 1) { if (TEGELIJK) { /* meteen */ } else { await new Promise((r) => setTimeout(r, 15000)); if (guest) await waitFor(guest.events, 'verbonden', 240000); } /* pas als de vorige gast er echt is: op een drukke computer kwam gast2 anders eerder aan en kreeg plek 1 */ guest2 = start('gast2', { role: 'gast', code: guestCode, joinWaitS: GASTEN > 2 && !TEGELIJK ? JOIN_WAIT_S : 0 }, 33); }
if (code && GASTEN > 2) { if (TEGELIJK) { /* meteen */ } else { await new Promise((r) => setTimeout(r, 15000)); if (guest2) await waitFor(guest2.events, 'verbonden', 240000); } guest3 = start('gast3', { role: 'gast', code: guestCode }, 44); } // de vierde speler (#983) // pas als de eerste gast er is: zo is de plek voorspelbaar

if (kopl) Promise.all([guest, guest2, guest3].filter(Boolean).map((g) => g.done)).then(() => kopl.klaar());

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
  // #1560 (suite 'meerijdengast'): gast 0 bestuurt een auto (E in, gas, handrem), gast 1 stapt als meerijder in dezelfde auto (E) en uit (E) als de auto stilstaat; gast 0 stapt pas uit als de meerijder weer buiten staat
  const meerijdenGastBot = (m, i) => {
    const st = { fase: 'wachten', last: 0, tel: [], nan: 0, klaar: false, rijtijd: 0, stilT: null }; m.bot = st;
    const rust = { mx: 0, my: 0, buttons: 0, yaw: 0 };
    return (t) => {
      const w = m.session.world(); if (!w || st.klaar) return rust;
      const ik = w.players.find((p) => p.slot === m.session.slot); if (!ik) return rust;
      if (!Number.isFinite(ik.x) || !Number.isFinite(ik.y)) st.nan++;
      const nu = Date.now() / 1000, E = () => { if (nu - st.last > 1.5) { st.last = nu; m.session.sendEvent({ k: 'gebruik' }); st.tel.push([st.fase, Math.round(t)]); } };
      const ander = w.players.find((p) => p.slot === (i === 0 ? m.session.slot + 1 : m.session.slot - 1));
      if (i === 0) { // de bestuurder
        if (st.fase === 'wachten') {
          const dichtbij = w.entities && leesEntiteiten(w.entities).voertuigen.some((v) => Math.hypot(v.x - ik.x, v.y - ik.y) < 6);
          if (dichtbij) { st.gezien = (st.gezien || 0) + 1; if (st.gezien > 10) E(); }
          if (ik.inVeh && ik.driver) { st.fase = 'rijden'; st.rijtijd = 0; }
          return rust;
        }
        if (st.fase === 'rijden') { st.rijtijd += 1 / 60; if (st.rijtijd < 3) return { mx: 0, my: -1, buttons: 0, yaw: 0 }; if (st.rijtijd >= 4.5 && ander && ander.inVeh) st.fase = 'meerijder'; if (st.rijtijd > 40) st.fase = 'uit'; return { mx: 0, my: 0, buttons: 2, yaw: 0 }; }
        if (st.fase === 'meerijder') { st.rijtijd += 1 / 60; if (st.rijtijd > 12) st.fase = 'uit'; return { mx: 0, my: 0, buttons: 2, yaw: 0 }; } // de meerijder zit mee; daarna stapt hij zelf uit
        if (!ik.inVeh) { st.klaar = true; return rust; }
        if (ander && ander.inVeh) return { mx: 0, my: 0, buttons: 2, yaw: 0 }; // wacht tot de meerijder weer buiten staat
        E(); return { mx: 0, my: 0, buttons: 2, yaw: 0 };
      }
      // de meerijder: E bij de auto van gast 0 zodra die zit, en weer E als hij 8 s heeft meegereden
      if (st.fase === 'wachten') {
        if (ik.inVeh) { st.fase = 'mee'; st.meeT = t; return rust; }
        if (ander && ander.inVeh && ander.driver) E();
        return rust;
      }
      if (st.fase === 'mee') { if (!ik.inVeh) { st.klaar = true; return rust; } if (t - st.meeT > 8) E(); }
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
      m.input = SUITE === 'verhaal' ? volg(m) : SUITE === 'bestuur' ? bestuurBot(m, i) : SUITE === 'meerijden' ? meerijdenBot(m) : SUITE === 'meerijdengast' ? meerijdenGastBot(m, i) : SUITE === 'wedstrijd' ? wedBot(m, i) : spin(i); mocks.push(m); console.log('mockgast', i + 1, 'verbonden');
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
const check = (c, msg) => { if (!c) problems.push(msg); };
const note = (msg) => notes.push(msg);
const E = { host: H, gast: G, gast2: G2, gast3: G3 };
// F3e (#1474): de keuring is puur (testbank_check.mjs, met eigen test), zoals samen_check.mjs, vensterstappen_check.mjs en boeren_check.mjs.
// Hier alleen wat de testbank zelf weet als data: de uitslag per venster, de route, de headless gasten, de nep-tracker en de nep-broker.
const NAMES = ['host', 'gast', ...(GASTEN > 1 ? ['gast2'] : []), ...(GASTEN > 2 ? ['gast3'] : [])];
const ctx = testbankContext({
  suite: SUITE, route: ROUTE, publiek: PUBLIEK, menu: MENU, gasten: GASTEN, expect: EXPECT, namen: NAMES, tweede: SECOND, res, gastCode: code ? guestCode : '',
  tracker: tracker ? { gezien: trackerSeen, spoor: trackerTrace } : null, mqtt: fakeMqtt ? fakeMqtt.gezien.map((g) => ({ topic: g.topic, bytes: g.bytes, tekst: g.tekst })) : null,
  mocks: mocks.map(mockSamenvatting), mockLaat: mockSamenvatting(mockLate), draaiboek: mockLog, hostSave: flag('host-save'), hoofdmenu: HOOFDMENU, skip: flag('skip'), duurS: (Date.now() - T0) / 1000,
});
if (fakeMqtt) fakeMqtt.close();
// Borging (#1460): de hele keuring is één pure functie (testbank_keuring.mjs); ctx.json maakt van elke runmap later een fixture
// (scripts/coop/fixture_maak.mjs), en --bewaar-fixture[=<pad>] bewaart een groene run meteen als scripts/coop/fixtures/<suite>.json.gz.
const keuring = keurRun({ suite: SUITE, gasten: GASTEN, E, ctx });
for (const m of keuring.problems) check(false, m);
for (const x of keuring.notes) note(x);
fs.writeFileSync(path.join(OUT, 'ctx.json'), JSON.stringify({ suite: SUITE, route: ROUTE, gasten: GASTEN, mock: MOCK, ctx }));
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ suite: SUITE, route: ROUTE, gasten: GASTEN, mock: MOCK, problems, notes, host: res[0], gast: res[1] || null, gast2: res[2] || null, gast3: res[3] || null, poort: probeLog.slice(-5) }, null, 1));
if (flag('bewaar-fixture') || arg('bewaar-fixture')) {
  if (problems.length) console.log('fixture niet bewaard: de run is niet groen');
  else {
    const doel = path.resolve(arg('bewaar-fixture', '') || path.join(HERE, 'fixtures', `${SUITE}.json.gz`));
    fs.mkdirSync(path.dirname(doel), { recursive: true });
    fs.writeFileSync(doel, zlib.gzipSync(JSON.stringify(maakFixture({ suite: SUITE, route: ROUTE, gasten: GASTEN, mock: MOCK, E, ctx, uitslag: keuring }))));
    console.log(`fixture bewaard: ${doel}`);
  }
}
for (const x of notes) console.log('  - ' + x);
console.log(problems.length ? 'PROBLEMEN:\n- ' + problems.join('\n- ') : 'ALLES OK');
process.exit(problems.length ? 1 : 0);
