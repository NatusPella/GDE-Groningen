// De reisscènes van H1 tot en met H3 van de nieuwe hoofdstuklijn (regie 28-11, #1404, #1406): h1-vismarkt, N1, N3, h2-scooters, h2-bon,
// h3-omroeper, h3-bert, N10, h3-kiezelweek en N8. Tot nu toe speelden ze als kale ondertitelregels (storytalk) terwijl de speler stond:
// geen sprekers in beeld, geen props, een camera in een muur. Elke stap is nu een geregisseerde scène (zie cutscenes_akte1.js voor het
// formaat van een spec), met
//   cast en props uit de tekst en de regie van script.json (alleen echte spelassets en het propregister: storyprops.js);
//   een eigen plek `place` (storyfun.js scenePlace, `place: { at: [lat, lon], facing }`): op een plein of weg, op de echte kaart gecontroleerd met scripts/regie_plekken_test.mjs
//     (niet in een gebouw, niet in water, ruim vrij van gevels). De scène staat daar zolang de speler binnen 700 m is (verder weg speelt hij waar de speler staat);
//   `coverage: 'ots'`: de spreker van voren over de schouder van wie hij aanspreekt (geen achterhoofd, geen as-sprong; regels C15 tot C17);
//   `fit`: vrije grond als er toch iets in de weg staat; de camera's zelf blijven uit gebouwen door camguard.js.
// Nergens een spreker buiten beeld, behalve de radiostem van Rikus (een radio-prop in beeld). De spreektekst staat in script.json.
// Samen spelen: een reisstap is per speler; de scène speelt lokaal bij elke speler die de stap heeft (zoals F1 tot F6). Elke spec staat
// op zijn eigen plek en hangt alleen van de spec af, dus een gast die de scène naspeelt ziet dezelfde plek.
// Nog niet in beeld bekeken (geen Electron-run): zie het issue #1404 voor de stand.
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import { FLAT_AT, FLAT_FACING } from './flat_location.js';

const WIDE = (from, to, look, fov = 50, until = 1) => ({ from, to, look, fov, until });
// een figurant die voorbijloopt (bg: geen spreker, nooit het kader in)
const passer = (id, look, from, to, t = 0, speed = 1.2, anim = 'idle') => ({
  cast: { [id]: { key: look, at: from, face: Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI, anim, bg: true } },
  cues: [{ t, actor: id, walk: [to], speed }],
});

// --- H1 De Vismarkt: kramen, een lege plek met het bord VRIJE STANDPLAATS en de kraamradio van Rikus --------------------
// Tessa en Tammo staan op de open Vismarkt (14 m van de gevels); de kramen links en rechts, de lege plek met het bord ertussen.
S['h1-vismarkt'] = {
  closeGap: 1.3,
  place: { at: [53.21743, 6.56552], facing: -51 },
  fit: { radii: [3, 6, 9] },
  light: 'dag', // (29-11) 'ochtend' (zon op 15 graden) liet de smalle Vismarkt in de schaduw als de schemer lijken
  coverage: 'ots',
  cast: {
    kraamhouder: { key: 'snackbar', at: [4.6, 3.9], face: 190, anim: 'idle', bg: true },
    ...passer('klant', 'toerist', [7.5, -6], [7.5, 6], 1.0, 0.9, 'phone').cast,
  },
  props: {
    kraam1: { kind: 'marktkraam', at: [4.2, 3.6, 0], face: 180 },
    kraam2: { kind: 'marktkraam', at: [4.2, -3.8, 0], face: 180 },
    bord: { kind: 'standplaatsbord', at: [4.6, 0, 0], face: 180 },
    krat: { kind: 'krat', at: [3.4, 2.4, 0], face: 200 },
    radio: { kind: 'radio', at: [3.4, 2.4, 0.42], face: 190 },
    duif1: { kind: 'duif', at: [3.6, -3.2, 0], face: 90 },
  },
  open: [{ prop: 'radio', bob: 0.01 }, { actor: 'tessa', face: 'prop:radio' }, { actor: 'tammo', face: 'prop:radio' }, ...passer('klant', 'toerist', [7.5, -6], [7.5, 6], 1.0, 0.9, 'phone').cues],
  beats: [
    // Tammo loopt een stap door en komt terug; Tessa blijft staan en leest het bord
    { on: 0, dt: 0.6, actor: 'tammo', walk: [[1.5, 1.0]], speed: 1.0 },
    { on: 2, actor: 'tessa', face: 'prop:bord' },
    { on: 2, dt: 0.4, actor: 'tessa', anim: 'point' },
    { on: 3, dt: -0.4, actor: 'tammo', walk: [[0.2, 0.6]], speed: 1.3 },
    { on: 3, actor: 'tessa', face: 'actor:tammo' },
    { on: 4, actor: 'tammo', anim: 'shrug' },
    { on: 5, actor: 'tessa', anim: 'hips' },
    { on: 6, dt: 0.1, prop: 'duif1', path: [[3.6, -3.2, 0], [3.4, 0.0, 0], [3.6, 2.4, 0]], speed: 0.45 },
  ],
  shots: [
    // de radiostem is een spreker zonder lichaam: de camera staat op de radio, niet op een leeg stuk plein
    // de radio in beeld terwijl Rikus praat (de lange eerste regel krijgt zo geen leeg tussenbeeld)
    // (29-11) de radio stond onderaan of buiten beeld (kijkpunt 0,9 m BOVEN de radio, camera op 1,5 m): laag en dichtbij, de radio in het midden
    { on: 0, dt: 3.9, shot: 'cut', at: [-0.4, 2.6, 1.15], look: 'prop:radio@0.3', fov: 34 },
    // (29-11) regel 2 (Tessa leest het bord voor) volgt de gewone schouderdekking: Tessa van voren; het bord staat in het eerste beeld en in het slotbeeld
  ],
  // het eerste beeld laat de radio, het bord en de kramen zien (de stem van Rikus is een radio in beeld), van opzij: de gezichten van het paar
  wide: WIDE([-1.2, -5.8, 3.4], [0.8, -5.0, 3.0], 'mid:radio,bord@1.1', 50, 2),
};

// --- H1 Een klus voor Sjabbe: de Herestraat, de steekkar met de kopieermachine, de trap van Pand & Poen ---------------
// Op de Herestraat bij het kruispunt (gevels 10 m westelijk en 12 m oostelijk); de scène kijkt naar het oosten, de pui staat tegen de gevel.
S.N1 = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Sjabbe', dur: 2.8 }],
  place: { at: [53.21584, 6.56827], facing: -1 },
  fit: { radii: [3, 6, 9] },
  light: 'dag',
  coverage: 'ots',
  cast: {
    sjabbe: { key: 'sjabbe', at: [3.8, 0.3], face: 185, anim: 'idle', gest: ['talk', 'shrug', 'hips', 'talk', 'point'] },
    ...passer('voorbijganger', 'student', [8, -7], [8, 7], 1.2, 1.1, 'phone').cast,
  },
  props: {
    pui: { kind: 'winkelpui', at: [10.9, 0, 0], face: 180 },
    kopieer: { kind: 'kopieermachine', at: [3.3, -2.0, 0], face: 160 },
  },
  open: [{ actor: 'tammo', face: 'prop:kopieer' }, { actor: 'tessa', face: 'actor:sjabbe' }, ...passer('voorbijganger', 'student', [8, -7], [8, 7], 1.2, 1.1, 'phone').cues],
  beats: [
    { on: 0, actor: 'sjabbe', face: 'prop:kopieer' },
    { on: 0, dt: 0.8, actor: 'sjabbe', anim: 'point' },
    { on: 0, dt: 3.4, actor: 'sjabbe', face: 'actor:tammo' },
    { on: 1, actor: 'tammo', face: 'prop:kopieer' },
    { on: 2, dt: 1.4, actor: 'sjabbe', anim: 'shrug' },
    { on: 3, actor: 'tessa', anim: 'hips' },
    // de trap erbij: hij wijst naar de pui
    { on: 4, dt: 0.8, actor: 'sjabbe', anim: 'point' },
    { on: 5, actor: 'sjabbe', face: 'actor:tessa' },
    { on: 6, actor: 'tessa', anim: 'shrug' },
    { on: 7, actor: 'sjabbe', anim: 'shake' },
  ],
  // (29-11) Sjabbe stond aan de linkerrand van het kader; nu in het midden, de pui van Pand & Poen rechts achter hem
  shots: [{ on: 4, dt: 0.5, shot: 'cut', at: [1.6, 2.6, 1.7], look: 'sjabbe@1.5', fov: 46 }],
  wide: WIDE([-4.8, 4.6, 3.2], [-2.8, 3.4, 2.5], 'mid:sjabbe,pui@1.2'),
};

// --- H1 Soep bij Beppe: Beppe en de soepketel; het huis is het echte huis van de wereld (geen tweede huisje ernaast, #1524) ---------------------------------------
// Op de berm van de Zijlvesterweg, de weg achter ons, kijkend het weiland in (geen gevel binnen 100 m); het huisje staat er in de scène bij, want de kaart heeft er geen.
S.N3 = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Beppe', dur: 2.8 }],
  // (29-11) 24 m noordelijker dan het doel van de stap: op het eerste punt stond een straatboom van de berm in het midden van het paar (de stam
  // vulde elk schouderbeeld en Tessa stond erin); hier is de berm 14 m rond vrij van bomen (gemeten op de gebouwde wereld) en 8 m van de weg
  place: { at: [53.240486, 6.494661], facing: 179 },
  fit: { radii: [3, 6, 9] },
  light: 'dag',
  coverage: 'ots',
  cast: {
    beppe: { key: 'beppe', at: [6.4, 0.1], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    ketel: { kind: 'soepketel', at: [4.4, -2.6, 0], face: 180 },
    hek: { kind: 'hek', at: [5.2, 4.2, 0], face: 90 },
  },
  open: [{ actor: 'tammo', face: 'actor:beppe' }, { actor: 'tessa', face: 'actor:beppe' }],
  beats: [
    // Beppe staat in de deuropening en komt hen tegemoet
    { on: 0, actor: 'beppe', walk: [[3.2, 0.3]], speed: 0.9 },
    { on: 1, actor: 'tammo', anim: 'point' },
    { on: 1, dt: 0.4, actor: 'tammo', face: 'actor:tessa' },
    { on: 2, dt: 0.2, actor: 'beppe', face: 'prop:ketel' },
    { on: 2, dt: 0.5, actor: 'beppe', anim: 'point' },
    { on: 3, actor: 'tessa', anim: 'look' },
    { on: 4, actor: 'tammo', anim: 'shrug' },
    { on: 5, actor: 'beppe', face: 'actor:tessa' },
    { on: 5, dt: 0.4, actor: 'beppe', anim: 'point' },
    { on: 6, actor: 'tessa', anim: 'laugh' },
    { on: 7, actor: 'beppe', anim: 'nod' },
    { on: 8, actor: 'tessa', anim: 'nod' },
    { on: 9, actor: 'beppe', anim: 'point' },
    { on: 10, actor: 'tammo', anim: 'shake' },
  ],
  // de laatste regel is kort: zijn beeld begint een fractie eerder, zodat het slotbeeld hem niet na een seconde wegmaait
  shots: [{ on: 10, dt: -0.3, shot: 'ots', from: 'beppe', target: 'tammo', dist: 1.7, side: -0.55, fov: 34 }],
  wide: WIDE([-2.2, 5.6, 3.1], [0.6, 4.6, 2.5], 'mid:beppe,ketel@1.4', 52),
};

// --- H2 Scooters op de stoep: de forecourt van het flatgebouw aan de Pleiadenlaan -----------------------------------
// Tussen de toren en de Pleiadenlaan (9 m van de toren, 6 m van de weg); de scène kijkt naar de toren, Veldkamp staat bij de ingang.
S['h2-scooters'] = {
  closeGap: 1.3,
  fx: [{ t: 1.0, fx: 'naam', text: 'Sander Poelman', dur: 2.8 }],
  place: { at: FLAT_AT, facing: FLAT_FACING },
  fit: { radii: [3, 6, 9] },
  light: 'ochtend',
  coverage: 'ots',
  cast: {
    sander: { key: 'sander', at: [3.2, -0.6], face: 175, anim: 'idle', carry: 'tablet', gest: ['talk', 'point', 'shrug', 'talk', 'hips'] },
    veldkamp: { key: 'veldkamp', at: [7.4, 3.6], face: 200, anim: 'idle', gest: ['hips', 'talk', 'shrug'] },
  },
  props: {
    sc1: { kind: 'scooter', at: [6.6, -3.0, 0], face: 85 },
    sc2: { kind: 'scooter', at: [6.7, -1.8, 0], face: 100 },
    sc3: { kind: 'scooter', at: [6.5, -0.6, 0], face: 80 },
    sc4: { kind: 'scooter', at: [6.8, 0.6, 0], face: 95 },
    sc5: { kind: 'scooter', at: [6.6, 1.8, 0], face: 88 },
    sc6: { kind: 'scooter', at: [6.7, 3.0, 0], face: 98 },
    duifv: { kind: 'duif', at: [7.4, 3.85, 1.5], face: 200 }, // op Veldkamps schouder: op zijn hoofd leek de vleugellijn dwars door zijn hoofd te gaan (beeld 29-11)
    tablet: { kind: 'tablet', at: [3.2, -0.6, 1.0] },
    rodeauto: { kind: 'auto', at: [-4.6, -4.4, 0], face: 80 },
  },
  open: [{ actor: 'sander', carry: 'tablet' }, { actor: 'sander', anim: 'phone' }, { actor: 'veldkamp', face: 'actor:sander' }, { actor: 'tammo', face: 'actor:sander' }, { actor: 'tessa', face: 'actor:sander' }, { prop: 'duifv', bob: 0.02 }],
  beats: [
    { on: 1, actor: 'sander', face: 'actor:tammo' },
    { on: 1, dt: 0.4, actor: 'sander', anim: 'wave' },
    { on: 2, actor: 'tammo', anim: 'shrug' },
    { on: 3, dt: 0.6, actor: 'sander', anim: 'point' },
    { on: 4, actor: 'tessa', anim: 'point' },
    { on: 5, dt: 1.0, actor: 'sander', anim: 'shrug' },
    { on: 6, actor: 'sander', face: 'prop:rodeauto' },
    { on: 7, actor: 'tammo', anim: 'hips' },
    { on: 8, dt: 1.0, actor: 'sander', anim: 'point' },
    // hij filmt het: de tablet omhoog; en rijdt weg op de laatste scooter
    { on: 10, dt: 0.1, actor: 'sander', walk: [[6.7, 2.6]], speed: 1.5 },
    { on: 11, dt: 0.6, actor: 'sander', anim: 'ride' },
    { on: 11, dt: 0.6, actor: 'sander', walk: [[18, 7]], speed: 2.6, ride: true },
    { on: 11, dt: 0.6, prop: 'sc6', path: [[6.7, 3.0], [18, 7]], speed: 2.6 },
    { on: 11, actor: 'tessa', anim: 'point' },
    { on: 12, actor: 'tammo', face: 'actor:tessa' },
    { on: 13, actor: 'veldkamp', anim: 'nod' },
  ],
  // Sanders rug stond voor Tessa's gezicht bij haar regel (beeld 29-11): haar regel krijgt een eigen beeld
  shots: [{ on: 4, shot: 'close', target: 'tessa', dist: 2.4, side: 0.5, fov: 32 }],
  // Veldkamp spreekt de eerste regel: het eerste beeld laat hem en Sander met de scooters zien
  wide: WIDE([-3.0, -4.4, 3.0], [-1.0, -3.4, 2.5], 'mid:veldkamp,sander@1.4'),
};

// --- H2 Een bon voor de Escapade: de Rademarkt voor het politiebureau, de balie, het belletje, de kaart vol speldjes -----
// Op het plein voor het politiebureau, 10 m van de gevel (de eerste plek lag 3 m ervan: een muur achter Hilda); er is geen binnenset voor het bureau, dus de balie staat buiten.
S['h2-bon'] = {
  closeGap: 1.3,
  fx: [{ t: 1.0, fx: 'naam', text: 'Hoofdagent Wolthuis', dur: 2.8 }],
  place: { at: [53.21569, 6.57254], facing: 125 },
  fit: { radii: [3, 6, 9] },
  light: 'dag',
  coverage: 'ots',
  cast: {
    hilda: { key: 'hilda', at: [4.3, 0.0], face: 180, anim: 'idle', gest: ['point', 'hips', 'talk', 'nod', 'talk'] },
  },
  props: {
    balie: { kind: 'balie', at: [3.1, 0, 0], face: 180 },
    wijk: { kind: 'prikbord', at: [5.0, -3.4, 0], face: 195 },
    bon: { kind: 'briefje', at: [3.1, -0.5, 1.08], hidden: true },
    bonhand: { kind: 'briefje', at: [0, -0.6, 1.0] },
    stempel: { kind: 'stempel', at: [3.4, 0.5, 1.07] },
    rodeauto: { kind: 'auto', at: [-3.4, -4.8, 0], face: 70 },
  },
  open: [{ actor: 'tessa', carry: 'bonhand' }, { actor: 'hilda', face: 'actor:tessa' }, { actor: 'tammo', face: 'actor:hilda' }],
  beats: [
    // Tessa legt de gele bon op de balie
    { on: 0, actor: 'tessa', walk: [[1.9, -0.5]], speed: 1.4 },
    { on: 0, dt: 1.6, prop: 'bonhand', hide: true },
    { on: 0, dt: 1.6, prop: 'bon', show: true },
    { on: 1, actor: 'hilda', anim: 'hips' },
    { on: 2, actor: 'tammo', anim: 'shrug' },
    { on: 3, dt: 0.4, actor: 'hilda', anim: 'point' },
    { on: 4, actor: 'tessa', anim: 'shake' },
    { on: 5, actor: 'hilda', anim: 'nod' },
    { on: 6, actor: 'hilda', carry: 'stempel' },
    { on: 6, dt: 0.5, actor: 'hilda', anim: 'point' },
    { on: 7, actor: 'tessa', anim: 'laugh' },
    { on: 8, actor: 'tammo', anim: 'shrug' },
  ],
  shots: [{ on: 0, dt: 1.6, shot: 'cut', at: [4.2, -3.2, 1.6], look: 'mid:tessa,bon@1.2', fov: 40 }],
  wide: WIDE([2.8, 4.6, 2.8], [2.2, 3.6, 2.3], 'mid:tessa,tammo@1.3'),
};

// --- H3 De omroeper: de passage tussen Vismarkt en Grote Markt, de bel, het papier, de duiven ------------------------------
// De passage "Tussen beide Markten" (de poort van de Vismarkt): Hayo staat in de poort; de duiven stuiven op bij de bel.
S['h3-omroeper'] = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Hayo Prins, stadsomroeper', dur: 2.8 }],
  place: { at: [53.21788, 6.56614], facing: 129 },
  fit: { radii: [3, 6, 9] },
  light: 'dag',
  coverage: 'ots',
  cast: {
    hayo: { key: 'hayo', at: [3.8, 0.0], face: 185, anim: 'idle', carry: 'rol', gest: ['point', 'talk', 'hips', 'talk', 'shrug'] },
    ...passer('marktbezoeker', 'terras', [8, 4], [-2, 6], 0.5, 0.9).cast,
  },
  props: {
    bel: { kind: 'omroepbel', at: [3.2, -0.6, 1.0], face: 180, hidden: true },
    rol: { kind: 'briefje', at: [3.8, 0.0, 1.1] },
    d1: { kind: 'duif', at: [6.4, 3.2, 0], face: 200 },
    d2: { kind: 'duif', at: [6.9, 2.4, 0], face: 160 },
    d3: { kind: 'duif', at: [6.2, -2.6, 0], face: 190 },
    d4: { kind: 'duif', at: [6.8, -3.4, 0], face: 170 },
  },
  open: [{ actor: 'hayo', carry: 'rol' }, { actor: 'tessa', face: 'actor:hayo' }, { actor: 'tammo', face: 'actor:hayo' }, ...passer('marktbezoeker', 'terras', [8, 4], [-2, 6], 0.5, 0.9).cues],
  beats: [
    { on: 0, actor: 'hayo', anim: 'point' },
    { on: 1, dt: 0.6, actor: 'hayo', anim: 'talk' },
    { on: 2, actor: 'tessa', anim: 'look' },
    // hij hoest, slaat zijn hand voor zijn mond en rolt het papier snel op
    { on: 3, dt: 0.8, actor: 'hayo', anim: 'shake' },
    { on: 4, actor: 'tammo', anim: 'point' },
    { on: 5, actor: 'tessa', anim: 'hips' },
    { on: 6, actor: 'hayo', anim: 'hips' },
    // de bel: de duiven stuiven op boven de poort
    { on: 7, dt: -0.6, prop: 'bel', show: true },
    { on: 7, dt: 0.2, prop: 'd1', path: [[6.4, 3.2, 0], [8.0, 3.6, 3.6]], speed: 3.4 },
    { on: 7, dt: 0.3, prop: 'd2', path: [[6.9, 2.4, 0], [9.0, 2.0, 4.2]], speed: 3.4 },
    { on: 7, dt: 0.1, prop: 'd3', path: [[6.2, -2.6, 0], [8.2, -3.0, 3.8]], speed: 3.4 },
    { on: 7, dt: 0.4, prop: 'd4', path: [[6.8, -3.4, 0], [9.4, -4.4, 4.4]], speed: 3.4 },
  ],
  shots: [{ on: 7, dt: 0.4, shot: 'cut', at: [1.8, 1.2, 1.5], look: 'mid:hayo,d2@2.2', fov: 44 }],
  shotFix: [{ t: 'L7+0.4', shot: 'ots', from: 'tessa', target: 'hayo', dist: 1.7, side: 0.55, fov: 34 }],
  wide: WIDE([-4.8, 4.6, 3.2], [-2.8, 3.4, 2.5], 'mid:hayo,tessa@1.4'),
};

// --- H3 Bert en zijn duiven: het Stationsplein, het duivenhok, het zaad, de duiven op Tammo's schouders -------------------
// Het voorplein van het station (30 m van de gevels, niet aan het water); het duivenhok staat ernaast, Bert strooit zaad. Het dak zelf is er niet: hij staat op de grond.
S['h3-bert'] = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Bert, de duivenmelker', dur: 2.8 }],
  place: { at: [53.21137, 6.56394], facing: 83 },
  fit: { radii: [3, 6, 9] },
  light: 'gouden-uur',
  coverage: 'ots',
  cast: {
    bert: { key: 'bert', at: [3.6, -0.3], face: 190, anim: 'idle', gest: ['hips', 'talk', 'point', 'talk', 'shrug'] },
  },
  props: {
    hok: { kind: 'duiventil', at: [5.6, 3.2, 0], face: 200 },
    d1: { kind: 'duif', at: [5.4, 2.8, 2.1], face: 200 },
    d2: { kind: 'duif', at: [5.9, 3.6, 2.1], face: 190 },
    d3: { kind: 'duif', at: [4.3, 1.2, 0], face: 170 },
    d4: { kind: 'duif', at: [4.6, -2.0, 0], face: 200 },
  },
  open: [{ actor: 'bert', gaze: 'actor:tammo' }, { actor: 'tessa', face: 'actor:bert' }, { actor: 'tammo', face: 'actor:bert' }, { prop: 'd1', bob: 0.02 }, { prop: 'd2', bob: 0.02 }],
  beats: [
    // de duiven landen zonder aarzelen op Tammo's schouders
    { on: 0, dt: 0.4, prop: 'd1', path: [[5.4, 2.8, 2.1], [2.8, 1.6, 2.3], [0.1, 0.9, 1.62]], speed: 2.8 },
    { on: 0, dt: 1.1, prop: 'd2', path: [[5.9, 3.6, 2.1], [3.0, 1.2, 2.3], [0.1, 0.3, 1.62]], speed: 2.8 },
    { on: 1, actor: 'tammo', anim: 'wave' },
    { on: 2, actor: 'bert', anim: 'point' },
    { on: 3, actor: 'tessa', anim: 'point' },
    { on: 4, actor: 'bert', anim: 'shrug' },
    { on: 5, actor: 'bert', face: 'prop:hok' },
    { on: 5, dt: 0.6, actor: 'bert', anim: 'point' },
    { on: 6, actor: 'tammo', anim: 'shrug' },
    { on: 7, actor: 'bert', anim: 'laugh' },
  ],
  shots: [],
  wide: WIDE([-4.4, 4.8, 3.4], [-2.2, 3.4, 2.7], 'mid:tammo,bert@1.4'),
};

// --- H3 Een middag op het terras: de Grote Markt, tafels met parasol, het blad met vier glazen ----------------------------
// Midden op de Grote Markt (23 m van de gevels); tafels met parasols en een gast, Tessa neemt op, Tammo draagt het blad.
S.N10 = {
  place: { at: [53.21860, 6.56760], facing: -52 },
  fit: { radii: [3, 6, 9] },
  light: 'gouden-uur',
  coverage: 'ots',
  cast: {
    gast: { key: 'terras', at: [3.0, 1.2], face: 195, anim: 'idle', carry: 'glas', gest: ['talk', 'point', 'shrug', 'talk'] },
    gast2: { key: 'toerist', at: [6.0, -2.9], face: 150, anim: 'phone', bg: true },
    gast3: { key: 'geert', at: [7.0, 2.7], face: 210, anim: 'idle', bg: true },
  },
  props: {
    t1: { kind: 'terrastafel', at: [5.4, 5.0, 0], face: 180 },
    t2: { kind: 'terrastafel', at: [7.2, -4.2, 0], face: 180 },
    t3: { kind: 'terrastafel', at: [9.0, 3.6, 0], face: 180 },
    blad: { kind: 'dienblad', at: [0, 0.6, 1.0] },
    notitie: { kind: 'klembord', at: [0, -0.6, 1.0] },
    glas: { kind: 'wijnglas', at: [3.2, 1.8, 1.0] },
  },
  open: [{ actor: 'tammo', carry: 'blad' }, { actor: 'tessa', carry: 'notitie' }, { actor: 'gast', carry: 'glas' }, { actor: 'tessa', face: 'actor:gast' }, { actor: 'tammo', face: 'actor:gast' }],
  beats: [
    { on: 0, actor: 'tessa', anim: 'point' },
    { on: 1, actor: 'tammo', anim: 'shake' },
    { on: 2, dt: 0.4, actor: 'gast', face: 'actor:tessa' },
    { on: 4, dt: 0.6, actor: 'tessa', anim: 'shake' },
    { on: 6, actor: 'gast', anim: 'shrug' },
    { on: 7, actor: 'tammo', anim: 'nod' },
    { on: 9, actor: 'tessa', anim: 'hips' },
  ],
  shots: [{ on: 10, dt: -0.3, shot: 'ots', from: 'tessa', target: 'tammo', dist: 1.7, side: 0.55, fov: 34 }],
  wide: WIDE([5.6, -4.4, 3.0], [4.6, -3.6, 2.5], 'mid:tessa,gast@1.3'),
};

// --- H3 De Kiezelweek, vijf jaar geleden: de startlijn voor het Academiegebouw, een pen aan een touwtje, Oma met de trommel ---
// Op het pad voor het Academiegebouw (8 m van de gevel); de eerstejaars staan in een rij, de starter heft zijn arm, Tammo rent te vroeg.
S['h3-kiezelweek'] = {
  place: { at: [53.21912, 6.56318], facing: -117 },
  fit: { radii: [3, 6, 9] },
  light: 'gouden-uur',
  coverage: 'ots',
  fx: [{ t: 0.9, fx: 'naam', text: 'VIJF JAAR GELEDEN', dur: 3.2 }],
  cast: {
    starter: { key: 'harm', at: [2.6, 4.6], face: 215, anim: 'point', bg: true },
    jaar1: { key: 'student', at: [0.2, 2.0], face: 0, anim: 'idle', bg: true },
    jaar2: { key: 'femke', at: [-0.2, 3.2], face: 0, anim: 'idle', bg: true },
    jaar3: { key: 'geert', at: [0.1, -2.1], face: 0, anim: 'idle', bg: true },
    jaar4: { key: 'jelmer', at: [-0.1, -3.3], face: 0, anim: 'idle', bg: true },
    trijntje: { key: 'trijntje', at: [7.0, -3.2], face: 175, anim: 'idle', carry: 'trommel', gest: ['talk', 'point'] },
  },
  props: { trommel: { kind: 'broodtrommel', at: [7.0, -3.2, 1.0] } },
  open: [{ actor: 'trijntje', hide: true }],
  beats: [
    // het startschot: Tammo rent een halve seconde te vroeg, iedereen lacht, hij blijft staan
    { on: 0, dt: 0.2, actor: 'tammo', walk: [[3.4, 0.6]], speed: 3.4 },
    { on: 1, actor: 'jaar1', anim: 'laugh' },
    { on: 1, dt: 0.2, actor: 'jaar2', anim: 'laugh' },
    { on: 1, dt: 0.3, actor: 'jaar3', anim: 'laugh' },
    { on: 1, dt: 0.4, actor: 'jaar4', anim: 'laugh' },
    { on: 1, dt: 0.2, actor: 'tessa', walk: [[3.4, -0.6]], speed: 1.5 },
    { on: 2, actor: 'tammo', face: 'actor:tessa' },
    { on: 3, actor: 'tessa', anim: 'shrug' },
    { on: 4, actor: 'tessa', anim: 'point' },
    { on: 5, actor: 'tammo', anim: 'nod' },
    // onderaan de trap staat een kleine, oude vrouw met een blikken trommel en zwaait naar Tessa
    { on: 6, dt: -1.0, actor: 'trijntje', show: true },
    { on: 6, dt: 0.4, actor: 'trijntje', anim: 'wave' },
    { on: 8, actor: 'tessa', anim: 'shrug' },
    { on: 10, actor: 'tessa', anim: 'point' },
    { on: 11, actor: 'tammo', anim: 'nod' },
  ],
  shots: [{ on: 6, dt: 0.2, shot: 'cut', at: [3.0, 4.4, 1.7], look: 'mid:tessa,trijntje@1.3', fov: 46 }],
  wide: WIDE([-5.0, 4.6, 3.2], [-3.0, 3.4, 2.5], 'mid:tammo,tessa@1.2'),
};

// --- H3 Een avond bij Oma: de kade van de Noorderhaven, de soepketel, het prikbord met de namen --------------------------
// Aan de Noorderhaven (8 m van de gevels, het water links); Oma Trijntje heeft haar kookplek op de kade; het prikbord staat naast haar.
// De logeerkamer en de keuken zijn er niet als binnenset: de scène speelt op de kade, in het avondlicht.
S.N8 = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Oma Trijntje', dur: 2.8 }],
  place: { at: [53.21987, 6.55875], facing: -26 },
  fit: { radii: [3, 6, 9] },
  light: 'avond-buiten',
  coverage: 'ots',
  cast: {
    trijntje: { key: 'trijntje', at: [3.4, 0.3], face: 95, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    tafel: { kind: 'koffietafel', at: [3.6, -1.6, 0], face: 180 },
    ketel: { kind: 'soepketel', at: [3.6, -1.6, 0.78], face: 180 },
    prikbord: { kind: 'prikbord', at: [2.2, 2.9, 0], face: 200 },
  },
  open: [{ actor: 'trijntje', face: 'prop:ketel' }, { actor: 'tessa', face: 'actor:trijntje' }, { actor: 'tammo', face: 'actor:trijntje' }],
  beats: [
    { on: 0, actor: 'trijntje', face: 'actor:tessa' },
    { on: 0, dt: 0.4, actor: 'trijntje', anim: 'point' },
    { on: 1, actor: 'tessa', anim: 'point' },
    { on: 2, dt: 0.4, actor: 'trijntje', anim: 'talk' },
    { on: 4, actor: 'tessa', anim: 'look' },
    { on: 5, actor: 'trijntje', face: 'prop:ketel' },
    // later die avond, bij het prikbord: allebei pakken ze de punaise
    { on: 6, actor: 'tessa', anim: 'point' },
    { on: 7, actor: 'tammo', anim: 'point' },
    { on: 8, dt: 0.4, actor: 'trijntje', anim: 'point' },
    { on: 11, actor: 'tammo', anim: 'nod' },
    { on: 12, actor: 'tessa', anim: 'look' },
  ],
  shots: [],
  // CS-R04: dichter op de spreker (34 naar 30 graden), zodat de ondertitel niet over een kwart van hem ligt
  shotFix: [{ t: 'L2', shot: 'ots', from: 'tessa', target: 'trijntje', dist: 1.7, side: -0.55, fov: 30 }, { t: 'L6', shot: 'cut', at: [4.7, 1.2, 1.6], look: 'tessa@1.5', fov: 36 }],
  wide: WIDE([6.6, 4.8, 3.0], [5.4, 4.0, 2.5], 'mid:tessa,trijntje@1.3'),
};

// --- H2 Een eerste ronde: het stationsplein, de taxi, de formulieren, het klusbord; Jelle belt (een stem aan de telefoon) ---------------
// Op het voorplein van het station (20 m van de gevels, het stationsgebouw voor ons). De Escapade is de taxi; Jelle is een telefoonstem:
// Tessa houdt de telefoon aan haar oor, de camera blijft op haar (geen spreker zonder beeld).
S.N4 = {
  place: { at: [53.21126, 6.56400], facing: 87 },
  fit: { radii: [3, 6, 9] },
  light: 'ochtend',
  coverage: 'ots',
  otsDist: 2.0, otsSide: 0.9, // Tessa's haar vulde de helft van het beeld bij Tammo's regels (beeld 29-11)
  cast: {},
  props: {
    taxi: { kind: 'auto', at: [4.8, -3.4, 0], face: 100 },
    klusbord: { kind: 'prikbord', at: [5.4, 3.6, 0], face: 200 },
    formulieren: { kind: 'map', at: [0, -0.6, 1.0] },
  },
  open: [{ actor: 'tessa', face: 'prop:taxi' }, { actor: 'tammo', face: 'prop:taxi' }],
  beats: [
    { on: 0, actor: 'tessa', anim: 'point' },
    { on: 1, actor: 'tammo', anim: 'shrug' },
    { on: 2, actor: 'tessa', anim: 'hips' },
    { on: 3, actor: 'tessa', carry: 'formulieren' },
    { on: 3, dt: 0.3, actor: 'tessa', face: 'actor:tammo' },
    { on: 4, actor: 'tammo', anim: 'lean' },
    // Jelle belt: Tessa neemt op en de rest is zijn stem
    { on: 5, dt: -0.4, actor: 'tessa', anim: 'phone' },
    { on: 6, actor: 'tessa', anim: 'shrug' },
    { on: 7, dt: 1.0, actor: 'tessa', anim: 'phone' },
    { on: 8, actor: 'tammo', anim: 'shake' },
    { on: 9, actor: 'tessa', anim: 'hips' },
  ],
  shots: [
    { on: 5, dt: 0.1, shot: 'close', target: 'tessa', dist: 1.3, side: 0.3, fov: 28 },
    { on: 7, dt: 0.1, shot: 'close', target: 'tessa', dist: 1.3, side: 0.3, fov: 28 },
  ],
  wide: WIDE([5.8, -4.6, 3.0], [4.6, -3.8, 2.5], 'mid:tessa,tammo@1.3'),
};

// --- gebied stad (#1383, 29-11): vijf gewone dagen in de stad, elk met één nieuw bijfiguur ---------------------------------------
// Koos Zijlema, de visboer van de Vismarkt: alles weten en niets zeggen; de brief van de Commissie onder de weegschaal.
S['h3-koos'] = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Koos Zijlema, visboer', dur: 2.8 }],
  place: { at: [53.21743, 6.56552], facing: -51 },
  fit: { radii: [3, 6, 9] },
  light: 'dag',
  coverage: 'ots',
  cast: {
    koos: { key: 'koos', at: [4.4, 0.0], face: 180, anim: 'idle', gest: ['talk', 'shrug', 'point', 'talk', 'nod'] },
  },
  props: {
    kraam: { kind: 'marktkraam', at: [5.4, 2.8, 0], face: 180 },
    prijzen: { kind: 'krijtbord', at: [5.0, -2.2, 0], face: 180 },
    krat: { kind: 'krat', at: [3.7, 1.7, 0], face: 200 },
    brief: { kind: 'briefje', at: [4.2, 0.3, 1.1], hidden: true },
  },
  open: [{ actor: 'koos', face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:koos' }, { actor: 'tammo', face: 'actor:koos' }],
  beats: [
    { on: 1, actor: 'koos', anim: 'talk' },
    { on: 3, actor: 'koos', anim: 'shrug' },
    { on: 4, actor: 'tessa', anim: 'hips' },
    // hij tilt de weegschaal op: de brief van de Commissie met de stempel
    { on: 5, dt: 1.4, prop: 'brief', show: true },
    { on: 6, actor: 'koos', anim: 'point' },
    { on: 7, actor: 'tammo', anim: 'point' },
    { on: 8, actor: 'koos', anim: 'shrug' },
    { on: 9, actor: 'tessa', anim: 'hips' },
    { on: 10, actor: 'koos', anim: 'nod' },
  ],
  shots: [],
  wide: WIDE([-4.2, 4.2, 3.0], [-2.6, 3.2, 2.4], 'mid:koos,tessa@1.3'),
};

// Hidde Stelling, de fietsenmaker aan de Rademarkt: een fiets is een gesprek met de weg; wijst naar het fietsendepot.
S['h3-fiets'] = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Hidde Stelling, fietsenmaker', dur: 2.8 }],
  place: { at: [53.21538, 6.57192], facing: 90 },
  fit: { radii: [3, 6, 9] },
  light: 'dag',
  coverage: 'ots',
  cast: {
    hidde: { key: 'hidde', at: [3.8, 0.3], face: 185, anim: 'idle', gest: ['talk', 'shrug', 'point', 'talk', 'nod'] },
  },
  props: {
    fiets: { kind: 'fiets', at: [3.0, -1.7, 0], face: 90 },
    rek: { kind: 'fietsenrek', at: [5.2, 2.6, 0], face: 180 },
    krat: { kind: 'krat', at: [4.6, -2.4, 0], face: 160 },
  },
  open: [{ actor: 'hidde', face: 'prop:fiets' }, { actor: 'tessa', face: 'prop:fiets' }, { actor: 'tammo', face: 'actor:hidde' }],
  beats: [
    { on: 0, actor: 'tammo', anim: 'point' },
    { on: 1, actor: 'hidde', face: 'actor:tessa' },
    { on: 1, dt: 0.3, actor: 'hidde', anim: 'talk' },
    { on: 2, actor: 'tessa', anim: 'shrug' },
    { on: 3, actor: 'hidde', anim: 'shrug' },
    { on: 4, actor: 'hidde', face: 'prop:fiets' },
    { on: 4, dt: 0.3, actor: 'hidde', anim: 'point' },
    { on: 5, actor: 'tammo', anim: 'nod' },
    { on: 6, actor: 'hidde', face: 'actor:tammo' },
    { on: 8, actor: 'hidde', anim: 'point' },
  ],
  shots: [],
  wide: WIDE([-4.2, 4.6, 3.0], [-2.6, 3.4, 2.4], 'mid:hidde,tessa@1.3'),
};

// Floris Veltman, voorzitter van de borrelcommissie: een vergadertafel op de stoep, een agenda voor een borrel.
S['h3-borrel'] = {
  closeGap: 1.25, // het beeld voor het slotbeeld duurt langer dan 1,2 s (CS-C14)
  fx: [{ t: 1.0, fx: 'naam', text: 'Floris Veltman, borrelcommissie', dur: 2.8 }],
  place: { at: [53.22348, 6.55808], facing: 20 },
  fit: { radii: [3, 6, 9] },
  light: 'gouden-uur',
  coverage: 'ots',
  cast: {
    floris: { key: 'floris', at: [4.4, 0.0], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk', 'nod'] },
    notulist: { key: 'student', at: [5.2, 1.4], face: 200, anim: 'idle', bg: true },
  },
  props: {
    tafel: { kind: 'koffietafel', at: [3.5, 0.0, 0], face: 180 },
    klembord: { kind: 'klembord', at: [3.5, 0.5, 0.78] },
    krat: { kind: 'krat', at: [4.8, -2.0, 0], face: 160 },
  },
  open: [{ actor: 'floris', face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:floris' }, { actor: 'tammo', face: 'actor:floris' }, { actor: 'notulist', face: 'actor:floris' }],
  beats: [
    { on: 1, actor: 'floris', anim: 'talk' },
    { on: 2, actor: 'tammo', anim: 'shrug' },
    { on: 3, actor: 'floris', anim: 'point' },
    { on: 5, actor: 'floris', anim: 'hips' },
    { on: 6, actor: 'tessa', anim: 'nod' },
    { on: 7, actor: 'tammo', anim: 'nod' },
    { on: 7, dt: 1.2, actor: 'tessa', face: 'actor:tammo' },
    { on: 8, actor: 'floris', anim: 'point' },
    { on: 9, actor: 'tammo', anim: 'shake' },
    { on: 10, actor: 'tessa', anim: 'shrug' },
  ],
  shots: [],
  wide: WIDE([-4.4, 4.4, 3.0], [-2.8, 3.4, 2.4], 'mid:floris,tessa@1.3'),
};

// Mevrouw Boelens, conciërge van de Oosterpoort: het prikbord, de stempel, de orde; het affiche van Us Mem Snacks hangt er al.
S['h3-concierge'] = {
  fx: [{ t: 1.0, fx: 'naam', text: 'Mevrouw Boelens, conciërge', dur: 2.8 }],
  place: { at: [53.21299, 6.57626], facing: 150 },
  fit: { radii: [3, 6, 9] },
  light: 'avond-buiten',
  coverage: 'ots',
  cast: {
    boelens: { key: 'boelens', at: [3.8, 0.4], face: 185, anim: 'idle', carry: 'stempel', gest: ['talk', 'point', 'hips', 'talk', 'shrug'] },
  },
  props: {
    bord: { kind: 'prikbord', at: [5.0, 0.0, 0], face: 180 },
    stempel: { kind: 'stempel', at: [3.8, 0.4, 1.1] },
    affiche1: { kind: 'briefje', at: [4.9, -0.9, 1.4], face: 180 },
    affiche2: { kind: 'briefje', at: [4.9, 0.9, 1.4], face: 180, hidden: true },
  },
  open: [{ actor: 'boelens', carry: 'stempel' }, { actor: 'boelens', face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:boelens' }, { actor: 'tammo', face: 'actor:boelens' }],
  beats: [
    { on: 1, actor: 'boelens', anim: 'hips' },
    { on: 3, actor: 'boelens', anim: 'point' },
    // ze stempelt het affiche zonder te kijken, het glanzende affiche van Us Mem Snacks hangt al
    { on: 4, actor: 'tammo', face: 'prop:affiche1' },
    { on: 4, dt: 0.2, actor: 'tammo', anim: 'point' },
    { on: 5, actor: 'boelens', anim: 'talk' },
    { on: 7, actor: 'boelens', anim: 'point' },
    { on: 7, dt: 2.0, prop: 'affiche2', show: true },
    { on: 8, actor: 'tessa', anim: 'nod' },
    { on: 9, actor: 'boelens', anim: 'hips' },
  ],
  shots: [],
  wide: WIDE([-4.4, -4.4, 3.0], [-2.8, -3.4, 2.4], 'mid:boelens,tessa@1.3'),
};

// Mevrouw Sikkema, de buurvrouw met het vergrootglas: een deken in het Noorderplantsoen, twee bakjes friet, een meting in centimeters.
S['h3-plantsoen'] = {
  closeGap: 1.25, // het beeld voor het slotbeeld duurt langer dan 1,2 s (CS-C14)
  fx: [{ t: 1.0, fx: 'naam', text: 'Mevrouw Sikkema, buurvrouw', dur: 2.8 }],
  place: { at: [53.22680, 6.55858], facing: 200 },
  fit: { radii: [3, 6, 9] },
  light: 'gouden-uur',
  coverage: 'ots',
  cast: {
    wiersma: { key: 'wiersma', at: [2.8, 3.2], face: 235, anim: 'idle', gest: ['talk', 'point', 'nod', 'talk'] },
  },
  props: {
    deken: { kind: 'deken', at: [0.0, 0.0, 0], face: 0 },
    bank: { kind: 'bank', at: [2.4, 3.9, 0], face: 200 },
  },
  open: [{ actor: 'tessa', face: 'actor:tammo' }, { actor: 'tammo', face: 'actor:tessa' }, { actor: 'wiersma', face: 'actor:tessa' }],
  beats: [
    { on: 0, actor: 'tessa', anim: 'talk' },
    { on: 1, actor: 'tammo', anim: 'nod' },
    { on: 2, actor: 'tessa', anim: 'shrug' },
    { on: 4, actor: 'tessa', face: 'actor:wiersma' },
    { on: 4, dt: 0.3, actor: 'tessa', anim: 'point' },
    { on: 5, actor: 'tammo', face: 'actor:wiersma' },
    { on: 6, actor: 'wiersma', anim: 'point' },
    { on: 7, actor: 'tammo', anim: 'shrug' },
    { on: 8, actor: 'wiersma', anim: 'talk' },
    { on: 9, actor: 'tessa', anim: 'laugh' },
    { on: 10, actor: 'wiersma', anim: 'nod' },
    { on: 11, actor: 'tammo', anim: 'hips' }, // blijft naar mevrouw Sikkema gekeerd: wegdraaien gaf 48% spreektijd van haar af (regie-audit)
    { on: 12, actor: 'tessa', anim: 'look' },
  ],
  shots: [],
  wide: WIDE([-4.6, -2.0, 2.6], [-3.2, -1.2, 2.1], 'mid:tessa,tammo@1.0'),
};

// Siebe Lubbers, de terreinknecht van de Euroborg (#1383, 16-12): het gras naast de parkeerplaats is "vrijgehouden voor de Commissie", met dezelfde stempel.
S['h3-euroborg'] = {
  closeGap: 1.25,
  fx: [{ t: 1.0, fx: 'naam', text: 'Siebe Lubbers, terreinknecht', dur: 2.8 }],
  place: { at: [53.20585, 6.58780], facing: 200 },
  fit: { radii: [3, 6, 9] },
  light: 'dag',
  coverage: 'ots',
  cast: {
    siebe: { key: 'siebe', at: [4.2, 0.4], face: 180, anim: 'idle', gest: ['talk', 'shrug', 'point', 'talk', 'nod'] },
  },
  props: {
    bord: { kind: 'standplaatsbord', at: [5.6, 2.8, 0], face: 180 },
    hek: { kind: 'hek', at: [6.4, -2.6, 0], face: 90 },
    krat: { kind: 'krat', at: [3.4, -1.9, 0], face: 160 },
    briefje: { kind: 'briefje', at: [5.5, 2.7, 1.0], hidden: true },
  },
  open: [{ actor: 'siebe', face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:siebe' }, { actor: 'tammo', face: 'actor:siebe' }],
  beats: [
    { on: 0, actor: 'siebe', anim: 'talk' },
    { on: 1, actor: 'tessa', anim: 'point' },
    { on: 2, actor: 'siebe', anim: 'point' },
    { on: 3, actor: 'tammo', anim: 'shrug' },
    { on: 4, actor: 'siebe', anim: 'shrug' },
    { on: 5, dt: 1.4, prop: 'briefje', show: true },
    { on: 5, actor: 'siebe', anim: 'talk' },
    { on: 6, actor: 'tessa', anim: 'hips' },
    { on: 7, actor: 'siebe', anim: 'nod' },
    { on: 8, actor: 'tammo', anim: 'point' },
    { on: 9, actor: 'siebe', anim: 'talk' },
  ],
  shots: [],
  // een hoog totaalbeeld halverwege (dekkingsregel C21 van de regielinter)
  free: [{ t: 'L5+0.9', shot: 'crane', from: [-5.8, 3.4, 6.0], to: [-4.2, 2.8, 5.4], look: 'mid:siebe,tessa@1.0', fov: 52 }],
  wide: WIDE([-4.2, 4.2, 3.0], [-2.6, 3.2, 2.4], 'mid:siebe,tessa@1.3'),
};

// Wobbe Reitsma, schipper van de Zwaluw aan de Oosterhaven (#1383, 16-12): de steiger is van de Commissie, met dezelfde stempel.
S['h3-oosterhaven'] = {
  closeGap: 1.25,
  fx: [{ t: 1.0, fx: 'naam', text: 'Wobbe Reitsma, schipper', dur: 2.8 }],
  place: { at: [53.2227, 6.5740], facing: 90 },
  fit: { radii: [3, 6, 9] },
  light: 'gouden-uur',
  coverage: 'ots',
  cast: {
    wobbe: { key: 'wobbe', at: [3.8, 0.6], face: 200, anim: 'idle', gest: ['talk', 'shrug', 'point', 'talk', 'nod'] },
  },
  props: {
    krat: { kind: 'krat', at: [4.6, 1.4, 0], face: 20 },
    bordje: { kind: 'bord', at: [5.4, -2.4, 0], face: 180 },
    stempel: { kind: 'briefje', at: [5.3, -2.3, 0.9], hidden: true },
  },
  open: [{ actor: 'wobbe', face: 'actor:tessa' }, { actor: 'tessa', face: 'actor:wobbe' }, { actor: 'tammo', face: 'actor:wobbe' }],
  beats: [
    { on: 0, actor: 'wobbe', anim: 'talk' },
    { on: 1, actor: 'tessa', anim: 'nod' },
    { on: 2, actor: 'wobbe', anim: 'shrug' },
    { on: 3, actor: 'tammo', anim: 'shrug' },
    { on: 4, actor: 'wobbe', anim: 'talk' },
    { on: 5, actor: 'tessa', anim: 'hips' },
    { on: 6, dt: 1.4, prop: 'stempel', show: true },
    { on: 7, actor: 'tammo', anim: 'point' },
    { on: 8, actor: 'wobbe', anim: 'nod' },
  ],
  shots: [],
  free: [{ t: 'L6+0.9', shot: 'crane', from: [-5.8, 3.6, 6.0], to: [-4.2, 2.8, 5.4], look: 'mid:wobbe,tessa@1.0', fov: 52 }],
  wide: WIDE([-4.2, 3.6, 3.0], [-2.6, 2.8, 2.4], 'mid:wobbe,tessa@1.3'),
};

// de ids van de scènes van dit bestand (scripts/regie_plekken_test.mjs en scripts/cutscenes_h1h3_test.mjs lezen ze)
export const H1H3_SCENES = ['h1-vismarkt', 'N1', 'N3', 'h2-scooters', 'h2-bon', 'N4', 'h3-omroeper', 'h3-bert', 'N10', 'h3-kiezelweek', 'N8', 'h3-koos', 'h3-fiets', 'h3-borrel', 'h3-concierge', 'h3-plantsoen', 'h3-euroborg', 'h3-oosterhaven'];
