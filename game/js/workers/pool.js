// Generic worker pool (v0.77 B2, ADR 0075): task ids, priority, lanes, cancelling, backpressure, per-frame dispatch allowance, error
// handling and a fallback to the main thread when Worker is missing or dies. Pure: no DOM, no three.js, no global Worker; the caller
// passes `factory` (a Worker, or in a test a worker_threads adapter) and the clock, so scripts/workerpool_test.mjs checks every rule
// in node. The geometry jobs (geojobs.js), the tile decoder (tilestore.js makeWorkerDecoder) and the sound renderer (sfx/dsp.js)
// run on it.
//
// Protocol (the one of geoworker.js): the pool posts { id, kind, data }; the worker answers { id, result, ms } or { id, error }.
// `ms` is the kernel's own run time, so the pool can tell a long job from a long wait (stats.byKind).
//   protocol 'flat': the pool posts { id, ...data } (the tile decoder's messages) and the caller reads the replies itself (`intercept`).
//
// Web and Electron use the same code: the caller builds `factory` with `new Worker(new URL('./x.js', import.meta.url), { type: 'module' })`,
// which resolves under the app: scheme (desktop/main.js) and on the web build alike. When `factory` is null, throws, or every worker
// has died, tasks run through `fallback(kind, data)` on this thread, one per macrotask (never a burst in one frame).
// Samen spelen: a pool is local per player; nothing goes over the net and nothing belongs to the host.

export const DEFAULTS = Object.freeze({
  size: 2,             // workers (lanes)
  openPerWorker: 2,    // tasks in flight per worker (the rest waits here, where it can still be reordered or cancelled)
  maxQueue: 256,       // waiting tasks; past it the worst one is refused (backpressure)
  timeoutMs: 30000,    // a task that gets no answer in this time kills its worker; its tasks go to the fallback
  maxRestarts: 3,      // new workers after deaths without a success in between
  perFrame: Infinity,  // tasks a worker may be handed per newFrame() window (the rest waits for the next frame)
});

export class PoolError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

// factory(lane) -> worker-like { postMessage(msg, transfer), terminate(), onmessage, onerror, onmessageerror } or throws/returns null.
// fallback(kind, data) -> result | Promise<result>: the same kernel on this thread (null: no fallback, a dead pool rejects).
// onStat(kind, rec): per finished task { ms (kernel), waitMs, roundMs, where: 'worker'|'main' } for PERF_DIAG.
// lazy: a lane's worker is made on its first task (else all `size` at once). fatal: the first death or kernel error ends the whole
// pool (no restarts), every open and waiting task goes to the fallback and onFail(reason, { queued, open }) says so once.
// onEmpty(reason): the last worker died and no new one could be made (once).
// onFallback(task): a task leaves its worker for the main thread (death, time-out, failure); onStray(msg, reply): a worker answered a
// task nobody waits for any more (reply(m) posts back to that worker: the tile decoder tells it to drop the parts it keeps).
export function createPool({ factory = null, fallback = null, onStat = null, onFail = null, onEmpty = null, onFallback = null, onStray = null, lazy = false, fatal = false, protocol = 'rpc',
  now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (t) => clearTimeout(t), ...opts } = {}) {
  const cfg = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (typeof opts[k] === 'number' && opts[k] > 0) cfg[k] = opts[k];
  if (fatal) cfg.maxRestarts = 0;
  const stats = { submitted: 0, completed: 0, cancelled: 0, failed: 0, refused: 0, fallbackRuns: 0, restarts: 0, deaths: 0, timeouts: 0, maxQueue: 0, maxOpen: 0, cbErrors: 0, hookErrors: 0, terminateErrors: 0, byKind: {} };
  const kindStat = (k) => stats.byKind[k] || (stats.byKind[k] = { n: 0, execMs: 0, waitMs: 0, maxMs: 0 });
  const queue = [];            // waiting tasks
  const open = new Map();      // id -> task in a worker
  const byId = new Map();      // id -> task not yet settled
  const lanes = [];            // rec | null per lane
  const mainQueue = [];
  let nextId = 1, seq = 0, stopped = false, failed = false, deathsRun = 0, mainBusy = false, emptyTold = false, spawnFailed = false;

  function spawn(lane) {
    if (!factory || failed || stopped) return null;
    let w = null;
    try { w = factory(lane); } catch (e) { w = null; }
    if (!w) return null;
    const rec = { w, busy: 0, dead: false, lane, room: cfg.perFrame };
    w.onmessage = (e) => onReply(rec, (e && e.data) || {});
    w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); kill(rec, (e && e.message) || 'worker error'); };
    w.onmessageerror = () => kill(rec, 'worker message error');
    lanes[lane] = rec;
    return rec;
  }
  if (!lazy) for (let i = 0; i < cfg.size; i++) if (!spawn(i)) break;

  const live = () => lanes.filter((r) => r && !r.dead);
  const cmp = (a, b) => a.priority - b.priority || a.seq - b.seq;

  function settle(task, ok, value) {
    if (task.done) return;
    task.done = true;
    byId.delete(task.id);
    if (task.timer) { clearTimer(task.timer); task.timer = null; }
    if (task.abort && task.signal) task.signal.removeEventListener('abort', task.abort);
    if (ok) stats.completed++;
    else if (value && value.code === 'CANCELLED') stats.cancelled++;
    else if (value && value.code === 'BACKPRESSURE') stats.refused++;
    else stats.failed++;
    try { task.cb(ok ? null : value, ok ? value : undefined); } catch (e) { stats.cbErrors++; if (typeof console !== 'undefined') console.error('workerpool: callback faalde', e); }
  }

  function record(task, ms, where) {
    const t = now();
    const rt = t - task.t0, wait = task.tSend !== undefined ? task.tSend - task.t0 : rt;
    const ks = kindStat(task.kind);
    ks.n++; ks.execMs += ms || 0; ks.waitMs += wait; ks.maxMs = Math.max(ks.maxMs, rt);
    if (onStat) { try { onStat(task.kind, { ms: ms || 0, waitMs: wait, roundMs: rt, where, task }); } catch (e) { stats.hookErrors++; /* diagnostics never break a task */ } }
  }

  function onReply(rec, msg) {
    const task = open.get(msg.id);
    if (!task || task.rec !== rec) { // cancelled or already redone on the main thread
      if (onStray) { try { onStray(msg, (m, t) => { try { rec.w.postMessage(m, t || []); } catch (e) { stats.hookErrors++; } }); } catch (e) { stats.hookErrors++; } }
      return;
    }
    if (task.intercept) {
      // the caller reads the reply itself (more than one message per task, or its own reply shape); settle() decides when it is done
      const ctl = { settle: (ok, value) => { if (open.delete(task.id)) { rec.busy = Math.max(0, rec.busy - 1); deathsRun = 0; } record(task, msg.ms, 'worker'); settle(task, ok, ok ? value : (value instanceof Error ? value : new PoolError('KERNEL', String(value)))); pump(true); } };
      let handled = false;
      try { handled = task.intercept(msg, ctl) === true; } catch (e) { handled = true; ctl.settle(false, e); }
      if (handled) return;
    }
    if (msg.error !== undefined && fatal) { failAll('kernel error: ' + String(msg.error)); return; } // the task itself goes to the fallback too
    open.delete(msg.id);
    rec.busy = Math.max(0, rec.busy - 1);
    deathsRun = 0;
    record(task, msg.ms, 'worker');
    if (msg.error !== undefined) settle(task, false, new PoolError('KERNEL', String(msg.error)));
    else settle(task, true, msg.result);
    pump(true); // one out, one in: a reply does not eat the frame's allowance
  }

  function failAll(reason) {
    if (failed || stopped) return;
    failed = true;
    stats.deaths++;
    if (onFail) { try { onFail(reason, { queued: queue.length, open: open.size }); } catch (e) { stats.hookErrors++; } }
    for (const rec of lanes) if (rec) { rec.dead = true; try { rec.w.terminate(); } catch (e) { stats.terminateErrors++; } }
    lanes.length = 0;
    const lost = [...open.values()].sort((a, b) => a.id - b.id);
    open.clear();
    for (const t of lost) runLocal(t, reason);
    const waiting = queue.splice(0);
    waiting.sort((a, b) => a.id - b.id);
    for (const t of waiting) runLocal(t, reason);
  }

  // a dead or silent worker: its open tasks go to the fallback, a new worker takes its place (up to maxRestarts without a success)
  function kill(rec, reason) {
    if (rec.dead || stopped) return;
    if (fatal) { failAll(reason); return; }
    rec.dead = true;
    stats.deaths++;
    lanes[rec.lane] = null;
    try { rec.w.terminate(); } catch (e) { stats.terminateErrors++; /* already gone */ }
    const lost = [];
    for (const [id, t] of open) if (t.rec === rec) { open.delete(id); lost.push(t); }
    for (const t of lost) runLocal(t, reason);
    if (deathsRun++ < cfg.maxRestarts && spawn(rec.lane)) stats.restarts++;
    if (!live().length && !emptyTold) { emptyTold = true; if (onEmpty) { try { onEmpty(reason); } catch (e) { stats.hookErrors++; } } }
    pump(true);
  }

  function runLocal(task, reason) {
    if (task.done) return;
    if (task.timer) { clearTimer(task.timer); task.timer = null; }
    if (onFallback) { try { onFallback(task); } catch (e) { stats.hookErrors++; } }
    if (!fallback) { settle(task, false, new PoolError('NO_WORKER', 'worker niet beschikbaar: ' + (reason || 'geen'))); return; }
    mainQueue.push(task);
    drainMain();
  }
  // one main-thread task per macrotask, so a burst of fallbacks never lands in one frame
  function drainMain() {
    if (mainBusy || !mainQueue.length) return;
    mainBusy = true;
    setTimer(async () => {
      mainBusy = false;
      mainQueue.sort(cmp);
      const task = mainQueue.shift();
      if (task && !task.done) {
        stats.fallbackRuns++;
        task.tSend = now();
        const t = now();
        try { const result = await fallback(task.kind, task.orig !== undefined ? task.orig : task.data); record(task, now() - t, 'main'); settle(task, true, result); }
        catch (e) { record(task, now() - t, 'main'); settle(task, false, e instanceof Error ? e : new PoolError('KERNEL', String(e))); }
      }
      drainMain();
    }, 0);
  }

  // the worker that may take `task` now: its lane when it has one (made on first use when lazy), else the least busy; null when none has room
  function pick(task, unbounded) {
    const room = (r) => r && !r.dead && r.busy < cfg.openPerWorker && (unbounded || r.room > 0 || task.immediate);
    if (task.lane !== undefined) {
      let r = lanes[task.lane];
      if (!r && lazy) { r = spawn(task.lane); if (!r) spawnFailed = true; }
      if (r && !r.dead) return room(r) ? r : null;
    }
    let best = null;
    for (const r of lanes) if (room(r) && (!best || r.busy < best.busy)) best = r;
    return best;
  }

  function pump(unbounded = false) {
    if (stopped || failed) return;
    if (!queue.length) return;
    // nothing can ever take them: every lane is dead and no new one can be made
    if (!live().length && !lazy) { while (queue.length) runLocal(queue.shift(), 'geen worker'); return; }
    queue.sort(cmp);
    spawnFailed = false;
    for (let i = 0; i < queue.length;) {
      const task = queue[i];
      if (task.done) { queue.splice(i, 1); continue; }
      const rec = pick(task, unbounded);
      if (!rec) { i++; continue; }
      queue.splice(i, 1);
      send(rec, task, unbounded);
    }
    stats.maxOpen = Math.max(stats.maxOpen, open.size);
    if (spawnFailed && !live().length) while (queue.length) runLocal(queue.shift(), 'geen worker');
  }

  function send(rec, task, unbounded) {
    task.rec = rec; task.tSend = now();
    rec.busy++;
    if (!unbounded) rec.room = Math.max(0, rec.room - 1);
    open.set(task.id, task);
    // timeoutMs Infinity: no time-out (a set-up job that legitimately takes ten seconds)
    if (Number.isFinite(task.timeoutMs)) {
      task.timer = setTimer(() => {
        if (!open.has(task.id)) return;
        stats.timeouts++;
        kill(rec, 'timeout'); // runLocal for its tasks, including this one
      }, task.timeoutMs);
    }
    try { rec.w.postMessage(protocol === 'flat' ? { id: task.id, ...task.data } : { id: task.id, kind: task.kind, data: task.data }, task.transfer || []); }
    catch (e) { kill(rec, 'postMessage: ' + (e && e.message)); }
  }

  // submit(kind, data, opts, cb): cb(err, result) is called synchronously when the answer arrives (geojobs delivers inside the frame loop);
  // opts: { priority (lower first, 0), lane, transfer, signal, timeoutMs, immediate (ignores the frame allowance), intercept(msg, ctl), orig (what the fallback gets),
  // prepare(id) (called with the id before the task can be posted) }
  // returns { id, cancel() }
  function submit(kind, data, { priority = 0, lane, transfer = null, signal = null, timeoutMs = cfg.timeoutMs, immediate = false, intercept = null, orig, prepare = null } = {}, cb = () => {}) {
    const task = { id: nextId++, seq: seq++, kind, data, orig, priority: Number.isFinite(priority) ? priority : 0, lane, transfer, signal, timeoutMs, immediate, intercept, cb, t0: now(), done: false, rec: null, timer: null };
    const handle = { id: task.id, cancel: () => cancel(task.id) };
    stats.submitted++;
    if (prepare) prepare(task.id);
    if (stopped) { settle(task, false, new PoolError('STOPPED', 'pool gestopt')); return handle; }
    if (signal && signal.aborted) { settle(task, false, new PoolError('CANCELLED', 'geannuleerd')); return handle; }
    if (signal) { task.signal = signal; task.abort = () => cancel(task.id); signal.addEventListener('abort', task.abort, { once: true }); }
    if (failed || (!live().length && !(lazy && factory))) {
      byId.set(task.id, task);
      runLocal(task, failed ? 'pool uitgevallen' : 'geen worker');
      return handle;
    }
    // backpressure: a full queue refuses its worst task (the new one if it is the worst)
    if (queue.length >= cfg.maxQueue) {
      queue.sort(cmp);
      const worst = queue[queue.length - 1];
      if (cmp(task, worst) >= 0) { settle(task, false, new PoolError('BACKPRESSURE', 'wachtrij vol')); return handle; }
      queue.pop();
      settle(worst, false, new PoolError('BACKPRESSURE', 'wachtrij vol: verdrongen door een urgenter werk'));
    }
    byId.set(task.id, task);
    queue.push(task);
    stats.maxQueue = Math.max(stats.maxQueue, queue.length);
    pump(false);
    return handle;
  }

  // run(kind, data, opts) -> Promise (with .id and .cancel())
  function run(kind, data, opts) {
    let h;
    const p = new Promise((resolve, reject) => { h = submit(kind, data, opts, (err, res) => (err ? reject(err) : resolve(res))); });
    p.id = h.id; p.cancel = h.cancel;
    return p;
  }

  // a waiting task is dropped; one in flight is ignored when it answers (the worker cannot be interrupted without a kill)
  function cancel(id) {
    const task = byId.get(id);
    if (!task || task.done) return false;
    const qi = queue.indexOf(task);
    if (qi >= 0) queue.splice(qi, 1);
    const mi = mainQueue.indexOf(task);
    if (mi >= 0) mainQueue.splice(mi, 1);
    if (open.delete(id) && task.rec) task.rec.busy = Math.max(0, task.rec.busy - 1);
    settle(task, false, new PoolError('CANCELLED', 'geannuleerd'));
    pump(true);
    return true;
  }

  // the urgency of a waiting task changes (the player moved): reorder without resubmitting
  function reprioritize(id, priority) {
    const task = byId.get(id);
    if (!task || task.done || !Number.isFinite(priority)) return false;
    task.priority = priority;
    return true;
  }

  // a message to the worker that holds an open task (the tile decoder's pull and drop); false when the task is not in a worker
  function post(id, msg, transfer) {
    const task = open.get(id);
    if (!task || !task.rec || task.rec.dead) return false;
    try { task.rec.w.postMessage({ id, ...msg }, transfer || []); return true; } catch (e) { return false; }
  }

  // a lane's worker exists (made now when lazy): the caller asks before it decides between the worker and its own thread
  function ensure(lane = 0) {
    const r = lanes[lane];
    if (r && !r.dead) return true;
    return !failed && !stopped && !!spawn(lane);
  }

  // once a frame: every worker may be handed `perFrame` new tasks again; what waits goes out best first
  function newFrame() {
    for (const rec of lanes) if (rec) rec.room = cfg.perFrame;
    pump(false);
  }

  function terminate() {
    if (stopped) return;
    stopped = true;
    for (const rec of lanes) if (rec) { rec.dead = true; try { rec.w.terminate(); } catch (e) { stats.terminateErrors++; } }
    lanes.length = 0;
    for (const t of [...queue, ...mainQueue, ...open.values()]) settle(t, false, new PoolError('STOPPED', 'pool gestopt'));
    queue.length = 0; mainQueue.length = 0; open.clear();
  }

  return {
    run, submit, cancel, reprioritize, post, ensure, newFrame, terminate, stats, config: cfg,
    get queued() { return queue.length; },
    get inFlight() { return open.size; },
    get pending() { return byId.size; },
    get workerCount() { return live().length; },
    get failed() { return failed; },
    queuedOn: (lane) => queue.reduce((n, t) => n + (t.lane === lane ? 1 : 0), 0),
    inFlightOn: (lane) => (lanes[lane] ? lanes[lane].busy : 0),
    // 0..1: how full the queue is; a producer that sees > 0.8 can hold back optional work
    get pressure() { return Math.min(1, queue.length / cfg.maxQueue); },
  };
}
