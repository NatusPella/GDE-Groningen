// Licht honger (hunger.js, G38) in het spel: de teller op de wereld (w.honger), de loopfactor voor player.js (w.hungerWalk), één tip per
// hongerige periode en de haken voor eten en slapen. Met moeilijkheid Ontspannen (difficulty.js, per save, #1169) staat de honger uit;
// de bonus van een snack blijft. Afhankelijkheid: G37 bouwt de moeilijkheid per save verder uit; deze module vraagt alleen het niveau
// (getDifficultyLevel), dus een eigen optie "honger" kan daar later bij zonder dat hier iets verandert.
// Samen spelen: lokaal per speler (#429): elke speler heeft zijn eigen maag, in zijn eigen spel en zijn eigen save; er gaat niets over het net.
import { tickHunger, noteMeal, noteSleep, readHunger, walkFactor, hungerLevel, chipText, HUNGER_TIP, emptyHunger } from './hunger.js';
import { getDifficultyLevel } from './difficulty.js';

const GAME_HOURS_PER_S = 24 / 1440;   // daynight.js DAY_LENGTH_S: een speldag duurt 1440 s

export function hungerEnabled() {
  try { return getDifficultyLevel() !== 'ontspannen'; } catch (e) { return true; }
}
const stateOf = (w) => (w && w.honger && typeof w.honger === 'object' ? w.honger : (w ? (w.honger = emptyHunger()) : emptyHunger()));

// Elke frame (hud_panel.js, ook bij een gast): alleen als het spel loopt. Zet w.hungerWalk en geeft één tip als de trek begint.
export function tickHungerLive(dt, w) {
  if (!w) return;
  const on = hungerEnabled();
  if (!w.paused && !w.uiPaused && dt > 0) {
    const before = hungerLevel(stateOf(w), on);
    w.honger = tickHunger(stateOf(w), dt * GAME_HOURS_PER_S);
    const after = hungerLevel(w.honger, on);
    if (after === 'trek' && before === 'ok' && typeof w.addMessage === 'function') w.addMessage(HUNGER_TIP, 6, { kind: 'tip', key: 'honger-tip' });
  }
  w.hungerWalk = walkFactor(stateOf(w), on);
}
// Heeft deze speler trek? Dan mag hij ook met volle gezondheid eten (winkel, tas, koelkast).
export const isPeckish = (w) => { const l = hungerLevel(stateOf(w), hungerEnabled()); return l === 'trek' || l === 'honger'; };
export function hungerAte(w, foodId) { if (!w) return; w.honger = noteMeal(stateOf(w), foodId); w.hungerWalk = walkFactor(w.honger, hungerEnabled()); }
export function hungerSlept(w) { if (!w) return; w.honger = noteSleep(); w.hungerWalk = walkFactor(w.honger, hungerEnabled()); }
export const hungerChip = (w) => chipText(stateOf(w), hungerEnabled());

// De save (savegame.js 'honger'): een save zonder veld begint met een volle maag.
export const getHungerSave = (w) => { const s = readHunger(stateOf(w)); return { h: Math.round(s.h * 100) / 100, b: Math.round(s.b * 100) / 100 }; };
export function applyHungerSave(w, raw) { if (!w) return; w.honger = readHunger(raw); w.hungerWalk = walkFactor(w.honger, hungerEnabled()); }
