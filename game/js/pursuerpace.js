// Het tempo van de achtervolger van een missie (M10, M22: de limo; missions.js updatePursuer), puur voor de test.
// Een rubber-band: hij rijdt ongeveer jouw snelheid plus een marge (die vlak achter je wegvalt: dan hangt hij aan je bumper
// en duwt niet, zodat wie goed doorrijdt hem voor blijft), en wat harder als hij ver achter zit, met als bodem zijn
// eigen cruise (zo haalt hij je in als je stilstaat of langzaam rijdt) en als plafond een deel van JOUW topsnelheid (zo kom je
// met vol gas op een rechte weg weg). De stand schaalt de marge, het plafond en hoe lang hij volhoudt als je echt weg bent.
import { cleanDifficulty } from './difficulty.js';

export const PURSUER_PACE = {
  ontspannen: { margin: 1, floor: 0.85, topShare: 0.78, giveUp: 8 },
  standaard: { margin: 3, floor: 1, topShare: 0.88, giveUp: 12 },
  uitdagend: { margin: 5, floor: 1.1, topShare: 0.97, giveUp: 16 },
};
// verder dan dit deel van P.shake weg telt als "echt ontsnapt" (de tijd loopt dan, zie pursuerFarStep)
export const PURSUER_FAR_SHARE = 0.6;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// base: de cruise uit de missie (P.cruise), refSpeed: jouw snelheid, refTop: jouw topsnelheid (0: te voet), d: de afstand.
export function pursuerCruise({ base = 14, refSpeed = 0, refTop = 0, d = 0, mode } = {}) {
  const p = PURSUER_PACE[cleanDifficulty(mode)];
  const catchUp = clamp((d - 30) * 0.05, 0, 4);
  const margin = p.margin * clamp((d - 8) / 20, 0, 1);
  const want = Math.max(base * p.floor, Math.abs(refSpeed) + margin + catchUp);
  const cap = refTop > 0 ? Math.max(refTop * p.topShare, 8) : Infinity;
  return Math.min(want, cap);
}

// Echt ontsnapt: verder dan PURSUER_FAR_SHARE x P.shake, en dat langer dan giveUp tellen (dichterbij komen telt terug).
// Geeft de nieuwe teller; >= giveUp betekent opgeven.
export function pursuerFarStep(farT, d, shake, dt) {
  return d > shake * PURSUER_FAR_SHARE ? farT + dt : Math.max(0, farT - dt * 2);
}
export const pursuerGiveUpAfter = (mode) => PURSUER_PACE[cleanDifficulty(mode)].giveUp;
