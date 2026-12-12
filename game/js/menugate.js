// Eén bron van waarheid voor Escape, de muisvangst en het pauzemenu (#1526, #1519, #1530): puur en node-veilig (geen DOM).
// De toets Escape en het verlies van de pointer lock (pointerlockchange) kunnen allebei voor dezelfde druk komen: de browser laat de lock
// los en geeft soms ook nog de toets. Zonder poort opende het menu dan en sloot het meteen weer (2x Escape), of sloot en opende opnieuw.
// Regels:
//  - het menu volgt de toets; de muis volgt het menu (main.js: menuStand vraagt de muis terug bij het sluiten);
//  - een lock die wegvalt opent het menu alleen als het venster focus heeft en niet vlak na een blur, en niet vlak na een sluiting;
//  - een Escape vlak nadat een weggevallen lock het menu opende, telt niet als sluiten (dezelfde druk);
//  - focusverlies of terugkeer zet nooit zelf een menutoestand om.
export const GATE_MS = 350; // twee bronnen voor dezelfde druk komen binnen deze tijd (ms)
export const BLUR_MS = 600; // een lock die vlak na een blur wegvalt, viel door het focusverlies

export function makeMenuGate() {
  return { openedByLockAt: -Infinity, closedAt: -Infinity, blurAt: -Infinity, focused: true };
}

/** De ene poort van het spel (pausemenu.js en main.js delen hem). */
export const menuGate = makeMenuGate();
if (typeof window !== 'undefined' && window.addEventListener) {
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  window.addEventListener('blur', () => noteBlur(menuGate, now()));
  window.addEventListener('focus', () => noteFocus(menuGate));
}

/** Het menu ging open (door de toets, de lock of iets anders); `viaLock`: de weggevallen lock deed het. */
export function noteMenuOpened(g, now, viaLock = false) { if (viaLock) g.openedByLockAt = now; }
export function noteMenuClosed(g, now) { g.closedAt = now; }
export function noteBlur(g, now) { g.focused = false; g.blurAt = now; }
export function noteFocus(g) { g.focused = true; }

/** Mag het weggevallen lock het menu openen? (aanvulling op input.js lockVerlorenOpentMenu: gestart, geen menu, geen vraag) */
export function lockLossMayOpen(g, now) {
  if (!g.focused) return false;
  if (now - g.blurAt < BLUR_MS) return false;
  if (now - g.closedAt < GATE_MS) return false;
  return true;
}

/** Telt deze Escape? Niet als hij dezelfde druk is waarvoor de weggevallen lock het menu net opende. */
export function escapeCounts(g, now) {
  return !(now - g.openedByLockAt < GATE_MS);
}

/**
 * Mag de camera nu draaien met de muis of stick? Nooit met een menu, het radiowiel of een ander scherm open (#1519), ook niet met een
 * lock die nog even vasthangt. Zonder canLock-haak (een test) geldt de oude regel.
 */
export function lookAllowed({ locked = false, fallback = false, padLook = false, canLock = null, blocked = false } = {}) {
  if (blocked) return false;
  if (typeof canLock === 'function') return !!canLock() && (!!locked || !!fallback || !!padLook);
  return !!locked;
}
