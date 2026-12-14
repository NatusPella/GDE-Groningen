// De geldnorm van het spel (kwaliteitsronde 0.70: S1 #1475, G12 #1460): één bron voor wat een uur spelen oplevert. Actief werk levert
// 1.500-2.500 euro per uur, een herhaalbare bron hoogstens 3.000, een baan in de bijbaanlijst minstens 800, en wat vanzelf binnenkomt
// (pacht, personeel, winkels, medewerkers van de snackwagen) hoogstens de helft van actief werk. De economiesim (scripts/lib/economiesim.mjs)
// en de rem op passief inkomen (bezitprijs.js compressPassive) lezen allebei deze getallen; zet nergens een tweede norm naast.
// Puur: geen DOM, geen THREE, geen klok, geen opslag.

import { groepsbonus } from './groepsbonus.js';

export const MONEY_NORM = Object.freeze({ active: Object.freeze([1500, 2500]), cap: 3000, sidejobMin: 800, passiveShare: 0.5 });

// Besluit #1648 (0.72, volgt besluit 11 van 13-12): elke speler verdient zijn eigen norm; de groepsbonus van Samen spelen (1+1=3, groepsbonus.js)
// tilt die per speler hoogstens x1,5 en is tempo, geen extra geld. De norm hierboven is voor één speler; met meer spelers schaalt hij voor elke
// speler met dezelfde factor, ongeacht wie het spel opende (geen slot als invoer).
// Het tegenspel blijft staan: de herhaalbare bron (cap) en het passieve deel (passiveShare) zijn verhoudingen van dezelfde norm.
export function normVoorGroep(aantal) {
  const f = groepsbonus(aantal);
  return Object.freeze({ active: Object.freeze(MONEY_NORM.active.map((x) => Math.round(x * f))), cap: Math.round(MONEY_NORM.cap * f), sidejobMin: Math.round(MONEY_NORM.sidejobMin * f), passiveShare: MONEY_NORM.passiveShare });
}

export const GAME_DAY_S = 24 * 60;                                                   // een speldag in echte seconden (daynight.js DAY_LENGTH_S)
export const GAME_DAY_HOURS = GAME_DAY_S / 3600;                                      // 0,4 echt uur
export const ACTIVE_PER_HOUR = (MONEY_NORM.active[0] + MONEY_NORM.active[1]) / 2;    // het midden van de norm: 2.000 per uur
export const ACTIVE_PER_GAME_DAY = Math.round(ACTIVE_PER_HOUR * GAME_DAY_HOURS);      // 800 per speldag
export const PASSIVE_CAP_PER_GAME_DAY = Math.round(ACTIVE_PER_GAME_DAY * MONEY_NORM.passiveShare);   // 400 per speldag, 1.000 per uur
