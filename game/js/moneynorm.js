// De geldnorm van het spel (kwaliteitsronde 0.70: S1 #1475, G12 #1460): één bron voor wat een uur spelen oplevert. Actief werk levert
// 1.500-2.500 euro per uur, een herhaalbare bron hoogstens 3.000, een baan in de bijbaanlijst minstens 800, en wat vanzelf binnenkomt
// (pacht, personeel, winkels, medewerkers van de snackwagen) hoogstens de helft van actief werk. De economiesim (scripts/lib/economiesim.mjs)
// en de rem op passief inkomen (bezitprijs.js compressPassive) lezen allebei deze getallen; zet nergens een tweede norm naast.
// Puur: geen DOM, geen THREE, geen klok, geen opslag.

export const MONEY_NORM = Object.freeze({ active: Object.freeze([1500, 2500]), cap: 3000, sidejobMin: 800, passiveShare: 0.5 });

export const GAME_DAY_S = 24 * 60;                                                   // een speldag in echte seconden (daynight.js DAY_LENGTH_S)
export const GAME_DAY_HOURS = GAME_DAY_S / 3600;                                      // 0,4 echt uur
export const ACTIVE_PER_HOUR = (MONEY_NORM.active[0] + MONEY_NORM.active[1]) / 2;    // het midden van de norm: 2.000 per uur
export const ACTIVE_PER_GAME_DAY = Math.round(ACTIVE_PER_HOUR * GAME_DAY_HOURS);      // 800 per speldag
export const PASSIVE_CAP_PER_GAME_DAY = Math.round(ACTIVE_PER_GAME_DAY * MONEY_NORM.passiveShare);   // 400 per speldag, 1.000 per uur
