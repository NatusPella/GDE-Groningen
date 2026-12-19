// What passers-by and police on foot say out loud, with enough variety that a
// long session doesn't hear the same line every minute (kwaliteitsronde 0.70,
// audio #2, #1389). Pure: the lines, their conditions and the bags; no audio.
//
// The ambient pool mixes the ten recorded street phrases (audio/npc, three voices
// each, played by audio.js playNpcPhrase) with generic bubble lines that already
// have a recording in a male and a female voice (audio/voicelines/lines,
// "~m|" and "~f|"; the bubble itself speaks them, speechbubbles3d.js). No new
// recordings: scripts/streetbarks_test.mjs checks that every line is voiced.
import { createBarkBag } from './barkbag.js';

// The recorded street phrases, in the order of audio/npc/phrase_<i>_v<n>.ogg.
export const GRONINGS_PHRASES = [
  'Moi!', 'Hoi, alles goud?', 't Is mooi weer vandoag, nait?',
  'Kom, we goan derhen.', 'Wat bin je aan het doun?', 'Doe mor gewoon.',
  'Lekker bakkie doen?', 'Nou, mag nait klagen, hoor.',
  'Ligt aan die kolde wind, geleuf ik.', 'Tot straks, moi!',
];
// #1650: 24 street phrases in standard Dutch (audio/npc/phrase_10 to phrase_33, three voices each), after the ten above.
export const STRAAT_PHRASES = [
  'Goedemorgen!',
  'Mooi weertje, hè?',
  'Kijk uit, een fietser!',
  'Altijd die drukte op het Ebbingekwartier.',
  'Weet jij waar de bus naartoe gaat?',
  'Ik ga lekker een ijsje halen.',
  'Nog even en het is weekend.',
  'Die fiets staat daar al een week.',
  'Fijne dag nog!',
  'Ik ben mijn sleutels weer kwijt.',
  'Heb je de Martinitoren al gezien? Prachtig.',
  'Even zitten op het bankje, het is zo warm.',
  'Wat een mooie zonsondergang vandaag.',
  'Ik moet nog naar het station!',
  'Zin in een terrasje?',
  'De Grote Markt is nooit leeg.',
  'Lekker, vers brood van de bakker.',
  'Hé, lang niet gezien!',
  'Dit weer, daar kun je niet over klagen.',
  'Zou het vanavond nog onweren?',
  'Ik ga een rondje hardlopen langs het Noord-Willemskanaal.',
  'Kom, we pakken de fiets.',
  'Het park is vandaag heerlijk rustig.',
  'Het is hier altijd gezellig, hoor.',
];
const DRY_PHRASES = new Set([2, 11, 21, 22, 24, 28, 32]);   // the weather and terrace lines: not in the rain
const DAY_PHRASES = new Set([10]);                     // a morning greeting: not at night

// Existing bubble recordings that fit any street, any streek (both voices).
// `when`: 'dry' not in the rain, 'night' only late, 'day' not at night.
export const AMBIENT_BUBBLE_LINES = [
  { text: 'Hoi!' }, { text: 'Hoi hoi!' }, { text: 'Tot kiek!' }, { text: 'Tot morgen, hè!' },
  { text: 'Moi! Hou dij goud!' }, { text: 'Joa, lekker. Moi!' }, { text: 'Lekker fris!' },
  { text: 'Kiek, n duifke!' }, { text: 'Kijk, een duifje!' }, { text: 'Wat ruikt dat lekker!' },
  { text: 'Waar is mijn fiets?' }, { text: 'Ze zeggen moi tegen iedereen. Ik zeg het ook maar.' },
  { text: 'Ik goa wel noar hoes. Stoet eten.' }, { text: 'Moi! Ik heb honger.' },
  { text: 'Ik heb morgen tentamen. Dat is morgen.' }, { text: 'Moi! Zeg je dat zo? Moi!' },
  { text: 'Is dit nou Grunn? Het is prachtig.' },
  { text: 'Mooi weer, hè!', when: 'dry' }, { text: 'Heerlijk weer, hè!', when: 'dry' },
  { text: 'Moi! Mooi weertje voor een wandeling, hè.', when: 'dry' },
  { text: 'Ik ben niet dronken, ik ben Gronings!', when: 'night' },
];

// What a cop on foot shouts at a suspect (all recorded as bubbles).
export const COP_LINES = ['Staan blijven! Politie!', 'Handen omhoog!', 'Blijf stoan!', 'Blief stoan, mien jong!', 'Kom mor mit noar t bureau.', 'Stop! Ik zie je wel, hoor!'];

// One ambient line in the pool: { text, npc } (a street phrase index) or { text, when }.
export const AMBIENT_LINES = [
  ...[...GRONINGS_PHRASES, ...STRAAT_PHRASES].map((text, npc) => ({ text, npc, ...(DRY_PHRASES.has(npc) ? { when: 'dry' } : DAY_PHRASES.has(npc) ? { when: 'day' } : {}) })),
  ...AMBIENT_BUBBLE_LINES,
];

export const AMBIENT_COOLDOWN = 240;   // s before the same street line comes back
const COP_COOLDOWN = 25;        // s before a cop repeats a shout

// Does this line fit now? ctx = { wet, night }.
export function ambientLineFits(line, { wet = false, night = false } = {}) {
  if (line.when === 'dry' && wet) return false;
  if (line.when === 'night' && !night) return false;
  if (line.when === 'day' && night) return false;
  return true;
}

export const createAmbientBag = (opts = {}) => createBarkBag(AMBIENT_LINES, { cooldown: AMBIENT_COOLDOWN, ...opts });
export const createCopBag = (opts = {}) => createBarkBag(COP_LINES, { cooldown: COP_COOLDOWN, ...opts });
