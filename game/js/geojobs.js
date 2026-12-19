import { STORY_TEST, FLAGS } from './devflags.js';
import { workerSource } from './workers/workerstats.js';
import { createPool } from './workers/pool.js';
import { GEO_OPEN_PER_WORKER, GEO_DISPATCH_PER_FRAME } from './streambudget.js';

// Geometry jobs (geokernels.js) in a module worker, so streaming the city
// props and the Ommeland water never blocks a frame on building buffers.
// runGeo(kind, data, done, near) calls done(result) when the arrays are back;
// the caller only wraps them in a BufferGeometry. Without module workers, under
// the story test or with ?noworker the same kernel runs right away on the
// main thread (done is called before runGeo returns), and if the worker
// fails, its open jobs are redone that way.
//
// The queue is the generic worker pool (workers/pool.js, v0.77): one lane per
// worker, a priority per job, at most GEO_OPEN_PER_WORKER open per lane and
// GEO_DISPATCH_PER_FRAME new jobs per lane and frame (#247): after a jump or a
// train ride the streamers ask for a whole district at once, and the job the
// player needed stood behind every job ordered before it. `near` is 0..1 from
// streambudget.js: the nearest (and, at speed, the most ahead) goes first.
// The pool is `fatal`: the first worker error ends the geometry workers for good
// and every open and waiting job goes on, on the main thread (#588).

const WANT = typeof Worker !== 'undefined' && !STORY_TEST && !FLAGS.noworker;

// geokernels.js registers its kernels here (main.js imports it), so this module
// does not import it back
let KERNELS = null;
export function registerKernels(k) { KERNELS = k; }

// Two workers: the road and shore kernels (roadInit builds the whole network once, 9 to 13 s; roadGeo and shore use it) keep one to
// themselves, so the props and the terrain are not queued behind that set-up (#247).
const WORKER_OF = { roadPreload: 1, roadInit: 1, roadGeo: 1, shoreInit: 1, shore: 1 }; // shore reads the road worker's map
const workerOf = (kind) => (FLAGS.perfoff && FLAGS.perfoff.includes('eenworker') ? 0 : WORKER_OF[kind] || 0);
// set-up jobs that only mean something in the worker (never redone here)
const WORKER_ONLY = new Set(['roadPreload', 'roadInit', 'shoreInit']);
export const WORKER_ONLY_KINDS = WORKER_ONLY; // (scripts/roadpreload_test.mjs)
const fallbackHooks = [];
let fellBack = false;
// byKind: per job kind the count, the longest round trip (ms, queue wait included) and the most jobs open at once (#247)
// queued/maxQueued/queueMaxMs: what waits, and the longest wait from request to send (the queue's own delay)
// the open worker jobs (the trailer recordings wait until it is 0, scripts/trailer/lib/clip.page.js)
export const geoOpenCount = () => (pool ? pool.pending : 0);
export const geoStats = { worker: 0, sync: 0, maxRoundTrip: 0, maxOpen: 0, queued: 0, maxQueued: 0, maxInFlight: 0, queueMaxMs: 0, byKind: {} };
workerSource('geo', () => geoStats); // PERF_DIAG: the geometry workers' round trips, queue waits and kernel times (workers/workerstats.js)
const kindStat = (k) => geoStats.byKind[k] || (geoStats.byKind[k] = { n: 0, maxMs: 0, sumMs: 0, maxOpen: 0 });

// A set-up job goes first; otherwise the job the player can see now wins, and
// at speed what lies ahead counts more than what lies behind. The near bonus
// stays under one kind step, so a shore at the player's feet never beats a road.
const KIND_PRIO = { roadPreload: 90, roadInit: 90, shoreInit: 80, roadGeo: 60, cityMerge: 50, farTile: 45, terrain: 40, shore: 20 };
const NEAR_PRIO = 30;
function priorityOf(kind, near) {
  const n = Number.isFinite(near) ? Math.max(0, Math.min(1, near)) : 0;
  return (KIND_PRIO[kind] || 0) + n * NEAR_PRIO;
}

function runSync(kind, data, done) {
  if (!fellBack) { fellBack = true; for (const fn of fallbackHooks) fn(); }
  geoStats.sync++;
  done(KERNELS[kind](data).result);
}

// De antwoorden van de worker worden niet meteen in het frame tot mesh gebouwd: een
// tiental resultaten in één beeld gaf uitschieters van honderden milliseconden (#553).
// geoFrame() bouwt er per beeld hooguit een paar milliseconden aan.
const klaarQueue = [];
const KLAAR_BUDGET_MS = 2.5;
function leegKlaar() {
  const t0 = performance.now();
  while (klaarQueue.length && performance.now() - t0 < KLAAR_BUDGET_MS) {
    const q = klaarQueue.shift();
    try { q.done(q.result); } catch (e) { console.error('geo result', e); }
  }
}

function noteQueue() {
  geoStats.queued = pool ? pool.queued : 0;
  geoStats.maxQueued = Math.max(geoStats.maxQueued, geoStats.queued);
}

// What the pool's fallback runs on this thread: a set-up job only means something in the worker, so its caller hears null (#588).
function fallbackKernel(kind, data) {
  if (!fellBack) { fellBack = true; for (const fn of fallbackHooks) fn(); }
  geoStats.sync++;
  if (WORKER_ONLY.has(kind)) return null;
  return KERNELS[kind](data).result;
}

let pool = null;
// where the last settled job ran, for the callback that follows (the pool tells onStat first)
let lastWhere = 'worker';
function getPool() {
  if (pool || !WANT) return pool;
  try {
    pool = createPool({
      factory: () => new Worker(new URL('./geoworker.js', import.meta.url), { type: 'module' }),
      fallback: fallbackKernel,
      lazy: true, fatal: true, size: 2,
      openPerWorker: GEO_OPEN_PER_WORKER, perFrame: GEO_DISPATCH_PER_FRAME,
      timeoutMs: Infinity,
      onFail: (reason, { queued }) => {
        console.warn('geometry worker unavailable, building on the main thread', reason);
        if (queued) console.warn(`geometry: ${queued} wachtende jobs gaan op de hoofdthread verder`);
      },
      onStat: (kind, rec) => {
        lastWhere = rec.where;
        if (rec.where !== 'worker') return;
        geoStats.worker++;
        geoStats.maxRoundTrip = Math.max(geoStats.maxRoundTrip, rec.roundMs);
        geoStats.queueMaxMs = Math.max(geoStats.queueMaxMs, rec.waitMs);
        const ks = kindStat(kind);
        ks.n++; ks.sumMs += rec.roundMs; ks.maxMs = Math.max(ks.maxMs, rec.roundMs);
        ks.queueMax = Math.max(ks.queueMax || 0, rec.waitMs);
        // the round trip minus the kernel's own time: the wait in the queue and for the main thread to take the answer
        ks.execMs = (ks.execMs || 0) + rec.ms; ks.execMax = Math.max(ks.execMax || 0, rec.ms); ks.waitMax = Math.max(ks.waitMax || 0, rec.roundMs - rec.ms);
      },
    });
  } catch (e) {
    pool = null;
  }
  return pool;
}

// True while jobs go to the worker (a caller sends its data once, then).
export function geoWorkerActive() {
  const p = getPool();
  return !!p && !p.failed && p.ensure(0);
}

// Once per frame from scene3d.js update3D, after the stream focus moved: give
// each worker a fresh dispatch allowance and hand out what waits, best first.
export function geoFrame() {
  leegKlaar();
  if (pool && !pool.failed) { pool.newFrame(); noteQueue(); }
}

// near: 0..1 (streambudget.js streamNear: 1 at the player, 0 at the edge of the
// view); optional, a caller that has no position leaves it out.
export function runGeo(kind, data, done = () => {}, near = 0) {
  const wi = workerOf(kind);
  const p = getPool();
  if (!p || p.failed || !p.ensure(wi)) { runSync(kind, data, done); return; }
  const j = { kind, data, done, t0: performance.now(), near };
  const kindOpen = kindStat(kind);
  // The very first job on an idle system never waits for a frame: the boot
  // preload of the worker's map must not lose the time the map download gives
  // it. After that, a burst is exactly what the per-frame budget spreads.
  const first = p.pending === 0 && p.inFlightOn(wi) === 0;
  p.submit(kind, data, { lane: wi, priority: -priorityOf(kind, near), immediate: first }, (err, result) => {
    if (err) { console.error('geo job', kind, err); try { done(null); } catch (e) { console.error('geo result', e); } return; }
    if (lastWhere !== 'worker') { try { done(result); } catch (e) { console.error('geo retry', e); } return; } // the pool's fallback: straight away, as the retry queue did
    // Tijdens de boot draait geoFrame() nog niet (de spellus start pas na het
    // laadscherm): terrain/builds wachten dan op deze callback. Direct afleveren
    // tijdens de boot, en pas in het spel over frames uitsmeren (#553).
    const inSpel = typeof document !== 'undefined' && document.body && document.body.classList.contains('game-started');
    if (inSpel) klaarQueue.push({ done: j.done, result });
    else { try { j.done(result); } catch (err2) { console.error('geo result', err2); } }
  });
  kindOpen.maxOpen = Math.max(kindOpen.maxOpen || 0, p.pending);
  geoStats.maxOpen = Math.max(geoStats.maxOpen, p.pending);
  geoStats.maxInFlight = Math.max(geoStats.maxInFlight, p.inFlight);
  noteQueue();
}
