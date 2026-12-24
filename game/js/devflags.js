// Hidden developer switches: ?dev (desktop --dev) opens the story dev panel,
// ?storytest (desktop --story-test) runs the automated story test.
// Dev runs keep their own storage so they never touch the player's save,
// settings or prestaties: dev mode reads and writes 'gde-dev:'-prefixed
// keys, the story test keeps everything in memory. Imported by main.js right
// after storagekeys.js, whose old-key migration must see the real storage.
import { PREFIX, DEV_PREFIX } from './storagekeys.js';
import { seededRandom } from './seededrandom.js';

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const STORY_TEST = q.has('storytest');
// ?autoplay[=seed] (Spelbot, #186): playerapi.js opens window.__bot; storage stays in memory, Math.random is seeded
export const AUTOPLAY = q.has('autoplay');
if (AUTOPLAY) Math.random = seededRandom(Number(q.get('autoplay')) || 1);
// the menu spends a timing-dependent number of draws before a game starts (it cuts to another viewpoint every few seconds): the bot run starts the game on a
// fresh seed, so the same seed is the same game (startscreen.js startNew; no effect without ?autoplay)
export function reseedAutoplay() { if (AUTOPLAY) Math.random = seededRandom(Number(q.get('autoplay')) || 1); }
// ?testmenu (testmenu.js) leans on the dev storage too: flipping switches and
// jumping around must never reach the real save.
export const DEV = q.has('dev') || q.has('testmenu') || STORY_TEST || AUTOPLAY;
// The raw query, for testmenulogic.js (the only other reader; it takes it as a string).
export const SEARCH = typeof location !== 'undefined' ? location.search : '';

// Every URL switch the game reads, parsed once. Modules import FLAGS.x instead
// of reading location.search themselves. Boolean flags are on when the name is
// in the URL; value flags hold the string (or null). FLAG_DOCS lists them all
// (also in docs/ONTWIKKELEN.md). A switch is added or removed here only.
const has = (k) => q.has(k);
const val = (k) => (q.has(k) ? q.get(k) : null);
export const FLAGS = Object.freeze({
  dev: DEV,
  storytest: STORY_TEST,
  autoplay: AUTOPLAY,
  stil: has('stil'),
  audiograf: has('audiograf'),
  geenlimiter: has('geenlimiter'),
  noattract: has('noattract'),
  warm: has('warm'),
  warmfilm: has('warmfilm'),
  // AAA30 regie (28-11): de geënsceneerde opening is de standaard; ?oudeopening speelt de oude montage met de twee scènes (testrun, vergelijking). Een testrun met
  // ?storytest of ?autoplay houdt de oude opening, want die loopt zonder camera's en zonder wachttijd (dezelfde regel als de rest van de testharnassen).
  openingfilm: has('openingfilm') || (!has('oudeopening') && !STORY_TEST && !AUTOPLAY),
  oudeopening: has('oudeopening'),
  laadstappen: has('laadstappen'),
  dswereld: val('dswereld'),
  menutest: has('menutest'),
  attract: has('attract'),
  perf: has('perf'),
  spotsonly: has('spotsonly'),
  geenwereldcontroles: has('geenwereldcontroles'),
  ketentest: has('ketentest'),
  trailer: has('trailer'),
  preview: has('preview'),
  benchmark: has('benchmark'),
  benchmarkRuns: val('benchmark'),
  shot: val('shot'),
  cut: val('cut'),
  frames: has('frames'),
  video: has('video'),
  near: val('near'),
  far: val('far'),
  vlakbruggen: has('vlakbruggen'),
  mensen: val('mensen'),
  nobatch: has('nobatch'),
  shaderdebug: has('shaderdebug'),
  noworker: has('noworker'),
  simworker: !has('zonderworker'),
  gfxadvies: has('gfxadvies'),
  gpu: val('gpu'),
  gpuinfo: has('gpuinfo'),
  preset: val('preset'),
  touch: val('touch'),
  pixeldebug: has('pixeldebug'),
  coop: has('coop'),
  marker: val('marker'),
  hitch: has('hitch'),
  simlagen: !has('zonderlagen'),
  simauto: has('simauto'),
  zwartcheck: has('zwartcheck'),
  // on by default (#219); off in the automated tests, which cannot answer the prompt, and with ?zonderreizen
  reizen: has('reizen') || !(has('zonderreizen') || STORY_TEST || AUTOPLAY),
  zonderreizen: has('zonderreizen'),
  testmenu: has('testmenu'),
  brugbotsing: has('brugbotsing'),
  sfxtest: has('sfxtest'),
  perfoff: val('perfoff'),
  vooruitbouw: has('vooruitbouw'), // #1354: gebouwen verder vooruit voorbouwen naar vervoermiddel en snelheid (standaard uit: in twee gepaarde a7-runs meer pop-in binnen 60 m)
  benchwacht: val('benchwacht'),
  dynvast: has('dynvast'),
  startkeuze: val('startkeuze'),
  kamer: val('kamer') || (typeof location !== 'undefined' ? new URLSearchParams(String(location.hash || '').slice(1)).get('kamer') : null),
  moeilijkheid: val('moeilijkheid'),
  livebus: val('livebus'),
  voertuigvoorspel: val('voertuigvoorspel') !== '0', // #1697: standaard aan sinds de rijwaarden meegaan (vparam); ?voertuigvoorspel=0 zet het uit
});

// Prestatiestappen die voor een A/B-meting uit kunnen: ?perfoff=schaduw+actoren (scripts/perf/ab.mjs). Alles staat standaard aan.
const PERF_OFF = new Set((FLAGS.perfoff || '').split(/[+ ]/).filter(Boolean));
// window.__perfOffDyn (a Set, scripts/perf/routes.js route ab) switches steps within one run: the A and B windows of a measurement then feel the same load
export const perfOff = (name) => PERF_OFF.has(name) || (typeof window !== 'undefined' && window.__perfOffDyn !== undefined && window.__perfOffDyn.has(name));

export const FLAG_DOCS = Object.freeze({
  dev: 'Verhaalpaneel op F9; eigen opslag (gde-dev:), raakt je echte savegame niet',
  storytest: 'Geautomatiseerde verhaaltest; opslag alleen in het geheugen',
  autoplay: 'Spelbot (#186): window.__bot (playerapi.js) levert de spelstatus en neemt acties aan; vaste seed (autoplay=seed), opslag alleen in het geheugen',
  stil: 'Geen audio en geen pauze bij verborgen tabblad (testsessies)',
  geenlimiter: 'Geen limiter op het geluid (A/B-test bij knallen of ruis, zie docs/AUDIO-GLITCHES-21-11.md)',
  audiograf: 'Met stil: de audiograaf draait wel, maar eindigt in een gedempte uitgang',
  noattract: 'Sla het aantrekkingsfilmpje en de eerste-start-meting over; een testrun start meteen in de wereld',
  warm: 'Laat het laadscherm het startgebied en de openingsfilm toch voorwarmen in een testrun (die slaat dat anders over), om de laadtijd te meten (--url-flags=warm)',
  laadstappen: 'Zet na het laden een tabel in de console met de duur per laadstap en tel de stappen (opdracht 21-11; alleen voor metingen)',
  dswereld: 'Menging van de wereldkleuren met het designsysteem, 0 tot 1 (worldpalette.js); standaard 0,4, 0 is het oude palet, 1 volledig; alleen voor vergelijken (de wereld leest de waarde zelf uit de URL)',
  vooruitbouw: 'Gebouwen verder vooruit voorbouwen naar vervoermiddel en snelheid (#1354); standaard uit, want in twee gepaarde a7-runs gaf het meer pop-in binnen 60 m',
  openingfilm: 'De geënsceneerde opening (openingfilm.js, filmscript docs/verhaal/OPENING-FILMSCRIPT-21-11.md) is de standaard; bij een fout valt het spel terug op de oude opening. ?openingfilm dwingt hem ook af in een storytest of autoplay-ronde',
  oudeopening: 'Speel de oude opening (montage plus de twee scènes uit cutscenes.js) in plaats van de film (om te vergelijken)',
  warmfilm: 'Rijd de openingsfilm tijdens het laadscherm voor (tour, palette, samples); standaard uit want dat kostte 20 tot 90 s laadtijd en ~400 extra shaderprogrammas (alleen voor A/B-metingen)',
  menutest: 'Houd het oude startscherm voor de QA-harnassen (devtools zet dit bij GDE_MENU_TEST); een gewone start en elke testrun beginnen in de wereld',
  attract: 'Speel het aantrekkingsfilmpje (trailer.js)',
  perf: 'Prestatierun: start meteen in de wereld (geen titelscherm)',
  spotsonly: 'Verhaaltest: alleen de plekkenronde',
  geenwereldcontroles: 'Verhaaltest: sla de zware wereldcontroles (plekken, passages, ring, water) over; devtools zet dit bij GDE_STORY_WERELDCONTROLES=0',
  ketentest: 'Verhaaltest: speel de hele verhaalketen (elke stap, ook de reis- en tussenstappen) en log per stap wat er gebeurt; devtools zet dit bij GDE_STORY_KETEN=1',
  trailer: 'Trailer-opnamemodus',
  preview: 'Trailer-voorbeeld in echte tijd met geluid (cut=teaser of hoofd); houd Spatie ingedrukt om over te slaan',
  benchmark: 'Benchmarkrun; de waarde is het aantal rondes',
  shot: 'Trailer: neem alleen die shot',
  cut: 'Trailer: montagevariant (vol, kort, verhaal, gameplay, teaser, hoofd, ontdek)',
  frames: 'Trailer: sla beeld voor beeld op',
  video: 'Trailer: neem video op (alleen desktop)',
  vlakbruggen: 'Provinciebruggen en viaducten vlak op straatniveau, zonder de hoogteprofielen uit de tegels (om te vergelijken)',
  mensen: 'mensen=oud: de oude, procedurele mensen (noodschakelaar; standaard zijn alle mensen modulair, ADR 0050, modularpeople.js); q: alleen voorbijgangers modulair; q2: ook cutscenes en decorsets',
  near: 'Zet het near-vlak van de camera vast op zoveel meter (0,1 tot 10), in plaats van 0,5 op de grond en groter in de lucht (#917, cameranear.js); voor z-fight-metingen',
  far: 'Zet het far-vlak van de camera vast op zoveel meter (100 tot 20000), in plaats van het afgeleide uit de zichtafstand (#917); voor z-fight-metingen',
  nobatch: 'Zet het samenvoegen van meshes uit (scene3d)',
  shaderdebug: 'Laat three.js shaderfouten controleren',
  noworker: 'Geometrie op de hoofdthread in plaats van in de worker',
  simworker: 'Standaard aan; ?zonderworker zet uit. Simulatie-worker (simhost.js, #58) voor ambient voetgangers; zonder Worker draait dezelfde kern op de hoofdthread. Voertuigen en de echte AI blijven op de hoofdthread',
  gfxadvies: 'Toon het grafische advies ook als de speler al koos',
  gpu: 'Doe alsof de GPU deze renderer-tekst heeft (test van het advies)',
  gpuinfo: 'Opent na 7 seconden het scherm Technische info (videokaart, backend, frametijden); ook Ctrl+Shift+G en Instellingen > Beeld > Diagnose',
  preset: 'Instellingen alleen voor deze sessie, bv. quality:laag,drawDistance:kort',
  pixeldebug: 'Nabewerking verft NaN/Inf-pixels magenta en negatieve HDR-waarden cyaan (issue #35)',
  coop: 'Oude lokale twee-speler-test: speler 2 stuurt de metgezel (coop.js, #95); de gewone Samen spelen-modus staat in het pauzemenu en is er zonder vlag (#554)',
  marker: 'marker=vorm: de vaste 3D-vormen van de wereldmarker in plaats van het zachte glyph',
  touch: 'Raakbediening aan (touch=1) of uit (touch=0), ook zonder touchscherm',
  hitch: 'Meet haperingen (hitchprobe)',
  simauto: "Ook gewone auto's ver van de speler door de simulatieworker laten rijden (simbridge.js, #58); alleen met de worker aan; nog niet standaard tot de meting winst laat zien",
  simlagen: 'Standaard aan; ?zonderlagen zet uit. Verkeer en voetgangers volgens simulatielagen per streek en afstand (simlagen.js)',
  zwartcheck: 'Controleer op zwarte beelden (blackframe)',
  testmenu: 'Testmenu op F10 met alle schakelaars en snelkoppelingen; eigen opslag (gde-dev:), raakt je echte savegame niet',
  sfxtest: 'Geluidstest: paneel met alle effecten, een afstandsschuif en een afspeelknop per effect; F8 verbergt het (#173)',
  brugbotsing: 'Stuurt na een paar seconden een binnenvaartschip tegen de dichtstbijzijnde brug (#9)',
  reizen: 'Reisbeats in het nieuwe verhaal: keuze Meerijden, Zelf rijden of Overslaan bij een sprong (#97); staat standaard aan, uit met zonderreizen en in de testmodi',
  zonderreizen: 'Zet de reisbeats uit (zie reizen)',
  moeilijkheid: "Kaart 'Hoe pittig moet het zijn?' bij een nieuw spel (difficultycard.js, #1169): moeilijkheid=vraag toont hem ook in een testrun; moeilijkheid=ontspannen|standaard|uitdagend zet dat niveau zonder kaart (devtools zet moeilijkheid=standaard in elke testrun)",
  startkeuze: "Startkaart Alleen of Samen spelen (launchchoice.js): startkeuze=alleen slaat de kaart over en speelt alleen, zonder netwerk (devtools zet dit in elke testrun behalve --coop); startkeuze=vraag toont de kaart ook in een testrun (beeld en tests)",
  kamer: 'Uitnodigingslink voor Samen spelen (#kamer=XXXXX-XXXXX of ?kamer=): vraagt eerst of je mee wilt doen; na ja en na naam en toestemming slaat hij de startkeuze en Serverbrowser over (launchchoice.js); geen effect in test- en benchmarkruns',
  dynvast: 'dynvast: de adaptieve kwaliteit staat vast (renderschaal 1, cpuLevel 0): voor beeldtools onder last (beeldregressie, hertest, wereldbugs), zodat een beeld geen terugvalmist toont',
  benchwacht: 'benchwacht=0: de benchmark wacht tussen twee shots niet tot de volgende plek geladen is (de oude meting, om te vergelijken)',
  livebus: 'Live bussen in een testrun (buslive.js testBron): livebus=echt vraagt de echte bron op, livebus=opname speelt het opgenomen antwoord af (livebus/opname-N.pb naast het spel), livebus=blok en livebus=traag doen een geblokkeerde of trage bron na; zonder deze vlag vraagt een testrun nooit iets op',
  voertuigvoorspel: 'Samen spelen (#1697): een gast die zelf stuurt tekent zijn eigen voertuig vooruit (multiplayervoorspel.js eigenVoertuigStand) en trekt het zacht naar de stand van wie het spel opende, met de echte rijwaarden van dat voertuig (bericht vparam); standaard aan, ?voertuigvoorspel=0 zet het uit',
  perfoff: 'A/B-meting: zet prestatiestappen uit, namen gescheiden door +, bv. perfoff=schaduw+actoren (devflags.js, scripts/perf/ab.mjs)',
});


// Clear the ?kamer= invite query parameter from browser history after consuming it
// so a page reload does not rejoin an old room. Kept here so all location.search
// access stays centralized in devflags.js.
export function clearKamerParam(loc = typeof location !== 'undefined' ? location : null, hist = typeof history !== 'undefined' ? history : null) {
  if (!loc || !hist || typeof hist.replaceState !== 'function') return false;
  try {
    const params = new URLSearchParams(loc.search || '');
    const frag = new URLSearchParams(String(loc.hash || '').slice(1));
    if (!params.has('kamer') && !frag.has('kamer')) return false;
    let hash = loc.hash || '';
    if (frag.has('kamer')) { frag.delete('kamer'); hash = frag.toString() ? '#' + frag.toString() : ''; }
    params.delete('kamer');
    const qs = params.toString();
    const next = `${loc.pathname || '/'}${qs ? '?' + qs : ''}${hash}`;
    hist.replaceState(hist.state, '', next);
    return true;
  } catch (e) {
    return false;
  }
}

if (DEV && typeof Storage !== 'undefined' && typeof localStorage !== 'undefined') {
  const mem = new Map();
  const MEM = STORY_TEST || AUTOPLAY;
  const proto = Storage.prototype;
  const get = proto.getItem, set = proto.setItem, remove = proto.removeItem;
  const ours = (store, k) => store === localStorage && typeof k === 'string' && k.startsWith(PREFIX) && !k.startsWith(DEV_PREFIX);
  proto.getItem = function (k) {
    if (!ours(this, k)) return get.call(this, k);
    if (MEM) return mem.has(k) ? mem.get(k) : null;
    return get.call(this, DEV_PREFIX + k);
  };
  proto.setItem = function (k, v) {
    if (!ours(this, k)) return set.call(this, k, v);
    if (MEM) { mem.set(k, String(v)); return undefined; }
    return set.call(this, DEV_PREFIX + k, v);
  };
  proto.removeItem = function (k) {
    if (!ours(this, k)) return remove.call(this, k);
    if (MEM) { mem.delete(k); return undefined; }
    return remove.call(this, DEV_PREFIX + k);
  };
}