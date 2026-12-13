// Atmosphere (13-12, golf3-f4): a height haze on top of the linear distance fog, with a warm in-scatter towards the sun.
// The linear fog only hides the edge of the drawn world: everything nearer has no aerial perspective at all, so a view from a
// roof or a helicopter reads as a flat model and morning mist is a wall instead of a layer over the fields.
// The haze is the closed-form integral of a density that falls off exponentially with height (density * exp(-falloff * h)) along
// the view ray: no ray march, no extra pass, no depth texture. Pure numbers, no THREE: atmosphere3d.js packs the result
// into one shared uniform and patches the fog chunks; hazeFactor() is the reference of that GLSL for the tests.

// 12 floats, three vec4 in the shader (gdeAtmo[3]):
//   [0..2] sun direction in world space, [3] haze density at the base height (per metre; 0 switches the haze off)
//   [4..6] in-scatter colour (linear), [7] in-scatter strength (0..1)
//   [8] height falloff (per metre), [9] base height (m), [10] largest haze opacity (0..1), [11] spare
export const ATMO_SLOTS = 12;

// Per quality level: the haze itself costs a handful of instructions per fragment and is part of the look, so it is on everywhere;
// only the in-scatter (one pow per fragment) is left out on 'laag'.
export const ATMO_LEVELS = {
  laag: { haze: 1, scatter: 0 },
  middel: { haze: 1, scatter: 1 },
  hoog: { haze: 1, scatter: 1 },
};

export const ATMO = {
  // a clear summer day at ground level: about 16% haze at 300 m, 45% at 1 km
  dayDensity: 6e-4,
  dayFalloff: 1 / 110, // the haze layer is about 110 m thick by day
  // golden hour: the low sun lights more of the dust; almost twice the density, a slightly lower layer
  lowSunDensity: 1.8,
  lowSunFalloff: 1 / 80,
  // night: the lamps and the stars stay crisp
  nightDensity: 0.55,
  // mist (weather.mist 0..1): a dense layer that lies low over the fields; a camera above it looks over it
  mistDensity: 4e-3,
  mistFalloff: 1 / 22,
  // heat (weather.summer.heat 0..1): a hot afternoon is hazier
  heatDensity: 0.6,
  // rain already has its own fog; the haze thickens only a little
  stormDensity: 0.5,
  maxOpacity: 0.92,
  scatterDay: 0.18,
  scatterLowSun: 0.62,
  scatterPower: 6,
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const num = (v) => (Number.isFinite(v) ? v : 0);

// ctx: { elevation (deg), night 0..1, mist 0..1, overcast 0..1, storm 0..1, heat 0..1, level, off }
// out: { density, falloff, base, maxOpacity, scatter, lowSun }
export function atmosphereParams(ctx, out = {}) {
  const lvl = ATMO_LEVELS[ctx.level] || ATMO_LEVELS.middel;
  const elev = num(ctx.elevation);
  const night = clamp01(num(ctx.night));
  const mist = clamp01(num(ctx.mist));
  const storm = clamp01(num(ctx.storm));
  const heat = clamp01(num(ctx.heat));
  const overcast = clamp01(num(ctx.overcast));
  // 1 with the sun between the horizon and about 4 degrees, 0 from 22 degrees up and at night
  const lowSun = smooth(22, 4, elev) * (1 - night);
  let density = ATMO.dayDensity * (1 + (ATMO.lowSunDensity - 1) * lowSun) * (1 + ATMO.heatDensity * heat) * (1 + ATMO.stormDensity * storm);
  density *= 1 - (1 - ATMO.nightDensity) * night;
  let falloff = ATMO.dayFalloff + (ATMO.lowSunFalloff - ATMO.dayFalloff) * lowSun;
  if (mist > 0) {
    // the two layers are blended by their share of the density at the ground, so a little mist does not lower the whole layer
    const md = ATMO.mistDensity * mist * mist;
    const share = md / (md + density);
    falloff += (ATMO.mistFalloff - falloff) * share;
    density += md;
  }
  out.density = ctx.off ? 0 : density * lvl.haze;
  out.falloff = falloff;
  out.base = 0;
  out.maxOpacity = ATMO.maxOpacity;
  // no warm glow under a closed sky, in mist or at night
  const open = (1 - overcast) * (1 - mist) * (1 - storm) * (1 - night);
  out.scatter = ctx.off ? 0 : lvl.scatter * open * (ATMO.scatterDay + (ATMO.scatterLowSun - ATMO.scatterDay) * lowSun);
  out.lowSun = lowSun;
  return out;
}

// The optical depth of the haze along a ray that starts camH above the base, is dist long and ends dy higher (negative: lower).
// The same formula as gdeHaze in atmosphere3d.js.
export function hazeDepth(p, camH, dist, dy) {
  const t = Math.max(-9, Math.min(30, p.falloff * dy));
  const slope = Math.abs(t) < 1e-3 ? 1 - t * 0.5 : (1 - Math.exp(-t)) / t;
  return p.density * Math.exp(-p.falloff * Math.max(0, camH)) * dist * slope;
}

// 0..maxOpacity: the share of the fog colour over the fragment.
export function hazeFactor(p, camY, dist, dy) {
  if (!(p.density > 0)) return 0;
  return (1 - Math.exp(-hazeDepth(p, camY - p.base, dist, dy))) * p.maxOpacity;
}

// The linear fog and the haze together (what fog_fragment mixes with): neither hides less than it did alone.
export function combineFog(linear, haze) {
  return 1 - (1 - clamp01(linear)) * (1 - clamp01(haze));
}

// Packs the parameters into the shared array; sunDir and scatterColor are { x, y, z } and { r, g, b } (linear).
export function packAtmosphere(arr, p, sunDir, scatterColor) {
  arr[0] = sunDir.x; arr[1] = sunDir.y; arr[2] = sunDir.z; arr[3] = p.density;
  arr[4] = scatterColor.r; arr[5] = scatterColor.g; arr[6] = scatterColor.b; arr[7] = p.scatter;
  arr[8] = p.falloff; arr[9] = p.base; arr[10] = p.maxOpacity; arr[11] = 0;
  return arr;
}
