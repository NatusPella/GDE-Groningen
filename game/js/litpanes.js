// Night window light shared by the far LOD (farlod.js) and the detail glass (interiorglass.js): one set of numbers and
// one pattern rule, so a far window and a near window are lit by the same rule and at the same strength. Pure, no imports.

// The far LOD adds this much emission per lit window, times uNightGlow (1.5 at the deepest night).
export const FAR_WINDOW_GAIN = 0.8;
// The glass shader multiplies a flat room tone by this before it becomes emission (interiorglass.js).
export const GLASS_EMISSIVE_SCALE = 0.85;
// uNightGlow is 1.5 * night (scene3d.js); the glass 'lit' term already contains night (0..1).
export const GLOW_PER_NIGHT = 1.5;
// Lit term the glass adds to its far flat tone (beyond IG_FAR0), so that a far pane glows as strongly as the far LOD window.
export const GLASS_FAR_LIT_GAIN = FAR_WINDOW_GAIN * GLOW_PER_NIGHT / GLASS_EMISSIVE_SCALE;

// The window of a wall cell: the share of the cell that is glass (x 0.3..0.7, y 0.32..0.78 of a 2.6 x 3.1 m cell).
export const CELL_W = 2.6;
export const CELL_H = 3.1;
export const WINDOW_AREA = 0.4 * 0.46;

// Deterministic on/off rank of a wall cell (same hash as the far shader: fract(sin(dot(cell + seed * 91, (41.3, 289.1))) * 15731.743)).
export function cellRank(cx, cy, seed) {
  const x = Math.sin((cx + seed * 91) * 41.3 + cy * 289.1) * 15731.743;
  return x - Math.floor(x);
}
export const cellLit = (cx, cy, seed, litFrac) => cellRank(cx, cy, seed) < litFrac;

// Where the cell grid is finer than a pixel (footprint in cells, 0.12 .. 0.5) the lit windows are replaced by their own average:
// the share of lit glass in the cell. Coverage of a lit window never exceeds what it would cover un-blurred, nothing shimmers.
export function blurAmount(footprint) {
  const t = Math.min(1, Math.max(0, (footprint - 0.12) / (0.5 - 0.12)));
  return t * t * (3 - 2 * t);
}
export const farWindowEmission = (lit, blur, litFrac, glow) => FAR_WINDOW_GAIN * glow * ((1 - blur) * lit + blur * litFrac * WINDOW_AREA * 1.0);
// What the glass shows beyond its far limit for a lit pane (night 0..1, the glass uses lit = on * night).
export const glassFarEmission = (on, night) => GLASS_EMISSIVE_SCALE * GLASS_FAR_LIT_GAIN * on * night;
