// #581: elke testrun start zoals de speler (boot → wereld); alleen de QA/opname-route houdt het
// oude titelscherm. Bronchecks zonder Electron:  node scripts/startroute_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const ss = read('game/js/startscreen.js');

// --- de keuze in runStartScreen: het oude scherm alleen voor de QA/opname-route ---
const route = /export function runStartScreen\(world, opts\) \{([\s\S]*?)\n\}/.exec(ss);
ok(route, 'runStartScreen bestaat');
const body = route ? route[1] : '';
ok(/const menu = FLAGS\.menutest \|\| FLAGS\.trailer \|\| FLAGS\.preview \|\| FLAGS\.attract;/.test(body), 'alleen ?menutest, trailer, preview en attract kiezen het oude scherm');
for (const flag of ['stil', 'storytest', 'benchmark', 'noattract', 'perf', 'spotsonly']) {
  ok(!new RegExp(`FLAGS\\.${flag}\\b`).test(body), `${flag} forceert het menu niet meer`);
}
ok(/return menu \? runMenuScreen\(world, opts, pending\) : runBootScreen\(world, opts, pending\);/.test(body), 'de rest, ook de testruns, gaat via de boot');

// --- de benchmark draait vanuit de boot, op dezelfde wereld als vroeger ---
ok(/function runBootScreen\(world, opts, pending = null\)/.test(ss), 'de boot krijgt de openstaande intro mee');
ok(/pending\.mode === 'benchmark'/.test(ss) && /runBenchmarkSuite\(world, env\)/.test(ss), 'de benchmark draait vanuit de boot');
ok(/if \(firstRunBench\) benchmarkFirstRun\(opts, \(\) => startNew\(\)\);[\s\S]{0,120}else \{ applyFastStartGfx\(\); if \(save\) continueGame\(\); else startNew\(\); \}/.test(ss), 'na de benchmark of op de eerste start met vlot-preset start het spel direct');

// --- de QA-harnassen die het scherm zelf bedienen vragen het met GDE_MENU_TEST (devtools → ?menutest) ---
const dt = read('desktop/devtools.js');
ok(/process\.env\.GDE_MENU_TEST && 'menutest'/.test(dt), 'GDE_MENU_TEST geeft de QA-scripts het oude scherm');
ok(/started: document\.body\.classList\.contains\('game-started'\)/.test(dt), 'de smoke-run meldt of de wereld al gestart is');
ok(/if \(document\.body\.classList\.contains\('game-started'\) && !up\) break;/.test(dt), 'een testrun wacht niet meer op een menu dat niet komt');

// --- de verhaaltest wacht op de spelstart, niet meer op het menu ---
const st = read('game/js/storytest.js');
ok(/if \(ss && ss\.classList\.contains\('visible'\)\)/.test(st) && /game-started'\), 180000\)/.test(st), 'de verhaaltest start zoals de speler');

// --- de menu-achtergrond wordt niet meer voor elke start gepland ---
ok(/if \(planned \|\| !\(FLAGS\.menutest \|\| FLAGS\.trailer \|\| FLAGS\.preview \|\| FLAGS\.attract\)\) return;/.test(ss), 'planMenuStart hangt aan de menu-route');

// --- #750/#grens: de achtergrondstappen eerst, met draaiende frames ---
// De Ommeland-plaatsing en de kaartbeelden lopen naast de warm-lus; de boot
// wacht er binnen zijn eigen grens op (ready), maar nooit met een kale await
// vóór de spellus: dat was de fout van #750.
const main = read('game/js/main.js');
const iPlace = main.indexOf('const countryPlaced = placeWithTiles');
const iMaps = main.indexOf('const countryMaps = warmCountryMaps()');
const iReady = main.indexOf('const ready = Promise.all([countryPlaced, countryMaps])');
const iWait = main.indexOf('await waitForStart(world, ready)');
const iStart = main.indexOf("document.body.classList.add('game-started')", iWait);
ok(iPlace !== -1 && iMaps > iPlace && iReady > iMaps, '#750: plaatsing en kaartbeelden starten vóór het wachten, in ready');
ok(iWait !== -1 && iStart > iWait, '#750: game-started volgt meteen op de spelstart');
ok(!/await countryPlaced;/.test(main) && !/await waitForStart\(world, countryPlaced\)/.test(main), '#750: geen kale wacht vóór de spellus');
ok(iStart !== -1 && /markLoad\('gameStart'\)/.test(main.slice(iStart, iStart + 240)), '#750: de startmarker valt na het laadscherm');

// --- startgebied voorladen: het laadscherm bouwt de eerste buurt en linkt de shaders ---
// De eigenaar koos een langer laadscherm boven haperingen in de eerste minuten: vóór het
// scherm weggaat bouwt de boot de gebouwen en wegen rond het startpunt en compileert hij
// de shaderprogramma's. Een testrun slaat dit over (die start vanuit een script).
const scene = read('game/js/scene3d.js');
ok(/prewarmStreamAt\(x, y, secs = 4, radius = PREWARM_R\)/.test(scene), 'de prewarm heeft een eigen radius');
// (met een optionele straal sinds F4b/F4g: cinematics.js vraagt alleen het werk dichtbij de camera)
ok(/export function prewarmPending\((?:maxR = Infinity)?\)/.test(scene), 'scene3d kan zeggen hoeveel voorlaadwerk er nog openstaat');
ok(/export function precompilePrograms\(/.test(scene) && /precompileNow\(scene\)/.test(scene), 'scene3d kan alle shaders van de scène compileren (ongedoseerd, perf-r3)');
ok(/export function setCinematicBatches/.test(scene) && /function drainCineBatches/.test(read('game/js/scene3d.js')), 'scene3d kan batches tijdens de film gespreid compileren en tonen');
ok(/setCinematicBatches\(true\)/.test(read('game/js/intromontage.js')) && /setCinematicBatches\(false\)/.test(read('game/js/intromontage.js')), 'de film zet de gespreide batches aan en na de film weer uit');
ok(/for \(const p of programs\.values\(\)\) if \(!programLinked\(p\)\)/.test(scene) && /programLinked\(p\)/.test(read('game/js/scene3d.js')), 'batches wachten niet-blokkerend op shaderlinks (geen secondenfreeze in het eerste filmbeeld)');
ok(/o\.material && !o\.geometry/.test(read('game/js/launchcompile.js')) && /withParkedMaterials\(scene/.test(scene) && /userData\.terrainMaterial/.test(read('game/js/terrain3d.js')), 'geen materiaal op niet-draw-objecten: voorcompileren slaat shaders niet meer over (#804)');
ok(/nearPrewarm[\s\S]{0,400}s\.r \+ 10/.test(scene), 'de prewarm beschermt de gebouwen binnen zijn eigen radius');
const iWarm = main.indexOf('const warm = async () => {');
const iWarmEnd = main.indexOf('return runStartScreen(world, { render, relocate, tick, ready, warm });', iWarm);
ok(iWarm !== -1 && iWarmEnd > iWarm, 'de boot heeft een warm-stap vóór de spelstart');
const warmBody = iWarm >= 0 && iWarmEnd > iWarm ? main.slice(iWarm, iWarmEnd) : '';
ok(/prewarmStreamAt\(x, y, 240, START_WARM_R\)/.test(warmBody), 'de warm-stap prewarmt het startpunt op de ingestelde radius');
ok(/sp\.buildings \+ sp\.roads \+ prewarmPending\(\)/.test(warmBody), 'de warm-stap wacht tot gebouwen, wegen en prewarm rustig zijn');
ok(/START_WARM_MAX_FRAME_MS/.test(main) && /slowRun = frameMs > START_WARM_MAX_FRAME_MS/.test(warmBody), 'de warm-stap wacht ook tot de frames zelf rustig zijn (late workerresultaten en shaderlinks)');
ok(/calm = open === 0 && slowRun === 0/.test(warmBody), 'pas door als tellers én frametijd rustig zijn');
ok(/\(readyDone \? 0 : 1\)/.test(warmBody) && /window\.__loadMarks\.background/.test(warmBody), 'de warm-stap wacht op de achtergrondstappen (plaatsing en kaartbeelden) en met de klok mee');
ok(/function warmCountryMaps\(sliceMs = 4\)[\s\S]{0,120}return new Promise/.test(read('game/js/countrymap.js')), 'warmCountryMaps kan zijn klaar-zijn melden');
ok(/precompilePrograms\(/.test(warmBody), 'de warm-stap compileert daarna de shaders');
ok(/export function setHoldMaterials/.test(scene) && /heldMaterials\.add\(m\)/.test(read('game/js/scene3d.js')), 'scene3d houdt materialen vast tijdens het voorrijden');
ok(/export function setHoldGrass/.test(read('game/js/grass.js')) && /setHoldGrass\(true\)/.test(warmBody), 'de graschunks van de montageplekken blijven staan tot de film klaar is');
ok(/setHoldGrass\(false\)/.test(read('game/js/intromontage.js')), 'na de montage komen de graschunks weer vrij');
ok(/setCameraOverride\(world, \{ position: \{ x: p\.x \+ 14, y: p\.y \+ 14, z: 24 \}/.test(warmBody) && /introTour/.test(warmBody), 'het laadscherm rijdt de montageplekken op straathoogte af');
ok(/releaseHeldMaterials\(\)/.test(read('game/js/intromontage.js')), 'na de film komen de vastgehouden materialen vrij');
ok(/export function takeWarmupSamples/.test(scene) && /samplesHeld = true/.test(read('game/js/scene3d.js')), 'scene3d kan de warm-up-palette als groep geven');
ok(/takeWarmupSamples\(\)/.test(warmBody) && /world\.__warmSamples/.test(main), 'de warm-up-palette wordt tijdens het laden één keer getekend');
ok(/releaseWarmupSamples\(\)/.test(read('game/js/intromontage.js')), 'de warm-up-palette wordt na de openingsfilm opgeruimd');
ok(/prepareOpeningWarm\(\)/.test(warmBody) && /toggleLightRig\(\)/.test(warmBody), 'de opening-assets worden tijdens het laden echt getekend, onder beide lichtstanden');
ok(/__openingWarm/.test(main) && /disposeObject\(r\.w\.__openingWarm\)/.test(read('game/js/intromontage.js')), 'de getekende opening-assets blijven tot de film en worden daarna opgeruimd');
ok(/w\.cinemaLean = true/.test(read('game/js/intromontage.js')) && /r\.w\.cinemaLean = false/.test(read('game/js/intromontage.js')), 'de film zet de lean-stand aan en na de film weer uit');
ok(/!world\.cinemaLean/.test(read('game/js/scene3d.js')), 'straatmeubels, landleven, perronpubliek, evenementen, werven en parkeerlaag wachten tijdens de film');
ok(/export function introShotPoints\(w\)/.test(read('game/js/intromontage.js')), 'intromontage kan de montageplekken geven');
ok(/introShotPoints\(world\)/.test(warmBody) && /registerShots\(spots/.test(warmBody) && /prewarmStreamAt\(p\.x, p\.y, 180, 170\)/.test(warmBody), 'de warm-stap laadt en prewarmt de montageplekken');
ok(/INTRO_WARM_MS/.test(main) && /!world\.loadedFromSave/.test(warmBody), 'de montage wordt alleen bij een nieuw spel voorgereden en heeft een eigen grens');
ok(/releaseShots\(\)/.test(read('game/js/intromontage.js')), 'de montage geeft de gepinde tegels weer vrij');
ok(/const WARM_START = FLAGS\.warm \|\| !\(FLAGS\.noattract[\s\S]{0,260}FLAGS\.autoplay/.test(main), 'een test- of QA-run slaat het voorladen over, tenzij ?warm (meting)');
// Prestatiebesluit (trend 0.54 -> nu): het laadscherm houdt het voorwarmen kort; de som van de budgetten mag niet terug naar tientallen seconden.
const num = (k) => +((new RegExp('const ' + k + ' = ([0-9]+);').exec(main) || [0, 0])[1]);
ok(/if \(FLAGS\.warmfilm && !world\.loadedFromSave\)/.test(main), 'het voorrijden van de openingsfilm staat standaard uit (?warmfilm, gemeten 19-11: +20 tot 90 s laadtijd, ~400 extra programmas)');
// Sinds acc5666c9 (S9, #1354, #1487) staat de grens in loadlogic.js: een zachte grens van hooguit 12 s, daarna wacht de start alleen nog
// zolang grond, wegen of gebouwen vlak om de speler missen (near), tot een harde grens van hooguit 30 s (warmGate).
const ll = read('game/js/loadlogic.js');
const llNum = (k) => +((new RegExp('export const ' + k + ' = ([0-9]+);').exec(ll) || [0, 0])[1]);
ok(llNum('START_WARM_SOFT_MS') > 0 && llNum('START_WARM_SOFT_MS') <= 12000, 'het startgebied voorwarmt hooguit 12 s (zachte grens)', llNum('START_WARM_SOFT_MS'));
ok(llNum('START_WARM_HARD_MS') >= llNum('START_WARM_SOFT_MS') && llNum('START_WARM_HARD_MS') <= 30000, 'langer alleen voor de buurt, hooguit 30 s (harde grens)', llNum('START_WARM_HARD_MS'));
ok(num('WARM_BOOT_MS') > 0 && num('WARM_BOOT_MS') <= 15000, 'het hele voorwarmen heeft een harde bovengrens van hooguit 15 s', num('WARM_BOOT_MS'));
ok(num('INTRO_WARM_MS') > 0 && num('INTRO_WARM_MS') <= 10000 && num('INTRO_TOUR_MS') <= num('INTRO_WARM_MS'), 'de montage-warm is kort en de tour past erin', num('INTRO_WARM_MS') + '/' + num('INTRO_TOUR_MS'));
ok(/Math\.min\(performance\.now\(\) \+ INTRO_WARM_MS, Math\.max\(t0 \+ WARM_BOOT_MS/.test(main), 'de montage-deadline volgt de totale bovengrens');
ok(/performance\.now\(\) \+ INTRO_TOUR_SPOT_MS/.test(main), 'elke montageplek krijgt een korte eigen grens');

ok(/const START_WARM_R = \d+;/.test(main) && /gate = warmGate\(\{ elapsedMs: performance\.now\(\) - t0, calm, calmNeeded: START_WARM_CALM, near \}\)/.test(main), 'de warm-stap heeft een radius en een harde tijdsgrens (warmGate)');
ok((/const START_WARM_R = (\d+);/.exec(main) || [0, 0])[1] <= 360, 'de startring blijft binnen een redelijke grens (<= 360 m)');
ok(/window\.__loadMarks\.startWarm/.test(main) && /window\.__loadMarks\.shaders/.test(main) && /warmWorstFrame/.test(main), 'de perf-meting ziet het voorladen, het compileren en het slechtste frame');
ok(/typeof opts\.warm === 'function'/.test(ss) && /opts\.warm\(\)[\s\S]{0,80}\.then\(finish\)/.test(ss), 'de boot wacht op het voorladen vóór het laadscherm weggaat');
ok(/setBootStep\('buurt', 0\)/.test(main) && /setBootStep\('shaders', 0\)/.test(main) && /setBootStep\('beeld', 0\)/.test(main), 'het laadscherm zegt in stappen wat het nog doet (opdracht 21-11)');
// opdracht 21-11: de balk staat pas vol als de laatste stap klaar is: op de warm-route sluit het startscherm hem na de eerste beelden
ok(/if \(!BOOT_WARM_ROUTE\) await finishLoading\(\);/.test(main) && (ss.match(/await finishLoading\(\);\n\s+dismissLoading\(\);/g) || []).length === 2, 'de balk wordt pas na de eerste beelden vol (warm-route), niet vóór de warm-stappen');
ok(/function setLoadingStatus\(text\)/.test(ss), 'de laadschermstatus is ook na finishLoading nog te zetten');
ok(/export function runStartScreen\(world, opts\)/.test(ss) && /return runStartScreen\(world, \{ render, relocate, tick, ready, warm \}\)/.test(main), 'de warm-stap gaat via de bestaande startroute');
// Een nieuw spel én een save warmen voor; de save houdt daarna zijn eigen laadscherm
ok(/function warmBeforeFinish\(opts, finish\)/.test(ss), 'de warm-stap vóór het weggaan van het laadscherm staat in één helper');
const iStartNew = ss.indexOf('const startNew = async () => {');
const iContinue = ss.indexOf('const continueGame = ', iStartNew);
ok(iStartNew !== -1 && iContinue > iStartNew && ss.slice(iStartNew, iContinue).includes('warmBeforeFinish(opts'), 'een nieuw spel warmt voor');
ok(/loadBootSave\(world\);[\s\S]{0,220}warmBeforeFinish\(opts, \(\) => \{ startLoadScreen\(world, \{ kind: 'save' \}\); finish\(\); \}\);/.test(ss), 'ook een save warmt voor, vóór zijn eigen laadscherm');
const iSaveScreen = ss.indexOf('function runBootSaveScreen(');
const iMenuScreen = ss.indexOf('function runMenuScreen(');
const saveScreen = iSaveScreen !== -1 && iMenuScreen > iSaveScreen ? ss.slice(iSaveScreen, iMenuScreen) : '';
ok(/warmBeforeFinish\(opts, finish\)/.test(saveScreen) && /warmBeforeFinish\(opts, \(\) => \{ startLoadScreen\(world, \{ kind: 'save' \}\)/.test(saveScreen), 'de opgeslagen-spellen-route warmt ook voor');

// --- verplichte naam (eigenaarsopdracht 13-11, sinds 21-11 eenmalig) en de startkeuze Alleen of Samen: geen time-out of Escape ---
ok(!/ONLINE_START_WAIT_MS/.test(main) && !/waitForOnlineStart/.test(main) && !/closeOnlineStart/.test(main), 'de eerste-startvraag heeft geen time-out of sluitfunctie meer');
ok(!/e\.key !== 'Escape'/.test(main) && !/e\.key === 'Escape'/.test(main.slice(0, main.indexOf('// #749: de boot'))), 'Escape slaat de vraag niet meer over');
ok(/await beginOnlineStartQuestion\(\)/.test(main), 'de boot wacht op de verplichte naam');
ok(/setLoadingStatus\('Kies hoe je speelt'\)/.test(main), 'de laadschermstatus vraagt om de startkeuze (eigenaarsbesluit 21-11; de naam komt eenmalig eerst)');
ok(/Samen spelen: de wereld wordt klaargezet/.test(main) && /'De wereld wordt klaargezet'/.test(main), 'na de keuze meldt de boot Samen of Alleen');
ok(!/requestOpenSamen\(\{ rol: 'gast', lijst: true \}\)/.test(main), 'de geforceerde openbare lijst bij de start is weg');
ok(/sessionBootTick\(world/.test(main), 'de bestaande startzoektocht host/join start automatisch een sessie');
ok(/soloWachtS > 12 && !sessionBootBezig\(world\)/.test(main), 'de solo-fallback start niet terwijl de startzoektocht nog bezig is');
ok(/startSoloHost\(world/.test(main), 'ook een sessie met één speler blijft mogelijk');
// De vraag verschijnt al boven het laadscherm; het laden loopt erachter door en pas
// vlak voor de start wordt het antwoord afgewacht.
ok(/function beginOnlineStartQuestion\(\)/.test(main) && /if \(vraagOnline\) beginOnlineStartQuestion\(\);/.test(main), 'de eerste-startvraag opent al over het laadscherm');
const iVraag = main.indexOf('beginOnlineStartQuestion();');
const iFinish = main.indexOf('await finishLoading();');
ok(iVraag !== -1 && iFinish !== -1 && iVraag < iFinish, 'de vraag staat vóór het einde van het laadscherm');
ok(/await beginOnlineStartQuestion\(\)/.test(main) && /setLoadingStatus\(gekozen === 'samen'/.test(main), 'na de startvragen gaat de boot verder');

// --- #749: de boot heeft een wachter, harde grenzen en rAF-vangnetten ---
ok(/const BOOT_WATCHDOG_MS = \d+;/.test(main) && /function armBootWatchdog\(/.test(main), '#749: de boot heeft een wachter');
// De ladder: één koude tegel kan tijdens de boot read (60 s) + decode (60 s) kosten; de harde
// grens rond loadTileWorld moet daarboven liggen en de wachter daar weer boven (#749).
const bootMs = (naam) => { const m = new RegExp(`const ${naam} = (\\d+);`).exec(main); return m ? Number(m[1]) : NaN; };
ok(bootMs('BOOT_WATCHDOG_MS') === 180000 && bootMs('MAP_LOAD_MS') === 150000, '#749: de bootgrenzen zijn 150 s (tegels) en 180 s (wachter)', `${bootMs('MAP_LOAD_MS')}/${bootMs('BOOT_WATCHDOG_MS')}`);
ok(bootMs('BOOT_WATCHDOG_MS') > bootMs('MAP_LOAD_MS') && bootMs('MAP_LOAD_MS') > 120000, '#749: de ladder is tegelgrens < 150 s < wachter 180 s', `${bootMs('MAP_LOAD_MS')}/${bootMs('BOOT_WATCHDOG_MS')}`);
ok(/^  armBootWatchdog\(\);$/m.test(main), '#749: de wachter start aan het begin van de boot');
ok(/stopBootWatchdog\(\);\n  await waitForStart\(world, ready\);/.test(main), '#749: de wachter stopt als het laden klaar is en op de speler wordt gewacht');
ok(/withDeadline\(loadTileWorld\(/.test(main), '#749: tegels laden heeft een harde grens');
ok(/withDeadline\(loadMap\(/.test(main), '#749: de kaartfallback heeft een harde grens');
ok(/withDeadline\(terrainReady\(\)/.test(main), '#749: terrainReady heeft een deadline');
ok(/document\.hidden/.test(main) && /showBootFailure\(/.test(main) && /Opnieuw laden/.test(main), '#749: een verborgen venster telt niet als hang; de fout is zichtbaar met herladen');
ok(/boot\(\)\.catch\(\(err\) => \{[\s\S]{0,200}stopBootWatchdog\(\);/.test(main), '#749: een afgebroken boot stopt de wachter en toont de fout');
ok(/function afterPaint\(fn\)/.test(ss) && /setTimeout\(afronden, 100\)/.test(ss), '#749: yieldToPaint en de dismiss wachten niet alleen op rAF');
// Een late, alsnog geslaagde boot ruimt de foutstand van de wachter op (rode status + herlaadknop).
ok(/function clearBootError\(\)/.test(ss) && /classList\.remove\('error'\)/.test(ss) && /#boot-reload/.test(ss), '#749: clearBootError haalt de rode status en de herlaadknop weg');
ok(/export async function finishLoading\(\) \{[\s\S]{0,400}clearBootError\(\);/.test(ss), '#749: finishLoading ruimt een late foutstand op');
ok(/export function dismissLoading\(\) \{[\s\S]{0,160}clearBootError\(\);/.test(ss), '#749: dismissLoading ruimt een late foutstand op');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
