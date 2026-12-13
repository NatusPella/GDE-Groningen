// H4 tot en met H6 van de hoofdstuklijn (28-11): het eerste Noorden (Warffum, de dijk, Zoutkamp), het erf en het veld. Elke reisstap,
// elke thuisstap en elke invalbeurt van deze hoofdstukken heeft hier zijn regie, zodat hij speelt als scène met sprekers in beeld,
// de genoemde voorwerpen erbij, de anderen eruit en een camera die de spreker toont (cutscenes_akte1.js voor het formaat van een spec).
// Reisstappen spelen via storyfun.js playStepScene; de plek staat vast in `place` (WGS84, gecontroleerd tegen de kaart door
// scripts/h4h6_plekken_test.mjs: niet in een gebouw, water of veld, een weg of plein vlakbij, de camera niet door een gebouw).
// De regels komen uit het verhaal (script.json); hier staat alleen de regie. `on` is het begin van een regel; scripts/cutscenes_h4h6_test.mjs
// bewaakt dat elke beat zijn regel vindt. Maten zijn lokaal aan de plek: f vooruit, s links (m). Samen spelen: elke scène is per speler
// lokaal (eigen voortgang, #429); de plek is gewoon wereld van de host. Nog niet in beeld bekeken (geen Electron in deze ronde).
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, until = 1) => ({ from, to, look, fov: 50, until });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0.2, shot: 'close', target, dist: 1.2, side: 0.2, fov: 28, ...extra });
const deg = (from, to) => Math.round(Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI);

// --- h4-beheer: het dorpsplein van Warffum, de omroeper met zijn bakfiets, Geesje bij haar poort ---
S['h4-beheer'] = {
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.39193, 6.56081], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'ochtend',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    hayo: { key: 'hayo', at: [4.4, 0.5], face: 185, anim: 'idle', gest: ['point', 'talk', 'hips', 'point', 'talk'] },
    geesje: { key: 'geesje', at: [2.6, 4.0], face: 215, anim: 'idle', gest: ['hips', 'shrug', 'talk', 'point'] },
  },
  props: {
    bakfiets: { kind: 'fiets', at: [5.4, -1.0, 0], face: 80 },
    paal: { kind: 'paaltje', at: [4.2, -3.4, 0], face: 0 },
    krat: { kind: 'krat', at: [2.2, 3.4, 0], face: 20 },
    hek: { kind: 'hek', at: [3.0, 5.4, 0], face: 0 },
  },
  open: [{ actor: 'tammo', face: 'actor:hayo' }, { actor: 'tessa', face: 'actor:hayo' }, { actor: 'geesje', carry: 'krat' }],
  beats: [
    { on: 'Hoort, hoort! Mededeling', actor: 'hayo', anim: 'wave' },
    { on: 'De omroeper van de Grote Markt', actor: 'tammo', anim: 'point' },
    { on: 'Het besluit reist', actor: 'hayo', anim: 'point' },
    { on: 'Besluit veertien', actor: 'hayo', anim: 'point' },
    { on: 'In beheer van wie?', actor: 'tessa', anim: 'shrug' },
    { on: 'Mijn pastorie stond hier al', actor: 'geesje', face: 'actor:hayo' },
    { on: 'Het besluit is ondertekend', actor: 'hayo', anim: 'point' },
    { on: 'Dezelfde Terpstra van de brief', actor: 'tessa', anim: 'hips' },
    // Hayo plakt het formulier op de lantaarnpaal, terwijl Geesje over de kippen klaagt
    { on: 'Dan heeft hij hier ook al', actor: 'hayo', walk: [[4.2, -2.4]], speed: 1.2 },
    { on: 'Kippen hebben een bon?', actor: 'tammo', anim: 'shrug' },
    { on: 'Mijn kippen hebben geen contract', actor: 'geesje', anim: 'hips' },
    { on: 'Mijn kippen hebben geen contract', dt: 1.0, actor: 'hayo', walk: [[7.5, -2.0], [14, -3.0]], speed: 1.5 },
    { on: 'Mijn kippen hebben geen contract', dt: 1.0, prop: 'bakfiets', path: [[5.4, -1.0], [7.8, -0.9], [14, -1.9]], speed: 1.5 },
  ],
  shots: [],
  wide: WIDE([-5.0, 3.6, 3.2], [-3.0, 2.6, 2.6], 'mid:hayo,geesje@1.3'),
};

// --- h4-aaltje: de dijk achter hoeve Zeldenrust: twee stoelen vlak naast elkaar, een telefoontje van Beppe ---
S['h4-aaltje'] = {
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.39587, 6.54158], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'avond-buiten',
  duo: { tammo: { at: [3.4, 0.4], face: 180, anim: 'idle', sit: 0.42 }, tessa: { at: [3.4, -0.4], face: 180, anim: 'idle', sit: 0.42 } },
  cast: {
    aaltje: { key: 'tante_aaltje', at: [1.2, -1.9], face: 20, anim: 'idle', gest: ['point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    stoel1: { kind: 'doos', at: [3.4, 0.4, 0], face: 180 },
    stoel2: { kind: 'doos', at: [3.4, -0.4, 0], face: 180 },
    thee: { kind: 'koffietafel', at: [3.4, 1.5, 0], face: 90 },
    hek: { kind: 'weidehek', at: [8.0, 0, 0], face: 90 },
  },
  open: [{ actor: 'aaltje', face: 'actor:tammo' }],
  beats: [
    { on: 'Gaan jullie zitten', actor: 'aaltje', anim: 'point' },
    { on: 'Twee stoelen. Vlak', actor: 'tammo', anim: 'look' },
    { on: 'Dat leek me gezellig', actor: 'aaltje', anim: 'wave' },
    { on: 'We zijn collega', actor: 'tammo', anim: 'shrug' },
    { on: 'Natuurlijk', actor: 'aaltje', anim: 'nod' },
    { on: 'De emmers staan', actor: 'tessa', anim: 'point' },
    // Aaltje gaat naar de keuken om thee bij te vullen, Tessa loopt achter haar aan; Tammo blijft met de telefoon
    { on: 'Hindrik zei dat jij', dt: 1.0, actor: 'aaltje', walk: [[1.2, -8.5]], speed: 1.1 },
    { on: 'Hindrik zei dat jij', dt: 1.6, actor: 'tessa', sit: false },
    { on: 'Hindrik zei dat jij', dt: 1.9, actor: 'tessa', walk: [[2.4, -2.8], [2.4, -9.0]], speed: 1.3 },
    { on: 'Jonge. Je tante heeft', actor: 'tammo', anim: 'phone' },
    { on: 'Beppe.', actor: 'tammo', anim: 'phone' },
    { on: 'Het zijn stoelen', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [CLOSE('Jonge. Je tante heeft', 'tammo', { dist: 1.3, side: 0.3, fov: 30 })],
  wide: WIDE([0.2, 2.6, 1.9], [1.0, 1.6, 1.7], 'mid:aaltje,tammo@1.2'),
};

// --- h5-mand: zie de homeScene-variant 'mand' (cutscenes.js FLAT_VARIANTS); de flat is een binnenset, geen buitenplek ---

// --- h6-bord: het hek van het sportpark van De Hoekers, de voorzitter met zijn bord, Hayo met zijn megafoon ---
S['h6-bord'] = {
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.39321, 6.55685], facing: 0 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'avond-buiten',
  duo: { tammo: { at: [0, 0.8], face: 0, anim: 'idle' }, tessa: { at: [0.2, -0.7], face: 0, anim: 'idle' } },
  cast: {
    albert: { key: 'albert', at: [4.2, 0.9], face: 190, anim: 'idle', gest: ['point', 'hips', 'shrug', 'talk'] },
    hayo: { key: 'hayo', at: [13, -4.5], face: 170, anim: 'walk', gest: ['point', 'talk', 'hips', 'point'] },
  },
  props: {
    bord: { kind: 'bord', at: [5.0, 3.2, 0], face: 200 },
    bordhek: { kind: 'bord', at: [6.5, 2.0, 1.1], face: 180, hidden: true },
    tas: { kind: 'tas', at: [0, 0.8, 0.9] },
    hek: { kind: 'hek', at: [6.6, 2.0, 0], face: 90 },
    bakfiets: { kind: 'fiets', at: [13, -3.4, 0], face: 170 },
  },
  open: [
    { actor: 'tammo', carry: 'tas' },
    { t: 0.3, actor: 'hayo', walk: [[4.6, -2.2]], speed: 2.3 },
    { t: 0.3, prop: 'bakfiets', path: [[13, -3.4], [4.6, -1.1]], speed: 2.3 },
  ],
  beats: [
    { on: 'Dit bord komt langs de weg', actor: 'albert', anim: 'point' },
    { on: 'Hoort, hoort! Besluit zestien', actor: 'hayo', face: 'actor:albert' },
    { on: 'Hoort, hoort! Besluit zestien', dt: 0.3, actor: 'hayo', anim: 'wave' },
    { on: 'Waarom niet?', actor: 'albert', anim: 'shrug' },
    { on: 'Het bord zou afleiden', actor: 'hayo', anim: 'point' },
    { on: 'Dan hangt het er', actor: 'tessa', anim: 'shrug' },
    { on: 'Dat is een cirkel', actor: 'tammo', anim: 'hips' },
    { on: 'Dat is een procedure', actor: 'hayo', anim: 'hips' },
    // Albert hangt het bord aan zijn eigen hek: het bord naast hem verdwijnt en hangt aan het hek
    { on: 'Dan hang ik het aan ons', actor: 'albert', walk: [[5.2, 1.4]], speed: 1.0 },
    { on: 'Dat mag. Bezwaartermijn', prop: 'bord', hide: true },
    { on: 'Dat mag. Bezwaartermijn', prop: 'bordhek', show: true },
    { on: 'En de afzender is', actor: 'tessa', anim: 'hips' },
    { on: 'J. Terpstra, voorzitter', actor: 'hayo', anim: 'point' },
    { on: 'Mijn tas.', actor: 'tessa', anim: 'look' },
    { on: 'Ik hou hem vast', actor: 'tammo', anim: 'point' },
    { on: 'Ik hou hem vast', dt: 0.5, actor: 'hayo', walk: [[8.6, -3.4], [14, -4.5]], speed: 1.6 },
    { on: 'Ik hou hem vast', dt: 0.5, prop: 'bakfiets', path: [[4.6, -1.1], [8.6, -2.3], [14, -3.4]], speed: 1.6 },
  ],
  shots: [],
  wide: WIDE([-5.2, 3.2, 3.2], [-3.2, 2.2, 2.6], 'mid:albert,tammo@1.3'),
};

// --- T1 aankomst: station Warffum (de regels vanaf 'Hij ligt er ook'; de eerste vier regels zijn de treinrit zelf) ---
S['T1@4'] = {
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.3903, 6.5667], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'dag',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.2, -0.7], face: 0, anim: 'idle' } },
  cast: {
    reiziger: { key: 'buurvrouw', at: [4.8, 2.6], face: 170, anim: 'walk', bg: true, gest: ['look', 'idle'] },
    fietser: { key: 'student', at: [-3.2, -5.8], face: 20, anim: 'idle', bg: true, gest: ['phone', 'look'] },
  },
  props: {
    bank: { kind: 'bank', at: [3.4, -3.2, 0], face: 90 },
    rek: { kind: 'fietsenrek', at: [-3.0, -6.4, 0], face: 0 },
    hok: { kind: 'bushokje', at: [5.2, -2.4, 0], face: 180 },
    koffer: { kind: 'koffer', at: [0.4, 1.5, 0], face: 20 },
  },
  open: [{ actor: 'tessa', face: 'actor:tammo' }, { actor: 'tammo', face: 'actor:tessa' }, { actor: 'reiziger', walk: [[-3.2, 3.4]], speed: 0.7 }],
  beats: [
    { on: 'Hij ligt er ook', actor: 'tammo', anim: 'shrug' },
    { on: 'We stappen uit in Warffum', actor: 'tessa', anim: 'point' },
    { on: 'Warffum. Is dat nog Grunn', actor: 'tammo', anim: 'look' },
    { on: 'Joa. Dat is het Hogeland', actor: 'tessa', anim: 'laugh' },
    { on: 'Je zegt joa', actor: 'tammo', anim: 'hips' },
  ],
  shots: [],
  wide: WIDE([-5.2, 3.2, 3.0], [-3.2, 2.2, 2.4], 'mid:tammo,tessa@1.3'),
};

// --- K1 het land achter de pastorie: een kippenren, een leeg stuk land met een hek en TE HUUR; Geesje op een emmer ---
S.K1 = {
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.39185, 6.56001], facing: 270 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'dag',
  duo: { tammo: { at: [0.2, 1.0], face: 0, anim: 'idle' }, tessa: { at: [1.9, -1.1], face: 200, anim: 'idle' } },
  cast: {
    geesje: { key: 'geesje', at: [3.2, 2.2], face: 215, anim: 'idle', gest: ['point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    krat: { kind: 'krat', at: [1.2, -1.6, 0], face: 0 },
    emmer: { kind: 'krat', at: [3.2, 2.2, 0], face: 0 },
    hek: { kind: 'hek', at: [7.4, 0.4, 0], face: 90 },
    bord: { kind: 'bord', at: [7.2, 1.4, 0], face: 180 },
    hooi: { kind: 'hooibaal', at: [5.0, -4.2, 0], face: 20 },
  },
  open: [{ actor: 'geesje', sit: 0.42 }, { actor: 'tessa', face: 'prop:krat' }, { actor: 'tammo', face: 'actor:tessa' }],
  beats: [
    { on: 'Ze sorteert zonder te kijken', actor: 'geesje', anim: 'nod' },
    { on: 'Grote links', actor: 'tessa', anim: 'point' },
    { on: 'Een boerendochter', actor: 'geesje', anim: 'wave' },
    { on: 'Het kerkbestuur wil', actor: 'geesje', face: 'prop:bord' },
    { on: 'Het kerkbestuur wil', dt: 0.3, actor: 'geesje', anim: 'point' },
    { on: 'Ik ben hier voor Oma', actor: 'tessa', anim: 'shake' },
    { on: 'Je kijkt al een kwartier', actor: 'tammo', face: 'prop:bord' },
    { on: 'Je kijkt al een kwartier', dt: 0.3, actor: 'tammo', anim: 'point' },
    { on: 'Ik lees.', actor: 'tessa', face: 'prop:bord' },
    { on: 'De sleutel van de schuur', actor: 'geesje', anim: 'point' },
    { on: 'Dat zeg ik niet', actor: 'tessa', anim: 'shake' },
    { on: 'Nee. Hij hangt er al', actor: 'geesje', anim: 'shrug' },
  ],
  shots: [],
  wide: WIDE([-4.6, 2.8, 3.0], [-2.6, 2.0, 2.4], 'mid:geesje,tessa@1.3'),
};

// --- N5 hoeve Zeldenrust: het erf op de dijk, Oom Hindrik aan het hek, de koe, Tante Aaltje bij haar auto met de map ZEKER ---
S.N5 = {
  // CS-R04: dichter op de spreker (34 naar 30 graden), zodat de ondertitel niet over een kwart van hem ligt
  shotFix: [{ t: 'L15', shot: 'ots', from: 'tammo', target: 'hindrik', dist: 1.7, side: 0.55, fov: 30 }],
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.39508, 6.54032], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'dag',
  // #1146: Tante Aaltje krijgt haar eigen naamkaart bij haar eerste regel (L17): ze komt hier voor het eerst in beeld en spreekt daarna 42 regels
  fx: [{ t: 1.0, fx: 'naam', text: 'Oom Hindrik, hoeve Zeldenrust', dur: 2.6 }, { t: 'L17', fx: 'naam', text: 'Tante Aaltje', dur: 2.6 }],
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    hindrik: { key: 'boer_hindrik', at: [5.0, 1.6], face: 190, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug'] },
    aaltje: { key: 'tante_aaltje', at: [7.4, -2.6], face: 160, anim: 'idle', gest: ['talk', 'hips', 'point', 'shrug'] },
  },
  props: {
    hek: { kind: 'hek', at: [5.9, 2.4, 0], face: 90 },
    bord: { kind: 'bord', at: [6.0, 4.0, 0], face: 180 },
    koe: { kind: 'koe', at: [4.4, -3.4, 0], face: 160 },
    melkbus: { kind: 'melkbus', at: [3.4, 4.2, 0], face: 0 },
    krat: { kind: 'krat', at: [0, 0.7, 0.9] },
    auto: { kind: 'bestelbus', at: [14.0, -8.2, 0], face: 170 },
    map: { kind: 'map', at: [7.4, -2.6, 1.0] },
  },
  open: [{ actor: 'tammo', carry: 'krat' }, { actor: 'hindrik', face: 'actor:tessa' }, { actor: 'aaltje', carry: 'map' }, { actor: 'aaltje', face: 'prop:koe' }],
  beats: [
    { on: 'Dit is het erf van Zeldenrust', actor: 'tessa', anim: 'point' },
    { on: 'Dat wist ik niet', actor: 'tammo', anim: 'shrug' },
    { on: 'Wie staat daar bij het hek', actor: 'tammo', face: 'actor:hindrik' },
    { on: 'Oom Hindrik. De man van', actor: 'tessa', anim: 'point' },
    { on: 'Eieren van Beppe?', actor: 'hindrik', anim: 'wave' },
    { on: 'Dan bent u mijn', actor: 'tammo', anim: 'nod' },
    { on: 'Oud, dat klopt', actor: 'hindrik', anim: 'shrug' },
    // de koe: Tessa leidt Tammo's hand
    { on: 'De koe kijkt weer', actor: 'tammo', walk: [[2.6, -1.0]], speed: 0.9 },
    { on: 'De koe kijkt weer', dt: 0.2, actor: 'tessa', walk: [[2.6, -2.1]], speed: 0.9 },
    { on: 'Geef me je hand', actor: 'tessa', face: 'actor:tammo' },
    { on: 'Geef me je hand', dt: 0.2, actor: 'tessa', anim: 'point' },
    { on: 'Hij is zacht', actor: 'tammo', anim: 'nod' },
    { on: 'Ik zei het toch', actor: 'tessa', anim: 'laugh' },
    { on: 'Kijk haar staan', actor: 'hindrik', anim: 'point' },
    // Hindrik wijst naar de dijk: achter het erf is alleen water
    { on: 'Doar achter is niks meer', dt: 0.3, actor: 'hindrik', anim: 'point' },
    { on: 'Het is groot. Hoeveel', actor: 'tammo', anim: 'hips' },
    { on: 'Twaalf melkkoeien', actor: 'hindrik', anim: 'talk' },
    { on: 'Tante Aaltje. Mijn moeders zus', actor: 'aaltje', anim: 'wave' },
    { on: 'Dag Tammo. Dag Tessa', actor: 'aaltje', face: 'actor:tammo' },
    { on: 'Ik kan het best nog', actor: 'hindrik', anim: 'hips' },
    { on: 'En wie doet de koeien', actor: 'tessa', anim: 'shrug' },
    { on: 'Dat regel ik met papieren', actor: 'aaltje', anim: 'point' },
    // Hindrik stapt achterin en zwaait
    { on: 'Morgen om zes uur', actor: 'hindrik', walk: [[8.4, -3.2], [10.2, -5.4]], speed: 0.9 },
    { on: 'Hij zwaait', actor: 'tessa', anim: 'wave' },
    { on: 'Zwaaien we terug', actor: 'tammo', anim: 'wave' },
    { on: 'Altijd', actor: 'tessa', anim: 'wave' },
  ],
  shots: [],
  wide: WIDE([-5.4, 3.6, 3.4], [-3.4, 2.6, 2.6], 'mid:hindrik,koe@1.3'),
};

// --- N5.2 de akte bij de notaris in Warffum: een lange tafel, een klok die te hard tikt, de map ZEKER, een briefje bij de akte ---
S['N5.2'] = {
  set: 'kantoor',
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  fx: [{ t: 1.0, fx: 'naam', text: 'De notaris, Warffum', dur: 2.4 }],
  duo: { tammo: { at: [0.4, 0.6], face: 0, anim: 'idle' }, tessa: { at: [0.6, -0.6], face: 0, anim: 'idle' } },
  cast: {
    notaris: { key: 'notaris', at: [3.4, -0.2], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk'] },
    aaltje: { key: 'tante_aaltje', at: [1.8, 2.3], face: 250, anim: 'idle', gest: ['talk', 'hips', 'shrug', 'point'] },
  },
  props: {
    akte: { kind: 'map', at: [2.5, -0.1, 0.9] },
    zeker: { kind: 'map', at: [1.7, 2.3, 0.9] },
    pen: { kind: 'stempel', at: [2.5, 0.5, 0.9] },
    briefje: { kind: 'briefje', at: [2.4, -0.7, 0.9], hidden: true },
  },
  open: [{ actor: 'aaltje', face: 'actor:notaris' }, { actor: 'tessa', face: 'actor:notaris' }, { actor: 'tammo', face: 'actor:notaris' }],
  beats: [
    { on: 'Dan de akte', actor: 'notaris', anim: 'point' },
    { on: 'Aan ons?', actor: 'tammo', anim: 'shrug' },
    { on: 'Aan jullie samen', actor: 'aaltje', anim: 'point' },
    { on: 'Een hond?', actor: 'tessa', anim: 'laugh' },
    { on: 'Die mocht niet mee', actor: 'aaltje', anim: 'shrug' },
    { on: 'Maar waarom wij?', actor: 'tammo', anim: 'hips' },
    { on: 'Hij wil dat het land', actor: 'aaltje', anim: 'talk' },
    { on: 'Ypie Boekema', actor: 'aaltje', anim: 'point' },
    { on: 'Een handtekening hier', actor: 'notaris', anim: 'point' },
    { on: 'Jouw pen, Tammo', actor: 'tessa', anim: 'point' },
    { on: 'Ik heb nog nooit', actor: 'tammo', anim: 'shrug' },
    { on: 'Pas goed op elkaar', actor: 'aaltje', anim: 'nod' },
    { on: 'Pas goed op elkaar', dt: 0.5, prop: 'briefje', show: true },
  ],
  shots: [],
  wide: WIDE([-4.8, 3.4, 3.0], [-3.0, 2.4, 2.4], 'mid:notaris,aaltje@1.3'),
};

// --- J3 koffie bij Tessa's ouders: een erf bij Siddeburen, de tafel onder de appelboom, één bank, een halve meter ertussen ---
S.J3 = {
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.24336, 6.86586], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'dag',
  fx: [{ t: 1.0, fx: 'naam', text: 'Anneke, de moeder van Tessa', dur: 2.4 }],
  // de bank is drie kratten naast elkaar (een bank voor drie): zij gebruiken de buitenste twee
  duo: { tammo: { at: [1.6, 0.85], face: 0, anim: 'idle', sit: 0.42 }, tessa: { at: [1.6, -0.85], face: 0, anim: 'idle', sit: 0.42 } },
  cast: {
    anneke: { key: 'anneke', at: [5.0, 0.1], face: 180, anim: 'idle', gest: ['talk', 'hips', 'point', 'shrug'] },
    vader: { key: 'boer', at: [6.4, 3.4], face: 200, anim: 'idle', bg: true, noauto: true },
  },
  props: {
    zit1: { kind: 'krat', at: [1.6, 0.85, 0], face: 0 },
    zit2: { kind: 'krat', at: [1.6, 0, 0], face: 0 },
    zit3: { kind: 'krat', at: [1.6, -0.85, 0], face: 0 },
    tafel: { kind: 'koffietafel', at: [3.1, 0, 0], face: 90 },
    hek: { kind: 'hek', at: [9.0, 0, 0], face: 90 },
    brief: { kind: 'briefje', at: [3.1, 0.1, 0.5], hidden: true },
    mand: { kind: 'krat', at: [6.4, 3.4, 0.9] },
  },
  open: [{ actor: 'vader', carry: 'mand' }, { actor: 'tessa', face: 'actor:anneke' }, { actor: 'tammo', face: 'actor:anneke' }],
  beats: [
    { on: 'Dus jij bent Tammo', actor: 'anneke', anim: 'wave' },
    { on: 'Mam.', actor: 'tessa', anim: 'shake' },
    { on: 'Jullie zitten ver', actor: 'anneke', anim: 'point' },
    { on: 'Het is een bank', actor: 'tessa', anim: 'shrug' },
    { on: 'Een bank voor drie', actor: 'anneke', anim: 'hips' },
    { on: 'Dit kwam gisteren', actor: 'anneke', anim: 'point' },
    { on: 'Dit kwam gisteren', dt: 0.4, prop: 'brief', show: true },
    { on: 'Wij hebben kippen', actor: 'anneke', anim: 'shrug' },
    { on: 'Tessa, eigenlijk', actor: 'tammo', anim: 'talk' },
    { on: 'Ja?', actor: 'anneke', anim: 'nod' },
    { on: '...Eigenlijk is de koffie', actor: 'tammo', anim: 'nod' },
    { on: 'Dat was niet de zin', actor: 'anneke', anim: 'laugh' },
    { on: 'Dat was niet de zin', dt: 0.5, actor: 'vader', anim: 'nod' },
  ],
  shots: [],
  wide: WIDE([-2.6, 3.4, 2.4], [-1.0, 2.2, 1.9], 'mid:tessa,anneke@1.2'),
};

// --- N6 een dag op het water: Noordpolderzijl, Klaas met zijn hengels en een emmer, Tessa groen aan de reling ---
S.N6 = {
  // CS-R04: dichter op de spreker (34 naar 27 graden), zodat de ondertitel niet over een kwart van hem ligt
  shotFix: [{ t: 'L4', shot: 'ots', from: 'tessa', target: 'tammo', dist: 1.7, side: 0.55, fov: 27 }],
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.4330, 6.5825], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'ochtend',
  fx: [{ t: 1.0, fx: 'naam', text: 'Kapitein Klaas', dur: 2.4 }],
  duo: { tammo: { at: [2.8, 0.8], face: 180, anim: 'idle', sit: 0.45 }, tessa: { at: [1.8, -1.6], face: 160, anim: 'idle' } },
  cast: {
    klaas: { key: 'klaas', at: [3.6, -0.7], face: 175, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug'] },
  },
  props: {
    kist: { kind: 'krat', at: [2.8, 0.8, 0], face: 0 },
    emmer: { kind: 'melkbus', at: [3.4, 0.6, 0], face: 0 },
    reling: { kind: 'hek', at: [1.4, -2.8, 0], face: 0 },
  },
  open: [{ actor: 'tessa', face: 'actor:klaas' }, { actor: 'tammo', face: 'actor:klaas' }, { actor: 'klaas', face: 'actor:tammo' }],
  beats: [
    { on: 'Praat tegen het water', actor: 'klaas', anim: 'point' },
    { on: '...', actor: 'tammo', anim: 'look' },
    { on: 'Dat telt', actor: 'klaas', anim: 'nod' },
    { on: 'Mag ik weer aan land', actor: 'tessa', anim: 'lean' },
    { on: 'Ik heb er één', actor: 'tammo', anim: 'nod' },
    { on: 'Jij zit stil en je vangt', actor: 'klaas', anim: 'point' },
    { on: 'Ik heb het water niet gekozen', actor: 'tessa', anim: 'shake' },
  ],
  shots: [],
  wide: WIDE([-3.8, 3.0, 2.8], [-2.2, 2.0, 2.2], 'mid:klaas,tammo@1.2'),
};

// --- V2 de eerste training: het sportpark in Veendam, Femke komt in haar gele keepersjack een uur te laat aanrennen ---
S.V2 = {
  // vaste plek op de kaart (WGS84 en de richting van de scène als wereldrichting in graden), gekozen en gecontroleerd door scripts/qa/scene_plek_zoeker.mjs
  place: { at: [53.1085, 6.8636], facing: 90 },
  coverage: 'ots',
  closeGap: 1.25,
  earlyTurn: 0.5,
  light: 'avond-buiten',
  fx: [{ t: 3.2, fx: 'naam', text: 'Femke van der Meer, keeper', dur: 2.4 }],
  duo: { tammo: { at: [0, 0.9], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    femke: { key: 'femke', at: [12.0, -3.0], face: 175, anim: 'run', gest: ['talk', 'point', 'shrug', 'hips', 'talk'] },
  },
  props: {
    tas: { kind: 'tas', at: [0, 0.9, 0.9] },
    doel: { kind: 'hek', at: [7.2, -6.0, 0], face: 90 },
    bal1: { kind: 'bal', at: [3.0, -1.6, 0] },
    bal2: { kind: 'bal', at: [3.4, -1.0, 0] },
    bal3: { kind: 'bal', at: [3.8, -1.8, 0] },
    hek: { kind: 'hek', at: [-1.8, 3.6, 0], face: 0 },
  },
  open: [{ actor: 'tammo', carry: 'tas' }, { actor: 'tessa', face: 'prop:bal1' }, { t: 0.2, actor: 'femke', walk: [[3.4, -0.2]], speed: 3.0 }],
  beats: [
    { on: 'Sorry, sorry', dt: 0.8, actor: 'femke', anim: 'stop' },
    { on: 'Femke? Femke van het dorpsteam', actor: 'tessa', face: 'actor:femke' },
    { on: 'Tessa! Jij stond links', actor: 'femke', anim: 'wave' },
    { on: 'Wie is dit?', actor: 'tammo', anim: 'shrug' },
    { on: 'Femke, mijn keeper', actor: 'tessa', anim: 'point' },
    { on: 'Een uur. Een dag', actor: 'femke', anim: 'hips' },
    { on: 'Hier begint de ladder', actor: 'femke', anim: 'point' },
    { on: 'Helemaal bovenaan', actor: 'femke', anim: 'point' },
    { on: 'En jij staat nog steeds', actor: 'tessa', anim: 'laugh' },
    { on: 'Tot ik te laat ben', actor: 'femke', anim: 'shrug' },
    // Tessa schiet drie keer raak; Femke duikt er elke keer naast
    { on: 'Tot ik te laat ben', dt: 1.2, actor: 'tessa', anim: 'point' },
    { on: 'Drie keer!', actor: 'femke', anim: 'shake' },
    { on: 'Dat is Tammo', actor: 'tessa', anim: 'point' },
    { on: 'Een goede tas', actor: 'femke', anim: 'nod' },
  ],
  shots: [],
  wide: WIDE([-4.8, 3.6, 3.2], [-2.8, 2.6, 2.6], 'mid:femke,tessa@1.3'),
};

// Stappen en scènes van H4 tot en met H6 die bewust geen eigen buitenregie hebben (scripts/cutscenes_h4h6_test.mjs eist dat elke stap van deze
// hoofdstukken of een regie heeft, of hier staat met een reden). De scène zelf blijft in het script; hier staat alleen waarom ze zo speelt.
export const RIT_OF_STIL = {
  T2: 'Het hele gesprek is de busrit zelf (reisbeats.js: meerijden of overslaan, de ondertitels van de rit); bij de haven van Zoutkamp volgt de volgende stap, zonder aparte aankomstscène.',
  M09: 'De rit met de eieren (M09.2, M09.3, M09.5) is gesprek tijdens het rijden in de missie zelf; de intro en de outro bij Geesje hebben een regie (cutscenes_akte2.js).',
  M10: 'De achtervolging (M10.2 over de wierdepaden, M10.3 de sloot, M10.4 en M10.5 na afloop) is gesprek tijdens het rijden in de missie zelf (missions_akte2.js); de intro met Jelle heeft een regie (cutscenes_akte2.js).',
  A1: 'De bietenoogst is een minigame; de regels zijn stille appjes (A1.1) en er is geen scène om te regisseren.',
  V3: 'De wedstrijd is de voetbalminigame; de rangmomenten (V3.2 tot V3.6) zijn stille ondertitelpraat na de stijging op een rangkaart (footballrank.js), bewust zonder camera.',
  'h5-ypie': 'Plan-stap zonder live stap en zonder scène in het script (de buurboer wijst in N5.2 en N5 de grenzen aan); nog niet gebouwd.',
};
export const ANDERE_REGIE = {
  V1: 'De invalbeurt (V1.1 tot V1.3) speelt als één geregisseerde scène bij de start van de carrière (careerdebut_football.js invalSpec, careerdebutrun.js); de stap zelf is het winkelbezoek.',
  'h6-invaller': 'Dezelfde invalbeurt van De Hoekers (careerdebut_football.js invalSpec, V1.1 tot V1.3).',
  'h5-notaris': 'De akte bij de notaris is scène N5.2 van de stap N5 (cutscenes_h4h6.js).',
  'h5-mand': 'De thuisavond speelt als flatscène met de variant mand (cutscenes.js FLAT_VARIANTS, homeScene.variant in storyarc_nieuw.js).',
};
import './cutscenes_h5h14.js'; // Hogeland en Veenkoloniën (#1382): de regie van de nieuwe bijfiguren-scènes
