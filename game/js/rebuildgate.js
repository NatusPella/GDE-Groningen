// Herbouw-bij-beweging binnen het framebudget (#1759, Muse ronde 4 A2): nachtlampen en straatmeubilair bouwden elke 12 m hun hele
// instance-lijst opnieuw (query, sorteren, uploaden), buiten de planner: een piek van 0,2 tot 1,5 ms die niemand meetelde.
// Puur: geen three.js, geen DOM; de tijd en de planner geeft de aanroeper, zodat scripts/rebuildgate_test.mjs alles zonder browser keurt.
//
// De regel: een herbouw om BEWEGING (de drempel is gehaald) wacht hoogstens MAX_DEFER_MS (6 beelden) tot de pool van de planner ruimte
// heeft voor zijn gemeten kosten; wacht hij langer of is de verschuiving al FORCE_FACTOR keer de drempel, dan loopt hij toch (geen gat in
// het zicht). Een herbouw om een klaar geworden tegel, een lens of een geforceerde herbouw gaat er niet doorheen. De gemeten kosten gaan
// via spend() naar de planner: de volgende frames houden er rekening mee (schuld) en het laadwerk schuift op in plaats van erbovenop.
export const MAX_DEFER_MS = 100;
export const FORCE_FACTOR = 1.5;
export const FIT = 0.8;        // de herbouw past als de ruimte minstens dit deel van zijn gemeten kosten is
const EST_K = 0.3;             // het gewicht van een nieuwe meting in de schatting

export function createRebuildGate({ threshold, cls = 'road', planner, initialEstMs = 0.5 }) {
  let est = initialEstMs, deferSince = -1, deferred = 0, ran = 0;
  return {
    // moved: afstand sinds de laatste herbouw (m), now: ms. Waar = nu herbouwen.
    allow(moved, now) {
      if (moved < threshold) { deferSince = -1; return false; }
      if (moved >= threshold * FORCE_FACTOR) return true;
      if (planner.headroom() >= est * FIT) return true;
      if (deferSince < 0) deferSince = now;
      if (now - deferSince >= MAX_DEFER_MS) return true;
      deferred++;
      return false;
    },
    // na de herbouw: kosten (ms) naar de planner en in de schatting
    done(ms) {
      deferSince = -1; ran++;
      if (!(ms >= 0)) return;
      est += (ms - est) * EST_K;
      planner.spend(cls, ms);
    },
    stats: () => ({ est, deferred, ran }),
  };
}
