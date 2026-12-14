// De regie van de Westerkwartier-stappen (14-12, #1384): "groen, rustig, vol gekheid", drie kan-stappen na h7-toren (h7-rotonde, h7-pannenkoekenschip, h7-houtwal).
// Zelfde formaat als cutscenes_wadden.js (zie cutscenes_akte1.js voor een spec): mensen met een plek en richting, de props uit de tekst, een camera die de
// spreker van voren toont en een vaste scèneplek `place` ({ at: [lat, lon], facing }). Maten zijn lokaal aan de plek: f vooruit (langs `facing`), s links (m).
// De plekken (rotonde bij Leek, kade van het Leekstermeer, houtwal bij Niekerk) zijn als coördinaat gezet en NOG NIET tegen de OSM-tegels gecontroleerd
// (geen wereldbouw in deze ronde): scripts/regie_westerkwartier_test.mjs toetst alleen de data, de plekken tegen de tegels volgen bij de wereldchecks.
// Nog niet in beeld bekeken. Samen spelen: een reisstap is per speler (#429); deze scène is lokaal en speelt voor wie het doel bereikt, niets gaat over het net
// en niets staat in een save (de stap zelf, zijn id en zijn volgorde zijn nieuw en lopen mee in de migratie met mootAfter).
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.2, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
const kaartje = (text, at = 1.0, dur = 2.6) => ({ t: at, fx: 'naam', text, dur });
const DUO = { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } };
const GEST = ['talk', 'point', 'nod', 'hips', 'talk'];

// --- h7-rotonde: de rotonde bij Leek, Jikke met haar rolmaat en een tractor die er steeds opnieuw omheen rijdt ---
S['h7-rotonde'] = {
  noEnd: true,
  otsSplit: true,
  place: { at: [53.16, 6.38], facing: 90 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [kaartje('Jikke Mulderij, voorzitter heemkundekring', 0.8)],
  duo: DUO,
  cast: { jikke: { key: 'jikke', at: [2.7, 0.2], face: 180, anim: 'idle', gest: GEST, carry: 'klembord' } },
  props: {
    klembord: { kind: 'klembord', at: [2.7, 0.2, 1.0] },
    bord: { kind: 'bord', at: [4.2, 2.4, 0], face: 180 },
    trekker: { kind: 'trekker', at: [7.0, -3.0, 0], face: 90 },
  },
  open: [{ actor: 'jikke', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Jullie komen voor de rotonde', actor: 'jikke', anim: 'wave' },
    { on: 'Dries zei dat u hier', actor: 'tessa', anim: 'talk' },
    { on: 'Jikke Mulderij, heemkundekring', actor: 'jikke', anim: 'point' },
    { on: 'Leek zegt dat hij van Leek is', actor: 'jikke', anim: 'hips' },
    { on: 'Veertig jaar lang allebei', actor: 'jikke', anim: 'shrug' },
    { on: 'Waarom blijft die rijden', actor: 'tammo', face: 'prop:trekker' },
    { on: 'Die komt uit Leek', actor: 'jikke', face: 'prop:trekker' },
    { on: 'Zet er een derde naam bij', actor: 'tessa', anim: 'point' },
    { on: 'Een derde naam', actor: 'jikke', anim: 'nod' },
    { on: 'Dat zei de tractor ook', actor: 'tammo', anim: 'shrug' },
  ],
  shots: [CLOSE('Zet er een derde naam bij', 'tessa', { dist: 1.3, side: 0.4, dt: 0.7 }), { on: 'Dries zei dat u hier', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,jikke@1.0', fov: 50 }, { on: 'Die komt uit Leek', dt: 0, shot: 'insert', target: 'prop:trekker@1.2', dist: 5, angle: 70, fov: 34, offscreen: 'Jikke beschrijft de tractor die het beeld laat zien' }],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,jikke@1.3'),
};

// --- h7-pannenkoekenschip: de houten kade van het Leekstermeer, een schip dat vastligt en Hielke met zijn pan ---
S['h7-pannenkoekenschip'] = {
  noEnd: true,
  place: { at: [53.1765, 6.3355], facing: 0 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [kaartje('Hielke Wijbenga, schipper en bakker', 0.8)],
  duo: DUO,
  cast: { hielke: { key: 'hielke', at: [2.6, 0.1], face: 180, anim: 'idle', gest: GEST, carry: 'pan' } },
  props: {
    pan: { kind: 'pan', at: [2.6, 0.1, 1.0] },
    bord: { kind: 'bord', at: [4.0, 2.2, 0], face: 180 },
    paal: { kind: 'paaltje', at: [3.4, -1.8, 0] },
    dienblad: { kind: 'dienblad', at: [1.2, -0.6, 0.9] },
  },
  open: [{ actor: 'hielke', face: 'actor:tessa' }],
  beats: [
    { on: 'Welkom aan boord', actor: 'hielke', anim: 'wave' },
    { on: 'Beppe vertelde dat u hier', actor: 'tessa', anim: 'talk' },
    { on: 'Hielke Wijbenga. Schipper', actor: 'hielke', anim: 'point' },
    { on: 'Wanneer varen we', actor: 'tammo', face: 'prop:paal' },
    { on: 'Dit schip vaart niet', actor: 'hielke', anim: 'hips' },
    { on: 'Een schip dat blijft liggen', actor: 'hielke', anim: 'nod' },
    { on: 'Met stroop? Met spek', actor: 'hielke', anim: 'talk' },
    { on: 'Eén met niks', actor: 'tammo', anim: 'shrug' },
    { on: 'Niks bestaat niet', actor: 'hielke', anim: 'point' },
    { on: 'Dit vaart wel', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Niks bestaat niet', 'hielke', { dist: 1.3, side: 0.4, dt: 0.7 }), { on: 'Beppe vertelde dat u hier', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,hielke@1.0', fov: 50 }, { on: 'Een schip dat blijft liggen', dt: 0, shot: 'insert', target: 'prop:paal@0.6', dist: 6, angle: 70, fov: 34, offscreen: 'Hielke wijst op het touw dat het beeld laat zien' }],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,hielke@1.3'),
};

// --- h7-houtwal: het bankje langs de houtwal bij Niekerk, Hennie met zijn boekje en zijn thermosfles ---
S['h7-houtwal'] = {
  noEnd: true,
  place: { at: [53.1985, 6.279], facing: 180 },
  coverage: 'ots',
  fit: FIT,
  light: 'gouden-uur',
  fx: [kaartje('Hennie Zwiers, dorpsdichter', 0.8)],
  duo: DUO,
  cast: { hennie: { key: 'hennie', at: [2.4, 0.1], face: 180, anim: 'idle', gest: GEST } },
  props: {
    bank: { kind: 'bank', at: [4.6, 3.4, 0], face: 180 },
    thee: { kind: 'theekop', at: [2.2, 0.5, 0.5] },
  },
  open: [{ actor: 'hennie', face: 'actor:tessa' }],
  beats: [
    { on: 'Ga zitten', actor: 'hennie', anim: 'wave' },
    { on: 'Dries zegt dat u over iedereen', actor: 'tessa', anim: 'talk' },
    { on: 'Hennie Zwiers, dorpsdichter', actor: 'hennie', anim: 'point' },
    { on: 'Over een houtwal', actor: 'hennie', anim: 'nod' },
    { on: 'Dat lijkt me beperkt', actor: 'tessa', anim: 'shrug' },
    { on: 'Hoor je dat', actor: 'hennie', anim: 'point' },
    { on: 'Toch mooi', actor: 'tammo', anim: 'nod' },
    { on: 'Dat is de beste recensie', actor: 'hennie', anim: 'hips' },
  ],
  shots: [CLOSE('Hoor je dat', 'hennie', { dist: 1.3, side: 0.4, dt: 0.7 }), { on: 'Dries zegt dat u over iedereen', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,hennie@1.0', fov: 50 }, { on: 'Dat is de beste recensie', dt: 0, shot: 'insert', target: 'prop:thee@0.8', dist: 5, angle: 160, fov: 34, offscreen: 'Hennie wijst op de thee en de merel die het beeld laat zien' }],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,hennie@1.3'),
};
