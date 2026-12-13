// Weight, braking and reversing behaviour of the tractor with a semitrailer (#1572). Pure: no DOM, no THREE, no clock, no storage.
// semitrailer.js (loadedHandling) knows one mass factor per trailer kind; this module adds the real load in tonnes (from the order, vrachtbeurs.js),
// the slope of the road, a speed limit for dangerous and oversize loads, the braking distance a driver needs to plan with, and an assist for
// reversing the trailer against a loading door (freightdock.js), with three levels: off, hints, steering help.
// scripts/vrachtgedrag_test.mjs.
//
// Samen spelen: the numbers are per truck; a second player in the same truck sees the same handling because it follows the truck's own load.
import { KIND_SPEED } from './vrachtbeurs.js';
import { TRAILER_KINDS } from './semitrailer.js';

export const TRACTOR_T = 8;           // t: the tractor itself
export const REF_T = 18;              // t: the total mass the base handling (shopdata.js truck) is tuned for
export const G = 9.81;
export const REACTION_S = 0.7;        // s: a rested driver's reaction time before the brakes bite
export const DRY_FRICTION = 0.7;      // never brake harder than the tyres allow

const getal = (v) => (Number.isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Empty weight of a trailer kind in tonnes.
export const EMPTY_T = Object.freeze({ koel: 7.5, zeil: 6, bak: 5.5 });
export const emptyTons = (kind) => EMPTY_T[kind] || EMPTY_T.zeil;

// Total mass (t): tractor + trailer + payload; `coupled` false gives the tractor alone.
export function totalMass(kind, payloadT, coupled = true) {
  if (!coupled) return TRACTOR_T;
  return TRACTOR_T + emptyTons(kind) + clamp(getal(payloadT), 0, 40);
}

// The handling of the truck for a mass, a slope (rise over run, positive = uphill) and an optional load kind. `base` is the tractor's own
// {maxSpeed, accel, brake, turnRate}. Heavier: slower acceleration, longer braking, wider turning; uphill costs acceleration, downhill adds speed
// that the brakes must hold; dangerous and oversize loads carry a speed limit.
export function massHandling(base, totalT, { slope = 0, kind = 'normal' } = {}) {
  const ratio = REF_T / clamp(getal(totalT) || REF_T, 4, 60);
  const s = clamp(getal(slope), -0.15, 0.15);
  const limit = KIND_SPEED[kind] || 0;
  const maxSpeed = limit > 0 ? Math.min(base.maxSpeed, limit) : base.maxSpeed;
  return {
    maxSpeed: maxSpeed * (s > 0.04 ? 1 - Math.min(0.3, (s - 0.04) * 2.5) : 1),
    accel: Math.max(0.4, base.accel * clamp(ratio, 0.25, 1.25) - G * Math.max(0, s) * 0.6 + G * Math.min(0, s) * 0.3),
    brake: Math.max(2, base.brake * clamp(Math.sqrt(ratio), 0.45, 1.1) - G * Math.max(0, -s) * 0.6),
    turnRate: base.turnRate * clamp(Math.pow(ratio, 0.25), 0.7, 1.05),
  };
}

// Braking distance in metres from speed v (m/s) with a deceleration, plus the reaction distance of the driver.
// `fatigue` 0..1 (vrachtrijden.js) lengthens the reaction time.
export function stoppingDistance(v, brake, { fatigue = 0 } = {}) {
  const sp = Math.max(0, getal(v));
  const a = clamp(getal(brake), 0.5, DRY_FRICTION * G);
  return sp * (REACTION_S * (1 + clamp(getal(fatigue), 0, 1))) + (sp * sp) / (2 * a);
}

// The speed from which the truck can stop within `dist` metres: what a safe approach to a junction or a loading door looks like.
export function safeSpeed(dist, brake, opts = {}) {
  let lo = 0, hi = 40;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (stoppingDistance(mid, brake, opts) <= Math.max(0, getal(dist))) lo = mid; else hi = mid;
  }
  return Math.round(lo * 100) / 100;
}

// The damage a hard stop does to a load: only a sudden loss of speed counts, and a fragile load takes it harder.
export function shockDamage(dropMs, kind = 'normal') {
  const d = Math.max(0, getal(dropMs));
  if (d < 3.5) return 0;
  const f = kind === 'fragile' ? 2 : kind === 'dangerous' ? 1.5 : 1;
  return Math.min(40, Math.round((d - 3.5) * 3 * f));
}

// --- reversing assist ---------------------------------------------------------------------------------------------------------------------------

export const ASSIST = Object.freeze({ off: 0, hints: 1, steer: 2 });

// Advice for reversing a trailer against a loading door. Works in the frame of the door: u runs out of the wall along dock.angle, w to the left.
// A cascade: the sideways error of the trailer's rear gives a target heading of the trailer, that heading error a target heading of the tractor
// (reversing a trailer is unstable, so the hitch angle follows the error with the opposite sign), and that gives the steering. `steer` is -1..1
// in the forward convention (positive = left); `level` is the assist level: with 'hints' only the text, with 'steer' also the steering value.
export function reverseAdvice(tractor, tr, dock, level = ASSIST.hints) {
  if (!tractor || !tr || !dock) return { steer: 0, text: '', done: false };
  const c = Math.cos(dock.angle), s = Math.sin(dock.angle);
  const L = tr.spec.axle, len = tr.spec.len;
  // rear of the trailer: the back end of the box, behind the kingpin
  const rx = tr.kx - Math.cos(tr.angle) * (len - 1.2), ry = tr.ky - Math.sin(tr.angle) * (len - 1.2);
  const dx = rx - dock.x, dy = ry - dock.y;
  const u = dx * c + dy * s, w = -dx * s + dy * c;
  const psi = wrap(tr.angle - dock.angle), theta = wrap(tractor.angle - dock.angle);
  // the further from the door, the more the trailer may lean to correct the sideways error
  const lean = clamp(Math.abs(u) / 14, 0.1, 0.45);
  const psiTarget = clamp(0.22 * w, -lean, lean);
  const phiTarget = clamp(1.6 * (psiTarget - psi), -0.9, 0.9);   // wanted hitch angle (tractor minus trailer heading)
  const thetaTarget = psi - phiTarget;
  const eTheta = wrap(thetaTarget - theta);
  const steer = clamp(-1.8 * eTheta, -1, 1);
  const done = u <= 2.2 && Math.abs(psi) <= 0.35;
  let text = 'Achteruit, rustig';
  if (done) text = 'Stop: je staat tegen de laaddeur';
  else if (Math.abs(w) > 1.5) text = w > 0 ? 'Je achterkant staat links van de deur: stuur de oplegger naar rechts' : 'Je achterkant staat rechts van de deur: stuur de oplegger naar links';
  else if (Math.abs(psi) > 0.3) text = 'Zet de oplegger recht';
  const out = { steer: level >= ASSIST.steer ? Math.round(steer * 1000) / 1000 : 0, text: level >= ASSIST.hints ? text : '', done, u, w, psi };
  return out;
}

// Whether a trailer kind is known: guards against a contract that names a trailer the mesh does not have.
export const knownTrailer = (kind) => Object.prototype.hasOwnProperty.call(TRAILER_KINDS, kind);
