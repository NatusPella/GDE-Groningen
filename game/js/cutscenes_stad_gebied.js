// De regie van de stadsstappen van gebied 2 (19-12, #1383): "het grootste dorp van het noorden", twee kan-stappen na de Euroborg-avond
// (h10s-straatkrant, h10s-beiaard; docs/verhaal/nieuw/09-script-stad-gebied.md). Zelfde formaat als cutscenes_westerkwartier.js (zie cutscenes_akte1.js
// voor een spec): mensen met een plek en richting, de props uit de tekst, een camera die de spreker van voren toont en een vaste scèneplek `place`.
// Maten zijn lokaal aan de plek: f vooruit (langs `facing`), s links (m). Getoetst door scripts/regie_westerkwartier_test.mjs (ook tegen de OSM-tegels
// met GDE_OSM_DIR). Nog niet in beeld bekeken. Samen spelen: een reisstap is per speler (#429); de scène is lokaal en speelt voor wie het doel bereikt,
// niets gaat over het net en niets staat in een save.
import { MORE_SPECS as S } from './cutscenes_akte1.js';

const WIDE = (from, to, look, extra = {}) => ({ from, to, look, fov: 48, until: 1, ...extra });
const CLOSE = (on, target, extra = {}) => ({ on, dt: 0, shot: 'close', target, dist: 1.2, side: 0.2, fov: 28, ...extra });
const FIT = { radii: [4, 7, 10] };
const kaartje = (text, at = 1.0, dur = 2.6) => ({ t: at, fx: 'naam', text, dur });
const DUO = { tammo: { at: [-0.3, 0.7], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } };
const GEST = ['talk', 'point', 'nod', 'hips', 'talk'];

// --- h10s-straatkrant: een klaptafel op de stoep in de Oosterparkwijk, Ria met haar schrift en twee koppen koffie ---
S['h10s-straatkrant'] = {
  noEnd: true,
  place: { at: [53.22603, 6.58421], facing: 198 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [kaartje('Ria Mollema, de Straatkrant', 0.8)],
  duo: DUO,
  cast: { ria: { key: 'ria', at: [2.6, 0.1], face: 180, anim: 'idle', gest: GEST, carry: 'schrift' } },
  props: {
    tafel: { kind: 'terrastafel', at: [3.8, 2.8, 0] },
    schrift: { kind: 'map', at: [2.6, 0.1, 1.0] },
    koffie: { kind: 'theekop', at: [3.6, 2.6, 0.75] },
    koffie2: { kind: 'theekop', at: [4.0, 3.0, 0.75] },
    krantjes: { kind: 'briefje', at: [3.8, 3.2, 0.75] },
  },
  open: [{ actor: 'ria', face: 'actor:tessa' }],
  beats: [
    { on: 'Moi. Jullie zijn van de wedstrijd', actor: 'ria', anim: 'wave' },
    { on: 'U bent Ria', actor: 'tessa', anim: 'talk' },
    { on: 'Ria Mollema. Hoofdredacteur', actor: 'ria', anim: 'hips' },
    { on: 'De hele straat, plus', actor: 'ria', anim: 'nod' },
    { on: 'Eerste vraag', actor: 'ria', anim: 'talk' },
    { on: 'We zijn vrienden', actor: 'tessa', anim: 'shrug' },
    { on: 'Vrienden. Ik schrijf het met potlood', actor: 'ria', anim: 'nod' },
    { on: 'Waarom met potlood', actor: 'tammo', anim: 'shrug' },
    { on: 'Een kat op het dak', actor: 'ria', anim: 'point' },
    { on: 'In deze straat wel', actor: 'ria', anim: 'talk' },
  ],
  shots: [CLOSE('Dertig jaar krant', 'ria', { dist: 1.3, side: -0.4, dt: 0.7 }), { on: 'U bent Ria', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,ria@1.0', fov: 50 }, { on: 'Een kat op het dak', dt: 0, shot: 'insert', target: 'ria@1.3', dist: 2.6, angle: 200, fov: 32 }],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,ria@1.3'),
};

// --- h10s-beiaard: de voet van de Martinitoren aan de Grote Markt, een emmertje aan een touw en Sieger met een half broodje ---
S['h10s-beiaard'] = {
  noEnd: true,
  place: { at: [53.21900, 6.56800], facing: 249 },
  coverage: 'ots',
  fit: FIT,
  light: 'dag',
  fx: [kaartje('Sieger Huizinga, beiaardier', 0.8)],
  duo: DUO,
  cast: { sieger: { key: 'sieger', at: [2.6, 0.1], face: 180, anim: 'idle', gest: GEST } },
  props: {
    emmer: { kind: 'melkbus', at: [3.4, 0.9, 0] },
    briefje: { kind: 'briefje', at: [3.4, 0.9, 0.6] },
    briefje2: { kind: 'briefje', at: [3.5, 1.0, 0.62] },
    bord: { kind: 'bord', at: [4.4, -2.2, 0], face: 180 },
  },
  open: [{ actor: 'sieger', face: 'actor:tessa' }],
  beats: [
    { on: 'Jullie staan onder mijn emmer', actor: 'sieger', anim: 'point' },
    { on: 'Bent u de beiaardier', actor: 'tessa', anim: 'talk' },
    { on: 'Sieger Huizinga. Ik speel', actor: 'sieger', anim: 'nod' },
    { on: 'Een verjaardag', actor: 'sieger', anim: 'talk' },
    { on: 'Jullie mogen er ook een', actor: 'sieger', anim: 'talk' },
    { on: 'Meestal voor wie er naast je staat', actor: 'sieger', anim: 'hips' },
    { on: 'Twee briefjes', actor: 'sieger', anim: 'nod' },
    { on: 'Wat heb jij opgeschreven', actor: 'tammo', face: 'actor:tessa' },
    { on: 'Kon minder', actor: 'tammo', anim: 'nod' },
  ],
  shots: [CLOSE('Meestal voor wie er naast je staat', 'sieger', { dist: 1.3, side: 0.4, dt: 0.7 }), { on: 'Bent u de beiaardier', dt: 0.5, shot: 'cut', at: [-5, -4.5, 5.6], look: 'mid:tammo,sieger@1.0', fov: 50 }, { on: 'Twee briefjes', dt: 0, shot: 'insert', target: 'sieger@1.3', dist: 2.6, angle: 200, fov: 32 }],
  wide: WIDE([-4.6, -3.2, 2.4], [-3.4, -2.4, 2.0], 'mid:tammo,sieger@1.3'),
};
