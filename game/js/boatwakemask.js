// Wake foam stays out of the hull (#boot-water 29-11): the foam sheets lie a hand above the water, which is higher than the
// deck of a scull, a board or a kayak, so a sheet that crossed the hull looked like water standing in the boat. Pure maths,
// no THREE: the hull outline comes from the caller (hwAt(lx) = half-width of the hull at local x).

// How far outside the hull outline (m) a foam vertex must be before it shows at full strength.
export const FOAM_MARGIN = 0.05;
export const FOAM_FADE = 0.3;

// Signed distance (m) of boat-local point (lx, lz) to the hull outline: negative inside the hull, positive outside.
export function hullOutsideDistance(hwAt, hl, lx, lz) {
  const aft = Math.abs(lx) - hl;          // beyond the stem or the transom
  if (aft >= 0) return aft;
  return Math.max(Math.abs(lz) - hwAt(lx), aft);
}

// Opacity factor 0..1 for a foam vertex: 0 inside the outline, ramping to 1 over FOAM_FADE outside it.
export function foamMask(hwAt, hl, lx, lz) {
  const d = hullOutsideDistance(hwAt, hl, lx, lz) - FOAM_MARGIN;
  return d <= 0 ? 0 : d >= FOAM_FADE ? 1 : d / FOAM_FADE;
}

// World point to boat-local (lx forward, lz starboard) for a hull at (x, y) with heading angle.
export function toBoatLocal(v, wx, wy) {
  const dx = wx - v.x, dy = wy - v.y, c = Math.cos(v.angle), s = Math.sin(v.angle);
  return [dx * c + dy * s, -dx * s + dy * c];
}
