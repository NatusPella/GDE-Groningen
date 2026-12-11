// De pure regels van het carbidschieten (carbid.js): hoeveel gas een melkbus geeft bij een scheut water, hoe het gas
// oploopt en wegzakt, en welke medaille een score haalt. Geen DOM, geen THREE: getest in scripts/carbid_test.mjs (#1460).
import { scaleTarget } from './difficulty.js'; // #800

// punten voor geen, brons, zilver en goud op Standaard; de stand schaalt ze (scaleTarget, hoger is beter)
export const MEDAL_AT = [0, 45, 80, 120];

// De top van het gas bij deze hoeveelheid water (0-1): het beste rond 0,65, te veel water verdrinkt het carbid.
export function peakFor(water) {
  return water <= 0.65 ? 0.2 + 0.8 * (water / 0.65) : Math.max(0.3, 1 - (water - 0.65) * 1.9);
}

// Het gas t seconden na het deksel: vloeiend omhoog tot de top (g.rise), even vast, dan langzaam weg.
export function gasAt(g, t) {
  if (t < g.rise) { const k = t / g.rise; return g.peak * k * k * (3 - 2 * k); }
  if (t < g.rise + 1.1) return g.peak;
  return Math.max(0, g.peak - 0.28 * (t - g.rise - 1.1));
}

// 0 = geen, 1 = brons, 2 = zilver, 3 = goud
export function medalOf(score, mode = 'standaard') {
  const at = MEDAL_AT.map((v) => Math.round(scaleTarget(v, mode, false)));
  return score >= at[3] ? 3 : score >= at[2] ? 2 : score >= at[1] ? 1 : 0;
}
