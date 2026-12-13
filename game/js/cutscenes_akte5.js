// Het slot van akte 5 (verhaal-eind, #1121): de reisstappen F1 tot en met F6 als cutscript-scènes (zie
// cutscenes_akte1.js voor het formaat van een spec). De specs komen in MORE_SPECS, die missionScene() leest; story.js speelt een
// reisstap met een spec via storyfun.js playStepScene (zonder spec of zonder gelukte opbouw valt hij terug op de gewone praatscène).
// De regels komen uit het verhaal (script.json); hier staat alleen de regie. `on` is het begin van een regel; een regel die niet
// gevonden wordt (een bewerkte tekst) slaat de beat over (scripts/akte5_slot_test.mjs bewaakt dat elke beat zijn regel vindt).
// Maten zijn lokaal aan de plek van de speler: f vooruit, s links (m). Een prop met `face: 270` draait zijn rechterzijde (het luik
// van de wagen) naar de speler toe. Nog niet in beeld bekeken.
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look) => ({ from, to, look, fov: 50, until: 1 });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0.2, shot: 'close', target, dist: 1.2, side: 0.2, fov: 28, ...extra });

// de rij voor het luik: figuranten (bg) die naar de wagen kijken, van het luik af naar links
const QUEUE_LOOKS = ['toerist', 'terras', 'student', 'buurvrouw', 'boer', 'kind', 'toerist', 'terras'];
const queue = (n, f, s0, step = 0.75, prefix = 'rij') => Object.fromEntries(QUEUE_LOOKS.slice(0, n).map((k, i) => [`${prefix}${i + 1}`, { key: k, at: [f, s0 + step * i], face: 270, anim: 'idle', bg: true, noauto: true }]));

// --- F1 Een wagen langs de weg: de aanhanger met het luik, het bierviltje van twaalf dagen geleden ---
S.F1 = {
  // regieronde #1325: de sprekers van voren over de schouder van wie ze aanspreken (geen achterhoofd, geen as-sprong); de aanhanger niet meer als muur voor de lens (coördinator 24-11)
  coverage: 'ots',
  // #1325: Tessa staat schuin naast de aanhanger (niet ervoor): over Tammo's schouder is de aanhanger decor naast haar, geen muur
  duo: { tammo: { at: [-0.4, 1.4], face: 10, anim: 'idle' }, tessa: { at: [3.3, -2.0], face: 20, anim: 'idle' } },
  cast: {},
  props: {
    aanhanger: { kind: 'frituuraanhanger', at: [4.7, 0, 0], face: 270 },
    hek: { kind: 'hek', at: [6.1, 0, 0], face: 90 },
    escapade: { kind: 'auto', at: [-3.6, 4.2, 0], face: 290 },
    viltje: { kind: 'bierviltje', at: [3.75, 0, 1.49], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'prop:aanhanger' }, { actor: 'tammo', face: 'actor:tessa' }],
  beats: [
    { on: 'Tessa. We moeten naar Tinus', actor: 'tammo', walk: [[1.2, 1.2]], speed: 1.0 },
    { on: 'Even.', actor: 'tessa', anim: 'look' },
    { on: 'Dit tekende ik', actor: 'tessa', anim: 'point' },
    { on: 'Het is een tekening met een luik', actor: 'tessa', anim: 'point' },
    { on: 'Het is een tekening met een luik', dt: 0.3, prop: 'viltje', show: true },
    { on: 'Je kijkt naar die wagen', actor: 'tammo', face: 'prop:aanhanger' },
    { on: 'Naar de motor', actor: 'tammo', anim: 'shrug' },
    { on: 'Er zit geen motor in', actor: 'tessa', anim: 'hips' },
    { on: 'Dan naar de trekhaak', dt: 0.9, actor: 'tessa', anim: 'laugh' },
    { on: 'Een snackwagen', actor: 'tessa', anim: 'point' },
    { on: 'Met deze aanhanger', actor: 'tammo', anim: 'look' },
    { on: 'Met zo', dt: 1.2, actor: 'tessa', anim: 'phone' },
  ],
  // CS-C15: de eerste regel krijgt een eigen beeld op de spreker (het openingsbeeld keek naar iemand anders)
  shots: [{ on: 'Tessa. We moeten naar Tinus', shot: 'close', target: 'tammo', dist: 1.6, side: 0.3, fov: 32 }, CLOSE('Dit tekende ik', 'tessa'), CLOSE('Naar de motor', 'tammo', { dist: 1.1 }), CLOSE('Een snackwagen', 'tessa', { dist: 1.15, fov: 26 })],
  // de opening van de voorkant: Tammo loopt naar haar toe en niet van de camera weg
  wide: WIDE([3.2, 4.6, 2.4], [2.6, 3.6, 2.0], 'mid:tammo,tessa@1.2'),
};

// --- F2 De eerste bak: de wagen op blokken in de loods, Tammo eronder, Tessa bij de friteuse ---
S.F2 = {
  // #1325 (S8b): de spreker van voren over de schouder van wie hij aanspreekt (cutscene_lint CS-C13/C06)
  coverage: 'ots', otsSide: -0.55,
  // as-sprongen hersteld (180-gradenregel): deze shots vervangen de gegenereerde (missionScene, spec.shotFix)
  shotFix: [
    { t: 'L2', shot: 'dolly', from: [4.1, 1.46, 1.5], to: [4.26, 0.19, 1.55], look: 'speaker', fov: 34 },
    // CS-C13: Tessa leunt en praat naar Tammo; van voren over zijn schouder (de dolly zag haar rug)
    { t: 'L8+0.2', shot: 'ots', from: 'tammo', target: 'tessa', dist: 2.7, side: 1.0, fov: 42 },
    { t: 'L13+1', shot: 'dolly', from: [3.7, 1.8, 2.3], to: [2, 1.62, 3.2], look: 'mid:tammo,tessa@1.2', fov: 50 },
  ],
  duo: { tammo: { at: [3.8, 2.3], face: 200, anim: 'idle' }, tessa: { at: [2.3, -1.4], face: 0, anim: 'idle' } },
  cast: {},
  props: {
    wagen: { kind: 'snackwagen', at: [6.4, 0.2, 0], face: 270 },
    friteuse: { kind: 'friteuse', at: [3.2, -1.5, 0], face: 270 },
    doos: { kind: 'doos', at: [3.8, 3.4, 0], face: 20 },
  },
  open: [{ actor: 'tammo', anim: 'hurken' }, { actor: 'tessa', face: 'prop:friteuse' }],
  beats: [
    { on: 'Het beslag staat', actor: 'tessa', anim: 'point' },
    { on: 'Doe de friteuse aan', actor: 'tessa', anim: 'point' },
    { on: 'Doe de friteuse aan', dt: 0.2, actor: 'tammo', anim: 'stop' },
    { on: 'Doe de friteuse aan', dt: 0.5, actor: 'tammo', walk: [[2.3, -0.4]], speed: 1.3 },
    { on: 'Is dat een knop of een gebed', actor: 'tammo', face: 'prop:friteuse' },
    { on: 'Is dat een knop of een gebed', dt: 0.3, actor: 'tammo', anim: 'shrug' },
    { on: 'Eerst een knop', actor: 'tessa', anim: 'hips' },
    { on: 'Ik bak. Jij rijdt', actor: 'tessa', anim: 'point' },
    { on: 'Ik bak. Jij rijdt', dt: 1.0, actor: 'tessa', anim: 'lean' },
    { on: 'Dat was mijn plan al', actor: 'tammo', anim: 'nod' },
    { on: 'Sinds wanneer', actor: 'tessa', anim: 'hips' },
    { on: 'Sinds de Escapade', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [CLOSE('Is dat een knop of een gebed', 'tammo', { dist: 1.3, side: 0.6 }), { on: 'Ik bak. Jij rijdt', dt: 0.2, shot: 'dolly', from: [-0.2, -2.6, 1.5], to: [1.0, -2.0, 1.55], look: 'mid:tammo,tessa@1.35', fov: 36 }],
  wide: WIDE([-1.2, 2.6, 2.4], [0.4, 1.8, 2.0], 'mid:tammo,tessa@1.2'),
};

// --- F3 Het recept op papier (canon eigenaar 11-12): Oma Trijntje schrijft het recept van 1953 op en geeft het officieel door; Mem aan tafel, Durk en Douwe in de deur ---
S.F3 = {
  set: 'omakeuken',
  coverage: 'ots',
  cast: {
    trijntje: { key: 'trijntje', at: [2.5, 1.0], face: 185, anim: 'idle', gest: ['talk', 'hips', 'point'] },
    mem: { key: 'mem', at: [2.3, -0.9], face: 175, anim: 'idle', gest: ['talk', 'shrug', 'nod'] },
    durk: { key: 'durk', at: [4.0, 2.7], face: 200, anim: 'idle', gest: ['talk', 'shrug'] },
    douwe: { key: 'douwe', at: [4.0, 1.9], face: 195, anim: 'idle', gest: ['talk', 'shrug'] },
  },
  // het schrift met de bruine kaft (een map uit het register), de oude stempel en de pot mosterd van Mem op het aanrecht
  props: {
    schrift: { kind: 'map', at: [2.55, -0.2, 0.95], face: 90 },
    stempel: { kind: 'stempel', at: [2.6, 0.35, 0.95], face: 0, hidden: true },
    pot: { kind: 'mosterdpot', at: [2.5, -0.75, 0.95] },
  },
  open: [{ actor: 'tessa', face: 'actor:trijntje' }, { actor: 'tammo', face: 'actor:trijntje' }],
  beats: [
    { on: 'Dit is mijn keuken', actor: 'trijntje', anim: 'hips' },
    { on: 'Ga zitten', actor: 'trijntje', anim: 'point' },
    { on: 'Oma, wat is dat voor schrift', actor: 'tessa', face: 'prop:schrift' },
    { on: 'Het recept van 1953', actor: 'trijntje', anim: 'point' },
    { on: 'Het stond nergens', actor: 'tammo', anim: 'shrug' },
    { on: 'Het stond in mijn hoofd', actor: 'trijntje', anim: 'talk' },
    { on: 'Ze heeft het drie keer', actor: 'mem', anim: 'nod' },
    { on: 'Vet, eieren, zout', actor: 'trijntje', anim: 'point' },
    { on: 'Hier tekenen', actor: 'trijntje', anim: 'point' },
    { on: 'Een recept hoeft niet', actor: 'tessa', anim: 'hips' },
    { on: 'Bij mij wel', actor: 'trijntje', anim: 'hips' },
    { on: 'Mogen wij ook soep', actor: 'douwe', anim: 'shrug' },
    { on: 'Dan eet je in de gang', actor: 'mem', anim: 'point' },
    { on: 'Mogen wij dan getuige', actor: 'durk', anim: 'talk' },
    { on: 'Ze mogen', actor: 'mem', anim: 'nod' },
    { on: 'Ze mogen', dt: 0.6, actor: 'tessa', face: 'prop:schrift' },
    { on: 'Ze mogen', dt: 0.9, actor: 'tammo', face: 'prop:schrift' },
    { on: 'Ze mogen', dt: 1.4, prop: 'stempel', show: true },
    { on: 'Dus de wagen is nu een zaak', actor: 'tammo', face: 'actor:trijntje' },
    { on: 'De wagen is van jullie', actor: 'trijntje', anim: 'nod' },
    { on: 'En een tweede eierbal', actor: 'tessa', anim: 'point' },
    { on: 'Dat heb ik jou geleerd', actor: 'mem', anim: 'nod' },
    { on: 'Naast de mijne', actor: 'trijntje', anim: 'hips' },
  ],
  shots: [{ on: 'De wagen is van jullie', dt: 0, shot: 'cut', at: [1.2, 0.7, 1.6], look: 'trijntje@1.5', fov: 32 }],
  wide: WIDE([-3.8, 2.4, 2.6], [-2.2, 1.6, 2.1], 'mid:mem,trijntje@1.2'),
};

// --- F4 Foar mem, achteraan de rij: Jelle zonder limo achteraan, Mem aan zijn arm; "het gaat om de snacks, niet om winnen" (canon eigenaar 11-12);
// zijn goedmaker is de vergunning, zelf gestempeld; daarna staat hij aan de overkant, eerlijk ---
S.F4 = {
  coverage: 'ots',
  closeGap: 1.3,
  // CS-C13: de spreker van voren, niet op zijn achterhoofd (Jelle staat na zijn stap naar voren tussen het duo en Mem)
  shotFix: [
    ...['L9', 'L11', 'L12'].map((t) => ({ t, shot: 'cut', at: [4.1, -0.7, 1.6], look: 'jelle@1.55', fov: 34 })),
    // regel 6: Tammo over Jelles schouder; regel 7 zegt Jelle tegen Mem achter hem, maar hij blijft naar het luik kijken (hij durft haar niet aan te kijken)
    { t: 'L6', shot: 'cut', at: [4.4, 4.6, 1.7], look: 'tammo@1.55', fov: 30 },
    { t: 'L7', shot: 'cut', at: [4.1, -0.7, 1.6], look: 'jelle@1.55', fov: 34 },
    // regel 8: Mem van voren, over Jelles schouder
    { t: 'L8', shot: 'cut', at: [4.4, 0.3, 1.65], look: 'mem@1.5', fov: 32 },
    { t: 'L13', shot: 'cut', at: [3.3, 1.4, 1.6], look: 'tammo@1.55', fov: 34 },
  ],
  duo: { tammo: { at: [5.2, -1.3], face: 90, anim: 'idle' }, tessa: { at: [5.2, -0.1], face: 90, anim: 'idle' } },
  cast: {
    ...queue(5, 4.6, 0.7, 0.6),
    // noauto: Jelle draait niet heen en weer tussen Mem (achter hem) en het luik; hij praat naar het luik, de beats geven zijn gebaren (geen as-sprong)
    jelle: { key: 'jelle', at: [4.6, 4.0], face: 270, anim: 'idle', gest: ['hips', 'shrug', 'shake', 'talk'], noauto: true },
    mem: { key: 'mem', at: [4.6, 4.7], face: 270, anim: 'idle', gest: ['hips', 'talk', 'shake'] },
    durk: { key: 'durk', at: [2.8, 2.0], face: 180, anim: 'idle', gest: ['point', 'talk'] },
    douwe: { key: 'douwe', at: [2.8, 2.8], face: 180, anim: 'idle', gest: ['shrug', 'talk'] },
  },
  // #1146 (CS-C12): de wagen schuin achter het duo (zoals F5). Jelle brengt de gestempelde vergunning zelf mee
  props: {
    wagen: { kind: 'snackwagen', at: [8.6, -5.4, 0], face: 300 },
    vergunning: { kind: 'briefje', at: [4.6, 4.0, 1.0], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'actor:jelle' }, { actor: 'tammo', face: 'actor:jelle' }],
  beats: [
    { on: 'Eén eierbal', actor: 'jelle', anim: 'point' },
    { on: 'Je staat achteraan', actor: 'tessa', anim: 'hips' },
    { on: 'Ik had een vergunning', actor: 'jelle', anim: 'shrug' },
    { on: 'Gewoon in de rij', actor: 'durk', anim: 'point' },
    { on: 'Je mag hem één klap', actor: 'tessa', anim: 'point' },
    { on: 'Dat staat niet in de vergunning', actor: 'jelle', anim: 'shake' },
    { on: 'Ik heb ook geen vergunning', actor: 'tammo', anim: 'shrug' },
    { on: 'Ik heb ook geen vergunning', dt: 0.8, actor: 'jelle', walk: [[3.7, 3.9], [3.6, 0.9]], speed: 1.6 },
    { on: 'Ik heb ook geen vergunning', dt: 0.8, actor: 'mem', walk: [[3.7, 4.6], [3.6, 1.7]], speed: 1.6 },
    { on: 'Ik wilde winnen', dt: 0.2, actor: 'jelle', anim: 'shrug' },
    { on: 'Het gaat om de snacks', actor: 'mem', anim: 'talk' },
    { on: 'En uw vergunning', actor: 'jelle', carry: 'vergunning' },
    { on: 'En uw vergunning', dt: 0.3, prop: 'vergunning', show: true },
    { on: 'Een euro vijftig', actor: 'tessa', anim: 'point' },
    { on: '...Ik heb nog nooit', actor: 'jelle', anim: 'shrug' },
    { on: 'Volgende zomer sta ik daar', actor: 'jelle', anim: 'point' },
    { on: 'Volgende zomer sta ik daar', dt: 0.6, actor: 'mem', anim: 'nod' },
    { on: 'Dan bakken wij harder', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Een euro vijftig', 'tessa', { dist: 1.25, dt: 0 })] /* CS-R03: de snee op het begin van Tessa's regel */,
  crowd: { shape: 'line', pts: [[12, -8], [12, 10]], count: 12, side: 3, spread: 2.5, seed: 2130, key: 'cut:slot4' },
  wide: { from: [-0.4, 1.4, 2.8], to: [1.0, 0.8, 2.4], look: 'mid:tessa,jelle@1.3', fov: 62, until: 1 },
};

// --- F5 Een avond voor twee: de stille scène bij zonsondergang (canon eigenaar 11-12): de soeppan van Beppe op de plank in de wagen, het horloge in zijn pet,
// de handschoen terug, de vijf woorden, een korte kus: ze worden een stel. Twee kratten aan de kade, de duif draait rondjes en landt op de wagen ---
S.F5 = {
  // regieronde #1325: ze zitten naast elkaar met de rug naar de wagen; elke camera staat aan hun voorkant. Zonsondergang (gouden uur), warmer vanaf de vijf woorden
  coverage: 'front', front: { f: 1.5, h: 1.15, lookH: 1.1, fov: 30 },
  light: 'gouden-uur',
  lights: [{ on: 'Ik wil bij jou blijven', light: 'warm-intiem' }],
  duo: { tammo: { at: [3.4, -0.3], face: 180, anim: 'idle', sit: 0.4 }, tessa: { at: [3.4, 0.6], face: 180, anim: 'idle', sit: 0.4 } },
  cast: {},
  props: {
    wagen: { kind: 'snackwagen', at: [7.4, -4.6, 0], face: 60 }, // #1325: schuin achter hen, niet als muur achter hun hoofden
    krat1: { kind: 'doos', at: [3.4, -0.3, 0], face: 0 },
    krat2: { kind: 'doos', at: [3.4, 0.6, 0], face: 0 },
    deken: { kind: 'deken', at: [3.0, 0.15, 0], face: 0 },
    duif: { kind: 'duif', at: [7.4, -4.6, 3.0], face: 0 },
    // de soeppan van Beppe (h15-jas) op de plank boven het luik, aan de kant van de kade
    pan: { kind: 'soepketel', at: [6.0, -2.9, 1.2], face: 240 },
    // regie H11 tot H16 (28-11): de voorwerpen van de stille scène: het horloge van zijn opa, de handschoen en de koeienbel van de wagen
    horloge: { kind: 'zakhorloge', at: [3.4, 0.1, 0.45] },
    handschoen: { kind: 'handschoen', at: [3.3, -0.3, 0.45] },
    koeienbel: { kind: 'koeienbel', at: [6.7, -3.6, 1.35], face: 90, hidden: true },
  },
  open: [{ actor: 'tammo', carry: 'horloge' }, { actor: 'tessa', face: 'actor:tammo' }],
  beats: [
    { on: 'Beppe\'s pan staat', actor: 'tammo', face: 'prop:pan' },
    { on: 'Het loopt vijf minuten voor', dt: 0.6, actor: 'tammo', drop: 'horloge' },
    { on: 'Het loopt vijf minuten voor', actor: 'tessa', anim: 'point' },
    { on: 'De goede minuten', actor: 'tammo', anim: 'nod' },
    { on: 'Je handschoen', actor: 'tammo', anim: 'point' },
    { on: 'Die zat al een zomer', dt: 0.3, actor: 'tessa', carry: 'handschoen' },
    { on: 'Die zat al een zomer', actor: 'tessa', anim: 'nod' },
    { on: 'Ik wil bij jou blijven', actor: 'tammo', anim: 'nod' },
    { on: 'Vijf woorden', actor: 'tessa', anim: 'laugh' },
    // de kus: kort, ze buigen naar elkaar toe; de duif landt op het dak van de wagen en de koeienbel komt in beeld
    { on: 'Dus.', actor: 'tessa', anim: 'lean' },
    { on: 'Dus.', actor: 'tammo', anim: 'lean' },
    { on: 'Dus.', dt: 0.2, prop: 'koeienbel', show: true },
    { on: 'Zijn we nu een stel', actor: 'tammo', face: 'actor:tessa' },
    { on: 'Een stel met een wagen', actor: 'tessa', anim: 'laugh' },
    { on: 'Kon veel minder', actor: 'tessa', anim: 'lean' },
  ],
  shots: [
    { on: 'Ik wil bij jou blijven', dt: 0.1, shot: 'dolly', from: [-0.6, 2.2, 1.4], to: [0.6, 1.6, 1.3], look: 'mid:tammo,tessa@0.95', fov: 34 },
    // ze zitten (kop op ca. 1,1 m): een gewone close mikt te hoog, dus eigen standpunten met een kijkhoogte
    { on: 'Vijf woorden', dt: 0.2, shot: 'cut', at: [1.6, -0.2, 1.2], look: 'mid:tammo,tessa@1.1', fov: 38 },
    { on: 'Zijn we nu een stel', dt: 0, shot: 'cut', at: [1.6, -0.2, 1.2], look: 'mid:tammo,tessa@1.1', fov: 34 },
    { on: 'Kon veel minder', dt: -0.2, shot: 'cut', at: [1.9, 1.0, 1.15], look: 'tessa@1.1', fov: 30 },
  ],
  wide: WIDE([-0.8, 0.4, 1.9], [0.4, 0.2, 1.5], 'mid:tammo,tessa@0.9'),
};

// --- h16-vrijdag Een gewone vrijdag (de speelbare epiloog, canon eigenaar 11-12): de wagen draait op de Vismarkt; Berend, Henk, Veldkamp en
// Hoofdagent Wolthuis komen langs; Jelle opent zijn kraam aan de overkant. Duo achter het luik (de speler en de metgezel), de rij ervoor ---
S['h16-vrijdag'] = {
  coverage: 'ots',
  light: 'ochtend',
  duo: { tammo: { at: [5.2, -1.3], face: 90, anim: 'idle' }, tessa: { at: [5.2, -0.1], face: 90, anim: 'idle' } },
  cast: {
    berend: { key: 'berend', at: [4.4, 1.3], face: 270, anim: 'idle', gest: ['talk', 'nod', 'point'] },
    henk: { key: 'henk', at: [3.6, 2.3], face: 270, anim: 'idle', gest: ['talk', 'shrug', 'point'] },
    veldkamp: { key: 'veldkamp', at: [2.6, -2.8], face: 30, anim: 'idle', gest: ['talk', 'nod'] },
    hilda: { key: 'hilda', at: [3.4, -0.9], face: 300, anim: 'idle', gest: ['talk', 'point', 'nod'] },
    jelle: { key: 'jelle', at: [-6.5, 4.5], face: 330, anim: 'idle', gest: ['wave', 'point', 'hips'] },
    durk: { key: 'durk', at: [-7.2, 3.4], face: 330, anim: 'idle', bg: true },
    douwe: { key: 'douwe', at: [-7.4, 5.6], face: 330, anim: 'idle', bg: true },
    ...queue(3, 2.6, 3.2, 0.7),
  },
  props: {
    wagen: { kind: 'snackwagen', at: [8.6, -5.4, 0], face: 300 },
    pan: { kind: 'soepketel', at: [7.6, -4.2, 1.55], face: 300 },
    duif: { kind: 'duif', at: [2.6, -2.6, 1.6], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'actor:berend' }, { actor: 'tammo', face: 'actor:berend' }],
  beats: [
    { on: 'Elf uur', actor: 'tessa', anim: 'point' },
    { on: 'Het was al open', actor: 'tammo', anim: 'shrug' },
    { on: 'Eén. Met mosterd', actor: 'berend', anim: 'point' },
    { on: 'Het luik piept', actor: 'henk', anim: 'point' },
    { on: 'Hij piept al een week', actor: 'tammo', anim: 'shrug' },
    { on: 'Dan is hij ingereden', actor: 'henk', anim: 'shrug' },
    { on: 'Weer naar jou', dt: -0.6, prop: 'duif', show: true },
    { on: 'Weer naar jou', actor: 'veldkamp', anim: 'talk' },
    { on: 'Hij is gewoon populair', actor: 'tessa', anim: 'laugh' },
    { on: 'Gestempeld, gedateerd', actor: 'hilda', anim: 'point' },
    { on: 'Ik neem er twee', actor: 'hilda', anim: 'nod' },
    { on: 'Goedemorgen, buren', actor: 'jelle', anim: 'wave' },
    { on: 'Goedemorgen, buren', dt: 0.3, actor: 'tessa', face: 'actor:jelle' },
    { on: 'Goedemorgen, buren', dt: 0.3, actor: 'tammo', face: 'actor:jelle' },
    { on: 'Dat is tegen de regels', actor: 'tessa', anim: 'hips' },
    { on: 'Ik heb het nagekeken', actor: 'jelle', anim: 'point' },
    { on: 'Dan wordt het een mooie zomer', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Eén. Met mosterd', 'berend', { dist: 1.3, dt: -0.1 }), CLOSE('Het luik piept', 'henk', { dist: 1.3, dt: -0.1 }), { on: 'Goedemorgen, buren', dt: 0, shot: 'cut', at: [-2.4, 2.4, 1.7], look: 'jelle@1.55', fov: 34 }, { on: 'Dan wordt het een mooie zomer', dt: 0, shot: 'cut', at: [3.6, -2.4, 1.6], look: 'tammo@1.55', fov: 34 }],
  // de laatste regel blijft op Tammo's close (geen kraanshot dat hem uit beeld haalt, CS-R03)
  noEnd: true,
  crowd: { shape: 'line', pts: [[12, -8], [12, 10]], count: 10, side: 3, spread: 2.5, seed: 1611, key: 'cut:epiloog' },
  wide: { from: [-0.4, 1.4, 2.8], to: [1.0, 0.8, 2.4], look: 'mid:tessa,berend@1.3', fov: 60, until: 1 },
};

// --- h16-bankje Het laatste bankje (de speelbare epiloog, canon eigenaar 11-12): Tammo alleen op het laatste bankje van Grunn bij Beppe's huis, met twee eierballen ---
S['h16-bankje'] = {
  // Tessa is bij de wagen gebleven: Tammo alleen, zij verborgen en zonder dekking (spec.solo, zoals Tessa alleen in M21)
  solo: 'tammo',
  light: 'gouden-uur',
  // het laatste bankje (beppe_garden.js beppeSpots 'bankje'); zonder die plek speelt de scène bij Beppe's huis
  place: { spot: 'bankje', at: [53.24027, 6.49470], facing: 180 },
  lead: 1.2,
  tail: 2.0,
  duo: { tammo: { at: [0.0, 0.0], face: 0, anim: 'idle', sit: 0.46 }, tessa: { at: [-6, -6], face: 0, anim: 'idle' } },
  cast: {},
  props: {
    bakje: { kind: 'dienblad', at: [0.0, 0.55, 0.48], face: 0 },
    duif: { kind: 'duif', at: [0.0, -0.75, 0.95], face: 90, hidden: true },
  },
  open: [{ actor: 'tammo', face: 0 }],
  beats: [
    { on: 'Dag, beppe', dt: -0.8, prop: 'duif', show: true },
    { on: 'Dag, beppe', actor: 'tammo', anim: 'nod' },
    { on: 'Dag, beppe', dt: 1.4, actor: 'tammo', anim: 'point' },
    { on: 'We zijn samen', actor: 'tammo', face: 'prop:duif' },
    { on: 'We zijn samen', dt: 1.6, actor: 'tammo', anim: 'shrug' },
  ],
  shots: [CLOSE('We zijn samen', 'tammo', { dist: 1.3, fov: 28 })],
  wide: WIDE([5.6, 3.6, 2.2], [4.8, 2.8, 1.9], 'tammo@1.0'),
};

// --- F6 De kaart op het luik: eenenveertig rode stippen tegen een blauwe; de overgang naar het eindspel ---
S.F6 = {
  // regieronde #1325: de sprekers van voren over de schouder van wie ze aanspreken (geen achterhoofd, geen as-sprong); de kaart op het luik in het avondlicht
  coverage: 'ots',
  light: 'avond-buiten',
  duo: { tammo: { at: [4.3, -3.4], face: 90, anim: 'idle' }, tessa: { at: [4.3, -1.8], face: 270, anim: 'idle' } },
  cast: {},
  props: {
    wagen: { kind: 'snackwagen', at: [6.4, -2.6, 0], face: 270 },
    kaart: { kind: 'kaart', at: [5.5, -2.6, 1.15], face: 270 },
    radio: { kind: 'radio', at: [5.5, -1.6, 1.15], face: 270 },
    escapade: { kind: 'auto', at: [-3.6, -7.4, 0], face: 20 }, // #1325: verder weg, ze lopen er niet meer doorheen
  },
  open: [{ actor: 'tessa', face: 'prop:kaart' }, { actor: 'tammo', face: 'prop:kaart' }],
  beats: [
    { on: 'Eenenveertig tegen één', actor: 'tessa', anim: 'point' },
    { on: 'Eén stip. Maar wel de onze', actor: 'tammo', anim: 'shrug' },
    { on: 'Wij hebben een wagen', actor: 'tessa', anim: 'point' },
    { on: 'En een Escapade met karakter', actor: 'tammo', face: 'prop:escapade' },
    { on: 'Mevrouw Tessa', dt: 0.3, actor: 'tessa', anim: 'phone' },
    { on: 'Wedstrijd. Foar mem', actor: 'tessa', anim: 'nod' },
    { on: 'Het is half tien', actor: 'tammo', face: 'prop:radio' },
    { on: 'Alles blijft open', actor: 'tammo', anim: 'point' },
    { on: 'En de wagen. Hij rijdt', actor: 'tessa', anim: 'hips' },
    { on: 'Dan rijden we', actor: 'tammo', walk: [[-1.4, -4.4]], speed: 1.4 },
    { on: 'Dan rijden we', dt: 0.4, actor: 'tessa', walk: [[-1.9, -3.6]], speed: 1.4 },
    { on: 'Eerst de Hereweg', dt: 0.6, actor: 'tammo', face: 'prop:escapade' },
  ],
  // #1325: Tessa's eerste regel van voren (de close-up toont nu het gezicht); de rest uit de ots-dekking
  shots: [CLOSE('Eenenveertig tegen één', 'tessa', { dist: 1.6, side: 0.3, fov: 30 })],
  wide: { ...WIDE([0.2, 1.2, 2.6], [1.2, 0.2, 2.2], 'mid:tessa,tammo@1.2'), until: 0 },
};
