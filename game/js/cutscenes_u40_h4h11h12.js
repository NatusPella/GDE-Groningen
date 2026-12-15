// De regie van de scènes van de 40-uurbrief (29-11): H4 (markt en eieren in Warffum), H11 (ingrediëntenplan, proefbak, jurylijst, Jelle's brief) en
// H12 (de bewaker, de radio in de garage). Acht scènes bij de reisstappen h4y-markt, h4y-eieren, h11y-plan, h11y-proef, h11y-jury, h11y-brief,
// h12y-bewaking en h12y-omroep (docs/verhaal/nieuw/09-script-u40-h4h11h12.md). Zelfde formaat als cutscenes_wadden.js: vaste plek `place` ({ at, facing })
// op een plek die in eerdere scènes al tegen de OSM-tegels is gecontroleerd, mensen met plek en richting, props uit het register, een camera die de spreker
// van voren toont. Maten zijn lokaal aan de plek: f vooruit (langs `facing`), s links (m). scripts/regie_u40_h4h11h12_test.mjs toetst de plekken en
// bewaakt dat elke beat zijn regel vindt. Nog niet in beeld bekeken. Samen spelen: een reisstap is per speler (#429); deze scènes zijn lokaal en
// staan niet in een save.
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.25, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
const DUO = { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } };
const GEST = ['talk', 'point', 'nod', 'hips', 'talk'];
const npc = (key, at, face = 180, extra = {}) => ({ key, at, face, anim: 'idle', gest: GEST, ...extra });

// --- h4y-markt: de kraam van Tante Aaltje op het dorpsplein van Warffum, het briefje van de Commissie aan de paal ---
S['h4y-markt'] = {
  noEnd: true,
  place: { at: [53.39193, 6.56081], facing: 90 }, // het dorpsplein van Warffum (zelfde plek als h4-beheer)
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  duo: DUO,
  cast: { aaltje: npc('tante_aaltje', [3.2, 0.3]) },
  props: {
    kraam: { kind: 'marktkraam', at: [6.4, 0.3, 0], face: 180 }, // achter Aaltje, niet vlak achter haar (CS-C12)
    krat1: { kind: 'krat', at: [4.2, -1.8, 0] },
    krat2: { kind: 'krat', at: [4.2, 2.2, 0] },
    briefje: { kind: 'briefje', at: [3.0, -2.6, 1.2], face: 180 },
  },
  open: [{ actor: 'aaltje', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi, jongens', actor: 'aaltje', anim: 'wave' },
    { on: 'Wat staat er nog meer', actor: 'tessa', anim: 'point' },
    { on: 'Dat alles per gram', actor: 'aaltje', anim: 'point' },
    { on: 'Dat kan toch', actor: 'tammo', anim: 'shrug' },
    { on: 'Dat kan, als iemand', actor: 'aaltje', anim: 'shrug' },
    { on: 'Kaas, aardappelen', actor: 'aaltje', anim: 'nod' },
    { on: 'Ik tel mee', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Dat alles per gram', 'aaltje', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,aaltje@1.3'),
};

// --- h4y-eieren: de kratten eieren voor de pastorie, Geesje houdt een ei tegen het licht ---
S['h4y-eieren'] = {
  noEnd: true,
  place: { at: [53.39193, 6.56081], facing: 90 }, // het dorpsplein van Warffum, 50 m van de pastorie
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: DUO,
  cast: { geesje: npc('geesje', [3.3, 0.2]) },
  props: {
    krat1: { kind: 'krat', at: [4.4, 1.2, 0] },
    krat2: { kind: 'krat', at: [4.4, 0.4, 0] },
    krat3: { kind: 'krat', at: [4.4, -0.4, 0] },
    bord: { kind: 'bord', at: [4.0, -2.2, 0], face: 180 },
  },
  open: [{ actor: 'geesje', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Ik zeg het meteen', actor: 'geesje', anim: 'hips' },
    { on: 'Allebei, eigenlijk', actor: 'tessa', anim: 'shrug' },
    { on: 'Het zijn de beste', actor: 'geesje', anim: 'point' },
    { on: 'Soep?', actor: 'tammo', anim: 'look' },
    { on: 'Eerst de melk', actor: 'geesje', anim: 'nod' },
    { on: 'Het licht zegt het', actor: 'geesje', anim: 'talk' },
  ],
  shots: [CLOSE('Het zijn de beste', 'geesje', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,geesje@1.3'),
};

// --- h11y-plan: de tafel aan de Noorderhaven, Oma Trijntje en het vel met vijf tekeningen ---
S['h11y-plan'] = {
  noEnd: true,
  place: { at: [53.21987, 6.55875], facing: -26 }, // de Noorderhaven (zelfde plek als N8)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: DUO,
  cast: { trijntje: npc('trijntje', [3.2, 0.3]) },
  props: {
    vel: { kind: 'map', at: [4.0, 0.3, 0.9] },
    mosterd: { kind: 'mosterdpot', at: [4.0, -0.6, 0.9] },
    krat: { kind: 'krat', at: [4.6, 1.8, 0] },
    bord: { kind: 'bord', at: [4.2, -2.4, 0], face: 180 },
  },
  open: [{ actor: 'trijntje', face: 'actor:tessa' }],
  beats: [
    { on: 'Kom erbij zitten', actor: 'trijntje', anim: 'point' },
    { on: 'Het recept van 1953', actor: 'tessa', anim: 'nod' },
    { on: 'Eieren van Geesje', actor: 'trijntje', anim: 'talk' },
    { on: 'Waarom per schip', actor: 'tammo', anim: 'look' },
    { on: 'Omdat ik het zo wil', actor: 'trijntje', anim: 'hips' },
    { on: 'Jelle koopt alles op', actor: 'trijntje', anim: 'point' },
    { on: 'Wij halen het zelf', actor: 'tessa', anim: 'nod' },
  ],
  shots: [CLOSE('Eieren van Geesje', 'trijntje', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,trijntje@1.3'),
};

// --- h11y-proef: de proefbak in Beppe's tuin, vier schaaltjes, ogen dicht ---
S['h11y-proef'] = {
  noEnd: true,
  place: { at: [53.24032, 6.49475], facing: 180 }, // bij het huis van Beppe, 6 m noordelijker dan de tuinplek (weg binnen 10 m)
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  duo: DUO,
  cast: {
    beppe: npc('beppe', [3.3, 0.6]),
    trijntje: npc('trijntje', [3.3, -0.8]),
    geesje: npc('geesje', [4.6, 0.1]),
  },
  props: {
    // de tafel staat achter de proevers (niet tussen hen en de camera, CS-C12)
    tafel: { kind: 'terrastafel', at: [7.2, 0, 0] },
    pan: { kind: 'pan', at: [7.2, 0.9, 0.8] },
    mosterd: { kind: 'mosterdpot', at: [7.2, 0, 0.8] },
    bord: { kind: 'bord', at: [4.4, -2.6, 0], face: 180 },
  },
  open: [{ actor: 'beppe', face: 'actor:tessa' }],
  beats: [
    { on: 'Jongens, ik proef', actor: 'beppe', anim: 'point' },
    { on: 'En ik schrijf op', actor: 'trijntje', anim: 'nod' },
    { on: 'Te zout', actor: 'beppe', anim: 'hips' },
    { on: 'Dat weet je niet', actor: 'tammo', anim: 'shrug' },
    { on: 'Hij kijkt schuldig', actor: 'beppe', anim: 'talk' },
    { on: 'Nummer twee heeft', actor: 'beppe', anim: 'nod' },
    { on: 'Dan weten we het', actor: 'trijntje', anim: 'point' },
  ],
  shots: [CLOSE('Te zout', 'beppe', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,beppe@1.3'),
};

// --- h11y-jury: het Loket (dezelfde set als M03 en de inschrijving), Berend Bos en een jurylid met de punten ---
S['h11y-jury'] = {
  coverage: 'ots',
  set: 'loket', // een binnenset (zelfde als M03 en h11-inschrijving): geen buitenplek
  duo: { tammo: { at: [0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [0.3, -0.7], face: 0, anim: 'idle' } },
  cast: {
    berend: npc('berend', [4.8, 0.7]),
    jurylid: npc('jurylid', [4.8, -0.7]),
  },
  props: {
    klembord: { kind: 'klembord', at: [4.4, -0.7, 1.1] },
    bord: { kind: 'bord', at: [2.2, 3.4, 0], face: 250 },
  },
  open: [{ actor: 'berend', face: 'actor:tessa' }, { actor: 'jurylid', face: 'actor:tammo' }],
  beats: [
    { on: 'Goidag. Mevrouw', actor: 'berend', anim: 'talk' },
    { on: 'Elk onderdeel', actor: 'jurylid', anim: 'point' },
    { on: 'Bediening telt dus ook mee', actor: 'tessa', anim: 'look' },
    { on: 'Ik lach', actor: 'tammo', anim: 'nod' },
    { on: 'Dat tel ik niet', actor: 'berend', anim: 'hips' },
    { on: 'Oefen op echte gasten', actor: 'jurylid', anim: 'talk' },
  ],
  shots: [CLOSE('Dat tel ik niet', 'berend', { dist: 1.3, side: 0.3 })],
  wide: WIDE([-2.6, -2.6, 2.0], [-1.8, -2.0, 1.8], 'mid:berend,jurylid@1.4'),
};

// --- h11y-brief: Hayo met de bel op de Grote Markt en Jelle's brief met het groot zegel ---
S['h11y-brief'] = {
  noEnd: true,
  place: { at: [53.21788, 6.56614], facing: 129 }, // de Grote Markt (zelfde plek als h3-omroeper)
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  duo: DUO,
  cast: {
    hayo: npc('hayo', [3.6, 0.2]),
    gast1: { key: 'femke', at: [5.4, 2.6], face: 200, anim: 'idle', bg: true },
    gast2: { key: 'harm', at: [5.8, -2.4], face: 160, anim: 'idle', bg: true },
  },
  props: {
    bel: { kind: 'omroepbel', at: [3.4, 1.0, 1.1] },
    brief: { kind: 'briefje', at: [3.6, 0.2, 1.5], face: 180 },
  },
  open: [{ actor: 'hayo', face: 'actor:tessa' }, { actor: 'gast1', gaze: 'actor:hayo' }],
  beats: [
    { on: 'Hoort, hoort', actor: 'hayo', anim: 'point' },
    { on: 'Voor het bakken', actor: 'hayo', anim: 'talk' },
    { on: 'Drie stempels. Dat is opzet', actor: 'tessa', anim: 'hips' },
    { on: 'Ik lees alleen voor', actor: 'hayo', anim: 'shrug' },
    { on: 'Waar halen we stempels', actor: 'tammo', anim: 'look' },
    { on: 'Dan stempelen wij zelf', actor: 'tessa', anim: 'nod' },
  ],
  shots: [CLOSE('Voor het bakken', 'hayo', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,hayo@1.3'),
};

// --- h12y-bewaking: de bewaker met de zaklamp voor het museum, Bert fotografeert de gevel ---
S['h12y-bewaking'] = {
  noEnd: true,
  place: { at: [53.2126, 6.5742], facing: 0 }, // voor het museum (zelfde plek als h12-hoving)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: DUO,
  cast: {
    bewaker: npc('bewaker', [3.4, 0.3]),
    bert: { key: 'bert', at: [6.4, -3.0], face: 200, anim: 'phone', bg: true },
  },
  props: {
    bord: { kind: 'bord', at: [3.0, 2.6, 0], face: 180 },
    zaklamp: { kind: 'klembord', at: [3.2, 0.9, 1.0] },
  },
  open: [{ actor: 'bewaker', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Ik ben de bewaker', actor: 'bewaker', anim: 'talk' },
    { on: 'Wij zijn van het museum', actor: 'tessa', anim: 'point' },
    { on: 'Om twaalf uur gaan', actor: 'bewaker', anim: 'shrug' },
    { on: 'Drie minuten', actor: 'tammo', anim: 'look' },
    { on: 'Dat is een hele lange', actor: 'bewaker', anim: 'hips' },
    { on: 'Dank je wel', actor: 'tessa', anim: 'nod' },
  ],
  shots: [CLOSE('Om twaalf uur gaan', 'bewaker', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,bewaker@1.3'),
};

// --- h12y-omroep: de radio in Garage Knalpot, Rikus en Jelle (stemmen) en Henk met het koekje ---
S['h12y-omroep'] = {
  noEnd: true,
  tail: -0.2, // alleen de preview (het spel kent geen negatieve uitloop): met de adempauze (#1658) stond de camera 8,1 s stil op de laatste regel; echt blijft de stemduur leidend
  place: { at: [53.17282, 6.60485], facing: 90 }, // voor Garage Knalpot in Haren (zelfde plek als h12-henk)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: DUO,
  cast: { henk: npc('henk', [3.6, 0.1]) },
  props: {
    krat: { kind: 'krat', at: [4.6, 1.4, 0] },
    radio: { kind: 'radio', at: [4.6, 1.4, 0.7], face: 180 },
    bord: { kind: 'krijtbord', at: [4.8, -1.8, 0], face: 215 },
  },
  open: [{ actor: 'henk', face: 'actor:tessa' }],
  beats: [
    { on: 'Hij belt dus ook nog', actor: 'henk', anim: 'hips' },
    { on: 'Hij zegt het zo vaak', actor: 'tessa', anim: 'shrug' },
    { on: 'Wij zeggen niks', actor: 'henk', anim: 'point' },
    { on: 'Eén koekje?', actor: 'tammo', anim: 'look' },
    { on: 'Eén koekje. Dan', actor: 'henk', anim: 'nod' },
  ],
  shots: [CLOSE('Wij zeggen niks', 'henk', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,henk@1.3'),
};
