// Cutscenes as data (#136), played by cutscenehost.js through cutscript.js.
// Only staging lives here: the spoken lines come from the story (script.json)
// and are referenced by number (L0 = first line, 'L5+0.4' = 0.4 s after it
// starts). Coordinates are local to the player: f forward, s left, h up (m).

import { applyShotFix } from './cineshots.js';

const BUURVROUW = { shirt: 0x7a3f8f, skin: 0xc9a27a, variant: 'female', hairStyle: 'curly', seed: 198 };
const FIETSER_A = { shirt: 0xe07b1f, skin: 0xd9b48f, variant: 'male', seed: 137 };
const FIETSER_B = { shirt: 0x2e7d4f, skin: 0xc9a27a, variant: 'female', seed: 164 };

// M00, the opening of the new story (C00.1-C00.3, regie in script.json), in three acts that story.js
// plays one after the other (openingActs): 1. the trailer parody in the street (cyclists, a gull, a
// postman) that cranes up towards the attic window; 2. the kitchen of the Oosterparkwijk at dawn
// (the set of introkitchen3d.js): Rikus on the radio, Tessa over the loan papers, Tammo with the coffee,
// the plan said out loud, the phone that buzzes; 3. moving day: the
// Escapade with its mattress, "Rijden, niet praten", and the car limps off down the street.
// Line numbers are local to the act (L0 = first line of the act).
const POSTBODE = { shirt: 0xd9742a, skin: 0xd9b48f, variant: 'male', seed: 211 };

const STREET_LIFE = {
  actors: {
    fietser: { look: FIETSER_A, at: [-30, -4.2], face: 0, anim: 'idle', road: 'fiets1' },
    fietsster: { look: FIETSER_B, at: [-34, -3.4], face: 0, anim: 'idle', road: 'fiets2' },
    buurvrouw: { look: BUURVROUW, at: [-14, -6], face: 20, anim: 'phone' },
  },
  props: {
    // #863: de fietsers volgen de echte weg/fietspad (roadPathDef) en verdwijnen na hun korte rit.
    fiets1: { kind: 'fiets', at: [-30, -4.2, 0], face: 0, road: 'cycle' },
    fiets2: { kind: 'fiets', at: [-34, -3.4, 0], face: 0, road: 'cycle' },
  },
  cues: [
    { t: 0, prop: 'fiets1', path: [[-30, -4.2], [900, -4.2]], speed: 5 },
    { t: 0, prop: 'fiets2', path: [[-34, -3.4], [900, -3.4]], speed: 5 },
    { t: 0, actor: 'fietser', walk: [[900, -4.2]], speed: 5, ride: true },
    { t: 0, actor: 'fietsster', walk: [[900, -3.4]], speed: 5, ride: true },
    { t: 0, actor: 'buurvrouw', walk: [[-3, -6], [6, -5.2], [40, -5.2]], speed: 1.2 },
  ],
};

// act 1: the trailer in the street (C00.1: three lines of Rikus on the radio)
const ACT_TRAILER = {
  id: 'story-opening-trailer',
  actors: {
    ...STREET_LIFE.actors,
    postbode: { look: POSTBODE, at: [-8, 7], face: 10, anim: 'idle' },
  },
  props: {
    ...STREET_LIFE.props,
    // #862: de Escapade staat op de weg, niet op de verhoogde stoep; de matras ligt op het dak.
    escapade: { kind: 'auto', at: [8, 4.5], face: 80, road: true },
    matras: { kind: 'matras', at: [8, 4.5, 1.45], face: 80, follows: 'escapade' },
    tas: { kind: 'tas', at: [-8, 7, 1] },
    duif: { kind: 'duif', at: [-20, 8, 8], face: 0 },
  },
  cues: [
    ...STREET_LIFE.cues,
    { t: 0.5, prop: 'duif', path: [[-20, 8, 8], [-4, 3, 5.5], [6, -2, 3.2], [30, -9, 14]], speed: 6 },
    // the postman walks the street with his bag, waves at the neighbour and goes on
    { t: 0, actor: 'postbode', carry: 'tas' },
    { t: 0.2, actor: 'postbode', walk: [[-2, 7.2], [3, 7.6]], speed: 1.3 },
    { t: 'L1', actor: 'postbode', face: 'actor:buurvrouw' },
    { t: 'L1+0.3', actor: 'postbode', anim: 'wave' },
    // pose-clips (poseclips.js): the neighbour walks with the phone at her ear, the postman waves properly
    { t: 0.5, actor: 'buurvrouw', anim: 'telefoneren', dur: 12 },
    { t: 'L1+0.3', actor: 'postbode', anim: 'zwaaien', dur: 2.2 },
    { t: 'L2', actor: 'postbode', walk: [[14, 7.8]], speed: 1.4 },
  ],
  fx: [
    { t: 1.2, fx: 'sfx', kind: 'bell' },
    { t: 'L1+0.2', fx: 'sfx', kind: 'caw' },
    // #741: de regie van C00.1 vraagt de naamkaarten bij het stilstaande trailerbeeld (Tessa, dan Tammo);
    // de kaarten hingen aan de keuken (C00.2) in plaats van aan de openingsact.
    { t: 0.8, fx: 'naam', text: 'Tessa', dur: 2.6 },
    { t: 'L2-3.0', fx: 'naam', text: 'Tammo', dur: 2.6 },
    // #738: de titelkaart uit de regie van C00.1, na de trailerbeelden.
    { t: 'L2+2.2', fx: 'naam', text: 'GDE, GRONINGEN, Zomer vol misdaad', dur: 3.4 },
  ],
  shots: [
    // a crane over the street, a low cut onto the bikes, the gull, the postman, then up over the street (the look stays
    // on the street: no facade is where the set stands when it moves off a tower, #321)
    { t: 0, shot: 'orbit', target: 'mid:postbode,escapade', radius: 17, start: 200, sweep: 55, h0: 10, h1: 4, fov: 42, look: 'escapade' },
    { t: 'L0+1.8', shot: 'dolly', from: [-7, -7.5, 0.5], to: [6, -7, 0.85], look: 'fiets1@0.9', fov: 32 },
    { t: 'L1', shot: 'cut', at: [6, 3, 7], look: 'duif', fov: 38, shake: 0.03 },
    { t: 'L1+2.2', shot: 'dolly', from: [-1, 3.6, 1.2], to: [3.5, 4.4, 1.55], look: 'postbode@1.3', fov: 36 },
    { t: 'L2', shot: 'dolly', from: [-3, -6.4, 1.2], to: [0, -7.2, 1.9], look: 'escapade@1.1', fov: 38 },
    { t: 'L2+1.0', shot: 'dolly', from: [-3, -7.2, 1.6], to: [-3, -7.2, 18], look: [8, 4.5, 4], fov: 46 },
  ],
};

// act 2: the kitchen (C00.2: two lines of Rikus, then Tessa and Tammo; line 10 states the goal)
const ACT_KEUKEN = {
  id: 'story-opening-keuken',
  set: 'keuken',
  actors: {
    tessa: { look: 'anita', at: [-0.82, 0], face: 0, anim: 'look', sit: 0.46, speaker: ['Anita', 'Tessa'], gaze: [-0.3, 0.06, 0.8] },
    tammo: { look: 'tammo', at: [1.3, 2.1], face: -90, anim: 'idle', speaker: 'Tammo', gaze: 'speaker' },
  },
  // no cat on the set (#434): the line about a cat ("Een kat is ook sympathiek. Die krijgt ook geen
  // lening.") is a comparison, and a live animal walking, sitting and being talked to was the gag.
  // Constitution 6: nothing suggestive or about an animal as a joke. The line itself stays (voiced).
  fx: [
    { t: 0, fx: 'pulse', dur: 12 },
    { t: 'L2-3.6', fx: 'sfx', kind: 'door_open' },
    { t: 'L2-3.6', fx: 'door', open: 1, dur: 0.9 },
    { t: 'L2-3.6', fx: 'cups', actor: 'tammo', on: true },
    { t: 'L2-0.2', fx: 'cups', actor: 'tammo', on: false },
    { t: 'L2-0.2', fx: 'tablecups', on: true },
    { t: 'L20+1.0', fx: 'buzz', dur: 3.2 },
    { t: 'L21+1.9', fx: 'sfx', kind: 'door_open' },
  ],
  cues: [
    // Tessa studies her papers; the radio murmurs
    { t: 'L1+1', actor: 'tessa', anim: 'lean' },
    // Tammo comes in from the hall with two coffees and sits down
    { t: 'L2-3.2', actor: 'tammo', walk: [[1.3, 1.3], [1.0, 0.5], [0.82, 0.02]], speed: 1.3 },
    { t: 'L2-0.4', actor: 'tammo', face: 180 },
    { t: 'L2+0.9', actor: 'tammo', sit: true },
    { t: 'L2-1.2', actor: 'tessa', gaze: 'actor:tammo' },
    { t: 'L2+0.1', actor: 'tessa', anim: 'idle' },
    { t: 'L3', actor: 'tessa', anim: 'shrug' },
    { t: 'L3', actor: 'tammo', anim: 'shrug' },
    { t: 'L3', actor: 'tessa', anim: 'shrug' },
    { t: 'L3+2.4', actor: 'tessa', anim: 'shake' },
    { t: 'L4', actor: 'tessa', anim: 'lean' },
    { t: 'L5', actor: 'tammo', anim: 'nod' },
    { t: 'L6', actor: 'tessa', anim: 'look' },
    { t: 'L7', actor: 'tammo', anim: 'lean' },
    { t: 'L7', actor: 'tessa', anim: 'idle' },
    { t: 'L7+2.0', actor: 'tessa', gaze: [-2.2, 0, 1.6] },
    { t: 'L7+2.0', actor: 'tessa', anim: 'look' },
    { t: 'L8', actor: 'tessa', gaze: 'actor:tammo' },
    { t: 'L8', actor: 'tessa', anim: 'lean' },
    { t: 'L9', actor: 'tammo', anim: 'nod' },
    // the goal said out loud
    { t: 'L10', actor: 'tessa', anim: 'point' },
    { t: 'L10+3', actor: 'tessa', anim: 'talk' },
    { t: 'L10', actor: 'tammo', anim: 'look' },
    { t: 'L10', actor: 'tessa', anim: 'laugh' },
    { t: 'L14', actor: 'tammo', anim: 'shrug' },
    { t: 'L15', actor: 'tessa', anim: 'point' },
    { t: 'L16', actor: 'tammo', anim: 'shake' },
    { t: 'L18', actor: 'tessa', anim: 'lean' },
    { t: 'L19', actor: 'tammo', anim: 'nod' },
    // de nieuwe regels (kern 21-11): de tekening, de twijfel, de zorg om elkaar kwijt te raken, de plaat voor Tammo
    { t: 'L11', actor: 'tammo', anim: 'look' },
    { t: 'L12', actor: 'tessa', anim: 'shrug' },
    { t: 'L13', actor: 'tammo', anim: 'nod' },
    { t: 'L17', actor: 'tessa', anim: 'shrug' },
    // the phone buzzes: a glance, then "Kom. Werk." and out through the door
    { t: 'L20+1.3', actor: 'tessa', anim: 'phone' },
    { t: 'L20+1.6', actor: 'tessa', anim: 'idle' },
    { t: 'L21+0.2', actor: 'tessa', sit: false },
    { t: 'L21+0.3', actor: 'tessa', walk: [[-0.9, 0.9], [0.9, 1.3], [1.3, 2.3]], speed: 1.8 },
    { t: 'L21+1.2', actor: 'tammo', sit: false },
    { t: 'L21+1.3', actor: 'tammo', walk: [[1.0, 0.9], [1.3, 1.5], [0.85, 2.3], [0.85, 2.9]], speed: 1.7 },
    // pose-clips (poseclips.js): what each of them does with hands and head while the other talks (the scene's content is unchanged)
    { t: 'L1+0.6', actor: 'tessa', anim: 'nadenken', dur: 2.6 },
    { t: 'L3+0.4', actor: 'tessa', anim: 'schouderophalen', dur: 1.8 },
    { t: 'L4+0.6', actor: 'tessa', anim: 'wijzen', dur: 1.8, mirror: true },
    { t: 'L5+0.2', actor: 'tammo', anim: 'duimen', dur: 1.6 },
    { t: 'L6+0.3', actor: 'tessa', anim: 'zuchten', dur: 2.0 },
    { t: 'L7+0.5', actor: 'tammo', anim: 'verontwaardigd', dur: 2.4 },
    { t: 'L8+0.4', actor: 'tessa', anim: 'wijzen', dur: 1.8 },
    { t: 'L9+0.3', actor: 'tammo', anim: 'nadenken', dur: 2.0 },
    { t: 'L14+0.2', actor: 'tammo', anim: 'rondkijken', dur: 3.0 },
    { t: 'L16+0.2', actor: 'tammo', anim: 'verontwaardigd', dur: 2.2 },
    { t: 'L18+0.4', actor: 'tessa', anim: 'zuchten', dur: 2.0 },
    { t: 'L19+0.2', actor: 'tammo', anim: 'aarzelen', dur: 2.6 },
    { t: 'L20+0.3', actor: 'tessa', anim: 'geven', dur: 1.8 },
  ],
  shots: [
    { t: 0, shot: 'dolly', from: [1.9, 1.2, 1.7], to: [1.0, 0.9, 1.5], look: [-2.1, 0.1, 1.5], fov: 50 },
    { t: 'L0+2.0', shot: 'dolly', from: [-1.4, -0.6, 1.25], to: [-1.65, 0.1, 1.2], look: [-2.06, 0.62, 1.15], fov: 30 },
    { t: 'L0+4.0', shot: 'dolly', from: [0.2, -0.9, 1.6], to: [-0.1, -0.7, 1.45], look: [-0.5, 0, 0.85], fov: 36 },
    { t: 'L1', shot: 'cut', at: [-1.5, -0.7, 1.3], look: [-2.05, 0.62, 1.08], fov: 36 },
    { t: 'L2-3.8', shot: 'dolly', from: [-0.8, -1.2, 1.7], to: [-0.2, -1, 1.6], look: [1.3, 1.7, 1.2], fov: 44 },
    // 23-11 (video-QA 0:18): op 'Moi. De bank?' keek de camera laag en dichtbij naar zijn borst (tammo@1.3): hoofd uit beeld. Nu op ooghoogte, iets verder weg
    { t: 'L2-1.6', shot: 'dolly', from: [-0.8, -1.0, 1.62], to: [-0.45, -0.7, 1.58], look: 'tammo@1.62', fov: 40 },
    { t: 'L2+0.9', shot: 'cut', at: [-0.3, -1.1, 1.5], look: 'mid:tammo,tessa@1.2', fov: 38 },
    { t: 'L3', shot: 'cut', at: [0.3, 0.5, 1.4], look: 'tessa@1.15', fov: 28 },
    { t: 'L3+2.4', shot: 'cut', at: [0.2, 0.65, 1.4], look: 'tessa@1.2', fov: 34 },
    { t: 'L4', shot: 'dolly', from: [0.28, 0.93, 1.6], to: [0.03, 0.77, 1.5], look: 'tessa@1.2', fov: 36 },
    { t: 'L5', shot: 'cut', at: [-0.4, 0.7, 1.4], look: 'tammo@1.2', fov: 28 },
    { t: 'L6', shot: 'cut', at: [0.58, 0.83, 1.45], look: 'tessa@1.15', fov: 26 },
    { t: 'L7', shot: 'dolly', from: [-0.5, 0.75, 1.35], to: [-0.1, 0.3, 1.3], look: 'tammo@1.2', fov: 30 },
    { t: 'L8', shot: 'orbit', target: 'mid:tammo,tessa@1.0', radius: 1.7, start: 90, sweep: -50, h0: 1.5, h1: 1.6, fov: 44 },
    { t: 'L9', shot: 'cut', at: [-0.4, 0.75, 1.4], look: 'tammo@1.2', fov: 30 },
    { t: 'L10', shot: 'dolly', from: [0.33, 0.88, 1.4], to: [0.08, 0.82, 1.25], look: 'tessa@1.0', fov: 34 },
    { t: 'L10+1.4', shot: 'dolly', from: [-0.5, 0.75, 1.3], to: [-0.3, 0.75, 1.28], look: 'tammo@1.2', fov: 24, offscreen: 'reaction: Tessa is te horen, Tammo is te zien' },
    // #1146 (19-12): de drie gestapelde sjablonen op Tessa (cut, dolly, dolly op dezelfde plek: twee jump cuts en een shot van 1,1 s) zijn één
    // langzame duw naar haar toe terwijl ze het doel uitspreekt
    { t: 'L10+2.8', shot: 'dolly', from: [0.58, 0.76, 1.37], to: [0.3, 0.75, 1.3], look: 'tessa@1.15', fov: 24 },
    { t: 'L11', shot: 'cut', at: [-0.4, 0.75, 1.35], look: 'tammo@1.2', fov: 30 },
    { t: 'L12', shot: 'dolly', from: [0.48, 0.78, 1.38], to: [0.28, 0.78, 1.3], look: 'tessa@1.15', fov: 26 },
    { t: 'L13', shot: 'cut', at: [-0.4, 0.7, 1.4], look: 'tammo@1.2', fov: 28 },
    { t: 'L14', shot: 'cut', at: [-0.04, 1.47, 1.4], look: 'mid:tammo,tessa@1.1', fov: 46 },
    { t: 'L15', shot: 'dolly', from: [0.58, 0.78, 1.4], to: [0.33, 0.78, 1.32], look: 'tessa@1.15', fov: 26 },
    { t: 'L16', shot: 'cut', at: [-0.4, 0.75, 1.35], look: 'tammo@1.2', fov: 30 },
    { t: 'L17', shot: 'cut', at: [0.48, 0.83, 1.4], look: 'tessa@1.15', fov: 30 },
    { t: 'L18', shot: 'cut', at: [0.5, 0.75, 1.4], look: 'tessa@1.15', fov: 26 },
    { t: 'L19', shot: 'dolly', from: [-0.5, 0.75, 1.3], to: [-0.2, 0.45, 1.27], look: 'tammo@1.2', fov: 22 },
    { t: 'L20', shot: 'dolly', from: [0.48, 0.78, 1.4], to: [0.18, 0.77, 1.3], look: 'tessa@1.15', fov: 24 },
    { t: 'L21', shot: 'cut', at: [1.37, 1.25, 1.7], look: 'mid:tammo,tessa@1.0', fov: 52 },
    { t: 'L21+1.3', shot: 'follow', target: 'tessa', dist: 1.5, side: 0.7, h: 1.6, fov: 44 },
    { t: 'L21+2.6', shot: 'dolly', from: [-1.0, -0.8, 1.4], to: [-1.0, -0.8, 1.6], look: [1.3, 1.7, 1.2], fov: 42 },
  ],
};

// act 3: moving day (C00.3: five lines); the first goal is plain: money for the entry, a job
const ACT_VERHUISDAG = {
  id: 'story-opening-verhuisdag',
  actors: {
    tammo: { look: 'tammo', at: [-4, -5.5], face: 20, anim: 'carry', speaker: 'Tammo', gaze: 'speaker' },
    tessa: { look: 'anita', at: [6.2, 1.9], face: -30, anim: 'idle', speaker: ['Anita', 'Tessa'], gaze: 'speaker' },
    buurvrouw: STREET_LIFE.actors.buurvrouw,
    fietser: { look: FIETSER_A, at: [-60, -4.2], face: 0, anim: 'ride', road: 'fiets1' },
  },
  props: {
    // #862: ook de Escapade in C00.3 hoort met zijn wielen op de weg te staan; de matras volgt hem.
    escapade: { kind: 'auto', at: [8, 4.5], face: 80, road: true },
    matras: { kind: 'matras', at: [8, 4.5, 1.45], face: 80, follows: 'escapade' },
    koffer: { kind: 'koffer', at: [-4, -5.5, 0] },
    plan: { kind: 'klembord', at: [6.2, 1.9, 1] },
    fiets1: { kind: 'fiets', at: [-60, -4.2, 0], face: 0, road: 'cycle' },
  },
  fx: [
    { t: 'L2+3.0', fx: 'sfx', kind: 'bell' },
    { t: 'L5+1.0', fx: 'sfx', kind: 'horn' },
  ],
  cues: [
    { t: 0, prop: 'fiets1', path: [[-60, -4.2], [900, -4.2]], speed: 5 },
    { t: 0, actor: 'fietser', walk: [[900, -4.2]], speed: 5, ride: true },
    { t: 0, actor: 'buurvrouw', walk: [[-3, -6], [6, -5.2], [40, -5.2]], speed: 1.2 },
    { t: 0, prop: 'escapade', bob: 0.008 },
    { t: 0, actor: 'tessa', carry: 'plan' },
    { t: 0, actor: 'tammo', carry: 'koffer' },
    // Tammo drags the suitcase up the street, stops by the car with empty pockets
    { t: 0, actor: 'tammo', walk: [[1.5, -3.5], [5.3, -1.0]], speed: 1.8 },
    { t: 'L0+2.6', actor: 'tammo', face: 'actor:tessa' },
    { t: 'L0+2.8', actor: 'tammo', anim: 'hips' },
    { t: 'L1', actor: 'tessa', face: 'actor:tammo' },
    { t: 'L1', actor: 'tessa', anim: 'shake' },
    { t: 'L1+1.3', actor: 'tessa', anim: 'talk' },
    { t: 'L2', actor: 'tessa', anim: 'point' },
    { t: 'L2+4', actor: 'tessa', anim: 'talk' },
    { t: 'L3', actor: 'tammo', anim: 'shrug' },
    { t: 'L3+0.9', actor: 'tammo', drop: 'koffer' },
    { t: 'L4', actor: 'tessa', anim: 'hips' },
    { t: 'L4+0.7', actor: 'tessa', anim: 'point' },
    { t: 'L4+0.8', actor: 'tammo', anim: 'nod' },
    // pose-clips (poseclips.js)
    { t: 'L1+0.3', actor: 'tessa', anim: 'verontwaardigd', dur: 2.2 },
    { t: 'L2+0.3', actor: 'tessa', anim: 'wijzen', dur: 2.0 },
    { t: 'L3+1.2', actor: 'tammo', anim: 'zuchten', dur: 2.0 },
    { t: 'L4+0.9', actor: 'tammo', anim: 'opgelucht', dur: 2.0 },
    // gezichten (#1311): Tessa boos als het plan misgaat, Tammo bedrukt bij het zuchten en blij bij de opluchting; verder het vriendelijke basisgezicht
    { t: 'L1+0.2', actor: 'tessa', mood: 'boos' },
    { t: 'L2+4', actor: 'tessa', mood: 'neutraal' },
    { t: 'L3+0.9', actor: 'tammo', mood: 'verdrietig' },
    { t: 'L4+0.9', actor: 'tammo', mood: 'blij' },
    { t: 'L5', actor: 'tessa', mood: 'blij' },
    // "Rijden, niet praten": in, and the Escapade limps off on its flat tyre
    // niemand verdwijnt terwijl hij praat: Tessa zegt "Rijden, niet praten" (L5, 3,9 s) en stapt pas in na haar regel
    // ze lopen eerst naar de portieren van de Escapade (#1533): geen teleport in de auto
    // Tammo walks round the back of the Escapade to the driver's door and Tessa stays on her own side next to the body: the
    // straight line to [8.9, 3.4] cut right through the car (CS-V06, in-voertuig); Tessa does not follow him with her head, or she
    // would speak with the back of her head to the camera (CS-C13)
    { t: 'L5', actor: 'tessa', gaze: null },
    { t: 'L5+0.3', actor: 'tammo', walk: [[8.79, 1.21], [9.22, 3.37]], speed: 1.9 },
    { t: 'L5+1.9', actor: 'tessa', walk: [[6.41, 3.56]], speed: 1.4 },
    { t: 'L5+3.3', prop: 'escapade', bob: 0.05 },
    { t: 'L5+3.6', actor: 'tessa', hide: true },
    { t: 'L5+3.7', actor: 'tammo', hide: true },
    { t: 'L5+4.1', prop: 'escapade', path: [[8, 4.5, 0], [9.2, 10, 0], [13, 26, 0], [22, 62, 0]], speed: 4.5 },
    // #860: the mattress lies on the roof and has to ride along with the car; without a cue it stayed floating
    { t: 'L5+4.1', prop: 'matras', path: [[8, 4.5, 1.45], [9.2, 10, 1.45], [13, 26, 1.45], [22, 62, 1.45]], speed: 4.5 },
  ],
  shots: [
    // who and where: the street, the Escapade with the mattress on the roof
    { t: 0, shot: 'dolly', from: [-6, -9, 7], to: [-1, -6.5, 2.4], look: 'escapade@1.2', fov: 44, offscreen: 'voice-over: Tammo praat vanuit de lift terwijl het kraanshot de straat toont' },
    // CS-C13: Tammo komt met de koffer op de camera af en praat van voren (de follow-camera liep achter hem en zag zijn achterhoofd)
    { t: 'L0+0.4', shot: 'dolly', from: [4.0, -2.6, 1.6], to: [5.0, -1.6, 1.6], look: 'tammo@1.3', fov: 40 },
    { t: 'L1', shot: 'cut', at: [3.4, -3.8, 1.5], look: 'mid:tammo,tessa@1.3', fov: 42 },
    // CS-C12: Tessa van rechtsvoor, zodat de Escapade niet als muur achter haar staat (van [4.5, -0.2] vulde hij 75% van het kader)
    { t: 'L2', shot: 'dolly', from: [7.2, -0.9, 1.6], to: [6.9, -0.4, 1.4], look: 'tessa@1.2', fov: 30 },
    // releasecheck 28-11: Tessa's regel is langer geworden (11,8 s); een stilstaand shot mag niet langer dan de grens, dus een trage dolly
    { t: 'L2+3.5', shot: 'dolly', from: [7.6, 0.2, 1.5], to: [7.5, 0.5, 1.45], look: 'tessa@1.3', fov: 36 },
    // CS-C13: van voren, aan dezelfde kant van de as (op [7.2, -2.8] stond Tammo er 116 graden van af gedraaid)
    { t: 'L3', shot: 'cut', at: [7.4, -0.2, 1.5], look: 'tammo@1.2', fov: 26 },
    { t: 'L4', shot: 'cut', at: [3.9, 3.6, 1.5], look: 'tessa@1.2', fov: 28 },
    // tijdens L5 blijft de camera bij Tessa (L4: dezelfde plek); pas na haar regel de Escapade die wegrijdt
    { t: 'L5', shot: 'cut', at: [3.9, 3.6, 1.5], look: 'tessa@1.2', fov: 30 },
    { t: 'L5+3.5', shot: 'dolly', from: [-1, 6.5, 3.0], to: [2, 5.5, 2.6], look: 'escapade@1.0', fov: 40 },
  ],
};

export const OPENING_ACTS = [ACT_TRAILER, ACT_KEUKEN, ACT_VERHUISDAG];
// the story line each act starts at (C00.1: 0-2, C00.2: 3-24, C00.3: 25-30) and the silence around it
const ACT_SPLIT = [0, 3, 25, Infinity];
const ACT_LEAD = [1.2, 1.0, 1.0];
const ACT_TAIL = [2.6, 4.2, 5.6];

// #662: het eerste speelbare moment moet onder de drie minuten blijven. De
// keukenscene (C00.2) was 111 s; de regels die alleen de grap dragen en niet het
// doel (huur, frietwagen, Snackprijs, Paddepoel, samen) vallen weg. De catalogus
// (cutpreview.js) en story.js gebruiken dezelfde functie, dus de gemeten en de
// gespeelde duur blijven gelijk.
// #987: de vijf geschrapte regels staan niet meer in het script (de opening is zelf ingekort en legt eerst
// uit wat ze noemt); de lijst blijft voor een volgende inkorting.
const OPENING_CUT = [];
const openingLineCut = (l) => OPENING_CUT.some((t) => (l.text || '').startsWith(t));

// The opening lines (story.js timing) cut into the acts, each rebased to start at its own zero.
// #662 schrapt regels uit C00.2. De cues/shots verwijzen met L-nummers naar de
// lokale regelindex; daarom blijven de geschrapte regels als lege placeholders
// staan (duur 0), zodat L15 nog steeds dezelfde gebeurtenis aanwijst.
export function openingActs(lines) {
  return OPENING_ACTS.map((def, i) => {
    const all = lines.slice(ACT_SPLIT[i], ACT_SPLIT[i + 1]);
    const kept = all.filter((l) => !openingLineCut(l));
    if (!kept.length) return null;
    let at = kept[0].at;
    let firstKept = null;
    const sparse = all.map((l) => {
      if (openingLineCut(l)) {
        const p = { ...l, text: '', dur: 0, at, silent: true, speaker: null };
        at += 0.001; // houd de plaatsen strikt oplopend
        return p;
      }
      if (firstKept == null) firstKept = l;
      const q = { ...l, at };
      at += l.dur + 0.12;
      return q;
    });
    const shift = ACT_LEAD[i] - sparse[all.indexOf(firstKept)].at;
    for (const l of sparse) l.at += shift;
    const rebased = sparse.filter((l) => l.text !== '');
    const last = rebased[rebased.length - 1];
    // Cues en shots zijn geschreven op de bewaarde regels (L17 = de laatste
    // regel), niet op de oorspronkelijke C00.2-index. Zet ze terug naar de
    // plaats in de placeholders, zodat elke cut bij dezelfde acteur blijft.
    const origOfKept = [];
    all.forEach((l, n) => { if (!openingLineCut(l)) origOfKept.push(n); });
    const cueMap = (value) => {
      if (typeof value === 'string') return value.replace(/\bL(\d+)\b/g, (m, n) => `L${origOfKept[+n] ?? +n}`);
      if (Array.isArray(value)) return value.map(cueMap);
      if (value && typeof value === 'object') { const out = {}; for (const [k, v] of Object.entries(value)) out[k] = cueMap(v); return out; }
      return value;
    };
    // Door de geschrapte regels kan een shot op een latere L-index vóór de
    // volgende komen; houd de shots strikt oplopend (latere shot vervalt).
    const resolveT = (t) => {
      if (typeof t === 'number') return t;
      const m = /^L(\d+)(?:([+-])([\d.]+))?$/.exec(t);
      if (!m || !sparse[+m[1]]) return null;
      return sparse[+m[1]].at + (m[2] ? (m[2] === '-' ? -1 : 1) * +m[3] : 0);
    };
    let prevT = -Infinity;
    const shots = cueMap(def.shots || []).filter((s) => {
      const t = resolveT(s.t);
      if (t == null || t <= prevT) return false;
      prevT = t; return true;
    });
    const scene = { ...def, shots, cues: cueMap(def.cues || []) };
    return { def: scene, lines: sparse, duration: last.at + last.dur + ACT_TAIL[i] };
  }).filter(Boolean);
}

// End card of a part ("Wordt vervolgd…", story.js playEndCard): Tammo and Tessa
// watch a van drive off with the sun low, the gull on the lamp post.
export const END_CARD = {
  id: 'story-card',
  actors: {
    tammo: { look: 'tammo', at: [1.2, 0.9], face: 0, anim: 'look', gaze: 'camera' },
    tessa: { look: 'anita', at: [1.2, -0.7], face: 0, anim: 'hips' },
  },
  props: {
    bus: { kind: 'bestelbus', at: [8, -2.2, 0], face: 0, road: true },
    duif: { kind: 'duif', at: [6, 6, 7], face: 200 },
  },
  cues: [
    { t: 0.4, prop: 'bus', path: [[8, -2.2], [60, -2.2]], speed: 4.5 },
    { t: 1.5, prop: 'duif', path: [[6, 6, 7], [28, 11, 12]], speed: 5 },
    { t: 1.6, actor: 'tammo', anim: 'wave' },
    { t: 3.4, actor: 'tessa', anim: 'shrug' },
    { t: 4.6, actor: 'tammo', anim: 'nod' },
  ],
  shots: [
    { t: 0, shot: 'dolly', from: [-5, 3.4, 1.2], to: [-3, 2.4, 1.5], look: 'mid:tammo,tessa@1.4', fov: 40 },
    { t: 2.4, shot: 'orbit', target: 'mid:tammo,tessa', radius: 6, start: 150, sweep: -60, h0: 1.5, h1: 2.6, look: 'mid:tammo,tessa@1.4', fov: 36 },
  ],
};



// --- evenings at home (the flat) ---------------------------------------------
// story.js story-wait and storyeikea.js story-eikea used to be two people
// standing in the flat while subtitles ran. The number of lines differs per
// step, so the staging is generated from the lines: every line gets a gesture
// for its speaker and a reaction for the other, now and then someone crosses the
// room, and the camera changes shot with every line.

const FLAT_VARIANTS = {
  // assembling the furniture: boxes, a manual, a shelf going up
  eikea: {
    props: { doos1: { kind: 'doos', at: [2.4, -2.2, 0] }, doos2: { kind: 'doos', at: [2.9, -1.6, 0] }, handleiding: { kind: 'map', at: [0.6, -1.9, 0], face: 200 }, matras: { kind: 'matras', at: [-1.8, 2.2, 0.25], face: 90, hidden: true } },
    open: [{ actor: 'tessa', carry: 'handleiding' }, { actor: 'tammo', carry: 'doos1' }],
    spots: { tammo: [[1.4, 1.2], [2.6, -0.4], [0.4, 2.0]], tessa: [[1.0, -1.1], [0.2, -2.2], [1.6, 0.2]] },
    gestures: { tammo: ['carry', 'shrug', 'talk', 'hips'], tessa: ['point', 'talk', 'hips', 'look'] },
    finale: [{ prop: 'matras', show: true }],
    // as-sprongen hersteld (180-gradenregel): vervangt de gegenereerde shots met dezelfde t
    shotFix: [
      { t: 'L5', shot: 'dolly', from: [-1.08, 1.15, 1.5], to: [-0.48, 0.79, 1.5], look: 'speaker', fov: 32 },
      { t: 'L9', shot: 'dolly', from: [2.8, 0.27, 1.5], to: [2.7, -0.43, 1.5], look: 'speaker', fov: 32 },
      { t: 'L10', shot: 'cut', at: [0.62, 0.14, 1.55], look: 'speaker', fov: 40 },
      { t: 'L12', shot: 'cut', at: [0.62, 0.14, 1.55], look: 'speaker', fov: 40 },
    ],
  },
  // waiting for midnight: pacing, the radio on low, a phone
  wachten: {
    props: { radio: { kind: 'radio', at: [-2.6, 2.4, 0.5], face: 330 }, koffer: { kind: 'koffer', at: [2.8, -2.6, 0], face: 40 } },
    open: [{ actor: 'tessa', anim: 'phone' }, { prop: 'radio', bob: 0.01 }],
    spots: { tammo: [[1.6, 1.4], [0.2, 2.6], [2.4, 0.4]], tessa: [[0.8, -1.4], [1.8, -2.4], [-0.6, -0.8]] },
    gestures: { tammo: ['hips', 'talk', 'shrug', 'look'], tessa: ['phone', 'talk', 'lean', 'look'] },
    finale: [],
    // as-sprongen hersteld (180-gradenregel): vervangt de gegenereerde shots met dezelfde t
    shotFix: [
      { t: 'L5', shot: 'dolly', from: [0.1, -0.57, 1.5], to: [0.78, -0.4, 1.5], look: 'speaker', fov: 32 },
      { t: 'L9', shot: 'dolly', from: [-0.58, -1.64, 1.5], to: [-0.07, -1.15, 1.5], look: 'speaker', fov: 32 },
    ],
  },
  // h5-mand (28-11): een mand soep voor de deur, Veldkamp met zijn duif, Beppe belt Tammo (niet Tessa), de autosleutel naast het bord
  mand: {
    props: {
      soep: { kind: 'soepketel', at: [1.8, -1.9, 0.9] },
      bord1: { kind: 'pan', at: [1.4, -1.2, 0.9] },
      bord2: { kind: 'pan', at: [1.4, -2.4, 0.9] },
      duif: { kind: 'duif', at: [3.0, 0.55, 1.4], face: 190, hidden: true },
      radio: { kind: 'radio', at: [-2.4, 2.6, 0.5], face: 330 },
    },
    open: [{ prop: 'radio', bob: 0.01 }, { actor: 'tessa', face: 'prop:soep' }, { t: 'L0+3.8', prop: 'duif', show: true }],
    phone: 'tammo',
    spots: { tammo: [[1.6, 1.2], [0.4, 2.2], [2.0, -0.6]], tessa: [[1.0, -1.2], [1.8, -2.2], [-0.4, -2.4]] },
    gestures: { tammo: ['talk', 'shrug', 'look', 'hips'], tessa: ['talk', 'point', 'lean', 'hips'] },
    finale: [],
  },
  // a quiet evening: the radio, a ball from the freezer, bedtime
  avond: {
    props: { radio: { kind: 'radio', at: [-2.4, 2.6, 0.5], face: 330 }, bal: { kind: 'bal', at: [1.4, -2.4, 0.9] } },
    open: [{ actor: 'tessa', carry: 'bal' }, { prop: 'radio', bob: 0.01 }],
    spots: { tammo: [[1.6, 1.2], [0.4, 2.2], [2.2, 0.2]], tessa: [[1.0, -1.2], [2.0, -2.2], [-0.4, -2.4]] },
    gestures: { tammo: ['talk', 'shrug', 'look', 'hips'], tessa: ['talk', 'laugh', 'lean', 'point'] },
    finale: [],
    // as-sprongen hersteld (180-gradenregel): vervangt de gegenereerde shots met dezelfde t
    shotFix: [
      { t: 'L5', shot: 'dolly', from: [0.32, -0.75, 1.5], to: [0.98, -0.49, 1.5], look: 'speaker', fov: 32 },
      { t: 'L9', shot: 'dolly', from: [-0.15, -1.66, 1.5], to: [0.32, -1.13, 1.5], look: 'speaker', fov: 32 },
      // CS-C13: Tessa loopt op L3 door de kamer en praat naar Tammo; de camera hoog achter hem, op de as (geen assprong), zodat we haar van voren zien
      { t: 'L3', shot: 'cut', at: [1.85, 2.1, 2.05], look: 'speaker', fov: 34 },
    ],
  },
};

// Drie thuisscènes van het eerste uur (29-11): de scène laat zien wat de tekst noemt, niet de voetbal van de rustige avond.
// W1 (half drie 's nachts): Tessa met het schaaltje frietjes, de lege pot mosterd van Oma naast de friteuse, de radio zacht.
FLAT_VARIANTS.friet = {
  props: {
    schaal: { kind: 'pan', at: [1.0, -1.2, 1.0] },
    pot: { kind: 'mosterdpot', at: [3.9, -2.25, 0.92] },
    radio: { kind: 'radio', at: [-2.4, 2.6, 0.5], face: 330 },
  },
  open: [{ actor: 'tessa', carry: 'schaal' }, { prop: 'radio', bob: 0.01 }],
  spots: { tammo: [[1.6, 1.2], [0.4, 2.2], [2.2, 0.2]], tessa: [[1.0, -1.2], [2.0, -2.2], [-0.4, -2.4]] },
  gestures: { tammo: ['talk', 'shrug', 'look', 'hips'], tessa: ['talk', 'laugh', 'lean', 'point'] },
  finale: [],
};
// N2: de duif van Bert zit op de eettafel, Veldkamp komt de kamer in
FLAT_VARIANTS.duif = {
  props: { duif: { kind: 'duif', at: [4.8, 0.6, 0.82], face: 200 } },
  open: [{ prop: 'duif', bob: 0.02 }],
  spots: { tammo: [[1.6, 1.2], [0.4, 2.2], [2.2, 0.2]], tessa: [[1.0, -1.2], [2.0, -2.2], [-0.4, -2.4]] },
  gestures: { tammo: ['talk', 'shrug', 'look', 'hips'], tessa: ['talk', 'point', 'lean', 'hips'] },
  finale: [],
};
// J1: de stapel brieven en het formulier op de eettafel, thee van Tammo
FLAT_VARIANTS.post = {
  props: {
    brief1: { kind: 'briefje', at: [4.6, 0.4, 0.8] },
    brief2: { kind: 'briefje', at: [4.9, 0.8, 0.81] },
    brief3: { kind: 'briefje', at: [4.4, 0.9, 0.82] },
    thee: { kind: 'theekop', at: [5.2, 0.3, 0.8] },
    leesbrief: { kind: 'briefje', at: [1.0, -1.2, 1.0] },
  },
  open: [{ actor: 'tessa', carry: 'leesbrief' }],
  spots: { tammo: [[1.6, 1.2], [0.4, 2.2], [2.2, 0.2]], tessa: [[1.0, -1.2], [2.0, -2.2], [-0.4, -2.4]] },
  gestures: { tammo: ['talk', 'shrug', 'look', 'hips'], tessa: ['look', 'talk', 'point', 'hips'] },
  finale: [],
};

// Twee avonden van de slotlijn (28-11, regie H11 tot H16): de plekken zijn in de maten van de flat (flatplan.js) omgerekend naar de scène:
// f = x - 3,4 en s = z - 2,8 (het anker van flatStage staat op (3,4; 2,8) en kijkt langs de lange as van de flat).
FLAT_VARIANTS.mem = {
  // h11-mem: Tessa zit op de rand van de bank met haar telefoon (de appjes van Mem); Tammo komt vanuit zijn kamer en de gang de woonkamer in
  props: {},
  open: [{ actor: 'tessa', sit: true }, { actor: 'tessa', anim: 'phone' }, { actor: 'tessa', face: 270 }],
  spots: { tammo: [[1.4, 4.6]], tessa: [[-0.3, 1.15]] },
  faces: { tammo: 120, tessa: 270 },
  still: true,
  gestures: { tammo: ['talk', 'shrug', 'look', 'nod'], tessa: ['talk', 'phone', 'look', 'talk'] },
  finale: [{ t: 'end', actor: 'tessa', anim: 'look' }],
  // Tammo loopt van zijn kamer door de deuropening naar de gang en de woonkamer; hij staat achter de bank bij Tessa's schouder
  extra: () => [{ t: 0.4, actor: 'tammo', walk: [[0.0, 4.0], [-1.4, 3.2], [-1.7, 2.4], [-0.5, 2.1]], speed: 1.1 }, { t: 'L4', actor: 'tessa', anim: 'typen' }],
  shots: () => [
    { t: 0, shot: 'dolly', from: [1.6, -0.6, 1.35], to: [1.2, -0.2, 1.3], look: 'tessa@1.0', fov: 34 },
    { t: 'L1', shot: 'cut', at: [2.2, 0.5, 1.5], look: 'tammo@1.5', fov: 40 },
    { t: 'L2', shot: 'cut', at: [1.5, -0.5, 1.25], look: 'tessa@1.0', fov: 28 },
    { t: 'L3', shot: 'cut', at: [-2.2, 0.4, 1.55], look: 'tammo@1.5', fov: 36 },
    { t: 'L4', shot: 'dolly', from: [1.8, -0.9, 1.3], to: [1.4, -0.4, 1.25], look: 'tessa@1.0', fov: 30 },
    { t: 'L5', shot: 'cut', at: [-2.2, 0.3, 1.7], look: 'mid:tammo,tessa@1.2', fov: 46 },
  ],
};
FLAT_VARIANTS.brief = {
  // h15-brief: Tessa leest de brief van de Commissie aan de keukentafel, Tammo kijkt over haar schouder
  props: { brief: { kind: 'briefje', at: [4.6, 0.6, 0.78] } },
  open: [{ actor: 'tessa', sit: true }, { actor: 'tessa', face: 0 }, { actor: 'tessa', carry: 'brief' }],
  spots: { tammo: [[3.8, 1.5]], tessa: [[4.0, 0.6]] },
  faces: { tammo: 312, tessa: 0 },
  still: true,
  gestures: { tammo: ['talk', 'shrug', 'look', 'nod'], tessa: ['look', 'talk', 'shrug', 'nod'] },
  finale: [{ t: 'end', actor: 'tessa', face: 'actor:tammo' }, { t: 'end', actor: 'tessa', anim: 'look' }, { t: 'end', prop: 'brief', hide: true }],
  extra: () => [],
  shots: () => [
    { t: 0, shot: 'dolly', from: [3.0, -0.8, 1.5], to: [3.3, -0.5, 1.45], look: 'tessa@1.1', fov: 34 },
    { t: 'L1', shot: 'cut', at: [3.0, -0.9, 1.5], look: 'tessa@1.1', fov: 32 },
    { t: 'L2', shot: 'cut', at: [4.8, -0.9, 1.6], look: 'tammo@1.5', fov: 32 },
    { t: 'L3', shot: 'cut', at: [3.0, -0.8, 1.5], look: 'tessa@1.1', fov: 30 },
    { t: 'L4', shot: 'cut', at: [4.8, -0.8, 1.6], look: 'tammo@1.5', fov: 28 },
  ],
};

const WHO_ACTOR = { Tammo: 'tammo', Anita: 'tessa', Tessa: 'tessa' };
// iemand die in persoon op bezoek komt (geen stem aan de telefoon): hij loopt binnen op de regel voor zijn eerste regel
// Een bezoeker staat niet vooraf in de flat: hij is onzichtbaar tot de regel voor zijn eerste regel, komt dan door de voordeur
// (flat-lokaal [1,7; 8,3], achterwand bij de lift; scène f = x - 3,4, s = z - 2,8) en blijft in de deuropening van de gang naar de woonkamer staan
// (wachtstap-audit 29-11: hij stond vanaf het eerste beeld in de keukenhoek, een onbekende man 'in huis').
const FLAT_VISITORS = { 'Meneer Veldkamp': { id: 'veldkamp', look: 'veldkamp', from: [-1.7, 5.5], to: [-1.7, 2.1] } };

export function flatScene(variant, lines) {
  const V = FLAT_VARIANTS[variant] || FLAT_VARIANTS.wachten;
  const n = lines.length;
  const sp = V.spots;
  const actors = {
    tammo: { look: 'tammo', at: sp.tammo[0], face: V.faces ? V.faces.tammo : 200, anim: V.gestures.tammo[3], speaker: 'Tammo', gaze: 'speaker' },
    tessa: { look: 'anita', at: sp.tessa[0], face: V.faces ? V.faces.tessa : 160, anim: 'look', speaker: ['Anita', 'Tessa'], gaze: 'speaker' },
  };
  const cues = [], shots = [];
  const visitors = {};
  lines.forEach((l, i) => {
    const v = FLAT_VISITORS[l.speaker];
    if (!v || visitors[v.id]) return;
    visitors[v.id] = i;
    actors[v.id] = { look: v.look, at: v.from, face: 0, anim: 'idle', speaker: l.speaker, gaze: 'speaker' };
    cues.push({ t: 0, actor: v.id, hide: true });
    cues.push({ t: `L${Math.max(0, i - 1)}`, actor: v.id, show: true });
    cues.push({ t: `L${Math.max(0, i - 1)}+0.1`, actor: v.id, walk: [v.to], speed: 1.6 });
  });
  for (const o of V.open) cues.push({ t: 0, ...o });
  const at = { tammo: 0, tessa: 0 };
  const gi = { tammo: 0, tessa: 0 };
  lines.forEach((l, i) => {
    const me = WHO_ACTOR[l.speaker], other = me === 'tessa' ? 'tammo' : 'tessa';
    const t = `L${i}`;
    if (me) {
      cues.push({ t, actor: me, anim: V.gestures[me][gi[me]++ % V.gestures[me].length] });
      cues.push({ t, actor: other, anim: i % 2 ? 'nod' : 'look' });
      cues.push({ t, actor: other, face: 'actor:' + me });
    } else if (FLAT_VISITORS[l.speaker]) {
      const vid = FLAT_VISITORS[l.speaker].id;
      cues.push({ t, actor: vid, anim: 'talk' });
      cues.push({ t, actor: 'tessa', face: 'actor:' + vid });
      cues.push({ t, actor: 'tammo', face: 'actor:' + vid });
    } else if (l.speaker && l.speaker !== 'Rikus') {
      // a voice on the phone (Henk, Sjabbe, Bert, the Torenwachter): Tessa holds it, Tammo leans in to listen (a variant can give the phone to Tammo)
      const holder = V.phone || 'tessa', other2 = holder === 'tessa' ? 'tammo' : 'tessa';
      cues.push({ t, actor: holder, anim: 'phone' });
      cues.push({ t, actor: other2, face: 'actor:' + holder });
      cues.push({ t: `${t}+0.5`, actor: other2, anim: i % 2 ? 'look' : 'nod' });
    }
    // every fourth line someone crosses the room, and looks back at the other
    if (!V.still && i % 4 === 3) {
      const who = i % 8 === 3 ? 'tessa' : 'tammo';
      const next = ++at[who] % sp[who].length;
      cues.push({ t: `${t}+0.4`, actor: who, walk: [sp[who][next]], speed: 1.3 });
      cues.push({ t: `${t}+0.4`, actor: who === 'tessa' ? 'tammo' : 'tessa', face: 'actor:' + who });
    }
  });
  if (V.extra) cues.push(...V.extra(lines));
  if (n) for (const f of V.finale) cues.push({ ...f, t: f.t === 'end' ? 'end' : `L${n - 1}` });
  // establishing shot, then a different frame with every line
  // (29-11) de orbit stond achter de binnenmuur van de slaapkamers: een witte plaat over het halve beeld; nu een rustige dolly vanaf de keukenhoek, boven de tafel
  shots.push({ t: 0, shot: 'dolly', from: [3.6, 0.6, 2.3], to: [2.9, 0.3, 2.2], look: 'mid:tammo,tessa@1.1', fov: 56 });
  lines.forEach((l, i) => {
    const t = `L${i}`;
    switch (i % 4) {
      // de groothoek van 64 graden en een camera vlak bij Tammo rekten hem uit (J1, 29-11): iets verder weg en 52 graden
      case 0: shots.push({ t, shot: 'cut', at: WHO_ACTOR[l.speaker] ? [-1.8, 0.2, 1.8] : [-1.2, 0.2, 1.7], look: WHO_ACTOR[l.speaker] ? 'mid:tammo,tessa@1.2' : FLAT_VISITORS[l.speaker] ? 'speaker' : 'tessa@1.5', fov: WHO_ACTOR[l.speaker] ? 52 : 34 }); break;
      case 1: shots.push({ t, shot: 'dolly', from: [3.3, -0.4, 1.5], to: [2.6, -0.3, 1.5], look: 'speaker', fov: 32 }); break;
      case 2: shots.push({ t, shot: 'orbit', target: 'mid:tammo,tessa@1.2', radius: 4.2, start: 250, sweep: -40, h0: 1.5, h1: 1.9, look: 'speaker', fov: 40 }); break;
      // Tammo staat met zijn rug naar de camera op [-1,4; 1,8] (beeld J1, 29-11): zijn regels komen van vóór hem
      default: shots.push({ t, shot: 'cut', at: WHO_ACTOR[l.speaker] === 'tammo' ? [-0.6, -0.8, 1.5] : [-1.4, 1.8, 1.45], look: 'speaker', fov: 30 });
    }
  });
  if (V.shots) shots.splice(0, shots.length, ...V.shots(lines).filter((q) => typeof q.t !== 'string' || !/^L(\d+)/.test(q.t) || +/^L(\d+)/.exec(q.t)[1] < n));
  if (V.shotFix) applyShotFix(shots, V.shotFix);
  return { id: 'story-' + variant, actors, props: V.props, cues, shots };
}

