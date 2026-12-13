// Een gebaar speelt één keer (epic #1539, #1514: Tessa zwaait in de Berend-scène zolang de regel duurt). De regie zet een gebaar als anim
// van een acteur en die blijft staan tot de volgende cue; actoranim.js speelt zo'n gebaar als lus (LOOPED). Een zwaai of wijsgebaar van
// tien seconden is geen gebaar meer. Na GESTURE_MAX seconden valt de acteur terug op praten (als hij spreekt) of idle, tot de regie een
// andere anim zet. Houdingen (hips, phone, look, carry, lean, ride) en lopen blijven staan zolang de regie ze vraagt.
// Puur (geen three): cutscenehost.js roept het per frame aan, scripts/scene_regie_test.mjs speelt het na.
export const GESTURE_MAX = Object.freeze({ wave: 2.6, point: 2.4, shrug: 2.0, nod: 1.8, shake: 2.0, clap: 3.2, cheer: 3.2 });

// state: { [id]: { anim, since } } (per scène één); geeft de anim die nu gespeeld wordt
export function onceAnim(state, id, anim, t, speaking = false) {
  let r = state[id];
  if (!r || r.anim !== anim || t < r.since) r = state[id] = { anim, since: t };
  const cap = GESTURE_MAX[anim];
  if (cap && t - r.since > cap) return speaking ? 'talk' : 'idle';
  return anim;
}
