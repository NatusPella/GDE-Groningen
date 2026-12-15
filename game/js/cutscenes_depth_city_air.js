// De regie van de scènes van de verdieping van H10, H11, H16 en de loopbaan Lucht (29-11, 40-uurbrief): tien reisscènes bij d10x-tjeerd, d10x-wijkronde, d10x-koelkast,
// d10x-avond, d11x-eieren, d11x-lijn, d16x-route, d16x-hindrik, dlx-windwijzer en dlx-brevet (docs/verhaal/nieuw/09-script-diepte-stad-lucht.md, stappen in
// storyarc_depth_city_air.js). Zelfde formaat als cutscenes_u40_h4h11h12.js: vaste plek `place` ({ at, facing }) op een plek die in eerdere scènes al tegen de
// OSM-tegels is gecontroleerd (de flat, de Euroborg, de Noorderhaven, de Grote Markt, de Vismarkt, het dorpsplein van Warffum, de weide bij Eelde), mensen met plek en richting,
// props uit het register, een camera die de spreker van voren toont. Maten zijn lokaal aan de plek: f vooruit (langs `facing`), s links (m).
// scripts/regie_diepte_stad_lucht_test.mjs bewaakt dat elke beat zijn regel vindt. Nog niet in beeld bekeken (geen Electron in deze ronde).
// Samen spelen: een reisstap is per speler (#429); deze scènes zijn lokaal en staan niet in een save.
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import { FLAT_AT, FLAT_FACING } from './flat_location.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.25, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
const DUO = { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } };
const GEST = ['talk', 'point', 'nod', 'hips', 'talk'];
const npc = (key, at, face = 180, extra = {}) => ({ key, at, face, anim: 'idle', gest: GEST, ...extra });
const kaartje = (text, at = 1.0, dur = 2.6) => ({ t: at, fx: 'naam', text, dur });

// --- d10x-tjeerd: voor het portiek van de flat, de dienstauto met een open deur en een thermosfles ---
S['d10x-tjeerd'] = {
  // CS-R04: dichter op de spreker (34 naar 30 graden), zodat de ondertitel niet over een kwart van hem ligt (L2: Tjeerd bij Tammo, #1146)
  shotFix: [{ t: 'L2', shot: 'ots', from: 'tammo', target: 'tjeerd', dist: 1.7, side: -0.55, fov: 30 }, { t: 'L7', shot: 'ots', from: 'tessa', target: 'tjeerd', dist: 1.7, side: -0.55, fov: 30 }],
  noEnd: true,
  place: { at: FLAT_AT, facing: FLAT_FACING }, // de ene flatplek (flat_location.js)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Tjeerd Bolhuis, wijkagent', 0.8)],
  duo: DUO,
  cast: { tjeerd: npc('tjeerd', [3.0, 0.3]) },
  props: {
    dienstauto: { kind: 'auto', at: [4.6, 2.8, 0], face: 90 },
    thermos: { kind: 'koffietafel', at: [3.0, -0.9, 0] },
  },
  open: [{ actor: 'tjeerd', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Bolhuis', actor: 'tjeerd', anim: 'talk' },
    { on: 'Moi.', actor: 'tammo', anim: 'nod' },
    { on: 'Ze stonden vannacht', actor: 'tjeerd', anim: 'point' },
    { on: 'Het is rustig geweest', actor: 'tjeerd', anim: 'shrug' },
    { on: 'Ik zag het wel', actor: 'tjeerd', face: 'actor:tammo' },
    { on: 'En wat gaat u nu doen', actor: 'tessa', anim: 'look' },
    { on: 'Niks. Mijn wijk', actor: 'tjeerd', anim: 'hips' },
    { on: 'Dank u wel', actor: 'tammo', anim: 'nod' },
    { on: 'Waarvoor? Ik heb niks', actor: 'tjeerd', anim: 'shrug' },
    { on: 'Willen jullie weten', actor: 'tjeerd', anim: 'point' },
  ],
  shots: [CLOSE('Ik zag het wel', 'tjeerd', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.4, -3.2, 2.4], [-3.2, -2.4, 2.0], 'mid:tammo,tjeerd@1.3'),
};

// --- d10x-wijkronde: de gele hesjes naast de dienstauto, het klembord als dienblad ---
S['d10x-wijkronde'] = {
  noEnd: true,
  place: { at: FLAT_AT, facing: FLAT_FACING },
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: DUO,
  cast: { tjeerd: npc('tjeerd', [3.0, 0.3], 180, { carry: 'klembord' }) },
  props: {
    klembord: { kind: 'klembord', at: [3.0, 0.3, 1.0] },
    dienstauto: { kind: 'auto', at: [4.6, 2.8, 0], face: 90 },
    fiets1: { kind: 'fiets', at: [4.0, -2.6, 0], face: 70 },
    fiets2: { kind: 'fiets', at: [4.6, -2.0, 0], face: 110 },
  },
  open: [{ actor: 'tjeerd', face: 'actor:tessa', carry: 'klembord' }],
  beats: [
    { on: 'Dit is een hesje', actor: 'tjeerd', anim: 'point' },
    { on: 'Wat moeten we doen', actor: 'tessa', anim: 'look' },
    { on: 'Lopen. Kijken', actor: 'tjeerd', anim: 'talk' },
    { on: 'Een praatje', actor: 'tammo', anim: 'nod' },
    { on: 'Een goed praatje', actor: 'tjeerd', anim: 'shrug' },
    { on: 'Drie rondes', actor: 'tjeerd', anim: 'point' },
    { on: 'Dat zeg je steeds', actor: 'tessa', anim: 'hips' },
  ],
  shots: [],
  wide: WIDE([-4.4, -3.2, 2.4], [-3.2, -2.4, 2.0], 'mid:tammo,tjeerd@1.3'),
};

// --- d10x-koelkast: Tessa met het vel van de koelkast, de pot mosterd en het kaartje van de Kiezelweek, voor het portiek ---
S['d10x-koelkast'] = {
  noEnd: true,
  place: { at: FLAT_AT, facing: FLAT_FACING },
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.1, -0.7], face: 0, anim: 'idle' } },
  cast: {},
  props: {
    lijst: { kind: 'map', at: [-0.1, -0.7, 1.0] },
    mosterd: { kind: 'mosterdpot', at: [-0.1, -0.4, 0.9] },
    kaartje: { kind: 'briefje', at: [0.3, -0.7, 1.1], face: 0 },
  },
  open: [{ actor: 'tessa', carry: 'lijst' }, { actor: 'tammo', face: 'actor:tessa' }],
  beats: [
    { on: 'Ik heb een kolom bij gemaakt', actor: 'tessa', anim: 'point' },
    { on: 'Samen.', actor: 'tammo', anim: 'nod' },
    { on: 'Wie kan wat', actor: 'tessa', anim: 'talk' },
    { on: 'En samen?', actor: 'tammo', anim: 'look' },
    { on: 'Samen kunnen we nog niks', actor: 'tessa', anim: 'shrug' },
    { on: 'Het kaartje van de Kiezelweek', actor: 'tessa', anim: 'point' },
    { on: 'De mosterd ook', actor: 'tessa', anim: 'nod' },
    { on: 'Je hebt het verkeerd gespeld', actor: 'tessa', anim: 'hips' },
    { on: 'Het is Gronings', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [],
  wide: WIDE([-4.0, -2.6, 2.2], [-3.0, -1.8, 1.9], 'mid:tammo,tessa@1.3'),
};

// --- d10x-avond: voor de spelerstunnel van de Euroborg, Hilbrand met zijn schrift, Tammo met de jassen en het water ---
S['d10x-avond'] = {
  noEnd: true,
  place: { at: [53.20526, 6.58856], facing: 160 }, // het plein voor het stadion (zelfde plek als h10-euroborg)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.1, -0.7], face: 0, anim: 'idle' } },
  cast: { hilbrand: npc('hilbrand', [2.7, 0.3], 180, { carry: 'boekje' }) },
  props: {
    tastas: { kind: 'tas', at: [-0.3, 0.7, 0.4] },
    boekje: { kind: 'map', at: [2.7, 0.3, 1.0] },
    water: { kind: 'krat', at: [-1.0, 1.4, 0] },
    bord: { kind: 'bord', at: [7.5, -3.6, 0], face: 180 },
  },
  open: [{ actor: 'hilbrand', face: 'actor:tessa', carry: 'boekje' }, { actor: 'tammo', carry: 'tastas' }],
  beats: [
    { on: 'Je staat op links', actor: 'hilbrand', anim: 'point' },
    { on: 'Dat weet ik', actor: 'tessa', anim: 'nod' },
    { on: 'Water. Jassen', actor: 'tammo', anim: 'point' },
    { on: 'Een plek voor mij', actor: 'hilbrand', anim: 'shrug' },
    { on: 'Op de eerste rij', actor: 'tammo', anim: 'nod' },
    { on: 'De Martinikerk', actor: 'hilbrand', anim: 'talk' },
    { on: 'Dan zijn we dus al te laat', actor: 'tessa', anim: 'shake' },
    { on: 'Je hoeft niet te rennen', actor: 'tessa', anim: 'hips' },
    { on: 'Ik regel', actor: 'tammo', anim: 'point' },
  ],
  shots: [],
  wide: WIDE([-4.8, -3.0, 2.5], [-3.6, -2.2, 2.1], 'mid:tammo,hilbrand@1.3'),
};

// --- d11x-eieren: het dorpsplein van Warffum bij de pastorie, kratten eieren en de bezorgfiets ---
S['d11x-eieren'] = {
  noEnd: true,
  place: { at: [53.39193, 6.56081], facing: 90 }, // het dorpsplein van Warffum, 50 m van de pastorie (zelfde plek als h4y-eieren)
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  duo: DUO,
  cast: { geesje: npc('geesje', [3.2, 0.3], 180, { carry: 'lijst' }) },
  props: {
    lijst: { kind: 'klembord', at: [3.2, 0.3, 1.0] },
    krat1: { kind: 'krat', at: [4.2, -1.8, 0] },
    krat2: { kind: 'krat', at: [4.2, 2.2, 0] },
    fiets: { kind: 'fiets', at: [2.0, 2.8, 0], face: 80 },
  },
  open: [{ actor: 'geesje', face: 'actor:tessa', carry: 'lijst' }],
  beats: [
    { on: 'Daar zijn jullie', actor: 'geesje', anim: 'wave' },
    { on: 'De eieren van Geesje', actor: 'tessa', anim: 'nod' },
    { on: 'Kratten van dertig', actor: 'geesje', anim: 'point' },
    { on: 'Niet breken.', actor: 'tammo', anim: 'nod' },
    { on: 'De vorige keer', actor: 'geesje', anim: 'shrug' },
    { on: 'Geen best. Heel', actor: 'geesje', anim: 'point' },
  ],
  shots: [CLOSE('Kratten van dertig', 'geesje', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,geesje@1.3'),
};

// --- d11x-lijn: de tafel van Oma Trijntje aan de Noorderhaven met de vijf dingen en de lege pan ---
S['d11x-lijn'] = {
  noEnd: true,
  place: { at: [53.21987, 6.55875], facing: -26 }, // de Noorderhaven (zelfde plek als h11y-plan en N8)
  coverage: 'ots',
  fit: FIT,
  light: 'avond-buiten',
  duo: DUO,
  cast: { trijntje: npc('trijntje', [3.2, 0.3]) },
  props: {
    pan: { kind: 'pan', at: [4.0, 0.0, 0.9] },
    mosterd: { kind: 'mosterdpot', at: [4.0, -0.7, 0.9] },
    meel: { kind: 'doos', at: [4.0, 0.7, 0.9] },
    krat: { kind: 'krat', at: [4.6, 1.8, 0] },
    bord: { kind: 'bord', at: [4.2, -2.4, 0], face: 180 },
  },
  open: [{ actor: 'trijntje', face: 'actor:tessa' }],
  beats: [
    { on: 'Alles is binnen', actor: 'trijntje', anim: 'point' },
    { on: 'Vijf dingen, vijf vrienden', actor: 'tessa', anim: 'nod' },
    { on: 'En één lege pan', actor: 'trijntje', anim: 'point' }, // wijst naar de pan in plaats van er met de rug naar de gasten naartoe te draaien (CS-V05)
    { on: 'Om in te bakken', actor: 'tammo', anim: 'look' },
    { on: 'Dat ook. Maar hij staat', actor: 'trijntje', anim: 'talk' },
    { on: 'Van wie het bakt', actor: 'trijntje', anim: 'point' },
    { on: 'Wie het recept krijgt', actor: 'trijntje', anim: 'hips' },
    { on: 'En als wij het verkeerd', actor: 'tessa', anim: 'shrug' },
    { on: 'Ik neem hem aan', actor: 'tammo', anim: 'nod' },
    { on: 'Goed. Proeven doen we', actor: 'trijntje', anim: 'wave' },
  ],
  shots: [CLOSE('Van wie het bakt', 'trijntje', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.0, 2.3], [-3.2, -2.2, 2.0], 'mid:tammo,trijntje@1.3'),
};

// --- d16x-route: de Grote Markt op de ochtend van het Ontzet, de dienstauto van Tjeerd en Joost met zijn fietstas ---
S['d16x-route'] = {
  noEnd: true,
  place: { at: [53.21788, 6.56614], facing: 129 }, // de Grote Markt (zelfde plek als h3-omroeper en h11y-brief)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Joost Ensing, agent', 'L4')],
  duo: DUO,
  cast: {
    tjeerd: npc('tjeerd', [3.0, 0.9]),
    joost: npc('joost', [3.2, -0.9], 180, { carry: 'tas' }),
  },
  props: {
    tas: { kind: 'tas', at: [3.2, -0.9, 0.6] },
    dienstauto: { kind: 'auto', at: [5.8, 3.4, 0], face: 90 },
    fiets: { kind: 'fiets', at: [4.4, -2.6, 0], face: 110 },
  },
  open: [{ actor: 'tjeerd', face: 'actor:tessa' }, { actor: 'joost', face: 'actor:tammo', carry: 'tas' }],
  beats: [
    { on: 'Moi. Ik houd de route vrij', actor: 'tjeerd', anim: 'hips' },
    { on: 'Dank u wel', actor: 'tessa', anim: 'nod' },
    { on: 'Ik heb niks gedaan', actor: 'tjeerd', anim: 'shrug' },
    { on: 'En dit is Joost', actor: 'tjeerd', anim: 'point' },
    { on: 'Sorry, sorry! Ik ben bij', actor: 'joost', anim: 'wave' },
    { on: 'Dit is de Grote Markt', actor: 'tjeerd', anim: 'shake' },
    { on: 'De Vismarkt is achter u', actor: 'tammo', anim: 'point' },
    { on: 'Dan sta ik er straks', actor: 'joost', anim: 'shrug' },
    { on: 'Neem er maar een', actor: 'tjeerd', anim: 'nod' },
  ],
  shots: [CLOSE('Sorry, sorry! Ik ben bij', 'joost', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.2, -3.4, 2.4], [-3.0, -2.2, 2.0], 'mid:tammo,tjeerd@1.3'),
};

// --- d16x-hindrik: de Vismarkt, Oom Hindrik in zijn zondagse pet, Tante Aaltje met een klapstoel en de koeienbel ---
S['d16x-hindrik'] = {
  noEnd: true,
  place: { at: [53.21739, 6.56552], facing: -51 }, // de Vismarkt, 4 m zuidelijker dan h1-vismarkt (daar lag de weg op 11 m; hier 8 m, de gevel op 17 m)
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  duo: DUO,
  cast: {
    hindrik: npc('boer_hindrik', [3.2, 0.4]),
    aaltje: npc('tante_aaltje', [3.0, -1.0]),
  },
  props: {
    koeienbel: { kind: 'koeienbel', at: [-0.2, -0.7, 1.1], hidden: true },
    stoel: { kind: 'bank', at: [4.6, 2.8, 0], face: 200 },
  },
  open: [{ actor: 'hindrik', face: 'actor:tessa' }, { actor: 'aaltje', face: 'actor:tammo' }],
  beats: [
    { on: 'Moi, Tessa. Moi, Tammo', actor: 'hindrik', anim: 'wave' },
    { on: 'Altijd bij me', actor: 'tessa', carry: 'koeienbel' },
    { on: 'Hij hing aan de beste koe', actor: 'hindrik', anim: 'talk' },
    { on: 'Hij wilde mee', actor: 'aaltje', anim: 'shake' },
    { on: 'Rinkel hem straks', actor: 'hindrik', anim: 'point' },
    { on: 'Dat klinkt als thuis', actor: 'tammo', anim: 'nod' },
    { on: 'Luid, en iedereen kijkt', actor: 'aaltje', anim: 'hips' },
    { on: 'Komt u kijken', actor: 'tessa', anim: 'look' },
    { on: 'Aaltje heeft een stoel', actor: 'hindrik', anim: 'shrug' },
  ],
  shots: [CLOSE('Hij hing aan de beste koe', 'hindrik', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.4, -3.0, 2.4], [-3.2, -2.2, 2.0], 'mid:tammo,hindrik@1.3'),
};

// --- dlx-windwijzer: de weide naast het vliegveld van Eelde, de hangar van De Windwijzer, Gerlof bij de slappe windzak ---
S['dlx-windwijzer'] = {
  noEnd: true,
  place: { at: [53.13462, 6.59], facing: 90 }, // de weide bij Eelde (zelfde plek als L1); nog niet tegen de OSM-tegels te toetsen
  coverage: 'ots',
  fit: FIT,
  light: 'ochtend',
  fx: [kaartje('Vliegschool De Windwijzer', 0.8)],
  duo: { tammo: { at: [-0.4, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
  cast: { gerlof: npc('gerlof', [3.2, 0.3]) },
  props: {
    paal: { kind: 'paaltje', at: [4.5, 4.2, 0] },
    bord: { kind: 'bord', at: [6.0, -2.6, 0], face: 180 },
    krat: { kind: 'krat', at: [3.0, -1.6, 0] },
  },
  open: [{ actor: 'gerlof', face: 'actor:tammo' }],
  beats: [
    { on: 'Daar zijn jullie', actor: 'gerlof', anim: 'wave' },
    { on: 'Dijkstra zei dat u', actor: 'tessa', anim: 'point' },
    { on: 'Ik leer ze luisteren', actor: 'gerlof', anim: 'shrug' },
    { on: 'Luisteren naar wat', actor: 'tammo', anim: 'look' },
    { on: 'Naar de wind', actor: 'gerlof', face: 'prop:paal' },
    { on: 'Het brevet gaat in stappen', actor: 'gerlof', anim: 'point' },
    { on: 'En wie van ons', actor: 'tessa', anim: 'hips' },
    { on: 'Wie het wil', actor: 'gerlof', anim: 'nod' },
  ],
  shots: [CLOSE('Ik leer ze luisteren', 'gerlof', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,gerlof@1.3'),
};

// --- dlx-brevet: dezelfde weide, Gerlof met de map en de stempel in de vorm van een windzak ---
S['dlx-brevet'] = {
  noEnd: true,
  place: { at: [53.13462, 6.59], facing: 90 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  duo: { tammo: { at: [-0.4, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
  cast: { gerlof: npc('gerlof', [3.2, 0.3], 180, { carry: 'map' }) },
  props: {
    map: { kind: 'map', at: [3.2, 0.3, 1.0] },
    stempel: { kind: 'stempel', at: [3.0, 0.0, 1.0], hidden: true },
    paal: { kind: 'paaltje', at: [4.5, 4.2, 0] },
  },
  open: [{ actor: 'gerlof', face: 'actor:tessa', carry: 'map' }],
  beats: [
    { on: 'Ik heb jullie gezien', actor: 'gerlof', anim: 'talk' },
    { on: 'Dijkstra zei dat ik', actor: 'tessa', anim: 'hips' },
    { on: 'Dijkstra zegt veel', actor: 'gerlof', anim: 'shrug' },
    { on: 'Het brevet van De Windwijzer', actor: 'gerlof', anim: 'point' },
    { on: 'Dank u wel', actor: 'tammo', anim: 'nod' },
    { on: 'Dank de wind', actor: 'gerlof', face: 'prop:paal' },
  ],
  shots: [CLOSE('Het brevet van De Windwijzer', 'gerlof', { dist: 1.3, side: 0.4 })],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,gerlof@1.3'),
};
