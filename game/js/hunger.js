// Licht honger (G38, besluit eigenaar 11-12): na een lange dag zonder eten loop je wat trager, tot je iets eet. Een snack uit het vet
// (eierbal, frikandel, kroket) geeft daarna even een bonus. Mild: hoogstens 12% trager te voet, nooit schade, nooit een slot, en een
// duidelijke HUD-chip ("Trek", "Honger", "Verzadigd") met één tip per hongerige periode. Met moeilijkheid Ontspannen staat de honger uit
// (de bonus van eten blijft). Rijden, fietsen en zwemmen merken er niets van: alleen lopen en rennen.
//
// De klok is speltijd: één speluur is een minuut (daynight.js DAY_LENGTH_S = 1440 s per dag). Slapen en eten zetten de teller op nul.
// Zuiver: geen DOM, geen wereld; hungerlive.js tikt, de save bewaart { h, b } (savegame.js 'honger', per save, per speler; een gast in
// zijn eigen save). Test: scripts/hunger_test.mjs.
import { gerechtUren } from './gerechten.js';
export const HUNGRY_AFTER_H = 12;      // speluren zonder eten tot je trek krijgt (een lange dag)
export const STARVING_AT_H = 18;       // vanaf hier op het traagst
export const SLOWEST = 0.88;           // hoogstens 12% trager te voet
export const BONUS = 1.08;             // na een snack 8% vlotter
export const BONUS_H = 1.5;            // anderhalf speluur (anderhalve minuut)
export const MAX_H = 48;
const BONUS_FOODS = ['eierbal', 'frikandel', 'kroket', 'kapsalon', 'oorlog', 'patat', 'hotdog'];

const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);
export const emptyHunger = () => ({ h: 0, b: 0 });
export function readHunger(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return { h: Math.max(0, Math.min(MAX_H, fin(s.h))), b: Math.max(0, Math.min(BONUS_H, fin(s.b))) };
}

// De tijd loopt: hours = verstreken speluren (dt / 60 bij de gewone dag).
export function tickHunger(state, hours) {
  const s = readHunger(state);
  const d = Math.max(0, fin(hours));
  if (!d) return s;
  return { h: Math.min(MAX_H, s.h + d), b: Math.max(0, s.b - d) };
}
// Eten: de teller op nul; een snack uit het vet geeft de bonus. Een id met 'f-' (de winkel) telt als hetzelfde eten.
export function noteMeal(state, foodId = '') {
  const id = String(foodId || '').replace(/^f[-_]/, '');
  const uren = Math.min(BONUS_H, gerechtUren(id)) || (BONUS_FOODS.includes(id) ? BONUS_H : 0); // #1671: elk gerecht houdt de bonus een eigen tijd vol (gerechten.js)
  return { h: 0, b: uren > 0 ? uren : readHunger(state).b };
}
export const noteSleep = () => ({ h: 0, b: 0 });

// Hoe het nu is: 'verzadigd' (bonus), 'ok', 'trek' (traag begint), 'honger' (op het traagst). Met honger uit nooit trek of honger.
export function hungerLevel(state, enabled = true) {
  const s = readHunger(state);
  if (s.b > 0) return 'verzadigd';
  if (!enabled || s.h < HUNGRY_AFTER_H) return 'ok';
  return s.h >= STARVING_AT_H ? 'honger' : 'trek';
}
// De loopfactor voor player.js (1 = gewoon).
export function walkFactor(state, enabled = true) {
  const s = readHunger(state);
  if (s.b > 0) return BONUS;
  if (!enabled || s.h <= HUNGRY_AFTER_H) return 1;
  const t = Math.min(1, (s.h - HUNGRY_AFTER_H) / (STARVING_AT_H - HUNGRY_AFTER_H));
  return Math.round((1 - t * (1 - SLOWEST)) * 1000) / 1000;
}
// De HUD-chip: tekst of '' (niets te zeggen).
const CHIP = { verzadigd: 'Verzadigd', trek: 'Trek', honger: 'Honger' };
export const chipText = (state, enabled = true) => CHIP[hungerLevel(state, enabled)] || '';
export const HUNGER_TIP = 'Je hebt trek: je loopt wat trager. Eet iets, een eierbal of een frikandel, en je bent weer vlot.';
