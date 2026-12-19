// Generic worker pool (v0.77 B2, ADR 0075): task ids, priority, cancelling, backpressure, error handling and a fallback to the main
// thread when Worker is missing or dies. Pure: no DOM, no three.js, no global Worker; the caller passes `factory` (a Worker, or in a
// test a worker_threads adapter) and the clock, so scripts/workerpool_test.mjs checks every rule in node.
//
// Protocol (the same as geoworker.js): the pool posts { id, kind, data }; the worker answers { id, result, ms } or { id, error }.
// `ms` is the kernel's own run time, so the pool can tell a long job from a long wait (stats.byKind).
//
// Web and Electron use the same code: the caller builds `factory` with `new Worker(new URL('./x.js', import.meta.url), { type: 'module' })`,
// which resolves under the app: scheme (desktop/main.js) and on the web build alike. When `factory` is null, throws, or every
// worker has died, tasks run through `fallback(kind, data)` on this thread, one per macrotask (never a burst in one frame).
// Samen spelen: a pool is local per player; nothing goes over the net and nothing belongs to the host.

export const DEFAULTS = Object.freeze({
  size: 2,             // workers
  openPerWorker: 2,    // tasks in flight per worker (the rest waits here, where it can still be reordered or cancelled)
  maxQueue: 256,       // waiting tasks; past it the worst one is refused (backpressure)
  timeoutMs: 30000,    // a task that gets no answer in this time kills its worker; its tasks go to the fallback
  maxRestarts: 3,      // new workers after deaths without a success in between
});

export class PoolError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

// factory() -> worker-like { postMessage(msg, transfer), terminate(), onmessage, onerror, onmessageerror } or throws/returns null.
// fallback(kind, data) -> result | Promise<result>: the same kernel on this thread (null: no fallback, a dead pool rejects).
// onStat(kind, rec): called per finished task with { ms (kernel), waitMs, roundMs, where: 'worker'|'main' } for PERF_DIAG.
export function createPool({ factory = null, fallback = null, onStat = null, now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (t) => clearTimeout(t), ...opts } = {}) {
  const cfg = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (Number.isFinite(opts[k]) && opts[k] > 0) cfg[k] = opts[k];
  const stats = { submitted: 0, completed: 0, cancelled: 0, failed: 0, refused: 0, fallbackRuns: 0, restarts: 0, deaths: 0, hookErrors: 0, terminateErrors: 0, timeouts: 0, maxQueue: 0, maxOpen: 0, byKind: {} };
  const kindStat = (k) => stats.byKind[k] || (stats.byKind[k] = { n: 0, execMs: 0, waitMs: 0, maxMs: 0 });
  const queue = [];            // waiting tasks
  const open = new Map();      // id -> task in a worker
  const workers = [];          // { w, busy, dead }
  let nextId = 1, seq = 0, stopped = false, deathsRun = 0, mainBusy = false;
  const mainQueue = [];

  function spawn() {
    if (!factory) return null;
    let w = null;
    try { w = factory(); } catch (e) { w = null; }
    if (!w) return null;
    const rec = { w, busy: 0, dead: false };
    w.onmessage = (e) => onReply(rec, (e && e.data) || {});
    w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); kill(rec, (e && e.message) || 'worker error'); };
    w.onmessageerror = () => kill(rec, 'worker message error');
    workers.push(rec);
    return rec;
  }
  for (let i = 0; i < cfg.size; i++) if (!spawn()) break;

  const live = () => workers.filter((r) => !r.dead);

  function settle(task, ok, value) {
    if (task.done) return;
    task.done = true;
    if (task.timer) { clearTimer(task.timer); task.timer = null; }
    if (task.abort && task.signal) task.signal.removeEventListener('abort', task.abort);
    if (ok) { stats.completed++; task.resolve(value); } else { if (value && value.code === 'CANCELLED') stats.cancelled++; else if (value && value.code === 'BACKPRESSURE') stats.refused++; else stats.failed++; task.reject(value); }
  }

  function record(task, ms, where) {
    const t = now();
    const rt = t - task.t0, wait = task.tSend !== undefined ? task.tSend - task.t0 : rt;
    const ks = kindStat(task.kind);
    ks.n++; ks.execMs += ms || 0; ks.waitMs += wait; ks.maxMs = Math.max(ks.maxMs, rt);
    if (onStat) { try { onStat(task.kind, { ms: ms || 0, waitMs: wait, roundMs: rt, where }); } catch (e) { stats.hookErrors++; /* diagnostics never break a task */ } }
  }

  function onReply(rec, msg) {
    const task = open.get(msg.id);
    if (!task) return; // cancelled or already redone on the main thread
    open.delete(msg.id);
    rec.busy = Math.max(0, rec.busy - 1);
    deathsRun = 0;
    if (msg.error !== undefined) { record(task, msg.ms, 'worker'); settle(task, false, new PoolError('KERNEL', String(msg.error))); }
    else { record(task, msg.ms, 'worker'); settle(task, true, msg.result); }
    pump();
  }

  // a dead or silent worker: its open tasks go to the fallback, a new worker takes its place (up to maxRestarts without a success)
  function kill(rec, reason) {
    if (rec.dead || stopped) return;
    rec.dead = true;
    stats.deaths++;
    const i = workers.indexOf(rec);
    if (i >= 0) workers.splice(i, 1);
    try { rec.w.terminate(); } catch (e) { stats.terminateErrors++; /* already gone */ }
    const lost = [];
    for (const [id, t] of open) if (t.rec === rec) { open.delete(id); lost.push(t); }
    for (const t of lost) runLocal(t, reason);
    if (deathsRun++ < cfg.maxRestarts && spawn()) stats.restarts++;
    pump();
  }

  function runLocal(task, reason) {
    if (task.done) return;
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
        try { const result = await fallback(task.kind, task.data); record(task, now() - t, 'main'); settle(task, true, result); }
        catch (e) { record(task, now() - t, 'main'); settle(task, false, e instanceof Error ? e : new PoolError('KERNEL', String(e))); }
      }
      drainMain();
    }, 0);
  }

  const cmp = (a, b) => a.priority - b.priority || a.seq - b.seq;

  function pump() {
    if (stopped) return;
    const alive = live();
    if (!alive.length) {
      // nothing to hand to: everything waiting goes the fallback way (or is refused when there is none)
      if (factory && deathsRun <= cfg.maxRestarts && !workers.length && !spawn()) { /* no worker can be made */ }
      if (!live().length) { while (queue.length) { const t = queue.shift(); runLocal(t, 'geen worker'); } return; }
    }
    queue.sort(cmp);
    for (const rec of live()) {
      while (rec.busy < cfg.openPerWorker && queue.length) {
        const task = queue.shift();
        if (task.done) continue;
        send(rec, task);
      }
    }
    stats.maxOpen = Math.max(stats.maxOpen, open.size);
  }

  function send(rec, task) {
    task.rec = rec; task.tSend = now();
    rec.busy++;
    open.set(task.id, task);
    task.timer = setTimer(() => {
      if (!open.has(task.id)) return;
      stats.timeouts++;
      kill(rec, 'timeout'); // runLocal for its tasks, including this one
    }, task.timeoutMs);
    if (task.timer && typeof task.timer.unref === 'function') task.timer.unref();
    try { rec.w.postMessage({ id: task.id, kind: task.kind, data: task.data }, task.transfer || []); }
    catch (e) { kill(rec, 'postMessage: ' + (e && e.message)); }
  }

  // run(kind, data, { priority (lower first, 0), transfer, signal, timeoutMs }) -> Promise (with .id and .cancel())
  function run(kind, data, { priority = 0, transfer = null, signal = null, timeoutMs = cfg.timeoutMs } = {}) {
    let task;
    const p = new Promise((resolve, reject) => {
      task = { id: nextId++, seq: seq++, kind, data, priority: Number.isFinite(priority) ? priority : 0, transfer, signal, timeoutMs, resolve, reject, t0: now(), done: false, rec: null, timer: null };
    });
    stats.submitted++;
    if (stopped) { settle(task, false, new PoolError('STOPPED', 'pool gestopt')); return decorate(p, task); }
    if (signal && signal.aborted) { settle(task, false, new PoolError('CANCELLED', 'geannuleerd')); return decorate(p, task); }
    if (signal) { task.signal = signal; task.abort = () => cancel(task.id); signal.addEventListener('abort', task.abort, { once: true }); }
    // backpressure: a full queue refuses its worst task (the new one if it is the worst)
    if (queue.length >= cfg.maxQueue) {
      queue.sort(cmp);
      const worst = queue[queue.length - 1];
      if (cmp(task, worst) >= 0) { settle(task, false, new PoolError('BACKPRESSURE', 'wachtrij vol')); return decorate(p, task); }
      queue.pop();
      settle(worst, false, new PoolError('BACKPRESSURE', 'wachtrij vol: verdrongen door een urgenter werk'));
    }
    byId.set(task.id, task);
    p.then(() => byId.delete(task.id), () => byId.delete(task.id));
    queue.push(task);
    stats.maxQueue = Math.max(stats.maxQueue, queue.length);
    pump();
    return decorate(p, task);
  }
  const byId = new Map();
  function decorate(p, task) { p.id = task.id; p.cancel = () => cancel(task.id); return p; }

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
    pump();
    return true;
  }

  // the urgency of a waiting task changes (the player moved): reorder without resubmitting
  function reprioritize(id, priority) {
    const task = byId.get(id);
    if (!task || task.done || !Number.isFinite(priority)) return false;
    task.priority = priority;
    return true;
  }

  function terminate() {
    if (stopped) return;
    stopped = true;
    for (const rec of workers.splice(0)) { rec.dead = true; try { rec.w.terminate(); } catch (e) { stats.terminateErrors++; } }
    for (const t of [...queue, ...mainQueue, ...open.values()]) settle(t, false, new PoolError('STOPPED', 'pool gestopt'));
    queue.length = 0; mainQueue.length = 0; open.clear();
  }

  return {
    run, cancel, reprioritize, terminate, stats, config: cfg,
    get queued() { return queue.length; },
    get inFlight() { return open.size; },
    get workerCount() { return live().length; },
    // 0..1: how full the queue is; a producer that sees > 0.8 can hold back optional work
    get pressure() { return Math.min(1, queue.length / cfg.maxQueue); },
  };
}
