// A vehicle hits a pedestrian: how hard the body is thrown, how long it lies there and what
// is shown. Pure: no THREE, no world. pedestrians.js checkVehicleImpact feeds it the speed, the
// footprint of the vehicle and the push direction; the result goes to ragdoll.js knockDown, the
// comic effects (knockfx3d.js) and gore3d.js.
//
// Three tiers by speed: a bump (slow car or bike: tumbles, gets up), a fling (clearly thrown,
// a hat or shoe flies off, a spray of blood) and a run-over (fast: thrown high and far, from
// GIB_SPEED the body bursts into chunks). Owner decision 29-11 (ADR 0057): blood and gore may be
// shown outside PvP for made-up NPCs, behind the setting "Geweld en bloed tonen"; never for
// minors, no lasting loss. With the setting off the same ragdoll and comic effects remain.

export const HIT_MIN_SPEED = 4;     // m/s: slower than this a vehicle only pushes
export const FLING_SPEED = 7;       // m/s: from here on a clear fling
export const OVERRUN_SPEED = 12.5;  // m/s (45 km/h, gore3d GIB_SPEED): a fast hit
export const MAX_LAUNCH = 20;       // m/s horizontal, whatever the speed or mass
export const MAX_LIFT = 9;          // m/s upward (callers' unit, ragdoll.js scales it)
export const MAX_LIE = 5;           // s on the ground at most
export const PED_MASS_PROXY = 1.4;  // footprint area (m2) of a person, as vehicle.js vehicleMass
export const LOOSE_MAX = 12;        // loose hats/shoes alive at once (knockfx3d.js pool)
export const GORE_QUEUE_MAX = 16;   // queued gore events (gore3d.js) in one frame
export const GORE_LIFE_MAX = 30;    // s: no splat, pool or chunk stays longer

export function hitTier(speed) {
  const s = Math.abs(speed);
  if (!(s >= HIT_MIN_SPEED)) return 'none';
  return s < FLING_SPEED ? 'bump' : s < OVERRUN_SPEED ? 'fling' : 'overrun';
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const finite = (v, d = 0) => (Number.isFinite(v) ? v : d);

// Never gore on anyone who could be a minor: an explicit flag or a small body. The pedestrian pool
// holds no children today; this keeps it so when someone adds a model.
export function isMinorPed(ped) {
  if (!ped) return false;
  if (ped.child || ped.minor || ped.kid) return true;   // een vlag blijft een reden voor geen gore; er bestaan geen minderjarige personages (leeftijd.js), 'young' is een student
  const a = String(ped.age || (ped.look && ped.look.age) || '').toLowerCase();
  if (a === 'child' || a === 'kid' || a === 'minor' || a === 'toddler') return true;
  return Number.isFinite(ped.scale) && ped.scale < 0.8;
}

// speed: signed m/s of the vehicle; angle: its heading; mass: footprint area (m2) of the vehicle;
// nx, ny: the unit push direction away from the vehicle; light: bike or scooter.
// -> { tier, vx, vy, vz, lieFor, koFor, groggyFor, loose } (vz in the units of knockDown's `vz`)
export function vehicleHitLaunch({ speed = 0, angle = 0, mass = 6, nx = 0, ny = 0, light = false, rnd = Math.random } = {}) {
  const sp = Math.abs(finite(speed));
  const tier = hitTier(sp);
  if (tier === 'none') return { tier, vx: 0, vy: 0, vz: 0, lieFor: 0, koFor: 0, groggyFor: 0, loose: 0 };
  const m = clamp(finite(mass, 6), 0.3, 40);
  // momentum shared with the body: a bus carries a person along, a bike mostly bounces off
  const share = clamp(m / (m + PED_MASS_PROXY), 0.3, 0.97);
  const sgn = finite(speed) < 0 ? -1 : 1;
  const away = sp * 0.35;
  let vx = Math.cos(finite(angle)) * sgn * sp * share + finite(nx) * away;
  let vy = Math.sin(finite(angle)) * sgn * sp * share + finite(ny) * away;
  const h = Math.hypot(vx, vy);
  if (h > MAX_LAUNCH) { vx *= MAX_LAUNCH / h; vy *= MAX_LAUNCH / h; }
  // bump: a little hop; fling and run-over: the high cartoon launch
  let vz = tier === 'bump' ? (light ? 0.8 : 1.2) + sp * 0.22 : tier === 'fling' ? 2.4 + sp * 0.3 : 3.6 + sp * 0.32;
  if (light) vz *= 0.7;
  vz = clamp(vz, 0, MAX_LIFT);
  const lieFor = clamp(tier === 'bump' ? 1.2 + rnd() * 0.8 : tier === 'fling' ? 2.4 + rnd() : 3.2 + rnd() * 1.3, 0.5, MAX_LIE);
  const loose = light || tier === 'bump' ? 0 : tier === 'fling' ? 1 : 2;
  return { tier, vx, vy, vz, lieFor, koFor: lieFor, groggyFor: lieFor + 2.5, loose };
}

// What gore a hit shows. dead: the ped's health ran out (existing rules: fast cars kill).
// -> { gib, bleed, spray (0..1, 0 = none), carBlood }. Off (setting) or a minor: all empty, the
// ragdoll and comic effects stay. Bikes and scooters spray but never burst a body.
export function gorePlan({ tier, dead = false, light = false, goreOn = true, minor = false } = {}) {
  const none = { gib: false, bleed: false, spray: 0, carBlood: false };
  if (!goreOn || minor || tier === 'none' || tier === 'bump') return none;
  if (tier === 'fling') return { gib: false, bleed: dead, spray: dead ? 0.5 : 0.3, carBlood: dead && !light };
  return { gib: dead && !light, bleed: dead, spray: 1, carBlood: !light };
}

// Body-centre flight with the same shape as ragdoll.js (gravity, one soft bounce, ground
// friction, sleep) so a test can prove the launch never sinks, flies off or goes NaN.
export function simulateFlight(l, { dt = 1 / 60, maxT = 8, g = 9.8, liftK = Math.sqrt(9.8 / 13), floor = 0, start = 1.0 } = {}) {
  let x = 0, y = 0, z = start, vx = finite(l.vx), vy = finite(l.vy), vz = finite(l.vz) * liftK;
  let t = 0, maxH = z, minZ = z, bounces = 0, still = 0;
  while (t < maxT) {
    vz -= g * dt;
    x += vx * dt; y += vy * dt; z += vz * dt;
    if (z < floor + 0.15) {
      z = floor + 0.15;
      if (vz < -0.8) { vz = -vz * 0.25; bounces++; } else vz = 0;
      const f = Math.exp(-3.2 * dt);
      vx *= f; vy *= f;
    }
    maxH = Math.max(maxH, z); minZ = Math.min(minZ, z);
    if (Math.hypot(vx, vy) < 0.15 && z <= floor + 0.16 && vz === 0) still += dt; else still = 0;
    t += dt;
    if (still > 0.5) break;
  }
  return { x, y, z, t, maxDist: Math.hypot(x, y), maxH, minZ, bounces, resting: still > 0.5 };
}

// Slot for the next loose hat or shoe in a ring of LOOSE_MAX (knockfx3d.js): never beyond the pool.
export function nextLooseSlot(next) {
  const i = Number.isFinite(next) ? (next | 0) : 0;
  return ((i % LOOSE_MAX) + LOOSE_MAX) % LOOSE_MAX;
}
