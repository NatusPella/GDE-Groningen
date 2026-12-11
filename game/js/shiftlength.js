// How long a side-job shift lasts (owner decision 11-12, G42, #1460): a shift is 3 to 6 minutes, stopping is always allowed and
// you keep what you earned (the pay goes out per round in sidejobs.js, never at the end). When the shift time is up, the round you
// are in may still be finished; no new round starts after it. A round that drags on past the grace time ends the shift anyway,
// without a fine and without a failed banner: everything earned so far stays.
// Pure: no DOM, no THREE, no clock of its own (scripts/shiftlength_test.mjs).

export const SHIFT_MIN_S = 180;
export const SHIFT_MAX_S = 360;
export const SHIFT_GRACE_S = 90;           // the last round may run this much past the shift time
export const SHIFT_BY_FAMILY = { dienst: 300, kantoorklus: 240 }; // rides need driving time; panel jobs are quicker per round

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// The shift length in seconds for a job definition, or null for a job without a shift clock: a job played once (job.once, the ride
// to Tjalke) and your own farm (job.noShift: you work your own land at your own pace, sidejob_boerderij.js).
export function shiftLengthFor(job, family = 'dienst') {
  if (!job || job.once || job.noShift) return null;
  const own = Number(job.shiftSeconds);
  if (Number.isFinite(own) && own > 0) return clamp(Math.round(own), SHIFT_MIN_S, SHIFT_MAX_S);
  return SHIFT_BY_FAMILY[family] || SHIFT_BY_FAMILY.dienst;
}

// What the shift clock says now: { left (s, never below 0), over (time is up), end (the shift ends now) }.
// betweenRounds: a round has just been paid or skipped; that is the moment a shift that is over ends.
export function shiftState(elapsed, len, betweenRounds = false) {
  if (!Number.isFinite(len) || len <= 0) return { left: null, over: false, end: false };
  const e = Math.max(0, Number(elapsed) || 0);
  const over = e >= len;
  return { left: Math.max(0, len - e), over, end: over && (betweenRounds || e >= len + SHIFT_GRACE_S) };
}

// m:ss for the HUD line.
export function shiftClock(left) {
  const s = Math.max(0, Math.ceil(Number(left) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// The HUD tail: "dienst nog 3:20", or "laatste klus" once the time is up.
export function shiftTail(st) {
  if (!st || st.left == null) return '';
  return st.over ? 'laatste klus' : `dienst nog ${shiftClock(st.left)}`;
}
