// Hold the speed (golf4-g1, audit vracht #7 and boerderij #1): one key (0) holds the speed you are doing, a gentle gas keeps it, gas
// above it or the brake (or the handbrake) lets go. On the tractor it holds the working speed so you only steer; for a truck it holds
// a long stretch, with a limiter at the limit of the road under the wheels (speedlimit.js) so the cruise control never speeds. It is
// not a retarder: the engine brake is a number of the gearbox and a key for it is for later. Per vehicle (v.hold), per player;
// a guest at the wheel has it through the second button byte of the input message (net/codec.js, multiplayerdrivebuttons.js DRIVE_X_CRUISE, #1633).
export const HOLD_MIN_MS = 2.5;   // m/s: below this there is nothing to hold (walking pace)
const HOLD_BAND = 0.6;     // m/s under the target: full gas; above: nothing; in between feathered
export const HOLD_TEXT = { aan: 'Snelheid vasthouden aan', uit: 'Snelheid vasthouden uit', los: 'Snelheid vasthouden los', geen: 'Te langzaam om vast te houden' };

// The key: on at the current speed, or off. limitMs: the limit of the road (m/s, 0 unknown); the hold never goes above it.
export function toggleHold(v, limitMs = 0) {
  if (!v) return null;
  if (v.hold) { v.hold = 0; return HOLD_TEXT.uit; }
  const s = v.speed || 0;
  if (s < HOLD_MIN_MS) return HOLD_TEXT.geen;
  v.hold = limitMs > 0 ? Math.min(s, limitMs) : s;
  return HOLD_TEXT.aan;
}
// Every frame, for the vehicle the player drives: the gas that keeps the speed. input: the pedals as driveVehicle read them
// ({ gas: -1..1 (negative ay is forward), brake: handbrake or reverse }). Returns the throttle to use (the input's own when it is not holding).
export function holdThrottle(v, ownThrottle, { brake = false } = {}) {
  if (!v || !v.hold) return { throttle: ownThrottle, released: false };
  const s = v.speed || 0;
  if (brake || ownThrottle < 0 || s < HOLD_MIN_MS * 0.5) { v.hold = 0; return { throttle: ownThrottle, released: true }; }
  if (ownThrottle > 0 && s >= v.hold) { v.hold = s; return { throttle: ownThrottle, released: false }; } // more gas: the new speed is held
  const room = (v.hold - s) / HOLD_BAND;
  return { throttle: Math.max(0, Math.min(1, room)), released: false };
}
// A limiter: the hold follows a lower limit down (a road with a lower limit), never up
export function limitHold(v, limitMs) {
  if (v && v.hold && limitMs > 0 && v.hold > limitMs) v.hold = limitMs;
}
