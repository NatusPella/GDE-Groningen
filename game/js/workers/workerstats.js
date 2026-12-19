// PERF_DIAG counters for work that leaves the main thread (v0.77 B2): how long the workers worked, how long the main thread waited
// for them and what stayed on the main thread. One registry, read by the perf routes (scripts/perf/routes.js: out.workers) and
// by hand in the console as window.__workerStats.snapshot(). Pure: no DOM besides the optional window hook.
//  - note(name, ms, waitMs): a worker job finished (name: 'tilePrep', 'tileDecode', ...); sums, count and the longest.
//  - source(name, fn): another module's own stats object (geojobs geoStats, the part flow, the slicer), read at snapshot time.
// Samen spelen: per player, local; nothing is sent.

const jobs = new Map(); // name -> { n, ms, maxMs, waitMs, maxWaitMs }
const sources = new Map();

export function noteWorker(name, ms, waitMs = 0) {
  if (!Number.isFinite(ms)) return;
  const j = jobs.get(name) || { n: 0, ms: 0, maxMs: 0, waitMs: 0, maxWaitMs: 0 };
  j.n++; j.ms += ms; j.maxMs = Math.max(j.maxMs, ms);
  if (Number.isFinite(waitMs)) { j.waitMs += waitMs; j.maxWaitMs = Math.max(j.maxWaitMs, waitMs); }
  jobs.set(name, j);
}

export function workerSource(name, fn) { sources.set(name, fn); }

const round = (v) => Math.round(v * 100) / 100;
export function workerSnapshot() {
  const out = { jobs: {}, sources: {} };
  for (const [k, j] of jobs) out.jobs[k] = { n: j.n, ms: round(j.ms), maxMs: round(j.maxMs), waitMs: round(j.waitMs), maxWaitMs: round(j.maxWaitMs) };
  for (const [k, fn] of sources) { try { out.sources[k] = JSON.parse(JSON.stringify(fn())); } catch (e) { out.sources[k] = { error: String(e && e.message) }; } }
  return out;
}

export function workerReset() { jobs.clear(); }

if (typeof window !== 'undefined') window.__workerStats = { snapshot: workerSnapshot, reset: workerReset };
