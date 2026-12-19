// Samen spelen: the buttons of a guest who drives (golf4-g1, audit 3 B1). A guest at the wheel only had stick, gas, brake,
// handbrake and Shift; the horn, the turn signals, manual shifting and the bike tricks were for the host alone. The guest's
// input message has one button byte (coopspeler.js KNOP_*). On foot its bits are run, handbrake, jump, crouch, attack and
// aim; in a vehicle the last four mean nothing (coopnet.js already sent them as 0 there), so behind the wheel the same byte
// carries the vehicle keys. No new message and no new field: an older host simply ignores the extra bits.
//   bit 0 Shift (sprint, wheelie)       bit 4 turn signal left   (held a moment; both bits = hazards)
//   bit 1 Space (handbrake)             bit 5 turn signal right
//   bit 2 H (horn)                      bit 6 shift up   (flips on every press)
//   bit 3 Ctrl (bike trick)             bit 7 shift down (flips on every press)
// The high beam (L) has no bit of its own: an automatic driver never sends gear keys, so for him both gear bits flipping at
// once means L (a manual driver has no high beam on the wire: his gear bits are his gears).
// A tap lasts one frame and the input goes out less often than that, so a tap is never sent as a single frame: the turn
// signal is held for TAP_HOLD_S, and a gear change flips a bit that stays flipped. The host turns both back into "pressed
// this frame" by comparing with the byte before. Pure: no DOM, no world.
export const DRIVE_SHIFT = 1, DRIVE_HANDBRAKE = 2, DRIVE_HORN = 4, DRIVE_TRICK = 8, DRIVE_LEFT = 16, DRIVE_RIGHT = 32, DRIVE_GEAR_UP = 64, DRIVE_GEAR_DOWN = 128;
export const TAP_HOLD_S = 0.3;
// De tweede knoppenbyte (#1633, net/codec.js: 4 bits naast een versienibble): de eerste is vol. Bits flippen bij elke druk, net als het schakelen.
//   bit 0 het knopje van snelheid vasthouden / de werkcruise (de min-toets)
export const DRIVE_X_CRUISE = 1;

const down = (inp, k) => !!(inp && inp.isDown && inp.isDown(k));
const tapped = (inp, k) => !!(inp && inp.wasPressed && inp.wasPressed(k));

// The guest, every frame behind a wheel: his keys as the byte. st is kept by the caller ({}), manual: his own setting
// Schakelen is not automatic (only then do the gear keys go out, so an automatic driver never shifts by accident).
export function driveButtons(st, inp, dt = 0, { manual = false } = {}) {
  if (!st) return 0;
  st.holdT = Math.max(0, (st.holdT || 0) - (dt > 0 ? dt : 0));
  const kind = tapped(inp, 'p') ? DRIVE_LEFT | DRIVE_RIGHT : tapped(inp, '[') ? DRIVE_LEFT : tapped(inp, ']') ? DRIVE_RIGHT : 0;
  if (kind) { st.signal = kind; st.holdT = TAP_HOLD_S; }
  if (!st.holdT) st.signal = 0;
  if (!manual && tapped(inp, 'l')) st.gear = (st.gear || 0) ^ (DRIVE_GEAR_UP | DRIVE_GEAR_DOWN);
  if (manual) {
    if (tapped(inp, '.')) st.gear = (st.gear || 0) ^ DRIVE_GEAR_UP;
    if (tapped(inp, ',')) st.gear = (st.gear || 0) ^ DRIVE_GEAR_DOWN;
  }
  return (down(inp, 'shift') ? DRIVE_SHIFT : 0) | (down(inp, ' ') ? DRIVE_HANDBRAKE : 0) | (down(inp, 'h') ? DRIVE_HORN : 0) |
    (down(inp, 'control') ? DRIVE_TRICK : 0) | (st.signal || 0) | (st.gear || 0);
}
// De gast, elk beeld achter het stuur: de tweede byte. st is dezelfde bewaarplek als bij driveButtons.
export function driveExtra(st, inp) {
  if (!st) return 0;
  if (tapped(inp, '-')) st.extra = (st.extra || 0) ^ DRIVE_X_CRUISE;
  return (st.extra || 0) & 0x0f;
}
// Out of the vehicle: the next ride starts clean (the host takes the first byte of a ride as his baseline).
export function resetDriveButtons(st) { if (st) { st.holdT = 0; st.signal = 0; st.gear = 0; st.extra = 0; } }

// The host, once per frame per driving guest: which keys were pressed this frame. keep is any object that lives as long as
// the ride (the rider entry); the first byte of a ride is the baseline and presses nothing.
export function driveTaps(keep, buttons, { manual = false, extra = 0 } = {}) {
  const b = (buttons | 0) & 0xff, taps = {};
  if (!keep) return taps;
  const prev = keep.driveByte;
  keep.driveByte = b;
  const pe = keep.driveExtra, e = (extra | 0) & 0x0f;
  keep.driveExtra = e;
  if (prev == null) return taps;
  if (pe != null && ((e ^ pe) & DRIVE_X_CRUISE)) taps['-'] = true;   // de min-toets van de gast (snelheid vasthouden, de werkcruise)
  const sig = b & (DRIVE_LEFT | DRIVE_RIGHT), was = prev & (DRIVE_LEFT | DRIVE_RIGHT);
  if (sig && sig !== was) taps[sig === DRIVE_LEFT ? '[' : sig === DRIVE_RIGHT ? ']' : 'p'] = true;
  const gears = (b ^ prev) & (DRIVE_GEAR_UP | DRIVE_GEAR_DOWN);
  if (gears === (DRIVE_GEAR_UP | DRIVE_GEAR_DOWN) && !manual) taps.l = true; // L of an automatic driver
  else {
    if (gears & DRIVE_GEAR_UP) taps['.'] = true;
    if (gears & DRIVE_GEAR_DOWN) taps[','] = true;
  }
  return taps;
}
// The held keys of the byte, for wielInvoer (coopgast.js); null: not a key of the byte
const driveKeyDown = (buttons, k) => {
  const b = buttons | 0;
  return k === ' ' ? !!(b & DRIVE_HANDBRAKE) : k === 'shift' ? !!(b & DRIVE_SHIFT) : k === 'control' ? !!(b & DRIVE_TRICK) : k === 'h' ? !!(b & DRIVE_HORN) : null;
};
