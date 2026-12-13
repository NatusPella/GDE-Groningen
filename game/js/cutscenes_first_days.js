// De regie van de scènes van de verhaaldiepte H1, H2 en H4 (29-11): h1x-flat, h1x-bakkie, h2x-stempel, h2x-duif, h2x-loket, h4x-melken, h4x-dijk
// en h4x-bel (docs/verhaal/nieuw/09-script-diepte-begin.md, gegevens in first_days_data.js). Zelfde formaat als cutscenes_u40_h4h11h12.js: vaste plek
// `place` ({ at, facing }) op een plek die in eerdere scènes al tegen de OSM-tegels is gecontroleerd (de flat, de Vismarkt, het politiebureau, het
// Loket, het erf en de dijk bij Zeldenrust), mensen met plek en richting, props uit het register, een camera die de spreker van voren toont.
// Maten zijn lokaal aan de plek: f vooruit (langs `facing`), s links (m). scripts/regie_diepte_begin_test.mjs toetst de plekken en bewaakt dat elke
// beat zijn regel vindt. Nog niet in beeld bekeken. Samen spelen: een reisstap is per speler (#429); deze scènes zijn lokaal en staan niet in een save.
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import { FLAT_AT, FLAT_FACING } from './flat_location.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.25, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
const DUO = { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } };
const GEST = ['talk', 'point', 'nod', 'hips', 'talk'];
const npc = (key, at, face = 180, extra = {}) => ({ key, at, face, anim: 'idle', gest: GEST, ...extra });

// --- h1x-flat: de laatste dozen op de stoep voor het portiek, de pot mosterd op een doos, het kaartje van de Kiezelweek ---
S['h1x-flat'] = {
  // 2-12 (tempo): direct na de opening (C00.3, zelfde plek) geen tweede film van 38 s: de regels spelen als gesprek terwijl je al kunt lopen; de regie blijft staan
  ambient: true,
  noEnd: true,
  place: { at: FLAT_AT, facing: FLAT_FACING }, // zelfde plek als h2-scooters
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: DUO,
  cast: {},
  props: {
    matras: { kind: 'matras', at: [4.0, -1.6, 0], face: 90 },
    doos1: { kind: 'doos', at: [4.2, 0.6, 0], face: 80 },
    doos2: { kind: 'doos', at: [4.3, 1.4, 0], face: 100 },
    mosterd: { kind: 'mosterdpot', at: [4.2, 0.6, 0.45] },
    kaartje: { kind: 'kaart', at: [0.4, -0.7, 1.0] },
  },
  open: [{ actor: 'tessa', carry: 'kaartje' }, { actor: 'tammo', face: 'actor:tessa' }],
  beats: [
    { on: 'Eén matras', actor: 'tessa', anim: 'point' },
    { on: 'De mosterd is van Oma', actor: 'tammo', anim: 'point' },
    { on: 'Dan nemen we die mee', actor: 'tessa', anim: 'nod' },
    { on: 'Wat is dat voor kaartje', actor: 'tammo', anim: 'look' },
    { on: 'Van de Kiezelweek', actor: 'tessa', anim: 'talk' },
    { on: 'Een lamp of een bank', actor: 'tammo', anim: 'shrug' },
    { on: 'Eerst een lamp', actor: 'tessa', anim: 'point' },
    { on: 'Zes weken', actor: 'tessa', anim: 'look' },
    { on: 'We blijven', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Van de Kiezelweek', 'tessa', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,tessa@1.3'),
};

// --- h1x-bakkie: de Vismarkt, het bakkie met open laadbak, Berend op de bumper ---
S['h1x-bakkie'] = {
  noEnd: true,
  place: { at: [53.21747, 6.56546], facing: -51 }, // de Vismarkt (zelfde plek als h3x-dobbe)
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  duo: DUO,
  cast: { berend: npc('berend', [3.2, 0.3]) },
  props: {
    bakkie: { kind: 'bakkie', at: [6.4, 4.2, 0], face: 180 },
    krat1: { kind: 'krat', at: [4.2, -2.0, 0] },
    krat2: { kind: 'krat', at: [4.2, -2.8, 0] },
  },
  open: [{ actor: 'berend', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Het bakkie leeft', actor: 'berend', anim: 'wave' },
    { on: 'Dank u dat wij', actor: 'tessa', anim: 'nod' },
    { on: 'Ik leen hem niet', actor: 'berend', anim: 'point' },
    { on: 'Waarom?', actor: 'tammo', anim: 'shrug' },
    { on: 'Omdat je pas weet', actor: 'berend', anim: 'talk' },
    { on: 'Een bank, twee stoelen', actor: 'berend', anim: 'point' },
    { on: 'Rij zoals je met je oma', actor: 'berend', anim: 'hips' },
    { on: 'Dat doen wij', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Ik leen hem niet', 'berend', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,berend@1.3'),
};

// --- h2x-stempel: voor het politiebureau, Hoofdagent Wolthuis met een stempelkaart ---
S['h2x-stempel'] = {
  noEnd: true,
  place: { at: [53.21569, 6.57254], facing: 125 }, // zelfde plek als h2-bon
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: DUO,
  fx: [{ t: 1.0, fx: 'naam', text: 'Hoofdagent Wolthuis', dur: 2.8 }],
  cast: { hilda: npc('hilda', [4.3, 0.0], 180) },
  props: {
    stempel: { kind: 'stempel', at: [3.4, 0.5, 1.07] },
    bord: { kind: 'prikbord', at: [5.0, -3.4, 0], face: 195 },
  },
  open: [{ actor: 'hilda', face: 'actor:tessa' }],
  beats: [
    { on: 'Uw bon is betaald', actor: 'hilda', anim: 'nod' },
    { on: 'Dank u. Waarom', actor: 'tessa', anim: 'shrug' },
    { on: 'Omdat de wijkronde', actor: 'hilda', anim: 'point' },
    { on: 'Wij?', actor: 'tammo', anim: 'shrug' },
    { on: 'Jullie kennen de stad niet', actor: 'hilda', anim: 'hips' },
    { on: 'Welke plekken', actor: 'tessa', anim: 'look' },
    { on: 'Vier gebouwen', actor: 'hilda', anim: 'point' },
    { on: 'Zes minuten', actor: 'hilda', anim: 'talk' },
    { on: 'Dat is een grapje', actor: 'hilda', anim: 'shrug' },
  ],
  shots: [CLOSE('Vier gebouwen', 'hilda', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tessa,hilda@1.3'),
};

// --- h2x-duif: voor het portiek, Veldkamp met zijn duif, Sander die op zijn scooter filmt ---
S['h2x-duif'] = {
  // CS-R04: dichter op de spreker (34 naar 30 graden), zodat de ondertitel niet over een kwart van hem ligt
  shotFix: [{ t: 'L2', shot: 'ots', from: 'tessa', target: 'veldkamp', dist: 1.7, side: -0.55, fov: 30 }],
  noEnd: true,
  place: { at: FLAT_AT, facing: FLAT_FACING }, // zelfde plek als h2-scooters
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: DUO,
  cast: {
    veldkamp: { key: 'veldkamp', at: [3.2, -0.6], face: 175, anim: 'idle', gest: ['hips', 'talk', 'shrug'] },
    sander: { key: 'sander', at: [6.8, 3.2], face: 200, anim: 'idle', gest: ['talk', 'point'] },
  },
  props: {
    duif: { kind: 'duif', at: [3.2, -0.45, 1.5], face: 175 },
    scooter: { kind: 'scooter', at: [6.8, 3.2, 0], face: 98 },
  },
  open: [{ actor: 'veldkamp', face: 'actor:tessa' }, { actor: 'sander', anim: 'phone' }],
  beats: [
    { on: 'Zo.', actor: 'veldkamp', anim: 'nod' },
    { on: 'Goedenavond', actor: 'tessa', anim: 'wave' },
    { on: 'Mijn duif is weer', actor: 'veldkamp', anim: 'hips' },
    { on: 'Welke torens', actor: 'tammo', anim: 'look' },
    { on: 'Kijk zelf', actor: 'veldkamp', anim: 'point' },
    { on: 'En die man met de scooter', actor: 'tessa', anim: 'point' },
    { on: 'Sander. Die heeft', actor: 'veldkamp', anim: 'shrug' },
    { on: 'Dat zeg ik', actor: 'veldkamp', anim: 'talk' },
  ],
  shots: [CLOSE('Sander. Die heeft', 'veldkamp', { dist: 1.4, side: 0.4 })],
  wide: WIDE([-3.0, -4.4, 3.0], [-1.0, -3.4, 2.5], 'mid:veldkamp,tessa@1.4'),
};

// --- h2x-loket: voor het Loket aan de Grote Markt, de rij, de loketbediende met haar stempels ---
S['h2x-loket'] = {
  noEnd: true,
  place: { at: [53.21788, 6.56614], facing: 129 }, // zelfde plek als h3-omroeper
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: DUO,
  cast: { loketbediende: npc('loketbediende', [3.6, 0.2], 180) },
  props: {
    balie: { kind: 'balie', at: [3.0, 0.2, 0], face: 180 },
    stempel: { kind: 'stempel', at: [3.2, 0.7, 1.07] },
    briefje: { kind: 'briefje', at: [2.9, -0.3, 1.08] },
  },
  open: [{ actor: 'loketbediende', face: 'actor:tessa' }],
  beats: [
    { on: 'Volgende. Formulier', actor: 'loketbediende', anim: 'point' },
    { on: 'Wij hebben een werkbewijs', actor: 'tessa', anim: 'talk' },
    { on: 'Dan hebben jullie drie dingen', actor: 'loketbediende', anim: 'point' },
    { on: 'Hoeveel geduld', actor: 'tammo', anim: 'shrug' },
    { on: 'Zes weken. Dat is de regel', actor: 'loketbediende', anim: 'shrug' },
    { on: 'Wie dan wel', actor: 'tessa', anim: 'shrug' },
    { on: 'De nieuwe voorzitter', actor: 'loketbediende', anim: 'hips' },
    { on: 'Tekenen jullie links', actor: 'loketbediende', anim: 'talk' },
    { on: 'Of morgen', actor: 'loketbediende', anim: 'nod' },
  ],
  shots: [CLOSE('Zes weken. Dat is de regel', 'loketbediende', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tessa,loketbediende@1.3'),
};

// --- h4x-melken: het erf van Zeldenrust, Oom Hindrik op een melkkrukje, een koe, de melkbus; Tammo stapt achteruit ---
S['h4x-melken'] = {
  noEnd: true,
  place: { at: [53.39508, 6.54032], facing: 90 }, // zelfde plek als N5
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [3.0, -1.0], face: 0, anim: 'idle', sit: 0.42 } },
  cast: { hindrik: { key: 'boer_hindrik', at: [5.0, 1.6], face: 190, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug'] } },
  props: {
    koe: { kind: 'koe', at: [4.4, -3.4, 0], face: 160 },
    melkbus: { kind: 'melkbus', at: [3.4, 4.2, 0], face: 0 },
    hek: { kind: 'hek', at: [5.9, 2.4, 0], face: 90 },
  },
  open: [{ actor: 'hindrik', face: 'actor:tessa' }],
  beats: [
    { on: 'Zij kan het', actor: 'hindrik', anim: 'point' },
    { on: 'Dat heb ik van thuis', actor: 'tessa', anim: 'talk' },
    { on: 'Hoe doe je dat', actor: 'tammo', anim: 'look' },
    { on: 'Zo. Niet trekken', actor: 'tessa', anim: 'point' },
    { on: 'Oh.', actor: 'tammo', anim: 'shrug' },
    { on: 'De sloot, jongen', actor: 'hindrik', anim: 'point' },
    { on: 'Gaat het?', actor: 'tessa', anim: 'look' },
    { on: 'Nat.', actor: 'tammo', anim: 'shrug' },
    { on: 'Dat is het begin', actor: 'hindrik', anim: 'hips' },
  ],
  shots: [CLOSE('De sloot, jongen', 'hindrik', { dist: 1.4, side: 0.4 })],
  wide: WIDE([-4.6, 2.8, 3.0], [-2.6, 2.0, 2.4], 'mid:tammo,hindrik@1.3'),
};

// --- h4x-dijk: de dijk achter het erf, Oom Hindrik wijst naar het Wad, een koe met een koperen bel ---
S['h4x-dijk'] = {
  noEnd: true,
  place: { at: [53.39587, 6.54158], facing: 90 }, // zelfde plek als h4-aaltje
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: DUO,
  cast: { hindrik: { key: 'boer_hindrik', at: [3.0, -0.3], face: 180, anim: 'idle', gest: ['point', 'talk', 'hips', 'shrug'] } },
  props: {
    koe: { kind: 'koe', at: [4.6, 3.4, 0], face: 200 },
    bel: { kind: 'koeienbel', at: [4.6, 3.4, 1.1] },
    hek: { kind: 'weidehek', at: [8.0, 0, 0], face: 90 },
    paaltje: { kind: 'paaltje', at: [5.0, -2.4, 0] },
  },
  open: [{ actor: 'hindrik', face: 'actor:tessa' }],
  beats: [
    { on: 'Hier houdt het op', actor: 'hindrik', anim: 'point' },
    { on: 'Het Wad toch', actor: 'tessa', anim: 'look' },
    { on: 'Het Wad is er wel', actor: 'hindrik', anim: 'talk' },
    { on: 'Wat liet u achter', actor: 'tammo', anim: 'look' },
    { on: 'Niks. Ik ben nooit', actor: 'hindrik', anim: 'shrug' },
    { on: 'Die bel is van mijn moeder', actor: 'hindrik', anim: 'point' },
    { on: 'Dat is mooi', actor: 'tessa', anim: 'nod' },
    { on: 'Het is een bel', actor: 'hindrik', anim: 'hips' },
  ],
  shots: [CLOSE('Die bel is van mijn moeder', 'hindrik', { dist: 1.3, side: 0.4 })],
  wide: WIDE([0.2, 2.6, 1.9], [1.0, 1.6, 1.7], 'mid:hindrik,tessa@1.2'),
};

// --- h4x-bel: het erf, Oom Hindrik geeft de koeienbel aan Tammo, Tante Aaltje zet een mand klaar ---
S['h4x-bel'] = {
  noEnd: true,
  place: { at: [53.39508, 6.54032], facing: 90 }, // zelfde plek als N5
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: { tammo: { at: [0, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  fx: [{ t: 1.0, fx: 'naam', text: 'Oom Hindrik, hoeve Zeldenrust', dur: 2.6 }],
  cast: {
    hindrik: { key: 'boer_hindrik', at: [3.0, 0.6], face: 180, anim: 'idle', carry: 'bel', gest: ['talk', 'point', 'hips', 'shrug'] },
    aaltje: { key: 'tante_aaltje', at: [7.4, -2.6], face: 160, anim: 'idle', gest: ['talk', 'hips', 'point', 'shrug'] },
  },
  props: {
    bel: { kind: 'koeienbel', at: [3.0, 0.6, 1.0] },
    hek: { kind: 'hek', at: [5.9, 2.4, 0], face: 90 },
    koe: { kind: 'koe', at: [4.4, -3.4, 0], face: 160 },
  },
  open: [{ actor: 'hindrik', carry: 'bel' }, { actor: 'hindrik', face: 'actor:tessa' }, { actor: 'aaltje', face: 'actor:tammo' }],
  beats: [
    { on: 'Jullie gaan weer terug', actor: 'hindrik', anim: 'hips' },
    { on: 'Wij komen terug', actor: 'tessa', anim: 'nod' },
    { on: 'Beloof niets', actor: 'hindrik', anim: 'point' },
    { on: 'De bel?', actor: 'tammo', anim: 'look' },
    { on: 'Als je ver weg bent', actor: 'hindrik', anim: 'talk' },
    { on: 'Die bel gaf hij', actor: 'aaltje', anim: 'point' },
    { on: 'Dank u wel', actor: 'tessa', anim: 'nod' },
    { on: 'Zeg het maar niet', actor: 'hindrik', anim: 'wave' },
  ],
  shots: [CLOSE('Als je ver weg bent', 'hindrik', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, 2.8, 3.0], [-2.6, 2.0, 2.4], 'mid:hindrik,tammo@1.3'),
};
