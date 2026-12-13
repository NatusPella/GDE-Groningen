// Een scène overslaan door vast te houden (#1551): een korte druk doet niets, na SKIP_HOLD_MS vasthouden telt het. Zuiver: geen DOM,
// geen wereld. cinematics.js houdt het tijdstip van de verse druk bij (#1341: alleen een verse druk, nooit een herhaling) en vraagt hier
// de voortgang voor de ring op de hint en of het overslaan er is. Geldt voor toets (Spatie), controller (A) en elke andere invoer die
// als Spatie binnenkomt.

export const SKIP_HOLD_MS = 700;

/** Voortgang van het vasthouden, 0 tot 1. since: performance.now() van de verse druk, of null als er niet wordt vastgehouden. */
export function holdProgress(since, now) {
  if (since == null || !Number.isFinite(since) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.min(1, (now - since) / SKIP_HOLD_MS));
}

/** Is er lang genoeg vastgehouden om over te slaan? */
export const holdDone = (since, now) => holdProgress(since, now) >= 1;
