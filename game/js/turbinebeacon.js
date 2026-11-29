// The red aviation light on the nacelle of every wind turbine: one global clock
// (all turbines of the province flash at the same instant, as the real ones do),
// 40 flashes a minute, 0.6 s on. Strong at night and dusk, soft by day (it is
// always summer, so the day level is never zero). Pure functions, no THREE: the
// shader in farprops.js is built from the same constants and the test reads both.

export const WIND_LIGHT_PER_MIN = 40;
export const WIND_LIGHT_PERIOD = 60 / WIND_LIGHT_PER_MIN; // 1.5 s
export const WIND_LIGHT_ON = 0.6; // seconds of light per flash
export const WIND_LIGHT_EDGE = 0.05; // soft rise and fall (s), no hard pop
export const WIND_LIGHT_DAY = 0.25; // level in full daylight
export const WIND_LIGHT_NIGHT = 1.0;
export const WIND_LIGHT_MIN_ANGLE = 0.0032; // smallest visible radius (rad of view, about 3 px on a 1080p view)
export const WIND_LIGHT_NEAR_R = 0.55; // metres, the lamp's own radius up close
// Offset of the lamp on the nacelle in the turbine's local frame, per metre of
// hub scale (turbineTowerGeometry: nacelle top at TURBINE_HUB + 2.1 over x -3.2..7).
export const WIND_LIGHT_LOCAL = { x: 4.6, y: 2.3 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// 0..1 flash envelope at time t (seconds, world.time)
export function windLightBlink(t) {
  const ph = ((t % WIND_LIGHT_PERIOD) + WIND_LIGHT_PERIOD) % WIND_LIGHT_PERIOD;
  return smooth(0, WIND_LIGHT_EDGE, ph) * (1 - smooth(WIND_LIGHT_ON - WIND_LIGHT_EDGE, WIND_LIGHT_ON, ph));
}

// brightness level from the night factor (0 day .. 1 night, world.dayNight.night)
export function windLightLevel(night) {
  const n = Number.isFinite(night) ? clamp01(night) : 0;
  return WIND_LIGHT_DAY + (WIND_LIGHT_NIGHT - WIND_LIGHT_DAY) * n;
}

// radius in metres drawn at a distance: the lamp up close, a minimum angular size far away
export function windLightRadius(dist) {
  return Math.max(WIND_LIGHT_NEAR_R, WIND_LIGHT_MIN_ANGLE * Math.max(0, dist));
}

// where the lamp of a turbine at (x, y) with hub height `hub` sits: [x, h, y] in world space
export function windLightPosition(x, y, hub, hubRef, windYaw) {
  const s = hub / hubRef;
  const c = Math.cos(windYaw), sn = Math.sin(windYaw);
  const lx = WIND_LIGHT_LOCAL.x * s;
  return [x + lx * c, (hubRef + WIND_LIGHT_LOCAL.y) * s, y + lx * sn];
}
