// Fade steps of the pedestrian meshes (#1331). Pure (no three): scene3d.js applies the result.
// The fade runs on real frame time, never on animDt: animDt is 0 while the game stands still (a story film with pause),
// and a pedestrian that was just appearing or disappearing then stayed half transparent for the whole scene.

export const PED_FADE_MAX_STEP = 0.25; // a long hitch must not skip the whole fade in one frame

// The time one fade step advances: the real frame time, with animDt only as a fallback when the real time is unusable.
export function fadeStepDt(dt, animDt = 0) {
  const real = Number.isFinite(dt) && dt > 0 ? dt : (Number.isFinite(animDt) && animDt > 0 ? animDt : 0);
  return Math.min(real, PED_FADE_MAX_STEP);
}

// Fade-in of a live pedestrian: 0..1. fadeS is the pace limit (lodpace.js), fadeTime the standard duration.
export function fadeInStep(fade, stepDt, fadeTime, fadeS = fadeTime) {
  return Math.min(1, fade + stepDt / Math.min(fadeTime, fadeS));
}

// Fade-out of a mesh that no longer has a pedestrian: done at <= 0 (then dispose).
export function fadeOutStep(fade, stepDt, fadeTime) {
  return Math.min(fade, 1) - stepDt / fadeTime;
}
