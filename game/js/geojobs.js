import { STORY_TEST, FLAGS } from './devflags.js';
import { workerSource } from './workers/workerstats.js';
import { makeGeoQueue, geoPush, geoTake, GEO_OPEN_PER_WORKER, GEO_DISPATCH_PER_FRAME } from './streambudget.js';

// Geometry jobs (geokernels.js) in a module worker, so streaming the city
// props and the Ommeland water never blocks a frame on building buffers.
// runGeo(kind, data, done, near) calls done(result) when the arrays are back;
// the caller only wraps them in a BufferGeometry. Without module workers, under
// the story test or with ?noworker the same kernel runs right away on the
// main thread (done is called before runGeo returns), and if the worker
// fails, its open jobs are redone that way.
//
// The queue (streambudget.js) is what keeps a burst honest (#247): after a jump
// or a train ride the streamers ask for a whole district at once, and sending
// all of it meant the job the player needed stood behind every job ordered
// before it. Now at most GEO_DISPATCH_PER_FRAME new jobs leave per frame, at
// most GEO_OPEN_PER_WORKER are open, and the nearest (and, at speed, the most
// ahead) goes first: `near` is 0..1 from streambudget.js.

const WANT = typeof Worker !== 'undefined' && !STORY_TEST && !FLAGS.noworker;

// geokernels.js registers its kernels here (main.js imports it), so this module
// does not import it back
let KERNELS = null;
export function registerKernels(k) { KERNELS = k; }

// Two workers: the road and shore kernels (roadInit builds the whole network once, 9 to 13 s; roadGeo and shore use it) keep one to
// themselves, so the props and the terrain are not queued behind that set-up (#247).
const workers = [null, null];
const WORKER_OF = { roadPreload: 1, roadInit: 1, roadGeo: 1, shoreInit: 1, shore: 1 }; // shore reads the road worker's map
const workerOf = (kind) => (FLAGS.perfoff && FLAGS.perfoff.includes('eenworker') ? 0 : WORKER_OF[kind] || 0);
let failed = !WANT;
let nextId = 1;
const open = new Map();
// waiting jobs, one queue per worker; in flight per worker (the cap), and how
// many new jobs that worker may still get this frame (geoFrame resets it)
const queues = [makeGeoQueue(), makeGeoQueue()];
const inFlight = [0, 0];
const frameRoom = [GEO_DISPATCH_PER_FRAME, GEO_DISPATCH_PER_FRAME];
// set-up jobs that only mean something in the worker (never redone here)
const WORKER_ONLY = new Set(['roadPreload', 'roadInit', 'shoreInit']);
export const WORKER_ONLY_KINDS = WORKER_ONLY; // (scripts/roadpreload_test.mjs)
const fallbackHooks = [];
let fellBack = false;
// byKind: per job kind the count, the longest round trip (ms, queue wait included) and the most jobs open at once (#247)
// queued/maxQueued/queueMaxMs: what waits, and the longest wait from request to send (the queue's own delay)
// the open worker jobs (the trailer recordings wait until it is 0, scripts/trailer/lib/clip.page.js)
export const geoOpenCount = () => open.size;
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

const queuedCount = () => queues[0].items.length + queues[1].items.length;
function noteQueue() {
  geoStats.queued = queuedCount();
  geoStats.maxQueued = Math.max(geoStats.maxQueued, geoStats.queued);
}

// De jobs die in de wachtrijen stonden toen de worker omviel, gaan begrensd per
// beeld op de hoofdthread verder in plaats van verloren te gaan (#588): anders
// bleef een stadscel zonder mesh en een oever zonder oever. De teller per soort
// open job is een Map, zodat runGeo geen array hoeft te maken voor de statistiek.
const retry = [];
const RETRY_BUDGET_MS = 2.5;
let retryTimer = null;
const openByKind = new Map();
function openTrack(kind, delta) {
  const n = (openByKind.get(kind) || 0) + delta;
  if (n > 0) openByKind.set(kind, n); else openByKind.delete(kind);
  const ks = kindStat(kind);
  ks.maxOpen = Math.max(ks.maxOpen || 0, n);
  return n;
}
function drainRetry() {
  retryTimer = null;
  if (!retry.length) return;
  const t0 = performance.now();
  while (retry.length && performance.now() - t0 < RETRY_BUDGET_MS) {
    const j = retry.shift();
    try { runSync(j.kind, j.data, j.done); } catch (e) { console.error('geo retry', e); }
  }
  if (retry.length) retryTimer = setTimeout(drainRetry, 0);
}

function fail(err) {
  if (failed) return;
  console.warn('geometry worker unavailable, building on the main thread', err);
  failed = true;
  for (let i = 0; i < workers.length; i++) { if (workers[i]) workers[i].terminate(); workers[i] = null; }
  // niets stil weggooien (#588): de wachtende jobs gaan opnieuw, begrensd per beeld;
  // set-upjobs kunnen alleen in de worker en krijgen hun done(null). Een job staat in `open`
  // vanaf het aanvragen, dus de wachtenden moeten uit de in-flight-lijst blijven.
  const wachtend = new Set();
  let waiting = 0;
  for (let i = 0; i < queues.length; i++) {
    for (const j of queues[i].items) {
      wachtend.add(j);
      if (WORKER_ONLY.has(j.kind)) { try { j.done(null); } catch (e) { /* de aanroeper hoeft niets te doen */ } continue; }
      retry.push(j);
      waiting++;
    }
    queues[i].items.length = 0;
    inFlight[i] = 0;
  }
  const jobs = [...open.values()].filter((j) => !wachtend.has(j));
  open.clear();
  openByKind.clear();
  noteQueue();
  if (waiting) console.warn(`geometry: ${waiting} wachtende jobs gaan op de hoofdthread verder`);
  for (const j of jobs) if (!WORKER_ONLY.has(j.kind)) { try { runSync(j.kind, j.data, j.done); } catch (e) { console.error('geo fallback', e); } }
  // de set-upjobs van de worker vallen af, maar hun aanroeper hoort te horen dat ze niet kwamen
  for (const j of jobs) if (WORKER_ONLY.has(j.kind)) { try { j.done(null); } catch (e) { /* de aanroeper hoeft niets te doen */ } }
  drainRetry();
}

// Hand worker `i` up to `allowance` waiting jobs, best first; never past the cap.
// Returns how many left.
function dispatch(i, allowance) {
  const jobs = geoTake(queues[i], inFlight[i], GEO_OPEN_PER_WORKER, allowance);
  for (const j of jobs) {
    inFlight[i]++;
    geoStats.maxInFlight = Math.max(geoStats.maxInFlight, inFlight[i]);
    const wait = performance.now() - j.t0;
    geoStats.queueMaxMs = Math.max(geoStats.queueMaxMs, wait);
    const ks = kindStat(j.kind);
    ks.queueMax = Math.max(ks.queueMax || 0, wait);
    try { workers[i].postMessage({ id: j.id, kind: j.kind, data: j.data }); } catch (e) { fail(e); break; }
  }
  noteQueue();
  return jobs.length;
}

function getWorker(i = 0) {
  if (workers[i] || failed) return workers[i];
  try {
    const worker = workers[i] = new Worker(new URL('./geoworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const { id, result, error, ms } = e.data;
      const j = open.get(id);
      if (!j) return;
      if (error) { fail(error); return; }
      open.delete(id);
      openTrack(j.kind, -1);
      inFlight[i] = Math.max(0, inFlight[i] - 1);
      geoStats.worker++;
      const rt = performance.now() - j.t0, ks = kindStat(j.kind);
      geoStats.maxRoundTrip = Math.max(geoStats.maxRoundTrip, rt);
      ks.n++; ks.sumMs += rt; ks.maxMs = Math.max(ks.maxMs, rt);
      // the round trip minus the kernel's own time: the wait in the queue and for the main thread to take the answer
      if (ms !== undefined) { ks.execMs = (ks.execMs || 0) + ms; ks.execMax = Math.max(ks.execMax || 0, ms); ks.waitMax = Math.max(ks.waitMax || 0, rt - ms); }
      // the worker is free again: fill the slot from the queue (this does not
      // eat the frame's allowance: one out, one in keeps the worker busy)
      dispatch(i, Infinity);
      // Tijdens de boot draait geoFrame() nog niet (de spellus start pas na het
      // laadscherm): terrain/builds wachten dan op deze callback. Direct afleveren
      // tijdens de boot, en pas in het spel over frames uitsmeren (#553).
      const inSpel = typeof document !== 'undefined' && document.body && document.body.classList.contains('game-started');
      if (inSpel) klaarQueue.push({ done: j.done, result });
      else { try { j.done(result); } catch (err) { console.error('geo result', err); } }
    };
    worker.onerror = (e) => { e.preventDefault(); fail(e.message || 'error'); };
  } catch (e) {
    fail(e);
  }
  return workers[i];
}

// True while jobs go to the worker (a caller sends its data once, then).
export function geoWorkerActive() {
  return !!getWorker();
}

// Once per frame from scene3d.js update3D, after the stream focus moved: give
// each worker a fresh dispatch allowance and hand out what waits, best first.
export function geoFrame() {
  leegKlaar();
  for (let i = 0; i < workers.length; i++) {
    if (!workers[i]) continue;
    frameRoom[i] = GEO_DISPATCH_PER_FRAME;
    // #651: de rest van het budget, niet opnieuw de volle constante (dubbel zoveel jobs)
    frameRoom[i] -= dispatch(i, frameRoom[i]);
    if (!workers[i]) return; // a failing worker terminated both
  }
}

// near: 0..1 (streambudget.js streamNear: 1 at the player, 0 at the edge of the
// view); optional, a caller that has no position leaves it out.
export function runGeo(kind, data, done = () => {}, near = 0) {
  const wi = workerOf(kind);
  const w = getWorker(wi);
  if (!w) { runSync(kind, data, done); return; }
  const id = nextId++;
  const job = { id, kind, data, done, t0: performance.now(), near };
  open.set(id, job);
  geoStats.maxOpen = Math.max(geoStats.maxOpen, open.size);
  openTrack(kind, 1); // per soort open jobs, zonder een array per aanvraag (#588)
  geoPush(queues[wi], job, priorityOf(kind, near));
  noteQueue();
  // what still fits this frame goes out at once, the rest waits for geoFrame().
  // The very first job on an idle system never waits for a frame: the boot
  // preload of the worker's map must not lose the time the map download gives
  // it. After that, a burst is exactly what the per-frame budget spreads.
  if (frameRoom[wi] > 0) frameRoom[wi] -= dispatch(wi, frameRoom[wi]);
  else if (open.size === 1 && inFlight[wi] === 0) dispatch(wi, 1);
}


