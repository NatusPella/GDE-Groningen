// The progress of a story step with repeats, in the story save (audit state machines 13-12, nr. 6). A dienst or
// side-job step counts from the moment it began: `base` holds the count at that moment (rounds, trips, matches) and,
// for a dienst, its phase (reis, werk, klaar). That base lived in memory only, so quitting after two of three rounds
// put the step back at "reis" with a count of 0 and played the arrival scene again.
// Saved is the DISTANCE done since the step began, not the raw count: the counters themselves live elsewhere (side-job
// rounds in the side-job save, train trips in the session), so after a load the base is put that distance below the
// count of that moment (restoreBase). Pure: no world, no DOM.
// Save format: an optional field `bases` in the story save (v stays 2): { [stepId]: { n, phase?, rang? } }. An older
// game ignores the field; a save without it loads as before (the step begins again).
// Samen spelen: the story save is per player (#429); a guest's step base is his own and travels in his own save.

// goal type -> the field of the base that holds the count at the beginning of the step
export const BASE_FIELD = Object.freeze({ dienst: 'base', sideJob: 'rounds', train: 'trips', padel: 'matches' });
const PHASES = ['reis', 'werk', 'klaar'];
const MAX_N = 9999;

const fieldOf = (step) => (step && step.goal ? BASE_FIELD[step.goal.type] : undefined);

// What goes into the save for one step, or null when there is nothing worth keeping (a dienst still on its way).
// `count` is the counter of this moment (story.js: dienstTelling, jobRounds, ...).
export function baseToSave(step, base, count) {
  const field = fieldOf(step);
  if (!field || !base || typeof base !== 'object') return null;
  const dienst = step.goal.type === 'dienst';
  if (dienst && !PHASES.includes(base.phase)) return null;
  if (dienst && base.phase === 'reis') return null;
  if (base.herstel !== undefined) { // loaded and not entered since: keep what the save said
    const out = { n: clampN(base.herstel) };
    if (dienst) out.phase = base.phase;
    if (base.rangGespeeld) out.rang = true;
    return out;
  }
  if (!Number.isFinite(base[field]) || !Number.isFinite(count)) return null;
  const out = { n: clampN(count - base[field]) };
  if (dienst) out.phase = base.phase;
  if (base.rangGespeeld) out.rang = true;
  return out;
}

const clampN = (n) => Math.max(0, Math.min(MAX_N, Math.floor(Number.isFinite(n) ? n : 0)));

// All open steps of the map `bases` (story.js rt.bases). `stepOf(id)` gives the step, `isDone(id)` skips finished ones,
// `countOf(step)` the counter of this moment.
export function basesToSave(bases, stepOf, isDone, countOf) {
  const out = {};
  for (const [id, base] of bases || []) {
    const step = stepOf(id);
    if (!step || isDone(id)) continue;
    let count = NaN;
    try { count = countOf(step); } catch (e) { count = NaN; }
    const b = baseToSave(step, base, count);
    if (b) out[id] = b;
  }
  return out;
}

// The saved field back into bases for story.js: each entry waits (`herstel`) until the step is entered and the
// counters of the loaded game are known. Anything that is not a known open step with a sound entry is dropped.
export function basesFromSave(saved, stepOf, isDone) {
  const out = new Map();
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return out;
  for (const [id, b] of Object.entries(saved)) {
    const step = stepOf(id);
    if (!step || isDone(id) || !fieldOf(step) || !b || typeof b !== 'object' || !Number.isFinite(b.n) || b.n < 0) continue;
    const dienst = step.goal.type === 'dienst';
    if (dienst && (b.phase !== 'werk' && b.phase !== 'klaar')) continue;
    const base = { herstel: clampN(b.n) };
    if (dienst) base.phase = b.phase;
    if (b.rang === true) base.rangGespeeld = true;
    out.set(id, base);
  }
  return out;
}

// The step is entered after a load: the base goes `herstel` below the counter of this moment. Returns true when it did.
export function restoreBase(step, base, count) {
  const field = fieldOf(step);
  if (!field || !base || base.herstel === undefined) return false;
  const n = clampN(base.herstel);
  delete base.herstel;
  base[field] = (Number.isFinite(count) ? count : 0) - n;
  return true;
}
