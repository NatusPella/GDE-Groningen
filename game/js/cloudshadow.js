// Cloud shadows over the land (13-12, golf3-f4): the clouds of the sky shader (cloudsky.js) drift over a flat province, but the sun
// lit every field alike. The sun's light is now dimmed under a drifting pattern that follows the same wind, the same cover and
// the same wrap as the sky's clouds, so light and shade move over the fields, the roofs and the water with the clouds above.
// Two octaves of periodic value noise per lit fragment in the light chunk (atmosphere3d.js): no texture, no pass, no shadow map.
// Pure numbers, no THREE; cloudShade() is the reference of the shader for the tests.

export const CLOUD_SHADOW = {
  height: 1400, // m: the height of the cloud deck the shadows fall from
  // the sky samples its noise at 0.9 * 0.46 / 1.16 = 0.357 texture repeats per (distance / height) around the zenith: one repeat of
  // the pattern spans height / 0.357 m on the ground, and the wind offset of the sky (uCloudA.xy, wraps at 1) shifts it by that much
  skyScale: 0.357,
  cells: [10, 26], // noise cells per repeat: about 390 m and 150 m; whole numbers, so the wrap of the wind offset is seamless
  weights: [0.68, 0.32], // as the sky mixes its two samples
  soft: 0.12, // the width of the edge in noise units (crisper than the sky's 0.2: a shadow on the ground has a clearer edge than a cloud)
  strength: 0.6, // the share of the sun's light a cloud takes; the sky's own light (hemisphere, environment) stays
  minSunY: 0.2, // a low sun throws the shadows no further than this slope (they would otherwise race over the land)
  levels: { laag: 0, middel: 1, hoog: 1 },
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// The sky's threshold for a cover of z (cloudsky.js cloudDens).
export function cloudThreshold(z) {
  const k = z * z * (3 - 2 * z) * 0.35 + z * 0.65;
  return 0.8 + (-0.02 - 0.8) * k;
}

// ctx: { cover (uCloudA.z), driftX, driftY (uCloudA.xy), alpha (uCloudAlpha), daylight 0..1, mist 0..1, sunX, sunY, sunZ, level, off }
// out: { offX, offZ, invPeriod, strength, threshold }
export function cloudShadowParams(ctx, out = {}) {
  const period = CLOUD_SHADOW.height / CLOUD_SHADOW.skyScale;
  const sy = Math.max(CLOUD_SHADOW.minSunY, ctx.sunY || 0);
  // the point on the deck between a spot on the ground and the sun
  out.offX = (ctx.driftX || 0) + ((ctx.sunX || 0) / sy) * CLOUD_SHADOW.height / period;
  out.offZ = (ctx.driftY || 0) + ((ctx.sunZ || 0) / sy) * CLOUD_SHADOW.height / period;
  out.invPeriod = 1 / period;
  const cover = clamp01(ctx.cover || 0);
  // under a closed deck the weather has dimmed the sun already (weather.js): the pattern fades out, it never dims twice
  const open = 1 - smooth(0.55, 0.95, cover);
  const lvl = CLOUD_SHADOW.levels[ctx.level] ?? 1;
  out.strength = ctx.off ? 0 : CLOUD_SHADOW.strength * open * clamp01(ctx.daylight ?? 1) * clamp01(ctx.alpha ?? 1) * (1 - clamp01(ctx.mist || 0)) * lvl;
  out.threshold = cloudThreshold(cover);
  return out;
}

const fract = (v) => v - Math.floor(v);
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const mod = (v, n) => v - n * Math.floor(v / n);
function noise(qx, qy, n) {
  const gx = qx * n, gy = qy * n, ix = Math.floor(gx), iy = Math.floor(gy);
  let fx = gx - ix, fy = gy - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(mod(ix, n), mod(iy, n)), b = hash(mod(ix + 1, n), mod(iy, n)), c = hash(mod(ix, n), mod(iy + 1, n)), d = hash(mod(ix + 1, n), mod(iy + 1, n));
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

// 0..1: the density of the cloud above the world point (x, z).
export function cloudDensity(p, x, z) {
  const qx = x * p.invPeriod + p.offX, qy = z * p.invPeriod + p.offZ;
  const n = noise(qx, qy, CLOUD_SHADOW.cells[0]) * CLOUD_SHADOW.weights[0] + noise(qx + 0.37, qy + 0.11, CLOUD_SHADOW.cells[1]) * CLOUD_SHADOW.weights[1];
  return smooth(p.threshold, p.threshold + CLOUD_SHADOW.soft, n);
}

// The factor on the sun's light at (x, z): 1 in the open, 1 - strength under a cloud.
export function cloudShade(p, x, z) {
  if (!(p.strength > 0)) return 1;
  return 1 - p.strength * cloudDensity(p, x, z);
}
