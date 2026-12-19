// Frame slicer (v0.77 B2, ADR 0075): work that stays on the main thread is spread over frames in slices of a time budget,
// instead of one spike. Tasks are plain functions (one unit) or generator functions (one unit per yield). Pure: no DOM, no
// timers of its own; the clock and the idle hook are injected, so scripts/frameslicer_test.mjs checks every rule in node.
//
//  - frame(budgetMs): once per frame (after the simulation, before the render), runs the best tasks until the budget is spent;
//    a unit is never cut, so the budget is a soft limit by at most one unit.
//  - rank: lower priority first; a waiting task ages (1 point per frame it waited), and after `starveFrames` frames without a
//    unit it gets one regardless of the budget, so a flood of urgent work never starves the rest (same rule as framebudget.js).
//  - idle(timeRemaining): the same, for requestIdleCallback in a frame that has time left over (hidden tabs, loading screens).
//  - budget: a number, or a function () => ms (framebudget.js headroom for the system; the caller decides).
// Samen spelen: local per player; nothing goes over the net.

export const SLICE_DEFAULTS = Object.freeze({ budgetMs: 1.5, starveFrames: 8, agePerFrame: 1 });

const isGen = (fn) => fn && fn.constructor && fn.constructor.name === 'GeneratorFunction';

export function createSlicer({ now = () => performance.now(), budgetMs = SLICE_DEFAULTS.budgetMs, starveFrames = SLICE_DEFAULTS.starveFrames, agePerFrame = SLICE_DEFAULTS.agePerFrame, onUnit = null } = {}) {
  const tasks = [];
  const stats = { frames: 0, units: 0, ms: 0, maxUnitMs: 0, maxFrameMs: 0, overBudget: 0, starved: 0, idleUnits: 0, hookErrors: 0, byLabel: {} };
  let seq = 0, frameNo = 0;
  const budgetOf = () => { const b = typeof budgetMs === 'function' ? budgetMs() : budgetMs; return Number.isFinite(b) ? Math.max(0, b) : SLICE_DEFAULTS.budgetMs; };
  const rank = (t) => t.priority - (frameNo - t.since) * agePerFrame;

  // add(fn, { priority (lower first), label }) -> { cancel(), get done }
  function add(fn, { priority = 0, label = '-' } = {}) {
    const t = { fn, it: null, priority: Number.isFinite(priority) ? priority : 0, label, seq: seq++, since: frameNo, done: false };
    tasks.push(t);
    return { cancel: () => { t.done = true; }, get done() { return t.done; } };
  }

  function unit(t) {
    const t0 = now();
    try {
      if (isGen(t.fn)) {
        if (!t.it) t.it = t.fn();
        const r = t.it.next();
        if (r.done) t.done = true;
      } else { t.fn(); t.done = true; }
    } catch (e) {
      t.done = true;
      if (typeof console !== 'undefined') console.warn('frameslice: taak ' + t.label + ' faalde', e);
    }
    const ms = now() - t0;
    t.since = frameNo; // it just had its turn: its age starts again
    stats.units++; stats.ms += ms; stats.maxUnitMs = Math.max(stats.maxUnitMs, ms);
    const ls = stats.byLabel[t.label] || (stats.byLabel[t.label] = { units: 0, ms: 0, maxMs: 0 });
    ls.units++; ls.ms += ms; ls.maxMs = Math.max(ls.maxMs, ms);
    if (onUnit) { try { onUnit(t.label, ms); } catch (e) { stats.hookErrors++; /* diagnostics never break the slicer */ } }
    return ms;
  }

  function sweep() { for (let i = tasks.length - 1; i >= 0; i--) if (tasks[i].done) tasks.splice(i, 1); }

  function run(allowMs, guarantee, idle) {
    sweep();
    if (!tasks.length) return 0;
    const t0 = now();
    let spent = 0, first = true;
    while (tasks.length) {
      tasks.sort((a, b) => rank(a) - rank(b) || a.seq - b.seq);
      let t = tasks[0];
      if (!first && spent >= allowMs) {
        // budget gone: only a starved task still gets a unit
        const hungry = tasks.find((x) => frameNo - x.since >= starveFrames);
        if (!hungry) break;
        t = hungry; stats.starved++;
      }
      if (first && allowMs <= 0 && !guarantee) break;
      first = false;
      unit(t);
      spent = now() - t0;
      if (idle) stats.idleUnits++;
      sweep();
      if (idle && spent >= allowMs) break;
    }
    return spent;
  }

  return {
    add, stats,
    // once per frame; at least one unit when work waits and `guarantee` (default) so nothing starves on a zero budget
    frame(allowMs = budgetOf(), guarantee = true) {
      frameNo++; stats.frames++;
      const spent = run(allowMs, guarantee, false);
      stats.maxFrameMs = Math.max(stats.maxFrameMs, spent);
      if (spent > allowMs + 0.001) stats.overBudget++;
      return spent;
    },
    // for requestIdleCallback: run while the deadline has time (timeRemaining() in ms), never past it
    idle(timeRemaining) {
      const left = typeof timeRemaining === 'function' ? timeRemaining() : timeRemaining;
      if (!(left > 1)) return 0;
      return run(left - 1, false, true);
    },
    clear(label = null) { for (const t of tasks) if (label === null || t.label === label) t.done = true; sweep(); },
    get pending() { sweep(); return tasks.length; },
    reset() { stats.frames = stats.units = stats.ms = stats.maxUnitMs = stats.maxFrameMs = stats.overBudget = stats.starved = stats.idleUnits = 0; stats.byLabel = {}; },
  };
}
