// Night jobs (owner decision 11-12, G42, #1460): some side jobs only run at night, after closing time: the night taxi
// (taxinacht, Nachttaxi Noord) and the night delivery (nachtbezorger, the night shift of Hap & Rap). During the day the start
// spot is dimmed with the reason and the hour it opens; a shift that started before 05:00 simply runs to its end (3-6 minutes,
// shiftlength.js). Night work pays a night bonus on top of the round pay (sidejobs.js loonFactoren).
// Pure: no DOM, no THREE, no clock of its own (scripts/nightjobs_test.mjs).
//
// Samen spelen: the game hour is the hour of whoever opened the game (time is a shared choice, never a host right), so the gate is
// the same for every player; a guest gets the same reason when he asks to start a night job by day.

export const NIGHT_FROM = 22;   // 22:00
export const NIGHT_TO = 5;      // until 05:00
export const NIGHT_BONUS = 1.25; // nachttoeslag: a quarter more per round
export const NIGHT_ONLY = Object.freeze(['taxinacht', 'nachtbezorger']);
const SET = new Set(NIGHT_ONLY);

export const isNightJob = (id) => SET.has(id);
const wrap = (h) => ((Number(h) % 24) + 24) % 24;

// Is it night work time at this game hour (22:00 to 05:00, through midnight)?
export function isNightWorkHour(hour) {
  if (!Number.isFinite(Number(hour))) return true; // no clock (old save, test world): never closed
  const h = wrap(hour);
  return h >= NIGHT_FROM || h < NIGHT_TO;
}

// Hours until the night opens, rounded up to whole hours (at least 1).
export function hoursUntilNight(hour) {
  const h = wrap(hour);
  return Math.max(1, Math.ceil(h < NIGHT_FROM ? NIGHT_FROM - h : 24 - h + NIGHT_FROM));
}

// Why this job cannot start now, or null. Only night jobs are ever closed here.
export function nightGate(id, hour) {
  if (!isNightJob(id) || isNightWorkHour(hour)) return null;
  const n = hoursUntilNight(hour);
  return `Alleen 's nachts, van 22:00 tot 05:00 (nog ${n} uur)`;
}

// The pay factor for a round of this job: the night bonus for a night job, else 1.
export const nightBonus = (id) => (isNightJob(id) ? NIGHT_BONUS : 1);

// The game hour of a world: the day-night cycle if it runs, else the plain clock.
export function hourOfWorld(w) {
  if (!w) return NaN;
  if (w.dayNight && Number.isFinite(w.dayNight.hour)) return w.dayNight.hour;
  return Number.isFinite(w.clock) ? w.clock : NaN;
}
