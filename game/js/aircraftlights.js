// Aircraft lights (29-11): the pure logic. A plane or helicopter has its own light set and nothing like a car's
// headlights: red and green navigation lights on the wing tips (port, starboard) and a white one at the tail,
// two short white strobe flashes on the tips, a red anticollision beacon on the fin, a landing light and a weaker
// taxi light. No THREE and no imports besides aircraftdamage.js (read only): aircraftlights3d.js draws it with
// glow sprites. Everything is derived locally from the flags a vehicle already has (occupied, throttle, rotor,
// height, speed, damage zones, night), so a guest in Samen spelen sees the same lights with no extra message.
import { airKind, zonesOf, lostParts } from './aircraftdamage.js';

export const STROBE_PERIOD = 1.2;                     // s: two short flashes per period
export const STROBE_FLASHES = [[0, 0.07], [0.17, 0.24]]; // [start, end] inside a period
export const BEACON_PERIOD = 1.0;                     // s: one flash per second
export const BEACON_ON = 0.16;
export const EDGE = 0.012;                            // soft rise/fall (s)
export const LANDING_AGL = 300;                       // m: below this the landing light comes on by itself (plane)
export const TAKEOFF_SPEED = 10;                      // m/s: from here on the ground the landing light burns (take-off run)
export const LEVEL_DAY = 0.4;                         // brightness in full daylight, 1 at night
export const NAV_NIGHT_FROM = 0.25;                   // night factor from which the nav lights burn on the ground
export const SPRITES_PER_AIRCRAFT = 10;               // hard cap (drawn by aircraftlights3d.js)
export const MIN_ANGLE = 0.004;                       // rad: a lamp never gets smaller than this on screen (see turbinebeacon.js)

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const num = (n, d) => (Number.isFinite(n) ? n : d);

// 0..1 envelope of a pulse that is on between a and b (seconds) at phase ph
function pulse(ph, a, b) {
  return smooth(a - EDGE, a + EDGE, ph) * (1 - smooth(b - EDGE, b + EDGE, ph));
}

// two short flashes per 1.2 s (white strobe on the wing tips)
export function strobePulse(t) {
  const ph = ((t % STROBE_PERIOD) + STROBE_PERIOD) % STROBE_PERIOD;
  let k = 0;
  for (const [a, b] of STROBE_FLASHES) k = Math.max(k, pulse(ph, a, b));
  return k;
}

// one flash per second (red anticollision beacon)
export function beaconPulse(t) {
  const ph = ((t % BEACON_PERIOD) + BEACON_PERIOD) % BEACON_PERIOD;
  return pulse(ph, 0.02, 0.02 + BEACON_ON);
}

// brightness from the night factor (0 day .. 1 night)
export function lightLevel(night) {
  const n = clamp01(num(night, 0));
  return LEVEL_DAY + (1 - LEVEL_DAY) * n;
}

// size (m) of a lamp sprite at a distance: its own size up close, a minimum angle far away
export function lampSize(base, dist, k = 1) {
  return Math.max(base, MIN_ANGLE * k * Math.max(0, dist));
}

function agl(v) {
  const g = Number.isFinite(v.groundZ) ? v.groundZ : null;
  if (g === null) return v.onGround ? 0 : 50;
  return Math.max(0, num(v.z, g) - g);
}

// What is on, from the state of the vehicle alone. `night` is world.dayNight.night (0..1).
export function aircraftLightState(v, night = 0) {
  const kind = airKind(v);
  const off = { kind, master: false, engine: false, nav: false, tipL: false, tipR: false, strobe: false, beacon: false, landing: false, taxi: false, agl: 0 };
  if (!kind || v.wrecked || v.sinking) return off;
  const zs = zonesOf(v);
  const lost = new Set(lostParts(v));
  const onGround = v.onGround !== false && !v.airborne;
  const speed = Math.abs(num(v.speed, 0));
  const occupied = !!v.driver;
  const dead = zs.motor <= 5 || !!v.disabled;
  let engine;
  if (kind === 'plane') engine = !dead && (occupied || num(v.throttle, 0) > 0.02 || !onGround || speed > 0.5);
  else engine = !dead && num(v.rotor, 0) > 0.05;
  const master = engine || occupied || !onGround; // the battery: the pilot sits in it, or it is flying
  const h = agl(v);
  const nav = master && (night > NAV_NIGHT_FROM || !onGround);
  const auto = kind === 'plane' && master && ((onGround && engine && speed > TAKEOFF_SPEED) || (!onGround && h < LANDING_AGL));
  const ov = v.airLandingOverride;
  const landing = master && (ov === 'on' ? true : ov === 'off' ? false : auto);
  const taxi = kind === 'plane' && engine && onGround && speed <= TAKEOFF_SPEED && !landing;
  return {
    kind, master, engine, nav, agl: h, auto,
    tipL: nav && !lost.has('tipL'), tipR: nav && !lost.has('tipR'),
    strobe: engine, beacon: engine, landing, taxi,
  };
}

// The L key in an aircraft: flips the landing light; an override equal to the automatic rule is dropped again.
export function toggleLandingLight(v, night = 0) {
  const now = aircraftLightState(v, night);
  if (!now.master) return false;
  const want = !now.landing;
  v.airLandingOverride = want === !!now.auto ? null : (want ? 'on' : 'off');
  return want;
}

// Per lamp intensity 0..1 at time t (seconds). `phase` desynchronises aircraft (vehicle id).
export function aircraftLightLevels(v, night, t, phase = 0) {
  const s = aircraftLightState(v, night);
  const k = lightLevel(night);
  const hi = s.nav ? 1 : 0;
  const st = s.strobe ? strobePulse(t + phase) : 0;
  const bc = s.beacon ? beaconPulse(t + phase * 0.7) : 0;
  return {
    state: s,
    navL: s.tipL ? k : 0,
    navR: s.tipR ? k : 0,
    navTail: hi * k,
    strobeL: s.tipL ? st * k : 0,
    strobeR: s.tipR ? st * k : 0,
    beacon: bc * k,
    landing: s.landing ? k : 0,
    taxi: s.taxi ? k * 0.55 : 0,
  };
}

// Where the lamps sit in the model (x forward, y up, z left; the same frame as plane3d.js and heli3d.js).
// Wing tip: the model's tips end at z = +-5.3, the lamp sits just outside.
export const ANCHORS = {
  plane: {
    navL: [0.5, 2.62, 5.36], navR: [0.5, 2.62, -5.36], navTail: [-3.7, 2.45, 0],
    strobeL: [0.3, 2.64, 5.34], strobeR: [0.3, 2.64, -5.34], beacon: [-3.25, 3.12, 0],
    landing: [1.3, 2.45, 1.6], taxi: [3.45, 0.95, 0],
  },
  heli: {
    navL: [0.35, 1.25, 1.0], navR: [0.35, 1.25, -1.0], navTail: [-4.75, 2.05, 0],
    strobeL: null, strobeR: null, beacon: [-4.4, 2.3, 0],
    landing: [1.75, 0.55, 0], taxi: null,
  },
};
export const COLORS = {
  navL: 0xff2418, navR: 0x28ff6a, navTail: 0xfff4e0, strobeL: 0xffffff, strobeR: 0xffffff,
  beacon: 0xff1c10, landing: 0xfff1d6, taxi: 0xffe7bf,
};
export const BASE_SIZE = { navL: 0.34, navR: 0.34, navTail: 0.3, strobeL: 0.75, strobeR: 0.75, beacon: 0.65, landing: 1.3, taxi: 0.8 };
// Strobes and the beacon must stay visible from far away; steady lamps get a smaller minimum.
export const MIN_ANGLE_K = { navL: 0.8, navR: 0.8, navTail: 0.7, strobeL: 1.6, strobeR: 1.6, beacon: 1.3, landing: 1.2, taxi: 0.8 };

// Landing light on the ground: how far ahead the light spot lies (m), steeper for a low plane.
export function spotAhead(aglM) {
  return Math.min(70, Math.max(12, aglM / Math.tan(0.21)));
}
