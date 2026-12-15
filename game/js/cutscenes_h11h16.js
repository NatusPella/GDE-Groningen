// De reisscènes van H11 tot en met H16 (28-11, #1404, #1406): de stappen van het slot die als kale ondertitels speelden, nu als
// geregisseerde scènes (cutscenes_akte1.js legt het formaat van een spec uit). De regels komen uit het verhaal (script.json);
// hier staat alleen de regie: wie waar staat, de voorwerpen uit de tekst, de camera per regel en de vaste scèneplek.
//
// `place: { at: [breedtegraad, lengtegraad], facing }` is de vaste plek van de scène (storyfun.js scenePlace, één gedrag voor alle regie): op de echte kaart gecontroleerd (scripts/h11h16_plekken_test.mjs en
// scripts/qa/h11h16_plek_zoeker.mjs), op een weg of plein en niet in een veld, een steeg of een gebouw. `facing` is de wereldhoek in graden (0 = +x, 90 = +y, zuid);
// `spot` een plek die het spel zelf bepaalt (storyfun.js, spots van beppe_garden.js), met `at` en `facing` als terugval.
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
  closeGap: 2.3, // Tammo spreekt de slotregel: het hoge slotbeeld ziet hem van achteren, dus het komt pas als zijn regel bijna uit is (CS-C13)
  set: 'loket',
  place: { at: [53.21852, 6.5666], facing: 0 },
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
    { on: 'Een kraam hebben', actor: 'tessa', anim: 'shrug' },
    { on: 'Zonder kraam vervalt', actor: 'loketbediende', anim: 'point' },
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
    { on: 'We hebben een pannetje', actor: 'tammo', anim: 'shrug' },
    { on: 'We hebben een pannetje', actor: 'tessa', anim: 'hips' },
  ],
  shots: [
    CLOSE('Ingeschreven', 'jelle', { dist: 1.35 }),
    // de laatste regel is kort: zijn shot begint iets eerder, zodat het slotbeeld pas na 1,2 s volgt (CS-C14); Tammo spreekt, dus van voren over Tessa's schouder (CS-C13)
    { on: 'We hebben een pannetje', dt: -0.2, shot: 'ots', from: 'loketbediende', target: 'tammo', dist: 1.7, side: -0.55, fov: 34 },
  ],
  wide: { from: [-3.6, 3.0, 3.0], to: [-1.8, 2.4, 2.5], look: 'mid:loketbediende,jelle@1.3', fov: 52, until: 1 },
};

// --- h12-hoving: de Gouden Eierbal onder het doek; mevrouw Hoving sluit haar koffer, Tammo zegt niets (en dat is een antwoord) ---
S['h12-hoving'] = {
  coverage: 'ots',
  light: 'avond-buiten',
  lights: [{ on: 'Mijn opa stond', light: 'warm-intiem' }],
  place: { at: [53.2126, 6.5742], facing: 0 },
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
  place: { at: [53.17282, 6.60485], facing: 90 },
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

// --- h13-bankje: Beppe's tuinbankje (de echte bank van de tuin), na Oudwoude (canon eigenaar 11-12): thee uit haar pot, te sterk; Tammo zit op de bank,
// Tessa komt van de duiventil terug en gaat naast hem zitten ---
// Het anker is het tuinbankje van de wereld (storyfun.js scenePlace, spot tuinbankje), +f kijkt de weg op; het huis staat achter de bank, de duiventil van de tuin ligt op
// ongeveer (3,8; -7,8) (beppe_rules.js housePoint 9,4; -2,6).
const BEPPE_TUIN = { spot: 'tuinbankje', at: [53.24027, 6.49470], facing: 180 }; // spot: het spel bepaalt de plek zelf; at en facing gelden zonder die plek
S['h13-bankje'] = {
  coverage: 'ots',
  shotFix: [{ t: 'L1', shot: 'ots', from: 'tessa', target: 'tammo', dist: 1.7, side: 0.55, fov: 30 }], // #1146 CS-R04: dichter op Tammo, de ondertitel lag over een kwart van hem
  light: 'gouden-uur',
  lights: [{ on: 'Ze zei: zeg het niet te laat', light: 'warm-intiem' }],
  place: BEPPE_TUIN,
  lead: 1.0,
  tail: 1.6,
  duo: { tammo: { at: [0.0, 0.0], face: 0, anim: 'idle', sit: 0.46 }, tessa: { at: [3.2, -7.2], face: 90, anim: 'idle' } },
  cast: {},
  props: {
    thee: { kind: 'theekop', at: [0.0, 0.55, 0.48] },
    duif: { kind: 'duif', at: [0.6, -0.9, 0.05], face: 90 },
  },
  open: [{ actor: 'tessa', walk: [[0.4, -0.9]], speed: 1.0 }],
  beats: [
    { on: 'Ik heb thee gezet', actor: 'tessa', anim: 'point' },
    { on: 'Ze zette hem altijd', actor: 'tammo', face: 'prop:thee' },
    { on: 'Hij is te sterk', actor: 'tessa', anim: 'laugh' },
    { on: 'Dan klopt hij', actor: 'tammo', anim: 'nod' },
    { on: 'Dan klopt hij', dt: 0.8, actor: 'tessa', walk: [[0.0, -0.6]], speed: 0.8 },
    // hij kijkt voor zich uit, de weg op (niet naar Tessa: anders staat zij tussen hem en de camera)
    { on: 'Ze zei: zeg het niet te laat', actor: 'tammo', face: 0 },
    { on: 'Wat?', actor: 'tessa', anim: 'look' },
    { on: 'Dat zei ze er niet bij', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [{ on: 'Ze zei: zeg het niet te laat', dt: 0.2, shot: 'cut', at: [1.3, 0.35, 1.1], look: 'tammo@1.05', fov: 30 } /* hij zit: een gewone close mikt te hoog */, CLOSE('Wat?', 'tessa', { dist: 1.25, fov: 28 })],
  wide: WIDE([6.4, 4.4, 2.6], [5.6, 3.4, 2.2], 'mid:tammo,tessa@1.1'),
};

// --- h14-perron: Station Veendam, bijna zonder woorden: een kaartje van een koe, een hand tegen het raam, een minuut te laat ---
// Het anker staat op het perron met +f langs het perron; de trein staat aan de linkerkant (s 2,1 tot 5,1) en rijdt naar -f weg, langs Tammo.
// Handgemaakte camera (manual): de scène heeft twee gesproken regels en 5,5 s stilte ervoor (lead), dus de dekking volgt de handeling.
S['h14-perron'] = {
  manual: true,
  light: 'avond-buiten',
  // het perron van Station Veendam: het spoor ligt 3,6 m rechts van het anker en loopt langs +f (kompaskoers 33); de trein rijdt naar -f weg
  place: { at: [53.105, 6.88627], facing: -57 },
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
  place: { at: [53.21584, 6.56827], facing: 90 },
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

// --- h15-jas: Beppe's soeppan (canon eigenaar 11-12): Tante Aaltje ruimt het huis op en geeft Tammo de pan; Tessa komt van de duiven en tilt het deksel op ---
S['h15-jas'] = {
  coverage: 'ots',
  light: 'gouden-uur',
  place: BEPPE_TUIN,
  lead: 1.0,
  tail: 1.2,
  duo: { tammo: { at: [2.4, 0.0], face: 180, anim: 'idle' }, tessa: { at: [3.6, -7.4], face: 90, anim: 'idle' } },
  cast: {
    aaltje: { key: 'tante_aaltje', at: [3.8, 0.4], face: 180, anim: 'idle', gest: ['talk', 'nod', 'point'], carry: 'pan' },
  },
  props: { pan: { kind: 'soepketel', at: [3.8, 0.4, 1.0] } },
  open: [{ actor: 'tammo', face: 'actor:aaltje' }, { actor: 'aaltje', face: 'actor:tammo' }, { actor: 'tessa', anim: 'talk' }],
  beats: [
    { on: 'Ik ruim haar keuken op', actor: 'aaltje', anim: 'nod' },
    { on: 'Haar soeppan', actor: 'tammo', face: 'prop:pan' },
    { on: 'Ze zei het vorige zomer al', actor: 'aaltje', anim: 'talk' },
    { on: 'Ik kook nergens', actor: 'tammo', anim: 'shrug' },
    { on: 'Jullie bouwen een wagen', actor: 'aaltje', anim: 'point' },
    { on: 'Daar zit een friteuse in', actor: 'tammo', anim: 'shrug' },
    { on: 'Dan zet je de pan ernaast', actor: 'aaltje', anim: 'nod' },
    { on: 'Dan zet je de pan ernaast', dt: 1.6, actor: 'aaltje', drop: 'pan' },
    { on: 'Dan zet je de pan ernaast', dt: 1.2, actor: 'tessa', walk: [[3.0, -1.0]], speed: 1.3 },
    { on: 'Hij past op de plank', actor: 'tessa', face: 'prop:pan' },
    { on: 'Hij past op de plank', dt: 0.3, actor: 'tessa', anim: 'point' },
  ],
  shots: [CLOSE('Haar soeppan', 'tammo', { dist: 1.2, fov: 26 }), CLOSE('Dan zet je de pan ernaast', 'aaltje', { dist: 1.25, fov: 26 })],
  // van opzij (CS-C13): Tante Aaltje en Tammo staan tegenover elkaar, de camera ziet ze allebei en profil
  wide: WIDE([3.4, 4.6, 2.2], [3.2, 3.6, 1.9], 'mid:aaltje,tammo@1.3'),
};

// --- de reisstappen van H13 en H14 die al bestonden en nog als kale ondertitels speelden (regie 28-11): K3, J2, W2 en J5 ---
// K3 Het havenkantoor in de nacht: Lammerts kantoor in de Eemshaven (de kantoorset), Sjabbe op het bureau met zijn map, twee bedden en een sleutel
S.K3 = {
  coverage: 'ots',
  set: 'kantoor',
  light: 'nacht-straat',
  place: { at: [53.4424, 6.8572], facing: 0 },
  duo: { tammo: { at: [0.4, 0.65], face: 0, anim: 'idle' }, tessa: { at: [0.4, -0.55], face: 0, anim: 'idle' } },
  cast: { sjabbe: { key: 'sjabbe', at: [3.2, 0.05], face: 180, anim: 'idle', gest: ['talk', 'shrug', 'hips', 'point'], carry: 'map' } },
  props: {
    map: { kind: 'map', at: [3.2, -0.2, 1.1] },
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
  place: { at: [53.32018, 6.85801], facing: 90 },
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
  place: { at: [53.333, 6.918], facing: 180 },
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
  place: { at: [52.98891, 6.95], facing: 180 },
  duo: { tammo: { at: [1.0, 2.7], face: 90, anim: 'idle' }, tessa: { at: [0.4, -0.8], face: 0, anim: 'idle' } },
  cast: {
    jelle: { key: 'jelle', at: [3.8, -0.2], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'shake'], carry: 'map' },
    deurwaarder: { key: 'deurwaarder', at: [3.4, 2.0], face: 195, anim: 'idle', gest: ['talk', 'shrug'] },
    durk: { key: 'durk', at: [8.4, -3.6], face: 170, anim: 'idle', bg: true, gest: ['look', 'shrug'] },
    douwe: { key: 'douwe', at: [8.6, -2.6], face: 175, anim: 'idle', bg: true, gest: ['look', 'nod'] },
  },
  props: {
    autootje: { kind: 'auto', at: [1.8, 4.6, 0], face: 0 },
    klem: { kind: 'wielklem', at: [3.2, 3.5, 0], face: 270 }, // om het voorwiel aan de kant van de straat
    limo: { kind: 'limo', at: [14.0, -7.5, 0], face: 120 },
    map: { kind: 'map', at: [3.8, -0.2, 1.1] },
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
