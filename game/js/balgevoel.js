// Ball sports feel (golf 4): what a hit sounds and feels like, as pure rules (no three.js, no DOM;
// scripts/balgevoel_test.mjs). padel.js, pitchputt.js, the lesson (balles.js) and voetbal.js read these so that every
// ball sport answers a good hit the same way: a higher, cleaner tone, a short rumble, a few frames of hit-stop and a nudge
// of the camera. Samen spelen: all of it is local, for the player whose own hit it was (or who sees the glass shake); nothing
// goes over the net and the hit-stop never slows a simulation that other players share.

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// The pitch of the racket sound: a mistimed ball sounds dull and low, a clean one bright; a smash is low and heavy.
export function palaToon(q, soort = '') {
  const k = clamp(Number.isFinite(q) ? q : 0.5, 0, 1);
  if (soort === 'smash') return 0.8 + 0.08 * k;
  return 0.86 + 0.34 * k;
}

// Hit-stop in seconds: only for a very good hit or a smash, 40-60 ms.
export const HITSTOP_Q = 0.85;
export function hitStop(q, soort = '') {
  const k = clamp(Number.isFinite(q) ? q : 0, 0, 1);
  if (soort === 'smash') return 0.06;
  return k > HITSTOP_Q ? 0.04 + 0.02 * (k - HITSTOP_Q) / (1 - HITSTOP_Q) : 0;
}

// The camera nudge when the ball hits the glass: two frames at 30 fps. t: seconds since the hit, k: how hard (0..1),
// factor: the player's own shake setting (0 = off; a11ylogic.js effectsFor().cameraShake). Returns metres up and sideways.
export const STOOT_S = 0.07;
const _stoot = { dz: 0, du: 0 };
export function cameraStoot(t, k = 0.5, factor = 1) {
  if (!(t >= 0) || t >= STOOT_S || !(factor > 0)) { _stoot.dz = 0; _stoot.du = 0; return _stoot; }
  const a = (0.05 + 0.09 * clamp(k, 0, 1)) * factor * (1 - t / STOOT_S);
  _stoot.dz = a; _stoot.du = (t < STOOT_S / 2 ? 1 : -1) * a * 0.6;
  return _stoot;
}

// The rumble that goes with a hit: [name of the haptic profile (haptics.js), strength 0..1] or null.
export function slagTrilling(q, soort = '') {
  const k = clamp(Number.isFinite(q) ? q : 0.5, 0, 1);
  if (soort === 'smash') return ['racket', 1];
  return k > 0.3 ? ['racket', k] : ['racket', 0.15];
}
