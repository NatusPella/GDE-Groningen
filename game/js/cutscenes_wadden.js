// De regie van de Waddenkust-stappen (29-11, #1381): "de rand van het land", tien reisstappen van h9-pont tot h9-vogelhut.
// Zelfde formaat als cutscenes_h7h10.js (zie cutscenes_akte1.js voor een spec): mensen met een plek en richting, de props uit de tekst, een camera die de
// spreker van voren toont en een vaste scèneplek `place` ({ at: [lat, lon], facing }) op een weg of kade van de echte kaart. scripts/regie_wadden_test.mjs
// toetst de plekken tegen de OSM-tegels en bewaakt dat elke beat zijn regel vindt. Maten zijn lokaal aan de plek: f vooruit (langs `facing`), s links (m).
// Er is nog geen kip in het dierenregister: de kip van h9-kip is in de tekst en door de reacties van de figuren aanwezig (een leeg stuk kade waar iedereen omheen
// loopt), niet als model; een kip-asset volgt via het centrale register (zie het issue #1381).
// Nog niet in beeld bekeken. Samen spelen: een reisstap is per speler (#429); deze scène is lokaal en speelt voor wie het doel bereikt, niets gaat over het net en niets staat
// in een save (de stap zelf, zijn id en zijn volgorde blijven zoals ze waren).
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.2, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
const kaartje = (text, at = 1.0, dur = 2.6) => ({ t: at, fx: 'naam', text, dur });
const DUO = { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } };
const GEST = ['talk', 'point', 'nod', 'hips', 'talk'];

// --- h9-pont De pontbaas: de veersteiger van Lauwersoog, Hettie met haar fluitje en de vertrektijden ---
S['h9-pont'] = {
  noEnd: true,
  otsSplit: true,
  place: { at: [53.40525, 6.20905], facing: 86 }, // de weg langs de haven van Lauwersoog (OSM: weg 6 m, 78 m tot een gevel, water 12 m)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Hettie, pontbaas', 0.8)],
  duo: DUO,
  cast: { hettie: { key: 'hettie', at: [2.7, 0.2], face: 180, anim: 'idle', gest: GEST } },
  props: {
    bord: { kind: 'bord', at: [3.8, 2.4, 0], face: 180 },
    krat1: { kind: 'krat', at: [4.2, -1.9, 0] },
    krat2: { kind: 'krat', at: [4.2, -2.6, 0] },
    paal: { kind: 'paaltje', at: [5.2, 0.4, 0] },
  },
  open: [{ actor: 'hettie', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi, stamgast', actor: 'hettie', anim: 'wave' },
    { on: 'Wij zijn hier nog nooit', actor: 'tessa', anim: 'shrug' },
    { on: 'Dat zeggen de meeste', actor: 'hettie', anim: 'hips' },
    { on: 'Dan ben je een stamgast in wording', actor: 'hettie', anim: 'point' },
    { on: 'Ik run niks', actor: 'hettie', anim: 'hips' },
    { on: 'Als het water er is', actor: 'hettie', anim: 'shrug' },
    { on: 'Het water komt weer', actor: 'hettie', anim: 'nod' },
    { on: 'Daar achter, bij de afslag', actor: 'hettie', anim: 'point' },
    { on: 'Welke kip', actor: 'tammo', anim: 'look' },
  ],
  shots: [CLOSE('Dan ben je een stamgast', 'hettie', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,hettie@1.3'),
};

// --- h9-kip De kip van de haven: de vishaven van Lauwersoog, een leeg stuk kade waar iedereen omheen loopt ---
S['h9-kip'] = {
  noEnd: true,
  place: { at: [53.40761, 6.20283], facing: 269 }, // de vishaven van Lauwersoog (OSM: weg 4 m, 9 m tot een gevel)
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  duo: DUO,
  cast: { hettie: { key: 'hettie', at: [2.2, 1.6], face: 200, anim: 'idle', gest: GEST } },
  props: {
    bord: { kind: 'bord', at: [4.0, 3.2, 0], face: 180 },
    zitplek: { kind: 'krat', at: [4.2, -0.3, 0] },
    krat1: { kind: 'krat', at: [6.0, -5.6, 0] },
    krat2: { kind: 'krat', at: [6.0, 3.9, 0] },
  },
  open: [{ actor: 'hettie', face: 'prop:zitplek' }],
  beats: [
    { on: 'Zie je dat stuk kade', actor: 'hettie', anim: 'point' },
    { on: 'Waarom?', actor: 'tessa', face: 'prop:zitplek' },
    { on: 'Daar zit de kip', actor: 'hettie', anim: 'point' },
    { on: 'Een kip', actor: 'tammo', face: 'prop:zitplek' },
    { on: 'Nu loopt het schip pas uit', actor: 'hettie', anim: 'hips' },
    { on: 'De haven heeft nooit meer', actor: 'hettie', anim: 'shrug' },
    { on: 'Dat is het meest georganiseerde', actor: 'tessa', anim: 'nod' },
    { on: 'De kip is ook niet te omkopen', actor: 'hettie', face: 'actor:tessa' },
    { on: 'Zij at de mais op', actor: 'hettie', face: 'prop:zitplek' },
  ],
  shots: [CLOSE('De haven heeft nooit meer', 'hettie', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,hettie@1.3'),
};

// --- h9-afslag Een bod van veertig: de kade bij de visafslag van Zoutkamp, kratten garnalen, Bram met zijn stempel ---
S['h9-afslag'] = {
  noEnd: true,
  place: { at: [53.33901, 6.29726], facing: 84 }, // de kade bij de afslag van Zoutkamp (OSM: weg 6 m, 99 m tot een gevel, water 10 m)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Bram, afslager', 0.8)],
  duo: DUO,
  cast: { bram: { key: 'bram', at: [2.8, 0.1], face: 180, anim: 'idle', gest: GEST, carry: 'stempel' } },
  props: {
    stempel: { kind: 'stempel', at: [2.8, 0.1, 1.0] },
    kist: { kind: 'koelbox', at: [1.0, -0.9, 0] },
    krat1: { kind: 'krat', at: [4.4, 2.0, 0] },
    krat2: { kind: 'krat', at: [4.4, 2.8, 0] },
    krat3: { kind: 'krat', at: [4.4, -2.6, 0] },
    bord: { kind: 'bord', at: [5.4, 0.2, 0], face: 180 },
  },
  open: [{ actor: 'bram', face: 'actor:tessa' }],
  beats: [
    { on: 'Veertig.', actor: 'bram', anim: 'point' },
    { on: 'Goedemorgen. Veertig wat', actor: 'tessa', anim: 'shrug' },
    { on: 'Euro. Voor de kist', actor: 'bram', anim: 'point' },
    { on: 'Een hand', actor: 'tammo', anim: 'wave' },
    { on: 'Ik denk dat dat', actor: 'tessa', anim: 'look' },
    { on: 'Dat was een glimlach', actor: 'tammo', anim: 'nod' },
    { on: 'Honderd. Dat is wat het kost', actor: 'bram', anim: 'hips' },
    { on: 'Wat heeft de klok gezegd', actor: 'tessa', anim: 'point' },
    { on: 'Dankjewel', actor: 'tammo', anim: 'nod' },
    { on: 'Dat zal "graag gedaan"', actor: 'tessa', anim: 'shrug' },
  ],
  shots: [CLOSE('Euro. Voor de kist', 'bram', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,bram@1.3'),
};

// --- h9-zandbank De zandbank met een mening: de oever van het Lauwersmeer, een bordje, Dina en de loods als stem ---
S['h9-zandbank'] = {
  otsSplit: true,
  place: { at: [53.3985, 6.225], facing: 113 }, // de oever van het Lauwersmeer (OSM: weg 1 m, 147 m tot een gevel, water 19 m)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  stemmen: ['Dina', 'De loods'],
  duo: { tammo: { at: [-0.2, 0.8], face: 0, anim: 'idle' }, tessa: { at: [0, -0.6], face: 0, anim: 'phone' } },
  cast: {},
  props: {
    bordje: { kind: 'bord', at: [3.2, 2.2, 0], face: 180 },
    paal: { kind: 'paaltje', at: [4.2, -2.0, 0] },
    marifoon: { kind: 'radio', at: [0.2, -1.3, 0.9], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'prop:bordje' }],
  beats: [
    { on: 'Dina, wij staan aan de oever', actor: 'tessa', face: 'prop:bordje' },
    { on: 'Een zandbank', actor: 'tammo', face: 'prop:bordje' },
    { on: 'Hij heeft een bordje', actor: 'tammo', anim: 'point' },
    { on: 'Zandbanken schrijven niet', actor: 'tessa', anim: 'shrug' },
    { on: 'Ik heb geen idee', actor: 'tessa', anim: 'look' },
    { on: 'Eb', actor: 'tammo', anim: 'nod' },
  ],
  shots: [],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,tessa@1.3'),
};

// --- h9-reddingspost Elke boei bij naam: de oever aan het Lauwersmeer, Menno met zijn lijst en het redvlot ---
S['h9-reddingspost'] = {
  place: { at: [53.40262, 6.22708], facing: 153 }, // het pad langs het Lauwersmeer (OSM: weg 6 m, 413 m tot een gevel, water 10 m)
  coverage: 'ots',
  fit: FIT,
  light: 'gouden-uur',
  fx: [kaartje('Menno, reddingspost', 0.8)],
  duo: DUO,
  cast: { menno: { key: 'menno', at: [2.8, 0.2], face: 180, anim: 'idle', gest: GEST, carry: 'klembord' } },
  props: {
    klembord: { kind: 'klembord', at: [2.8, 0.2, 1.0] },
    vlot: { kind: 'koelbox', at: [4.2, -2.2, 0] },
    paal: { kind: 'paaltje', at: [5.4, 1.8, 0] },
    bord: { kind: 'bord', at: [4.6, 3.0, 0], face: 180 },
  },
  open: [{ actor: 'menno', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Menno, van de reddingspost', actor: 'menno', anim: 'wave' },
    { on: 'Ik ken ze bij naam', actor: 'menno', anim: 'point' },
    { on: 'Waarom Gerrit', actor: 'tammo', anim: 'shrug' },
    { on: 'Dan mis ik hem', actor: 'menno', anim: 'nod' },
    { on: 'Ik zet de vlag omhoog', actor: 'menno', anim: 'point' },
    { on: 'Die zegt niks', actor: 'menno', anim: 'shrug' },
    { on: 'Wij komen terug', actor: 'tessa', anim: 'nod' },
  ],
  shots: [CLOSE('Ik ken ze bij naam', 'menno', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,menno@1.3'),
};

// --- h9-wadgids Volgens mij: bij de Petruskerk van Pieterburen, Sipke met zijn kompas ---
S['h9-wadgids'] = {
  place: { at: [53.3996, 6.45105], facing: 102 }, // de weg bij de Petruskerk van Pieterburen (OSM: weg 3 m, 9 m tot een gevel)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Sipke, wadgids', 0.8)],
  duo: DUO,
  cast: { sipke: { key: 'sipke', at: [2.6, 0.2], face: 180, anim: 'idle', gest: GEST } },
  props: {
    bord: { kind: 'bord', at: [3.8, 2.4, 0], face: 180 },
    bank: { kind: 'bank', at: [1.4, -3.4, 0], face: 90 },
    krat: { kind: 'krat', at: [4.6, -2.0, 0] },
  },
  open: [{ actor: 'sipke', face: 'actor:tessa' }],
  beats: [
    { on: 'Goedemorgen. Sipke, wadgids', actor: 'sipke', anim: 'wave' },
    { on: 'Wij zijn gestuurd door Menno', actor: 'tessa', anim: 'point' },
    { on: 'Volgens mij heeft hij gelijk', actor: 'sipke', anim: 'nod' },
    { on: 'Is het veilig', actor: 'tessa', anim: 'shrug' },
    { on: 'Volgens mij wel', actor: 'sipke', anim: 'hips' },
    { on: 'Volgens mij is "altijd"', actor: 'sipke', anim: 'shake' },
    { on: 'Wat als het water', actor: 'tessa', anim: 'look' },
  ],
  shots: [CLOSE('Volgens mij wel', 'sipke', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,sipke@1.3'),
};

// --- h9-zeehonden Alleen kijken: de dijk bij Pieterburen, Sipke, een bordje, Tammo met zijn handen in zijn zakken ---
S['h9-zeehonden'] = {
  place: { at: [53.39973, 6.45703], facing: 95 }, // het pad langs de dijk van Pieterburen (OSM: weg 5 m, 17 m tot een gevel, water 2 m)
  coverage: 'ots',
  fit: FIT,
  light: 'gouden-uur',
  duo: { tammo: { at: [-0.3, 0.8], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
  cast: { sipke: { key: 'sipke', at: [1.8, 0.1], face: 180, anim: 'idle', gest: GEST } },
  props: {
    bord: { kind: 'bord', at: [3.0, 2.2, 0], face: 180 },
    paal: { kind: 'paaltje', at: [3.8, -2.2, 0] },
  },
  open: [{ actor: 'sipke', face: 'actor:tessa' }],
  beats: [
    { on: 'Volgens mij liggen ze er al', actor: 'sipke', anim: 'point' },
    { on: 'Ze zien er tevreden uit', actor: 'tessa', anim: 'look' },
    { on: 'Volgens mij zijn ze dat ook', actor: 'sipke', anim: 'shake' },
    { on: 'Ik doe niks', actor: 'tammo', anim: 'nod' },
    { on: 'Je hebt je handen', actor: 'tessa', face: 'actor:tammo' },
    { on: 'Voor de zekerheid', actor: 'tammo', anim: 'shrug' },
    { on: 'Wat een rust', actor: 'tessa', anim: 'look' },
    { on: 'Mooi', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Volgens mij zijn ze dat ook', 'sipke', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,sipke@1.3'),
};

// --- h9-dijkgraaf Een schaap met een mening: de zeedijk bij Uithuizen, Egbert en zijn adviseur Truus ---
S['h9-dijkgraaf'] = {
  place: { at: [53.40322, 6.63995], facing: 272 }, // de dijkweg bij Uithuizen (OSM: weg 6 m, 115 m tot een gevel)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  fx: [kaartje('Egbert, dijkgraaf', 0.8)],
  duo: DUO,
  cast: { egbert: { key: 'egbert', at: [2.8, 0.3], face: 180, anim: 'idle', gest: GEST } },
  props: {
    truus: { kind: 'schaap', at: [2.9, -0.9, 0], face: 180 },
    bord: { kind: 'bord', at: [4.8, 2.6, 0], face: 180 },
    hek: { kind: 'weidehek', at: [6.0, -3.0, 0], face: 90 },
  },
  open: [{ actor: 'egbert', face: 'prop:truus' }],
  beats: [
    { on: 'Truus, dat zijn de nieuwe', actor: 'egbert', anim: 'point' },
    { on: 'Goedenavond. Is dit', actor: 'tessa', anim: 'wave' },
    { on: 'Truus is mijn adviseur', actor: 'egbert', anim: 'hips' },
    { on: 'Niks. Dat is goed', actor: 'egbert', face: 'prop:truus' },
    { on: 'Truus houdt het in de gaten', actor: 'egbert', anim: 'nod' },
    { on: 'De dijk ligt er al', actor: 'egbert', anim: 'shrug' },
  ],
  shots: [CLOSE('Truus is mijn adviseur', 'egbert', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,egbert@1.3'),
};

// --- h9-veer Wachten op het veer: de kade van de Eemshaven, Hettie met haar thermoskan op een krat ---
S['h9-veer'] = {
  place: { at: [53.45854, 6.83069], facing: 113 }, // de kade van de Eemshaven (OSM: weg 2 m, 18 m tot een gevel, water 9 m)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: { tammo: { at: [-0.6, 0.9], face: 0, anim: 'idle' }, tessa: { at: [-0.6, -0.1], face: 0, anim: 'idle' } },
  cast: { hettie: { key: 'hettie', at: [2.6, 0.4], face: 180, anim: 'idle', gest: GEST } },
  props: {
    thee: { kind: 'theekop', at: [2.0, -0.2, 0.8], hidden: true },
    bord: { kind: 'bord', at: [5.0, -2.6, 0], face: 180 },
  },
  open: [{ actor: 'hettie', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi, stamgast. Ook aan het wachten', actor: 'hettie', anim: 'wave' },
    { on: 'Wachten is een vak', actor: 'hettie', anim: 'point' },
    { on: 'Waar wachten we op', actor: 'tammo', anim: 'look' },
    { on: 'Op het getij', actor: 'hettie', anim: 'point' },
    { on: 'Hoe lang wacht jij al', actor: 'tessa', anim: 'shrug' },
    { on: 'Sinds Lauwersoog', actor: 'hettie', anim: 'hips' },
    { on: 'Zitten mag', actor: 'hettie', anim: 'nod' },
    { on: 'Mooi hier', actor: 'tammo', anim: 'nod' },
    { on: 'Dat valt pas op', actor: 'hettie', anim: 'shrug' },
  ],
  shots: [CLOSE('Op het getij', 'hettie', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,hettie@1.3'),
};

// --- h9-vogelhut Een nacht vol sterren: de kade bij Zoutkamp aan het Lauwersmeer, Tessa en Tammo op een bank, Rikus zacht op de radio ---
S['h9-vogelhut'] = {
  otsSplit: true,
  place: { at: [53.33682, 6.30362], facing: 290 }, // de kade bij Zoutkamp aan het water (OSM: weg 1 m, 16 m tot een gevel, water 10 m)
  coverage: 'ots',
  fit: FIT,
  light: 'nacht-straat',
  duo: { tammo: { at: [-0.2, 0.4], face: 0, anim: 'idle', sit: 0.45 }, tessa: { at: [-0.2, -0.4], face: 0, anim: 'idle', sit: 0.45 } },
  cast: {},
  props: {
    zit1: { kind: 'krat', at: [-0.2, 0.4, 0] },
    zit2: { kind: 'krat', at: [-0.2, -0.4, 0] },
    radio: { kind: 'radio', at: [0.6, 1.2, 0.5], face: 180 },
    thee: { kind: 'theekop', at: [0.5, -0.9, 0.5], hidden: true },
  },
  open: [{ actor: 'tessa', face: 'actor:tammo' }],
  beats: [
    { on: 'Kijk. De Melkweg', actor: 'tessa', anim: 'look' },
    { on: 'Zeg eens wat', actor: 'tessa', face: 'actor:tammo' },
    { on: 'Mooi', actor: 'tammo', anim: 'nod' },
    { on: 'Negen', actor: 'tammo', face: 'actor:tessa' },
    { on: 'Zou het hier altijd', actor: 'tessa', anim: 'look' },
    { on: 'Ik blijf nog even', actor: 'tammo', anim: 'look' },
  ],
  noEnd: true,
  shots: [],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,tessa@1.3'),
};
