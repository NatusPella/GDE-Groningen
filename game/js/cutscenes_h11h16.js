// De reisscènes van H11 tot en met H16 (28-11, #1404, #1406): de stappen van het slot die als kale ondertitels speelden, nu als
// geregisseerde scènes (cutscenes_akte1.js legt het formaat van een spec uit). De regels komen uit het verhaal (script.json);
// hier staat alleen de regie: wie waar staat, de voorwerpen uit de tekst, de camera per regel en de vaste scèneplek.
//
// `place` is de vaste plek van de scène (storyfun.js playStepScene): op de echte kaart gecontroleerd (scripts/h11h16_plekken_test.mjs en
// scripts/qa/h11h16_plek_zoeker.mjs), op een weg of plein en niet in een veld, een steeg of een gebouw. `at` is [breedtegraad, lengtegraad],
// `heading` de kijkrichting in graden van het noorden (met de klok mee); `spot` een plek die het spel zelf bepaalt (scenespot.js).
// `lead` en `tail`: seconden stilte voor de eerste en na de laatste regel (een scène met bijna geen gesproken regels).
// Samen spelen: een stap is per speler; de scène speelt lokaal bij wie de stap speelt (storyfun.js), niets gaat over het net.
// Maten in een spec zijn lokaal aan het anker: f vooruit, s links (m). Nog niet in beeld bekeken (zie het issue).
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, until = 1) => ({ from, to, look, fov: 50, until });
const CLOSE = (on, target, extra = {}) => ({ on, dt: -0.05, shot: 'close', target, dist: 1.25, side: 0.2, fov: 28, ...extra });

// --- h11-mem Appjes uit Friesland: de avond in de flat; speelt als thuisavond (story.js homeScene, cutscenes.js flatScene 'mem') ---
// --- h15-brief Post voor de heer en mevrouw: idem, variant 'brief' ---
// (geen spec: de flat is een eigen set; de variant staat in cutscenes.js FLAT_VARIANTS en het stappenplan in storyarc_nieuw.js homeScene.variant)

// --- h11-inschrijving: het Loket in het Stadhuis (dezelfde set als M03), Jelle stempelt zelf met een zucht ---
S['h11-inschrijving'] = {
  coverage: 'ots',
  set: 'loket',
  place: { at: [53.21852, 6.5666], lat: 53.21852, lon: 6.5666, heading: 90 },
  duo: { tammo: { at: [0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    loketbediende: { key: 'loketbediende', at: [4.8, 0.7], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips'] },
    jelle: { key: 'jelle', at: [4.8, -0.7], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips'] },
    wachter1: { key: 'femke', at: [1.8, 2.6], face: 330, anim: 'phone', bg: true },
    wachter2: { key: 'harm', at: [2.6, -2.4], face: 20, anim: 'lean', bg: true },
  },
  props: {
    stempel: { kind: 'stempel', at: [4.4, -0.7, 1.1] },
    // het bord boven het glas is de tekst van de regie: INSCHRIJVING NOORDELIJKE SNACKPRIJS
    bord: { kind: 'bord', at: [2.2, 3.4, 0], face: 250 },
  },
  open: [{ actor: 'jelle', carry: 'stempel' }, { actor: 'loketbediende', face: 'actor:tessa' }, { actor: 'jelle', gaze: 'actor:tammo' }, { actor: 'wachter1', gaze: 'actor:tessa' }],
  beats: [
    { on: 'Inschrijving voor de', actor: 'loketbediende', anim: 'talk' },
    { on: 'Een wagen hebben we nog niet', actor: 'tessa', anim: 'shrug' },
    { on: 'Zonder wagen vervalt', actor: 'loketbediende', anim: 'point' },
    { on: 'Klein gedrukt', actor: 'tammo', anim: 'nod' },
    { on: 'De voorzitter van de Commissie', actor: 'jelle', face: 'actor:tessa' },
    { on: 'De voorzitter van de Commissie', dt: 0.2, actor: 'jelle', anim: 'talk' },
    // hij stempelt: de stempel gaat omlaag en de klap valt op "Ingeschreven"
    { on: 'Ingeschreven', dt: 0.3, actor: 'jelle', anim: 'kloppen', dur: 1.2 },
    { on: 'Ingeschreven', dt: 1.9, actor: 'jelle', anim: 'zuchten' },
    { on: 'Hij zucht', dt: 0.3, actor: 'tessa', face: 'actor:jelle' },
    { on: 'Dat deed hij nog niet', actor: 'tammo', face: 'actor:jelle' },
    { on: 'Dat deed hij nog niet', dt: 0.2, actor: 'tammo', anim: 'look' },
    { on: 'Bezwaar tegen uw inschrijving', actor: 'jelle', anim: 'talk' },
    { on: 'Bezwaar tegen uw inschrijving', dt: 0.3, actor: 'jelle', drop: 'stempel' },
    { on: 'Gefeliciteerd', actor: 'loketbediende', anim: 'nod' },
    { on: 'Wij zijn ingeschreven', actor: 'tessa', anim: 'cheer' },
    { on: 'We hebben een auto', actor: 'tammo', anim: 'shrug' },
    { on: 'Zonder luik', actor: 'tessa', anim: 'hips' },
  ],
  shots: [
    CLOSE('Ingeschreven', 'jelle', { dist: 1.35 }),
    // de laatste regel is kort: haar shot begint iets eerder, zodat het slotbeeld pas na 1,2 s volgt (CS-C14)
    { on: 'Zonder luik', dt: -0.2, shot: 'ots', from: 'tammo', target: 'tessa', dist: 1.7, side: -0.55, fov: 34 },
  ],
  wide: { from: [-3.6, 3.0, 3.0], to: [-1.8, 2.4, 2.5], look: 'mid:loketbediende,jelle@1.3', fov: 52, until: 1 },
};

// --- h12-hoving: de Gouden Eierbal onder het doek; mevrouw Hoving sluit haar koffer, Tammo zegt niets (en dat is een antwoord) ---
S['h12-hoving'] = {
  coverage: 'ots',
  light: 'avond-buiten',
  lights: [{ on: 'Mijn opa stond', light: 'warm-intiem' }],
  place: { at: [53.2126, 6.5742], lat: 53.2126, lon: 6.5742, heading: 90 },
  lead: 1.2,
  duo: { tammo: { at: [0.4, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.4, -0.7], face: 0, anim: 'idle' } },
  cast: {
    bewaarder: { key: 'bewaarder', at: [3.4, 0.2], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug'] },
  },
  props: {
    // de bal staat onder een doek op een voetstuk, de koffer staat open voor haar voeten
    vitrine: { kind: 'vitrinedoek', at: [4.6, -1.6, 0], face: 180 },
    koffer: { kind: 'koffer', at: [3.2, 1.3, 0], face: 90 },
  },
  open: [{ actor: 'bewaarder', face: 'prop:koffer' }, { actor: 'tessa', face: 'actor:bewaarder' }, { actor: 'tammo', face: 'prop:vitrine' }],
  beats: [
    { on: 0, actor: 'bewaarder', anim: 'bukken', dur: 1.8 },
    { on: 'De Gouden Eierbal staat', dt: 0.2, actor: 'bewaarder', face: 'actor:tessa' },
    { on: 'De Gouden Eierbal staat', dt: 0.5, actor: 'bewaarder', anim: 'point' },
    { on: 'Wie let er op', actor: 'tessa', anim: 'look' },
    { on: 'Het alarm. En de bewaker', actor: 'bewaarder', anim: 'shrug' },
    { on: 'Waar gaat u heen', actor: 'tammo', face: 'actor:bewaarder' },
    { on: 'Op reis, met de trein', actor: 'bewaarder', carry: 'koffer' },
    { on: 'Op reis, met de trein', dt: 0.3, actor: 'bewaarder', anim: 'hips' },
    { on: 'Wie de bal bewaart', actor: 'bewaarder', anim: 'point' },
    { on: 'Dus wie hem steelt', actor: 'tessa', anim: 'point' },
    { on: 'Ik zei niets over stelen', actor: 'bewaarder', anim: 'shake' },
    { on: 'Als iemand die bal steelt', actor: 'tessa', face: 'actor:tammo' },
    { on: 'Wij bewaken hem', actor: 'tammo', anim: 'nod' },
    { on: 'Na het Ontzet', actor: 'tessa', anim: 'talk' },
    { on: 'Mijn opa stond', actor: 'tammo', face: 'prop:vitrine' },
    { on: 'Mijn opa stond', dt: 0.5, actor: 'tammo', anim: 'look' },
    { on: 'Je opa huilde', actor: 'tessa', anim: 'laugh' },
    { on: 'Dat was verlies', actor: 'tammo', face: 'actor:tessa' },
    { on: '…Je mag nee zeggen', actor: 'tessa', anim: 'lean' },
    { on: 'Ik zeg niks', actor: 'tammo', face: 'prop:vitrine' },
    { on: 'Ik zeg niks', dt: 0.4, actor: 'bewaarder', walk: [[7.2, -2.6]], speed: 0.7 },
  ],
  shots: [
    // de koepel onder het doek in beeld terwijl zij erover vertelt: zij en de koepel samen (zij blijft in beeld)
    { on: 'De Gouden Eierbal staat', dt: 1.6, shot: 'cut', at: [1.6, -2.6, 1.55], look: 'mid:bewaarder,vitrine@1.1', fov: 40 },
    CLOSE('Op reis, met de trein', 'bewaarder', { dist: 1.3 }),
    CLOSE('Mijn opa stond', 'tammo', { dist: 1.2, fov: 26, side: -0.3 }),
  ],
  wide: WIDE([-3.6, 3.2, 2.8], [-2.0, 2.4, 2.4], 'mid:bewaarder,vitrine@1.2'),
};

// --- h12-henk: Garage Knalpot, het krijtbord met de plattegrond van het museum, een ladder en één koekje ---
S['h12-henk'] = {
  coverage: 'ots',
  light: 'avond-buiten',
  place: { at: [53.17282, 6.60485], lat: 53.17282, lon: 6.60485, heading: 180 },
  duo: { tammo: { at: [0.6, 1.0], face: 10, anim: 'idle' }, tessa: { at: [0.6, -0.8], face: 350, anim: 'idle' } },
  cast: {
    henk: { key: 'henk', at: [3.6, 0.1], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug'] },
  },
  props: {
    bord: { kind: 'krijtbord', at: [4.8, 1.8, 0], face: 215 },
    ladder: { kind: 'ladder', at: [1.8, 2.0, 0], face: 0 },
    plattegrond: { kind: 'map', at: [0.6, -0.8, 1.0], hidden: true },
    autootje: { kind: 'auto', at: [-1.6, -5.6, 0], face: 70 },
    zender: { kind: 'radio', at: [3.0, 0.4, 1.0], hidden: true },
  },
  open: [{ actor: 'tessa', carry: 'plattegrond' }, { actor: 'tammo', face: 'prop:ladder' }, { actor: 'henk', face: 'actor:tammo' }],
  beats: [
    { on: 'Henk Pol. Garage Knalpot', actor: 'henk', anim: 'hips' },
    { on: 'Jullie willen een bal pakken', actor: 'henk', anim: 'point' },
    { on: 'Wij nemen hem mee', actor: 'tessa', anim: 'talk' },
    { on: 'Dat is een mooie zin', actor: 'henk', anim: 'nod' },
    { on: 'Jij houdt de ladder', actor: 'henk', face: 'actor:tammo' },
    { on: 'Jij houdt de ladder', dt: 0.3, actor: 'henk', anim: 'point' },
    { on: 'Jij houdt de ladder', dt: 1.2, actor: 'tammo', walk: [[1.3, 1.8]], speed: 1.0 },
    { on: 'Ik lees de plattegrond', actor: 'tessa', face: 'prop:bord' },
    { on: 'Ik lees de plattegrond', dt: 0.4, actor: 'tessa', anim: 'look' },
    { on: 'Zo ken ik jullie', actor: 'henk', anim: 'laugh' },
    { on: 'En ik zet een zender', actor: 'henk', face: 'prop:autootje' },
    { on: 'En ik zet een zender', dt: 0.3, actor: 'henk', anim: 'point' },
    { on: 'En ik zet een zender', dt: 0.3, prop: 'zender', show: true },
  ],
  shots: [CLOSE('Jij houdt de ladder', 'henk', { dist: 1.35 }), CLOSE('Ik houd de ladder', 'tammo', { dist: 1.3 }), CLOSE('En ik zet een zender', 'henk', { dist: 1.5, side: -0.3 })],
  wide: WIDE([-3.4, 2.4, 2.6], [-1.8, 1.8, 2.3], 'mid:henk,bord@1.2'),
};

// --- h13-bankje: Beppe's tuinbankje (de echte bank van de tuin), thee en de duiven; Tessa loopt naar de duiventil en komt terug met een duif ---
// Het anker is het tuinbankje van de wereld (scenespot.js), +f kijkt de weg op; het huis staat achter Beppe, de duiventil van de tuin ligt op
// ongeveer (3,8; -7,8) (beppe_rules.js housePoint 9,4; -2,6).
const BEPPE_TUIN = { spot: 'tuinbankje', fallback: { at: [53.234, 6.49], lat: 53.234, lon: 6.49, heading: 270 } };
S['h13-bankje'] = {
  coverage: 'ots',
  light: 'gouden-uur',
  lights: [{ on: 'Zeg het niet te laat', light: 'warm-intiem' }],
  place: BEPPE_TUIN,
  lead: 1.0,
  tail: 1.6,
  duo: { tammo: { at: [1.9, 0.5], face: 180, anim: 'idle' }, tessa: { at: [2.3, -1.2], face: 250, anim: 'idle' } },
  cast: {
    beppe: { key: 'beppe', at: [0.0, 0.0], face: 0, anim: 'idle', sit: 0.46, gest: ['talk', 'hips', 'point'], carry: 'thee' },
  },
  props: {
    thee: { kind: 'theekop', at: [0.0, 0.0, 0.7] },
    duif: { kind: 'duif', at: [3.4, -7.4, 1.0], hidden: true },
  },
  open: [{ actor: 'beppe', carry: 'thee' }, { actor: 'tessa', face: 'actor:beppe' }],
  beats: [
    { on: 0, actor: 'tessa', walk: [[3.2, -7.2]], speed: 1.15 },
    { on: 'Ga zitten, jonge', actor: 'beppe', anim: 'talk' },
    { on: 'Hoe gaat het, beppe', actor: 'tammo', anim: 'nod' },
    { on: 'Goed. Ik word oud', actor: 'beppe', anim: 'shrug' },
    { on: 'Kijk naar haar', actor: 'beppe', gaze: 'actor:tessa' },
    { on: 'Kijk naar haar', dt: 0.3, actor: 'tammo', face: 'actor:tessa' },
    { on: 'Kijk naar haar', dt: 0.3, actor: 'tessa', anim: 'talk' },
    { on: 'Dat doet ze vaker', actor: 'tammo', anim: 'laugh' },
    { on: 'Zeg het niet te laat', actor: 'beppe', gaze: 'actor:tammo' },
    { on: 'Zeg het niet te laat', dt: 0.2, actor: 'tammo', face: 'actor:beppe' },
    { on: 'Wat moet ik zeggen', actor: 'tammo', anim: 'look' },
    { on: 'Dat weet je zelf', actor: 'beppe', anim: 'drinken' },
    { on: 'Dat weet je zelf', dt: 0.2, prop: 'duif', show: true },
    { on: 'Dat weet je zelf', dt: 0.4, actor: 'tessa', carry: 'duif' },
    { on: 'Dat weet je zelf', dt: 0.5, actor: 'tessa', walk: [[2.6, -1.6]], speed: 1.0 },
  ],
  shots: [CLOSE('Zeg het niet te laat', 'beppe', { dist: 1.2, fov: 26 }), CLOSE('Wat moet ik zeggen', 'tammo', { dist: 1.2, fov: 26, side: -0.25 })],
  wide: WIDE([6.4, 4.4, 2.6], [5.6, 3.4, 2.2], 'mid:beppe,tammo@1.2'),
};

// --- h14-perron: Station Veendam, bijna zonder woorden: een kaartje van een koe, een hand tegen het raam, een minuut te laat ---
// Het anker staat op het perron met +f langs het perron; de trein staat aan de linkerkant (s 2,1 tot 5,1) en rijdt naar -f weg, langs Tammo.
// Handgemaakte camera (manual): de scène heeft twee gesproken regels en 5,5 s stilte ervoor (lead), dus de dekking volgt de handeling.
S['h14-perron'] = {
  manual: true,
  light: 'avond-buiten',
  // het perron van Station Veendam: het spoor ligt 3,6 m rechts van het anker en loopt langs +f (kompaskoers 33); de trein rijdt naar -f weg
  place: { at: [53.105, 6.88627], lat: 53.105, lon: 6.88627, heading: 33 },
  lead: 5.5,
  tail: 4.5,
  duo: { tammo: { at: [-9.0, 0.9], face: 0, anim: 'run' }, tessa: { at: [1.2, 1.95], face: 270, anim: 'idle' } },
  cast: {},
  props: {
    trein: { kind: 'stoptrein', at: [1.4, 3.6, 0], face: 0 },
    kaartje: { kind: 'briefje', at: [1.2, 1.9, 1.25], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'actor:tammo' }],
  beats: [
    // het kaartje met de koe (WAAR BEN JE?) gaat omhoog tegen het raam terwijl hij nog onderweg is
    { on: 0, dt: -5.1, prop: 'kaartje', show: true },
    { on: 0, dt: -5.1, actor: 'tessa', carry: 'kaartje' },
    { on: 0, dt: -5.0, actor: 'tessa', anim: 'look' },
    { on: 0, dt: -4.6, actor: 'tammo', walk: [[-1.4, 1.1]], speed: 3.6 },
    { on: 0, dt: -1.8, actor: 'tammo', anim: 'idle' },
    { on: 0, dt: -1.8, actor: 'tammo', face: 'actor:tessa' },
    { on: 'Tessa!', dt: 0.3, actor: 'tammo', walk: [[-0.2, 1.2]], speed: 0.9 },
    { on: 'Tessa!', dt: 0.3, actor: 'tessa', walk: [[1.2, 2.7]], speed: 0.8 },
    { on: 'Tessa!', dt: 1.2, actor: 'tessa', hide: true },
    { on: 'Tessa!', dt: 1.2, prop: 'trein', path: [[1.4, 3.6], [-40, 3.6]], speed: 1.7 },
    { on: 'Tessa!', dt: 1.4, actor: 'tammo', anim: 'wave' },
    { on: 'Ter Apel', actor: 'tammo', anim: 'idle' },
    { on: 'Ter Apel', dt: -0.3, actor: 'tammo', face: 215 },
  ],
  shots: [],
  free: [
    // het kaartje van dichtbij (de trein is de achtergrond: een perron ligt langs de zijkant van de trein)
    { t: 'L0-2.2', shot: 'cut', at: [-0.4, -0.4, 1.45], look: 'tessa@1.35', fov: 28 },
    // Tammo van voren, vanaf de kant van Tessa: de trein trekt achter hem langs op
    { t: 'L0-0.05', shot: 'cut', at: [2.4, -0.8, 1.55], look: 'tammo@1.45', fov: 36 },
    { t: 'L1-0.05', shot: 'cut', at: [-2.8, -0.7, 1.5], look: 'tammo@1.45', fov: 28 },
  ],
  wide: WIDE([-12.5, -2.0, 1.8], [-9.6, -1.2, 1.7], 'mid:tessa,tammo@1.3', 0),
};

// --- h15-horloge: Tessa koopt het horloge van Tammo's opa terug bij Sjabbe; Tammo is er niet bij ---
S['h15-horloge'] = {
  coverage: 'ots',
  solo: true,
  place: { at: [53.215, 6.562], lat: 53.215, lon: 6.562, heading: 180 },
  duo: { tessa: { at: [1.9, -0.3], face: 0, anim: 'idle' } },
  cast: {
    sjabbe: { key: 'sjabbe', at: [3.6, 0.2], face: 180, anim: 'idle', gest: ['talk', 'hips', 'shrug'] },
  },
  props: {
    kraam: { kind: 'pandkraam', at: [3.0, 0.2, 0], face: 180 },
    horloge: { kind: 'zakhorloge', at: [3.0, 0.1, 0.99] },
    geld: { kind: 'briefje', at: [2.6, -0.5, 0.99], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'actor:sjabbe' }, { actor: 'sjabbe', face: 'actor:tessa' }],
  beats: [
    { on: 0, dt: 0.2, prop: 'geld', show: true },
    { on: 'Het horloge van Tammo', actor: 'sjabbe', anim: 'point' },
    { on: 'Het horloge van Tammo', dt: 0.3, actor: 'sjabbe', face: 'prop:horloge' },
    { on: 'Wat kost het', actor: 'tessa', anim: 'look' },
    { on: 'Wat het luik kostte', actor: 'sjabbe', anim: 'shrug' },
    { on: 'Wat het luik kostte', dt: 0.8, prop: 'horloge', move: [2.4, -0.3, 0.99], dur: 1.0 },
    { on: 'Zeg het hem niet', actor: 'tessa', anim: 'fluisteren' },
    { on: 'Ik zeg nooit iets', actor: 'sjabbe', anim: 'hips' },
  ],
  shots: [{ on: 'Het horloge van Tammo', dt: 1.6, shot: 'insert', target: 'prop:horloge', dist: 0.9, fov: 30 }, CLOSE('Zeg het hem niet', 'tessa', { dist: 1.2 })],
  wide: WIDE([-2.8, -2.4, 2.2], [-1.6, -1.8, 1.9], 'mid:tessa,sjabbe@1.2'),
};

// --- h15-jas: Beppe in haar nieuwe jas voor een feest, Tessa buiten gehoor bij de duiven ---
S['h15-jas'] = {
  coverage: 'ots',
  light: 'gouden-uur',
  place: BEPPE_TUIN,
  lead: 1.0,
  tail: 1.2,
  duo: { tammo: { at: [2.4, 0.0], face: 180, anim: 'idle' }, tessa: { at: [3.6, -7.4], face: 90, anim: 'idle' } },
  cast: {
    beppe: { key: 'beppe', at: [3.8, 0.4], face: 180, anim: 'idle', gest: ['talk', 'hips', 'point'] },
  },
  props: {},
  open: [{ actor: 'tammo', face: 'actor:beppe' }, { actor: 'beppe', face: 'actor:tammo' }, { actor: 'tessa', anim: 'talk' }],
  beats: [
    { on: 'Ik heb een jas gekocht', actor: 'beppe', anim: 'point' },
    // ze draait er langzaam in rond, een volle slag met de jas aan
    { on: 'Ik heb een jas gekocht', dt: 0.5, actor: 'beppe', face: 100 },
    { on: 'Ik heb een jas gekocht', dt: 1.3, actor: 'beppe', face: 20 },
    { on: 'Ik heb een jas gekocht', dt: 2.1, actor: 'beppe', face: 270 },
    { on: 'Ik heb een jas gekocht', dt: 2.9, actor: 'beppe', face: 'actor:tammo' },
    { on: 'Staat mooi', actor: 'tammo', anim: 'nod' },
    { on: 'Dat zeg ik niet', actor: 'beppe', anim: 'hips' },
    { on: 'Waar is het feest', actor: 'tammo', anim: 'shrug' },
    { on: 'Waar jullie zijn', actor: 'beppe', anim: 'nod' },
    { on: 'Waar jullie zijn', dt: 1.5, actor: 'tessa', anim: 'wave' },
    { on: 'Waar jullie zijn', dt: 1.5, actor: 'beppe', gaze: 'actor:tessa' },
  ],
  shots: [CLOSE('Waar jullie zijn', 'beppe', { dist: 1.2, fov: 26 })],
  wide: WIDE([6.6, 4.2, 2.6], [5.8, 3.4, 2.2], 'mid:beppe,tammo@1.2'),
};

// --- de reisstappen van H13 en H14 die al bestonden en nog als kale ondertitels speelden (regie 28-11): K3, J2, W2 en J5 ---
// K3 Het havenkantoor in de nacht: Lammerts kantoor in de Eemshaven (de kantoorset), Sjabbe op het bureau met zijn map, twee bedden en een sleutel
S.K3 = {
  coverage: 'ots',
  set: 'kantoor',
  light: 'nacht-straat',
  place: { at: [53.4424, 6.8572], lat: 53.4424, lon: 6.8572, heading: 90 },
  duo: { tammo: { at: [0.4, 0.65], face: 0, anim: 'idle' }, tessa: { at: [0.4, -0.55], face: 0, anim: 'idle' } },
  cast: { sjabbe: { key: 'sjabbe', at: [3.2, 0.05], face: 180, anim: 'idle', gest: ['talk', 'shrug', 'hips', 'point'], carry: 'map' } },
  props: {
    map: { kind: 'klembord', at: [3.2, -0.2, 1.1] },
    sleutel: { kind: 'pinpas', at: [2.9, 0.1, 0.9], hidden: true },
    bed1: { kind: 'matras', at: [1.6, 3.0, 0.3], face: 90 },
    bed2: { kind: 'matras', at: [1.6, -3.2, 0.3], face: 90 },
  },
  open: [{ actor: 'tessa', face: 'actor:sjabbe' }, { actor: 'tammo', face: 'actor:sjabbe' }],
  beats: [
    { on: 'Ik vraag niks', actor: 'sjabbe', anim: 'shrug' },
    { on: 'Het is drie uur', actor: 'tammo', anim: 'look' },
    { on: 'Pand & Poen slaapt nooit', actor: 'sjabbe', anim: 'talk' },
    { on: 'En wie een pand beheert', actor: 'tessa', anim: 'point' },
    { on: 'Die kiest wie erin slaapt', actor: 'sjabbe', anim: 'point' },
    { on: 'Twee bedden voor een kasboekje', actor: 'tammo', face: 'prop:bed1' },
    { on: 'Twee bedden.', actor: 'sjabbe', anim: 'nod' },
    { on: 'Ik vroeg niks', actor: 'tessa', anim: 'shrug' },
    { on: 'Dat is mijn zin', actor: 'sjabbe', anim: 'hips' },
    { on: 'Dit is onze eerste sleutel', dt: -1.0, prop: 'sleutel', show: true },
    { on: 'Dit is onze eerste sleutel', actor: 'tessa', anim: 'pakken' },
    { on: 'Jullie eerste pand', actor: 'sjabbe', anim: 'point' },
  ],
  shots: [CLOSE('Twee bedden voor een kasboekje', 'tammo', { dist: 1.3, side: -0.4 }), CLOSE('Dit is onze eerste sleutel', 'tessa', { dist: 1.3, side: -0.3 })],
  wide: WIDE([-3.4, 3.0, 2.6], [-2.0, 2.4, 2.3], 'mid:sjabbe,tessa@1.2'),
};

// J2 Een envelop in Appingedam: de brug over het Damsterdiep, Lammert met de envelop van Jelle, Durk en Douwe; Tammo met een duif op zijn schouder
S.J2 = {
  coverage: 'ots',
  place: { at: [53.32018, 6.85801], lat: 53.32018, lon: 6.85801, heading: 180 },
  duo: { tammo: { at: [0.4, 0.8], face: 0, anim: 'idle' }, tessa: { at: [0.4, -0.7], face: 0, anim: 'idle' } },
  cast: {
    lammert: { key: 'lammert', at: [3.6, 0.3], face: 180, anim: 'idle', gest: ['talk', 'hips', 'shrug', 'point'] },
    durk: { key: 'durk', at: [3.4, 1.9], face: 190, anim: 'idle', gest: ['talk', 'point'], carry: 'envelop' },
    douwe: { key: 'douwe', at: [4.2, -1.9], face: 165, anim: 'idle', bg: true, gest: ['shrug', 'look'] },
  },
  props: {
    envelop: { kind: 'map', at: [3.4, 1.9, 1.0] },
    duif: { kind: 'duif', at: [0.4, 0.8, 1.6] },
    auto: { kind: 'auto', at: [6.8, 3.4, 0], face: 250 },
  },
  open: [{ actor: 'tammo', carry: 'duif' }, { actor: 'tessa', face: 'actor:durk' }, { actor: 'tammo', face: 'actor:lammert' }],
  beats: [
    { on: 'Van Terpstra', dt: 0.4, actor: 'durk', drop: 'envelop' },
    { on: 'Van Terpstra', actor: 'lammert', anim: 'point' },
    { on: 'Dat is omkoping', actor: 'tessa', anim: 'point' },
    { on: 'Het is een cadeau', actor: 'durk', anim: 'shake' },
    { on: 'Een cadeau met een voorwaarde', actor: 'tessa', anim: 'talk' },
    { on: '…Contract', actor: 'douwe', anim: 'nod' },
    { on: 'Ik ben havenmeester', actor: 'lammert', anim: 'hips' },
    { on: 'Wat neem je wel aan', actor: 'tammo', anim: 'shrug' },
    { on: 'Een vraag. Zonder envelop', actor: 'lammert', anim: 'talk' },
    { on: 'Dan vraag ik het', actor: 'tessa', face: 'actor:lammert' },
    { on: 'Dat is geen vraag', actor: 'lammert', anim: 'laugh' },
    { on: 'Mijn oma bakt ook', actor: 'durk', anim: 'talk' },
    { on: 'Dan weet jouw oma meer', actor: 'tessa', anim: 'laugh' },
    { on: '…Zout', actor: 'douwe', anim: 'nod' },
  ],
  // de laatste regel is kort en komt van Douwe: zijn shot begint iets eerder, zodat het slotbeeld pas na 1,2 s volgt (CS-C14)
  shots: [CLOSE('Dat is omkoping', 'tessa', { dist: 1.3 }), { on: '…Zout', dt: -0.2, shot: 'ots', from: 'tessa', target: 'douwe', dist: 1.7, side: 0.55, fov: 34 }],
  wide: WIDE([-3.8, 3.2, 2.7], [-2.2, 2.4, 2.3], 'mid:lammert,tessa@1.2'),
};

// W2 Verkocht, zegt het bord: het vervallen havenhuis in Delfzijl, Durk met het nieuwe bord (de ladder staat naast hem), Douwe houdt hem vast
S.W2 = {
  coverage: 'ots',
  place: { at: [53.333, 6.918], lat: 53.333, lon: 6.918, heading: 270 },
  duo: { tammo: { at: [0.4, 0.8], face: 0, anim: 'idle' }, tessa: { at: [0.4, -0.7], face: 0, anim: 'phone' } },
  cast: {
    durk: { key: 'durk', at: [3.6, 1.2], face: 190, anim: 'idle', gest: ['talk', 'point', 'hips'] },
    douwe: { key: 'douwe', at: [3.8, -0.6], face: 170, anim: 'idle', gest: ['shrug', 'look', 'nod'] },
  },
  props: {
    ladder: { kind: 'ladder', at: [4.4, 0.3, 0], face: 90 },
    nieuwbord: { kind: 'bord', at: [4.6, 3.4, 0], face: 200 },
    huis: { kind: 'container', at: [8.0, 0.0, 0], face: 90 },
  },
  open: [{ actor: 'tessa', anim: 'phone' }, { actor: 'tammo', face: 'actor:durk' }, { actor: 'douwe', face: 'prop:ladder' }],
  beats: [
    { on: 'Verkocht. Dat zegt baas', actor: 'durk', anim: 'point' },
    { on: 'Het oude bord', actor: 'tessa', anim: 'point' },
    { on: '…Vanochtend', actor: 'douwe', anim: 'look' },
    { on: 'Baas koopt eerst', actor: 'durk', anim: 'hips' },
    { on: 'Zo werkt verkopen niet', actor: 'tammo', anim: 'shrug' },
    { on: 'Heeft u het formulier', actor: 'tessa', anim: 'talk' },
    { on: '…Drie', actor: 'douwe', anim: 'nod' },
    { on: 'Dat zoeken we uit', actor: 'durk', anim: 'shrug' },
    { on: 'Waarom een foto', actor: 'tammo', anim: 'look' },
    { on: 'Sjabbe zei', actor: 'tessa', anim: 'phone' },
  ],
  shots: [],
  wide: WIDE([-3.8, 3.2, 2.7], [-2.2, 2.4, 2.3], 'mid:durk,tessa@1.2'),
};

// J5 Een wielklem in Stadskanaal: de Escapade met een gele klem, Jelle met de deurwaarder, Durk en Douwe bij de limo, de eierbal in het broodtrommeltje
S.J5 = {
  coverage: 'ots',
  place: { at: [52.98891, 6.95], lat: 52.98891, lon: 6.95, heading: 270 },
  duo: { tammo: { at: [1.0, 2.7], face: 90, anim: 'idle' }, tessa: { at: [0.4, -0.8], face: 0, anim: 'idle' } },
  cast: {
    jelle: { key: 'jelle', at: [3.8, -0.2], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'shake'], carry: 'map' },
    deurwaarder: { key: 'deurwaarder', at: [3.4, 2.0], face: 195, anim: 'idle', gest: ['talk', 'shrug'] },
    durk: { key: 'durk', at: [8.4, -3.6], face: 170, anim: 'idle', bg: true, gest: ['look', 'shrug'] },
    douwe: { key: 'douwe', at: [8.6, -2.6], face: 175, anim: 'idle', bg: true, gest: ['look', 'nod'] },
  },
  props: {
    autootje: { kind: 'auto', at: [1.8, 4.6, 0], face: 0 },
    limo: { kind: 'limo', at: [14.0, -7.5, 0], face: 120 },
    map: { kind: 'klembord', at: [3.8, -0.2, 1.1] },
    trommel: { kind: 'broodtrommel', at: [8.4, -2.9, 1.0], hidden: true },
  },
  open: [{ actor: 'jelle', carry: 'map' }, { actor: 'tessa', face: 'actor:jelle' }, { actor: 'tammo', face: 'prop:autootje' }],
  beats: [
    { on: 'Mevrouw. De klem', actor: 'jelle', anim: 'point' },
    { on: 'Mevrouw. De klem', actor: 'tammo', anim: 'hurken' },
    { on: 'Artikel 4 gaat over stoepen', actor: 'tessa', anim: 'point' },
    { on: 'Artikel 4a gaat over wielen', actor: 'jelle', anim: 'hips' },
    { on: 'Dan artikel 9', actor: 'tessa', anim: 'talk' },
    { on: 'Wij hebben er drie', actor: 'tammo', anim: 'shrug' },
    { on: 'Brief vier', actor: 'tessa', anim: 'point' },
    { on: 'Mevrouw heeft gelijk', actor: 'deurwaarder', anim: 'nod' },
    { on: 'Mevrouw heeft gelijk', dt: 0.8, actor: 'deurwaarder', walk: [[1.9, 2.5]], speed: 0.9 },
    // Jelles telefoon gaat: hij draait zich half af en kijkt niet meer naar de klem
    { on: 'Ja, de bank. Omzet', actor: 'jelle', anim: 'phone' },
    { on: '...Ze houdt hem', dt: -2.0, prop: 'trommel', show: true },
    { on: 'Je kijkt raar', actor: 'tammo', anim: 'look' },
    { on: 'Het is een eierbal', actor: 'tessa', anim: 'laugh' },
    { on: 'Dit is niet gebeurd', actor: 'jelle', anim: 'point' },
    { on: '...Eet wat', actor: 'douwe', anim: 'nod' },
  ],
  // de laatste regel is kort en komt van Douwe: zijn shot begint iets eerder (CS-C14)
  shots: [CLOSE('Ja, de bank. Omzet', 'jelle', { dist: 1.3 }), { on: '...Eet wat', dt: -0.2, shot: 'ots', from: 'jelle', target: 'douwe', dist: 1.7, side: 0.55, fov: 34 }],
  wide: WIDE([-3.8, 3.0, 2.7], [-2.2, 2.4, 2.3], 'mid:jelle,tessa@1.2'),
};
