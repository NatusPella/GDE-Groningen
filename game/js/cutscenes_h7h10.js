// De regie van de nieuwe reisstappen van H7 tot en met H10 (28-11, regieronde #1404, #1406): de dienst, het water, de lucht en de stad.
// Tot nu toe speelden deze stappen als kale ondertitelregels terwijl de speler stond waar hij stond: sprekers niet in beeld, genoemde
// props ontbraken, het doel lag in een veld of een gebouw. Elke stap hier heeft nu een eigen scène (zie cutscenes_akte1.js voor het
// formaat van een spec): mensen met een plek en richting, de props uit de tekst, een camera die de spreker van voren toont, en een vaste
// scèneplek `place` ({ at: [lat, lon], facing }: de wereldhoek in graden, zoals bij H4-H6) op een weg, plein of kade van de echte kaart.
// scripts/regie_h7h10_test.mjs toetst de plekken tegen de OSM-tegels (niet in een gebouw of water, een weg of pad dichtbij, vrije ruimte)
// en bewaakt dat elke beat zijn regel vindt. story.js speelt een reisstap met een spec via storyfun.js playStepScene.
// Maten zijn lokaal aan de plek: f vooruit (langs `facing`), s links (m). Nog niet in beeld bekeken (docs/verhaal/TTS-NIEUW-28-11.md: geen
// gesproken tekst gewijzigd).
// Samen spelen: een reisstap is per speler (#429); deze scène is lokaal en speelt voor wie het doel bereikt. Een gast ziet de scène alleen als hij
// zelf bij het doel komt; niets gaat over het net en niets staat in een save (de stap zelf, zijn id en zijn volgorde blijven zoals ze waren).
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import { FLAT_AT, FLAT_FACING } from './flat_location.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.2, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
// de regel van een stem op een toestel (de dispatcher, de loods, de radio): de luisteraar over de schouder van de ander, aan dezelfde kant van de as
// als de dekking zelf kiest (zij sorteert het paar: de eerste alfabetisch krijgt side +0,55); geen losse cut vóór het tweetal die over de as springt
const OTS = (on, from, target, extra = {}) => ({ on, dt: 0, shot: 'ots', from, target, dist: 1.7, side: [from, target].sort()[0] === target ? 0.55 : -0.55, fov: 34, ...extra });
const kaartje = (text, at = 1.0, dur = 2.6) => ({ t: at, fx: 'naam', text, dur });

// ============================================================================================================================
// H7 De dienst
// ============================================================================================================================

// --- D1 De laatste bus naar huis: het busstation, Dries met zijn koffiekan, mevrouw Wassink die net te laat is ---
S.D1 = {
  place: { at: [53.21109, 6.5651], facing: 176 }, // het busstation: de weg langs de haltes (OSM: weg 1 m, 11 m tot de gevel)
  coverage: 'ots',
  fit: FIT,
  fx: [{ t: 'L0', fx: 'naam', text: 'Dries Oltmans, chauffeur', dur: 2.6 }, { t: 'L3', fx: 'naam', text: 'Mevrouw Wassink', dur: 2.4 }],
  duo: { tammo: { at: [-0.4, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    dries: { key: 'dries', at: [2.4, 1.3], face: 200, anim: 'idle', gest: ['talk', 'nod', 'hips', 'talk'] },
    wassink: { key: 'wassink', at: [-9, -2.6], face: 0, anim: 'idle', gest: ['talk', 'point', 'shrug'] },
  },
  props: {
    bus: { kind: 'streekbus', at: [7.5, 6.8, 0], face: 0 },
    bank: { kind: 'bank', at: [1.2, -4.6, 0], face: 90 },
  },
  open: [{ actor: 'dries', face: 'actor:tammo' }],
  beats: [
    { on: 'Welkom. De koffiekan', dt: 0.8, actor: 'wassink', walk: [[1.4, -1.9]], speed: 2.6 },
    { on: 'Wacht, wacht!', actor: 'wassink', anim: 'wave' },
    { on: 'Wacht, wacht!', dt: 0.3, actor: 'tammo', walk: [[-1.5, 1.1]], speed: 1.3 },
    { on: 'Wacht, wacht!', dt: 1.6, actor: 'tammo', face: 'actor:wassink' },
    { on: 'Mevrouw Wassink is nooit', actor: 'dries', anim: 'point' },
    { on: 'De jongedame en de heer', actor: 'wassink', face: 'actor:tessa' },
    { on: 'We rijden alleen mee', actor: 'tessa', anim: 'shrug' },
    { on: 'Een rug heeft een mening', actor: 'dries', anim: 'hips' },
    { on: 'Ik luister naar iedereen', dt: 1.0, actor: 'dries', anim: 'shrug' },
  ],
  shots: [CLOSE('Een rug heeft een mening', 'dries', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.6, 2.4], [-3.4, -2.6, 2.0], 'mid:tammo,dries@1.3'),
};

// --- D2 Dries ligt op de bank: de halte in Winsum in de vroege ochtend, Annemarie belt Tammo ---
S.D2 = {
  place: { at: [53.33306, 6.51619], facing: 259 }, // de halte in Winsum (OSM: weg 5 m, 10 m tot de gevel)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Annemarie, dispatcher', 0.6)],
  duo: { tammo: { at: [-0.2, 0.7], face: 0, anim: 'phone' }, tessa: { at: [0, -0.7], face: 0, anim: 'idle' } },
  cast: {},
  props: {
    bus: { kind: 'streekbus', at: [4.4, 3.6, 0], face: 0 },
    hokje: { kind: 'bushokje', at: [1.5, -4.2, 0], face: 90 },
    rooster: { kind: 'map', at: [0.4, -0.55, 1.1], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'actor:tammo' }, { actor: 'tammo', carry: 'rooster' }],
  beats: [
    { on: 'Ik kan een bus parkeren', actor: 'tammo', anim: 'shrug' },
    { on: 'Dan doe ik het rooster', actor: 'tessa', anim: 'point' },
    { on: 'Ik raak hem niet aan', actor: 'tammo', face: 'prop:bus' },
    { on: 'Eerst deze bus', actor: 'tessa', face: 'prop:bus' },
  ],
  noEnd: true,
  otsSplit: true,
  shots: [OTS('Niet erg, wel genoeg', 'tessa', 'tammo', { dist: 2.7, side: 1.0, fov: 42 }), OTS('En er is niemand anders', 'tessa', 'tammo'), OTS('Dat is meer dan de rest', 'tessa', 'tammo', { dist: 2.7, side: 1.0, fov: 42 }), OTS('De koffiekan blijft staan', 'tessa', 'tammo'), OTS('Goed. Jochem', 'tessa', 'tammo', { dist: 2.7, side: 1.0, fov: 42 })],
  wide: WIDE([-4.2, -3.2, 2.2], [-3.2, -2.4, 1.9], 'mid:tammo,tessa@1.2'),
};

// --- N7 De streekbus naar Winsum: een oude vrouw stapt uit, Tammo wacht en bedankt de chauffeur ---
S.N7 = {
  noEnd: true,
  place: { at: [53.33306, 6.51619], facing: 259 },
  coverage: 'ots',
  fit: FIT,
  fx: [kaartje('De buschauffeur', 'L0')],
  duo: { tammo: { at: [0.3, 1.2], face: 20, anim: 'idle' }, tessa: { at: [-0.5, 0.5], face: 20, anim: 'idle' } },
  cast: {
    chauffeur: { key: 'buschauffeur', at: [1.9, 3.7], face: 215, anim: 'idle', gest: ['talk', 'nod', 'point'] },
    vrouw: { key: 'stien', at: [1.4, 3.0], face: 0, anim: 'walk', bg: true, noauto: true },
  },
  props: {
    bus: { kind: 'streekbus', at: [3.4, 5.6, 0], face: 0 },
    tas: { kind: 'tas', at: [1.5, 2.6, 0.7], hidden: true },
  },
  open: [{ actor: 'vrouw', carry: 'tas' }, { actor: 'tammo', face: 'actor:chauffeur' }, { actor: 'tessa', face: 'actor:tammo' }],
  beats: [
    { on: 0, actor: 'vrouw', walk: [[4, 2.4], [11, 2.0]], speed: 0.85 },
    { on: 0, actor: 'tammo', walk: [[1.3, 1.7]], speed: 0.7 },
    { on: 'Graag gedaan', actor: 'tammo', anim: 'nod' },
    { on: 'Je bedankt altijd', actor: 'tessa', anim: 'point' },
    { on: 'Een bus met principes', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [],
  wide: WIDE([-3.4, -1.8, 2.3], [-2.6, -1.2, 2.0], 'mid:tammo,chauffeur@1.3'),
};

// --- h7-wijziging Een tijdelijke wijziging: Jelle plakt het gele bord op de halte, mevrouw Wassink telt de meters ---
S['h7-wijziging'] = {
  place: { at: [53.33306, 6.51619], facing: 259 },
  coverage: 'ots',
  fit: FIT,
  fx: [kaartje('Jelle Terpstra, voorzitter', 0.6)],
  duo: { tammo: { at: [-0.2, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0, -0.7], face: 0, anim: 'idle' } },
  cast: {
    jelle: { key: 'jelle', at: [3.3, 0.9], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk'], carry: 'emmer' },
    wassink: { key: 'wassink', at: [2.2, -1.8], face: 160, anim: 'idle', gest: ['talk', 'shrug', 'point'] },
  },
  props: {
    bord: { kind: 'bord', at: [3.4, 3.1, 0], face: 180 },
    opstapje: { kind: 'krat', at: [3.9, 0.9, 0] },
    emmer: { kind: 'pan', at: [3.3, 0.9, 1] },
    stempel: { kind: 'stempel', at: [3.3, 0.9, 1.1], hidden: true },
    tas: { kind: 'tas', at: [1.2, -2.0, 0] },
    bus: { kind: 'streekbus', at: [6.2, 6.6, 0], face: 0 },
  },
  open: [{ actor: 'jelle', face: 'actor:tammo' }, { actor: 'wassink', face: 'actor:jelle' }],
  beats: [
    { on: 'Waarom?', actor: 'tessa', anim: 'shrug' },
    { on: 'Dat staat in de brief', actor: 'jelle', anim: 'point' },
    { on: 'Veertig meter!', actor: 'wassink', anim: 'point' },
    { on: 'Zes weken. Helaas', dt: 1.4, actor: 'jelle', carry: 'stempel' },
    { on: 'Zes weken. Helaas', dt: 2.4, actor: 'jelle', walk: [[6.5, 0.2], [12, -0.6]], speed: 1.2 },
    { on: 'Ik draag uw tas', actor: 'tammo', walk: [[1.5, -1.4]], speed: 1.0 },
    { on: 'Ik draag uw tas', dt: 1.5, actor: 'tammo', carry: 'tas' },
    { on: 'Ik loop mee en tel', actor: 'tessa', anim: 'point' },
    { on: 'Annemarie zegt', actor: 'tammo', anim: 'phone' },
  ],
  noEnd: true,
  shots: [{ on: 'Annemarie zegt', dt: 0, shot: 'cut', at: [-3.4, -0.4, 1.7], look: 'mid:tammo,wassink@1.3', fov: 40 }, { on: 'Dat zeggen ze allemaal', dt: 0, shot: 'cut', at: [-3.2, 0.5, 1.7], look: 'mid:tammo,tessa@1.3', fov: 42 }],
  wide: WIDE([-4.4, -3.2, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,jelle@1.3'),
};

// --- N11 Een bezorgrondje bij Bedum: de bestelbus op een polderweg, twaalf pakketten en elf koeien ---
S.N11 = {
  place: { at: [53.29966, 6.59997], facing: 349 }, // een weg bij Bedum (OSM: weg 1 m, 14 m tot een gevel)
  coverage: 'ots',
  fit: FIT,
  duo: { tammo: { at: [1.6, 0.9], face: 0, anim: 'idle' }, tessa: { at: [1.6, -0.1], face: 0, anim: 'idle' } },
  cast: { boerin: { key: 'buurvrouw', at: [7.6, 0.4], face: 180, anim: 'idle', bg: true, noauto: true } },
  props: {
    bus: { kind: 'bestelbus', at: [-1.9, -1.4, 0], face: 0 },
    koe1: { kind: 'koe', at: [4.8, 5.4, 0], face: 250 },
    koe2: { kind: 'koe', at: [7.4, 6.6, 0], face: 280 },
    koe3: { kind: 'koe', at: [3.0, 7.4, 0], face: 230 },
    hek: { kind: 'weidehek', at: [5.2, 3.6, 0], face: 90 },
    pakket: { kind: 'doos', at: [0.8, 0.6, 0.9], hidden: true },
    lijst: { kind: 'klembord', at: [1.6, -0.5, 1.0] },
    vat: { kind: 'vetvat', at: [5.6, -0.4, 0], hidden: true },
    zak: { kind: 'mosterdpot', at: [5.6, 0.6, 0], hidden: true },
  },
  open: [{ actor: 'tessa', carry: 'lijst' }, { actor: 'tammo', face: 'prop:koe1' }, { actor: 'tessa', face: 'prop:koe1' }],
  beats: [
    { on: 'Links. Bij de zwarte koe', actor: 'tessa', anim: 'point' },
    { on: 'Welke zwarte koe', actor: 'tammo', anim: 'shrug' },
    { on: 'Pakket drie', actor: 'tammo', face: 'prop:bus' },
    { on: 'Pakket drie', dt: 0.6, prop: 'pakket', show: true },
    { on: 'Pakket drie', dt: 0.7, actor: 'tammo', carry: 'pakket' },
    { on: 'Dat is jouw vak', dt: 0.3, actor: 'tammo', drop: 'pakket' },
    { on: 'Ik kan geen kaart', actor: 'tessa', anim: 'hips' },
    { on: 'Ik heb elf koeien', actor: 'tessa', anim: 'point' },
    { on: 'Een vat vet', prop: 'vat', show: true },
    { on: 'Een vat vet', dt: 0.1, prop: 'zak', show: true },
    { on: 'Een vat vet', dt: 1.0, actor: 'tammo', carry: 'vat' },
    { on: 'Niemand zegt het', actor: 'tessa', anim: 'shrug' },
  ],
  shots: [],
  wide: WIDE([-2.8, 3.4, 2.6], [-1.6, 2.6, 2.2], 'mid:tammo,tessa@1.2'),
};

// --- D3 Een stoptrein met Jochem: het plein voor Station Groningen, de stationschef met zijn fluit ---
S.D3 = {
  place: { at: [53.21113, 6.56436], facing: 359 }, // het stationsplein (OSM: weg 2 m, 10 m tot de gevel); het doel lag in het stationsgebouw zelf
  coverage: 'ots',
  fit: FIT,
  fx: [kaartje('Jochem Luiken, stationschef', 1.0)],
  duo: { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.1, -0.7], face: 0, anim: 'idle' } },
  cast: { jochem: { key: 'jochem', at: [2.8, 0.2], face: 180, anim: 'idle', gest: ['talk', 'point', 'nod', 'hips'] } },
  props: {
    duif: { kind: 'duif', at: [5.2, 2.6, 0], face: 210 },
    paal: { kind: 'paaltje', at: [5.2, 2.6, 0], face: 0 },
    bank: { kind: 'bank', at: [1.5, -3.6, 0], face: 90 },
  },
  open: [{ actor: 'jochem', face: 'actor:tammo' }],
  beats: [
    { on: 'Aan de kant, de trein', actor: 'jochem', anim: 'point' },
    { on: 'Ik rijd geen trein', actor: 'tammo', anim: 'shrug' },
    { on: 'Niemand rijdt een trein', actor: 'jochem', anim: 'hips' },
    { on: 'Dat kan hij', actor: 'tessa', anim: 'nod' },
    { on: 'Op tijd is op tijd', dt: 0.2, actor: 'tammo', face: 'prop:duif' },
    { on: 'Mag Tessa mee', actor: 'tammo', face: 'actor:jochem' },
    { on: 'Zonder conducteur', actor: 'jochem', anim: 'point' },
  ],
  shots: [CLOSE('Op tijd is op tijd', 'jochem', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.0, 2.4], [-3.4, -2.2, 2.0], 'mid:tammo,jochem@1.3'),
};

// ============================================================================================================================
// H8 Het water
// ============================================================================================================================

// --- Z1 Wiebe valt uit: de rondvaartsteiger aan de Diepenring, Noor met de stroopwafels, de pet aan de haak ---
S.Z1 = {
  // CS-R04: dichter op de spreker (34 naar 30 graden), zodat de ondertitel niet over een kwart van hem ligt
  shotFix: [{ t: 'L4', shot: 'ots', from: 'tessa', target: 'wiebe', dist: 1.7, side: -0.55, fov: 30 }],
  place: { at: [53.21271, 6.56705], facing: 100 }, // de steiger aan het water (OSM: 13 m tot het water, weg 4 m, 29 m tot een gevel)
  coverage: 'ots',
  fit: FIT,
  fx: [kaartje('Wiebe Hazenberg, schipper', 0.8), { t: 'L5', fx: 'naam', text: 'Noor, gids-student', dur: 2.4 }],
  duo: { tammo: { at: [-0.4, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
  cast: {
    wiebe: { key: 'wiebe', at: [2.9, 0.5], face: 180, anim: 'idle', sit: 0.45, gest: ['talk', 'point', 'hips', 'talk'] },
    noor: { key: 'noor', at: [2.4, -8], face: 0, anim: 'idle', gest: ['talk', 'point', 'nod'] },
  },
  props: {
    zitplek: { kind: 'krat', at: [2.9, 0.5, 0] },
    krat: { kind: 'krat', at: [2.1, 1.7, 0] },
    wafels: { kind: 'krat', at: [2.4, -8, 0.8], hidden: true },
    logboek: { kind: 'map', at: [1.2, -1.8, 0.95] },
    foto: { kind: 'fotolijst', at: [1.3, -1.8, 1.0], hidden: true },
    pet: { kind: 'hesjes', at: [4.3, -0.6, 1.6], hidden: true },
  },
  open: [{ actor: 'wiebe', face: 'actor:tammo' }, { actor: 'noor', carry: 'wafels' }],
  beats: [
    { on: 'Ik ben over mijn eigen megafoon', actor: 'wiebe', anim: 'point' },
    { on: 'Hij heeft geen keus', dt: -2.6, actor: 'noor', walk: [[2.5, -1.6]], speed: 1.8 },
    { on: 'Hij heeft geen keus', dt: 1.0, actor: 'noor', face: 'actor:tammo' },
    { on: 'Veertig?', actor: 'tammo', anim: 'shrug' },
    { on: 'Dan vaart er iemand', actor: 'wiebe', anim: 'point' },
    { on: 'Twee op één dek', actor: 'wiebe', face: 'actor:tessa' },
    { on: 'Ik vertel de stad?', actor: 'tessa', anim: 'point' },
    { on: 'Jij weet de verhalen', actor: 'noor', anim: 'hips' },
    { on: 'Mijn vrouw en ik', actor: 'wiebe', anim: 'look' },
    { on: 'Wij kijken wel', actor: 'tessa', anim: 'laugh' },
    { on: 'Ik kijk naar de kade', actor: 'tammo', anim: 'look' },
    { on: 'De pet blijft hangen', actor: 'noor', anim: 'point' },
    { on: 'De pet blijft hangen', dt: 0.2, prop: 'pet', show: true },
    { on: 'De pet hangt en de megafoon', dt: 1.2, actor: 'tessa', walk: [[1.2, -1.2]], speed: 1.0 },
    { on: 'De pet hangt en de megafoon', dt: 3.0, prop: 'foto', show: true },
    { on: 'De pet hangt en de megafoon', dt: 3.0, actor: 'tessa', anim: 'look' },
  ],
  shots: [CLOSE('Dan vaart er iemand', 'wiebe', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.8, -3.4, 2.5], [-3.6, -2.6, 2.1], 'mid:tammo,wiebe@1.3'),
};

// --- Z2 De Drie Zusters: de kade bij het Rustpunt, kratten met labels, Lammert op zijn klapstoeltje met de radio ---
S.Z2 = {
  place: { at: [53.23975, 6.56735], facing: 117 }, // de kade aan het Van Starkenborghkanaal (OSM: water 9 m, weg 5 m, ver van gebouwen); het doel lag in het water
  coverage: 'ots',
  fit: FIT,
  fx: [kaartje('Schipper Lammert Veenstra', 0.8)],
  duo: { tammo: { at: [-0.4, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
  cast: { lammert: { key: 'schipperlammert', at: [2.9, 0.2], face: 180, anim: 'idle', sit: 0.45, gest: ['talk', 'point', 'nod', 'talk'], carry: 'radio' } },
  props: {
    stoel: { kind: 'krat', at: [2.9, 0.2, 0] },
    radio: { kind: 'radio', at: [2.9, 0.2, 0.6] },
    krat1: { kind: 'krat', at: [2.0, -2.2, 0] },
    krat2: { kind: 'krat', at: [2.0, -3.1, 0] },
    krat3: { kind: 'krat', at: [2.9, -2.6, 0] },
    zakken: { kind: 'hooibaal', at: [1.4, 3.2, 0] },
  },
  open: [{ actor: 'lammert', face: 'actor:tammo' }],
  beats: [
    { on: 'Moi. Lammert Veenstra', actor: 'lammert', anim: 'wave' },
    { on: 'Is dit jouw boot?', actor: 'tessa', face: 'prop:krat1' },
    { on: 'Dit is De Drie Zusters', actor: 'lammert', anim: 'point' },
    { on: 'Kisten voor Geesje', actor: 'lammert', face: 'prop:krat2' },
    { on: 'Kisten voor Geesje', dt: 0.3, actor: 'lammert', anim: 'point' },
    { on: 'Geesje van de kippenren', actor: 'tessa', anim: 'laugh' },
    { on: 'Zij. Ze betaalt in eieren', actor: 'lammert', face: 'actor:tessa' },
    { on: 'Een spits van achtendertig', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [CLOSE('Dit is De Drie Zusters', 'lammert', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,lammert@1.3'),
};

// --- Z3 Wachten bij de sluis: het sluiswachtershuisje bij Zoutkamp, thermoskan, marifoon en een kop thee ---
S.Z3 = {
  place: { at: [53.33435, 6.29310], facing: 37 }, // de weg langs de sluis (OSM: water 6 m, weg 3 m, 67 m tot een gevel); het doel lag in het water
  coverage: 'ots',
  fit: FIT,
  light: 'gouden-uur',
  fx: [kaartje('Dina, sluiswachter', 0.8), { t: 'L3', fx: 'naam', text: 'De loods, loods van Lauwersoog', dur: 2.6 }],
  duo: { tammo: { at: [-0.3, 0.6], face: 0, anim: 'idle', sit: 0.42 }, tessa: { at: [-0.3, -0.6], face: 0, anim: 'idle', sit: 0.42 } },
  cast: { dina: { key: 'dina', at: [2.9, 0.1], face: 180, anim: 'idle', sit: 0.45, gest: ['talk', 'point', 'nod', 'hips'] } },
  props: {
    stoel: { kind: 'krat', at: [2.9, 0.1, 0] },
    marifoon: { kind: 'radio', at: [3.6, 1.2, 1.0], face: 180 },
    paal: { kind: 'paaltje', at: [3.6, 1.2, 0] },
    zit1: { kind: 'krat', at: [-0.3, 0.6, 0] },
    zit2: { kind: 'krat', at: [-0.3, -0.6, 0] },
    mok1: { kind: 'bierglas', at: [2.1, -0.7, 0.7], hidden: true },
    mok2: { kind: 'bierglas', at: [2.1, 0.7, 0.7], hidden: true },
  },
  open: [{ actor: 'dina', face: 'actor:tammo' }],
  beats: [
    { on: 'Moi. Dina, sluiswachter', actor: 'dina', anim: 'wave' },
    { on: 'We hebben geen haast', actor: 'tammo', anim: 'shrug' },
    { on: 'Dat is een goed begin', actor: 'dina', anim: 'point' },
    { on: 'Sluis Zoutkamp, hier de loods', actor: 'dina', face: 'prop:marifoon' },
    { on: 'Loods, hier Dina', actor: 'dina', face: 'actor:tammo' },
    { on: 'Hoe weet hij dat wij nieuw', actor: 'tessa', anim: 'shrug' },
    { on: 'Iedereen weet het', actor: 'dina', anim: 'hips' },
    { on: 'Ik weet het wel', actor: 'tammo', anim: 'point' },
    { on: 'Dan weet je meer dan ik', actor: 'dina', anim: 'shrug' },
    { on: 'Dan weet je meer dan ik', dt: 0.8, prop: 'mok1', show: true },
    { on: 'Dan weet je meer dan ik', dt: 0.8, prop: 'mok2', show: true },
    { on: 'Graag. Voor twee', actor: 'tessa', anim: 'nod' },
  ],
  noEnd: true,
  otsSplit: true,
  shots: [CLOSE('Dat is een goed begin', 'dina', { dist: 1.3, side: 0.4 }), OTS('Sluis Zoutkamp, hier de loods', 'tammo', 'dina', { dist: 2.7, side: 1.0, fov: 42 }), OTS('Begrepen, ik wacht', 'tammo', 'dina', { dist: 2.7, side: 1.0, fov: 42 }), OTS('Mededeling van Jelle Terpstra', 'tammo', 'dina', { dist: 2.7, side: 1.0, fov: 42 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,dina@1.3'),
};

// --- K2 De kade in de ochtend: Zoutkamp, mist, Tammo zit al sinds half zes op de kade met twee bekers koffie ---
S.K2 = {
  place: { at: [53.338, 6.29874], facing: 315 }, // de kade van de haven van Zoutkamp (OSM: water 9 m, weg 5 m, 26 m tot een gevel)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: { tammo: { at: [0.4, 0.4], face: 0, anim: 'idle', sit: 0.45 }, tessa: { at: [-2.6, -3.4], face: 0, anim: 'walk' } },
  cast: {},
  props: { zit1: { kind: 'krat', at: [0.4, 0.4, 0] }, zit2: { kind: 'krat', at: [0.4, -0.6, 0] }, tas: { kind: 'tas', at: [0.2, 1.6, 0] } },
  open: [{ actor: 'tessa', face: 'actor:tammo' }],
  beats: [
    { on: 0, actor: 'tessa', walk: [[0.4, -0.6]], speed: 1.3 },
    { on: 0, dt: 3.2, actor: 'tessa', sit: 0.45 },
    { on: 'Ik wist het al lang', actor: 'tammo', anim: 'look' },
    { on: 'Het is een begin', actor: 'tammo', anim: 'nod' },
  ],
  shots: [],
  wide: WIDE([-4.6, 2.2, 2.2], [-3.6, 1.8, 1.9], 'mid:tammo,tessa@1.0', { until: 1 }),
};

// --- h8-rubberboot Stuurboord en bakboord: de kade van Zoutkamp, Klaas leert sturen, Jelle met zijn klembord, het rood-blauwe touwtje ---
S['h8-rubberboot'] = {
  noEnd: true,
  place: { at: [53.33797, 6.29869], facing: 315 }, // de kade bij de haven van Zoutkamp (OSM: water 13 m, weg 3 m, 26 m tot een gevel)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Kapitein Klaas', 0.8)],
  duo: { tammo: { at: [-0.2, 0.8], face: 0, anim: 'idle' }, tessa: { at: [0, -0.6], face: 0, anim: 'idle' } },
  cast: {
    klaas: { key: 'klaas', at: [2.7, -0.1], face: 180, anim: 'idle', gest: ['talk', 'point', 'nod', 'hips'], carry: 'touw' },
    jelle: { key: 'jelle', at: [6.5, -6.5], face: 150, anim: 'idle', gest: ['talk', 'point', 'hips'], carry: 'klembord' },
  },
  props: {
    touw: { kind: 'deken', at: [2.7, -0.1, 0.9] },
    klembord: { kind: 'klembord', at: [6.5, -6.5, 1.0] },
    paal: { kind: 'paaltje', at: [3.8, -1.4, 0] },
    afvalbak: { kind: 'afvalbak', at: [4.6, 2.8, 0] },
  },
  open: [{ actor: 'klaas', face: 'actor:tessa' }],
  beats: [
    { on: 'Stuurboord is rechts', actor: 'klaas', anim: 'point' },
    { on: 'En als ik ze verwissel', actor: 'tessa', anim: 'shrug' },
    { on: 'Ik hou stuurboord', actor: 'tammo', anim: 'nod' },
    { on: 'Goedemorgen. U legt aan', dt: -3.0, actor: 'jelle', walk: [[3.8, -2.6]], speed: 1.9 },
    { on: 'Goedemorgen. U legt aan', actor: 'jelle', face: 'actor:klaas' },
    { on: 'Dertig jaar is geen vergunning', actor: 'jelle', anim: 'point' },
    { on: 'Twaalf meter verderop', actor: 'jelle', face: 'prop:afvalbak' },
    { on: 'Daar ligt een eend', actor: 'tammo', face: 'prop:afvalbak' },
    { on: 'De eend heeft een vergunning', dt: 1.5, actor: 'jelle', walk: [[7.5, -8]], speed: 1.2 },
    { on: 'Aanlegtouw van mijn eigen boot', actor: 'klaas', face: 'actor:tessa' },
    { on: 'Aanlegtouw van mijn eigen boot', dt: 1.5, actor: 'klaas', anim: 'point' },
    { on: 'Hij zit goed', actor: 'tessa', anim: 'look' },
    { on: 'Dat is de bedoeling', actor: 'tammo', face: 'prop:afvalbak' },
  ],
  shots: [CLOSE('Wie een knoop draagt', 'klaas', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,klaas@1.3'),
};

// ============================================================================================================================
// H9 De lucht (M12 en M15 hebben hun regie in cutscenes_akte3.js)
// ============================================================================================================================

// --- L1 De wind heeft een mening: de weide bij Eelde, Gerlof bij zijn ballonmand en de slappe windzak ---
S.L1 = {
  place: { at: [53.13462, 6.59], facing: 90 }, // de weide, 14 m noordelijk van de lanceerplek van de mand (vehicle_balloon.js EELDE_SITE): de mand staat in beeld; nog niet tegen de OSM-tegels te toetsen (geen tegel bij Eelde)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Gerlof Hamminga, ballonvaarder', 0.8)],
  duo: { tammo: { at: [-0.4, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
  cast: { gerlof: { key: 'gerlof', at: [3.2, 0.3], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk'] } },
  props: {
    paal: { kind: 'paaltje', at: [4.5, 4.2, 0] },
    krat: { kind: 'krat', at: [3.0, -1.6, 0] },
  },
  open: [{ actor: 'gerlof', face: 'actor:tammo' }],
  beats: [
    { on: 'Gerlof Hamminga, ballonvaarder', actor: 'gerlof', anim: 'hips' },
    { on: 'De dokter van de traumaheli', actor: 'tessa', anim: 'point' },
    { on: 'Een ballon doet niets', actor: 'gerlof', anim: 'shrug' },
    { on: 'Een brander. Branden', actor: 'gerlof', anim: 'point' },
    { on: 'Oost, een beetje koppig', actor: 'gerlof', face: 'prop:paal' },
    { on: 'Oost, een beetje koppig', dt: 0.3, actor: 'gerlof', anim: 'point' },
    { on: 'Wie de brander neemt', actor: 'gerlof', face: 'actor:tessa' },
    { on: 'Ik brand. Tammo kijkt', actor: 'tessa', anim: 'point' },
    { on: 'Ik kijk heel goed', actor: 'tammo', anim: 'nod' },
    { on: 'Landen doe je zacht', actor: 'gerlof', anim: 'shake' },
  ],
  shots: [CLOSE('Een ballon doet niets', 'gerlof', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,gerlof@1.3'),
};

// --- L2 Boven de Dollard: de Dollarddijk bij Termunten, in de verte Jelles gele ballon, een schaap op de landingsplek ---
S.L2 = {
  noEnd: true,
  place: { at: [53.301, 7.052], facing: 340 }, // boven de lanceerplek van de mand (vehicle_balloon.js DOLLARD_SITE); nog niet tegen de OSM-tegels te toetsen (geen tegel bij Termunten)
  lift: 38, // de scène hangt 38 m boven de dijk: Tammo en Tessa staan in de open mand van hun eigen ballon
  coverage: 'ots',
  light: 'ochtend',
  duo: { tammo: { at: [0, 0.4], face: 0, anim: 'idle' }, tessa: { at: [0, -0.4], face: 0, anim: 'idle' } },
  cast: { jelle: { key: 'jelle', at: [34, -21, -2.0], face: 200, anim: 'wave', bg: true } },
  props: {
    eigen: { kind: 'luchtballon', at: [0, 0, -0.08], face: 0 },
    ballon: { kind: 'luchtballon', at: [34, -21, -2.1], face: 200 },
    schaap: { kind: 'schaap', at: [15, 6, -38], face: 200 },
  },
  open: [{ actor: 'tammo', face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:tammo' }],
  beats: [
    { on: 'Goedemorgen! Foar mem!', actor: 'jelle', anim: 'wave' },
    { on: 'Hij zwaait.', actor: 'tammo', anim: 'point' },
    { on: 'Hij zwaait naar iedereen', actor: 'tessa', anim: 'laugh' },
    { on: 'Tessa, ik wou nog zeggen', actor: 'tammo', face: 'actor:tessa' },
    { on: 'Tammo. Dat schaap staat', actor: 'tessa', anim: 'point' },
    { on: 'Het schaap. Ja', actor: 'tammo', anim: 'look' },
    { on: 'Klep open', actor: 'tessa', anim: 'point' },
    { on: 'Dat zeg je straks', actor: 'tessa', anim: 'shrug' },
  ],
  shots: [
    // Jelle in zijn gele ballon, ver weg: een lange lens over de rand van de mand
    // het schaap beneden, midden op de landingsplek
    { on: 'Tammo. Dat schaap staat', dt: 0, shot: 'cut', at: [-1.6, 0, 2.8], look: [5, 2.5, -9], fov: 62 },
  ],
  wide: { from: [0.6, -0.1, 1.6], to: [0.8, -0.1, 1.62], look: [34, -21, -0.6], fov: 16, until: 1 }, // een lange lens over de rand van de mand op Jelle, ver weg in zijn gele ballon
};

// ============================================================================================================================
// H10 De stad reageert
// ============================================================================================================================

// --- J4 Een dubbele date in Veendam: een terras aan het Oosterdiep, twee banken om een tafel met een kaars in een glas ---
S.J4 = {
  place: { at: [53.10509, 6.87864], facing: 116 }, // het terras aan het water (OSM: water 6 m, weg 7 m, 9 m tot de gevel); het doel lag 110 m van het Oosterdiep
  coverage: 'ots',
  otsDist: 1.9,
  fit: FIT,
  fx: [kaartje('Femke, de keeper', 'L1')],
  duo: { tammo: { at: [2.6, -1.15], face: 90, anim: 'idle', sit: 0.45 }, tessa: { at: [3.4, -1.15], face: 90, anim: 'idle', sit: 0.45 } },
  cast: {
    femke: { key: 'femke', at: [2.6, 1.15], face: 270, anim: 'idle', sit: 0.45, gest: ['talk', 'laugh', 'shrug', 'point'] },
    rikus: { key: 'rikus', at: [9, 6], face: 230, anim: 'idle', gest: ['talk', 'shrug', 'hips'] },
  },
  props: {
    tafel: { kind: 'koffietafel', at: [3.0, 0, 0], face: 0 },
    kruk1: { kind: 'krat', at: [2.6, 1.15, 0] },
    kruk2: { kind: 'krat', at: [3.4, 1.15, 0] },
    kruk3: { kind: 'krat', at: [2.6, -1.15, 0] },
    kruk4: { kind: 'krat', at: [3.4, -1.15, 0] },
    kaars: { kind: 'wijnglas', at: [3.0, 0, 0.74] },
    bonnetje: { kind: 'bierviltje', at: [3.0, 0.15, 0.74], hidden: true },
    boekje: { kind: 'map', at: [3.4, -0.5, 0.74], hidden: true },
    tas: { kind: 'tas', at: [2.4, 1.6, 0] },
  },
  open: [{ actor: 'rikus', face: 'actor:femke' }],
  beats: [
    { on: 'Femke is mijn keeper', actor: 'tessa', anim: 'point' },
    { on: 'Wat leuk, een dubbele date', actor: 'femke', anim: 'laugh' },
    { on: 'Wat leuk, een dubbele date', dt: 0.4, actor: 'rikus', walk: [[3.4, 1.9]], speed: 2.4 },
    { on: 'Het is geen date', actor: 'tammo', anim: 'shake' },
    { on: 'Ik zit hier alleen voor de kaars', actor: 'rikus', sit: 0.45 },
    { on: 'Hij betaalde onze tafel', actor: 'tammo', anim: 'point' },
    { on: 'Hij betaalde onze tafel', dt: 0.5, prop: 'bonnetje', show: true },
    { on: 'Een voorschot', actor: 'tessa', anim: 'shrug' },
    { on: 'Een voorschot', dt: 1.5, prop: 'boekje', show: true },
    { on: 'Neem je een kasboekje', actor: 'femke', anim: 'point' },
    { on: 'Jullie zijn al een koor', actor: 'femke', anim: 'laugh' },
    { on: 'Mijn mond zit vol brood', actor: 'rikus', anim: 'shrug' },
  ],
  shots: [],
  // het wijdere beeld van de lange regel van Femke blijft over dezelfde schouder (CS-C06: de oude kant sprong over de as)
  // CS-R04: dichter op de spreker (34 naar 30 graden), zodat de ondertitel niet over een kwart van hem ligt
  shotFix: [{ t: 'L2', shot: 'ots', from: 'femke', target: 'tammo', dist: 1.9, side: -0.55, fov: 30 }, { t: 'L9+3.66', shot: 'ots', from: 'tessa', target: 'femke', dist: 2.5, side: 0.55, fov: 42 }],
  wide: WIDE([-1.6, -4.4, 2.8], [-0.4, -3.6, 2.4], 'mid:tammo,femke@0.9', { until: 1 }),
};

// --- N9 Nacht op een dijk: Rikus' busje met de achterdeuren open naar het wad, een matras, de sterren en een schaap met een sok ---
S.N9 = {
  noEnd: true,
  place: { at: [53.26, 7.06], facing: 330 }, // de dijk bij de Dollard: nog niet tegen de OSM-tegels te toetsen (geen tegel bij de Dollard); de scène draait weg van wat in de weg staat (fit)
  coverage: 'front',
  front: { f: 4.6, h: 1.1, lookH: 0.8, fov: 34 },
  fit: FIT,
  light: 'nacht-straat',
  duo: { tammo: { at: [2.4, -0.45], face: 0, anim: 'idle', sit: 0.3 }, tessa: { at: [2.4, 0.45], face: 0, anim: 'idle', sit: 0.3 } },
  cast: {},
  props: {
    busje: { kind: 'bestelbus', at: [0.4, 4.8, 0], face: 180 },
    matras: { kind: 'matras', at: [2.4, 0, 0], face: 0 },
    deken: { kind: 'deken', at: [2.4, 0.1, 0.3] },
    radio: { kind: 'radio', at: [1.5, -1.5, 0.1] },
    schaap: { kind: 'schaap', at: [9, 4.5, 0], face: 220 },
  },
  open: [],
  beats: [
    { on: 'Dat daar is de Grote Beer', actor: 'tessa', anim: 'point' },
    { on: 'Dat is een vliegtuig', actor: 'tammo', anim: 'shrug' },
    { on: 'Je kijkt niet', actor: 'tessa', anim: 'look' },
    { on: 'Ik kijk naar de beer', actor: 'tammo', anim: 'look' },
    { on: 'Dat is geen beer', dt: -0.5, prop: 'schaap', path: [[9, 4.5], [4.4, 0.9]], speed: 1.1 },
    { on: 'Dat is een schaap', actor: 'tammo', face: 'prop:schaap' },
    { on: 'Het schaap heeft nu een sok', actor: 'tessa', anim: 'laugh' },
    { on: 'Dat was mijn laatste schone', actor: 'tammo', anim: 'laugh' },
    { on: 'Dat was mijn laatste schone', dt: 0.5, prop: 'schaap', path: [[4.4, 0.9], [10, 6]], speed: 1.2 },
    { on: 'Welterusten, Tammo', actor: 'tessa', anim: 'nod' },
  ],
  shots: [],
  wide: WIDE([-3.0, -3.2, 1.8], [-1.8, -2.4, 1.5], 'mid:tammo,tessa@1.0', { until: 1 }),
};

// --- h10-lamp Een lamp ophangen: de kale woonkamer, Tessa op een krukje, Tammo met de schroeven, Veldkamp om de hoek ---
S['h10-lamp'] = {
  set: 'woonkamer',
  noEnd: true,
  coverage: 'ots',
  light: 'avond-binnen',
  lights: [{ on: 'Het voelt als thuis', dt: -1.0, light: 'warm-intiem' }],
  duo: { tammo: { at: [-1.0, 0.1], face: 330, anim: 'idle' }, tessa: { at: [-0.5, 1.0], face: 30, anim: 'point' } },
  cast: { veldkamp: { key: 'veldkamp', at: [-3.2, -1.0], face: 20, anim: 'idle', gest: ['talk', 'nod', 'hips'] } },
  props: {
    krukje: { kind: 'krat', at: [-0.5, 1.0, 0] },
    radio: { kind: 'radio', at: [0.5, 0.0, 0.46] },
    schroeven: { kind: 'doos', at: [-1.0, -0.3, 0.9] },
    prikbord: { kind: 'prikbord', at: [3.5, -1.4, 0], face: 180 },
    foto: { kind: 'fotolijst', at: [3.4, -1.4, 1.35], face: 180 },
    kaartje: { kind: 'kaart', at: [3.4, -1.9, 1.3], face: 180 },
  },
  open: [{ actor: 'tessa', face: 'actor:tammo' }, { actor: 'veldkamp', hide: true }],
  beats: [
    { on: 'De schroef', actor: 'tessa', anim: 'point' },
    { on: 'Hier.', actor: 'tammo', anim: 'point' },
    { on: 'Links is de andere kant', actor: 'tessa', anim: 'hips' },
    { on: 'Ik wist het', actor: 'tammo', anim: 'shrug' },
    { on: 'Ik wist het', dt: 0.3, actor: 'veldkamp', show: true },
    { on: 'Ik wist het', dt: 0.4, actor: 'veldkamp', walk: [[-3.2, -1.0]], speed: 1.6 },
    { on: 'Mooi licht', actor: 'veldkamp', face: 'actor:tessa' },
    { on: 'Natuurlijk', dt: 1.5, actor: 'veldkamp', hide: true },
    { on: 'Het voelt als thuis', actor: 'tessa', face: 'actor:tammo' },
  ],
  shots: [],
  wide: WIDE([-3.3, 2.2, 1.9], [-2.9, 1.6, 1.7], 'mid:tammo,tessa@1.3', { until: 1 }),
};

// --- N12 De lijst op de koelkast: de kamer, WIE KAN WAT met twee kolommen, Tessa schrijft SAMEN op de lege regel ---
S.N12 = {
  set: 'woonkamer',
  coverage: 'ots',
  light: 'avond-binnen',
  duo: { tammo: { at: [0.7, -0.2], face: 330, anim: 'idle' }, tessa: { at: [2.5, -1.5], face: 0, anim: 'idle' } },
  cast: {},
  props: {
    lijst: { kind: 'prikbord', at: [3.4, -1.5, 0], face: 180 },
    briefje: { kind: 'briefje', at: [3.3, -1.5, 1.3], face: 180 },
    sokken: { kind: 'doos', at: [0.9, 0.2, 0.9], hidden: true },
  },
  open: [{ actor: 'tammo', face: 'actor:tessa' }],
  beats: [
    { on: 'Tammo. Rijden, wachten', actor: 'tessa', anim: 'point' },
    { on: 'En jij?', actor: 'tammo', face: 'actor:tessa' },
    { on: 'Er staat niks tussen', actor: 'tammo', face: 'prop:lijst' },
    { on: 'Dat is de bedoeling', actor: 'tessa', face: 'actor:tammo' },
    { on: 'Pak je sokken', actor: 'tessa', anim: 'point' },
    { on: 'Dit zijn mijn laatste schone', dt: -0.3, prop: 'sokken', show: true },
    { on: 'Dit zijn mijn laatste schone', actor: 'tammo', carry: 'sokken' },
    { on: 'Dan wees er zuinig', actor: 'tessa', anim: 'laugh' },
  ],
  shots: [],
  wide: WIDE([-2.6, 2.4, 2.0], [-2.0, 1.8, 1.8], 'mid:tammo,tessa@1.3'),
};

// --- h10-euroborg De openingswedstrijd: voor het stadion, Hilbrand met zijn notitieboekje, Jelle onder het grote bord ---
S['h10-euroborg'] = {
  noEnd: true,
  place: { at: [53.20526, 6.58856], facing: 160 }, // het plein voor het stadion (OSM: weg 5 m, 9 m tot de gevel, het stadion 39 m verder); het doel lag 130 m van het stadion
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  fx: [kaartje('Hilbrand, van de krant', 0.8)],
  duo: { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.1, -0.7], face: 0, anim: 'idle' } },
  cast: {
    hilbrand: { key: 'hilbrand', at: [2.7, 0.3], face: 180, anim: 'idle', gest: ['talk', 'point', 'nod', 'hips'], carry: 'boekje' },
    jelle: { key: 'jelle', at: [9, -5.5], face: 170, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk'] },
  },
  props: {
    tastas: { kind: 'tas', at: [-0.3, 0.7, 0.4] },
    boekje: { kind: 'map', at: [2.7, 0.3, 1.0] },
    bord1: { kind: 'bord', at: [7.5, -3.6, 0], face: 180 },
    bord2: { kind: 'bord', at: [7.5, -5.0, 0], face: 180 },
    bord3: { kind: 'bord', at: [7.5, -6.4, 0], face: 180 },
    stempel: { kind: 'stempel', at: [6.4, -4.4, 1.0], hidden: true },
  },
  open: [{ actor: 'hilbrand', face: 'actor:tessa' }, { actor: 'tammo', carry: 'tastas' }],
  beats: [
    { on: 'Hilbrand, van de krant', actor: 'hilbrand', anim: 'talk' },
    { on: 'Ik zie alleen de bal', actor: 'tessa', anim: 'shrug' },
    { on: 'Daar sta ik', actor: 'tammo', anim: 'point' },
    { on: 'Hoort u, hoort u', dt: -2.4, actor: 'jelle', walk: [[5.4, -2.6]], speed: 1.6 },
    { on: 'Hoort u, hoort u', actor: 'jelle', face: 'actor:tessa' },
    { on: 'Hoort u, hoort u', dt: 1.0, actor: 'jelle', carry: 'stempel' },
    { on: 'Dat is Jelles bord', actor: 'tessa', face: 'actor:jelle' },
    { on: 'Een goede plek voor een sponsor', actor: 'jelle', anim: 'point' },
    { on: 'En de bezwaartermijn', actor: 'hilbrand', face: 'actor:jelle' },
    { on: 'Die is gisteren verlopen', actor: 'jelle', anim: 'shrug' },
    { on: 'Na afloop is er het stadsfeest', actor: 'hilbrand', face: 'actor:tessa' },
    { on: 'Dan moeten we eerst winnen', actor: 'tessa', anim: 'point' },
    { on: 'Twee doelpunten', actor: 'hilbrand', anim: 'point' },
    { on: 'Dat was mijn taak', actor: 'tammo', anim: 'nod' },
  ],
  shots: [],
  wide: WIDE([-4.8, -3.0, 2.5], [-3.6, -2.2, 2.1], 'mid:tammo,hilbrand@1.3'),
};

// --- h10-bestelling De eerste bestelling: de ochtend na het stadsfeest, Sander met zijn tablet tussen zijn scooters voor het portiek ---
S['h10-bestelling'] = {
  noEnd: true,
  place: { at: FLAT_AT, facing: FLAT_FACING }, // de ene flatplek (flat_location.js, #1430): voor het portiek aan de Pleiadenlaan, de toren voor de camera
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Sander Poelman', 'L0')],
  duo: { tammo: { at: [-0.4, 0.8], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
  cast: { sander: { key: 'sander', at: [2.9, 0.1], face: 180, anim: 'idle', gest: ['talk', 'point', 'shrug', 'hips'], carry: 'tablet' } },
  props: {
    lijst: { kind: 'klembord', at: [-0.2, -0.7, 1.0] },
    tablet: { kind: 'klembord', at: [2.9, 0.1, 1.0] },
    scooter1: { kind: 'fiets', at: [3.6, -2.6, 0], face: 70 },
    scooter2: { kind: 'fiets', at: [4.3, -1.7, 0], face: 110 },
    scooter3: { kind: 'fiets', at: [3.8, 2.8, 0], face: 250 },
  },
  open: [{ actor: 'sander', face: 'actor:tessa' }, { actor: 'tessa', carry: 'lijst' }],
  beats: [
    { on: 'Wat wil je, Sander', actor: 'tessa', anim: 'hips' },
    { on: 'Een bestelling plaatsen', actor: 'sander', anim: 'point' },
    { on: 'Wat is een pre-order', actor: 'tammo', anim: 'shrug' },
    { on: 'Wij hebben geen wagen', actor: 'tessa', anim: 'shake' },
    { on: 'Daarom is het een pre-order', actor: 'sander', anim: 'hips' },
    { on: 'Jullie staan er altijd samen op', actor: 'sander', face: 'actor:tammo' },
    { on: 'Dat is een bestelling, Sander', actor: 'tessa', anim: 'point' },
    { on: 'Eén bestelling. Veertig', actor: 'tammo', anim: 'nod' },
    { on: 'Nee.', actor: 'tessa', anim: 'shake' },
  ],
  shots: [],
  wide: WIDE([-4.4, -3.2, 2.4], [-3.2, -2.4, 2.0], 'mid:tammo,sander@1.3'),
};
