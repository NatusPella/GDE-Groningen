// Hero-landmarks: the slice scheduler (docs/LANDMARKS-HERO.md). A model is a generator (herokit.js: it yields between facades and
// roofs); this runs the queued generators in slices of at most SLICE_MS per frame, so building a 30 000-triangle landmark never
// stalls a frame. Pure: the clock is injectable; scripts/landmarks_hero_test.mjs drives it with a fake clock.
import { SLICE_MS } from './herolod.js';

export function createHeroBuilder({ now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), sliceMs = SLICE_MS } = {}) {
  const queue = []; // { key, gen, done, started }
  const st = { slices: 0, steps: 0, maxSliceMs: 0, finished: 0 };
  let longest = 0; // the longest single step seen: a slice stops when the next step might not fit any more
  return {
    // add a job; the same key twice is one job. done(result) is called with the generator's return value (the finished product).
    enqueue(key, gen, done) {
      if (queue.some((j) => j.key === key)) return false;
      queue.push({ key, gen, done });
      return true;
    },
    cancel(key) { const i = queue.findIndex((j) => j.key === key); if (i >= 0) queue.splice(i, 1); return i >= 0; },
    has: (key) => queue.some((j) => j.key === key),
    get pending() { return queue.length; },
    // run steps until the slice is used up; returns the number of steps taken. The nearest job (queue head) goes first.
    tick(budget = sliceMs) {
      if (!queue.length) return 0;
      const t0 = now();
      let steps = 0;
      while (queue.length) {
        const job = queue[0], s0 = now();
        const r = job.gen.next();
        steps++;
        if (r.done) { queue.shift(); st.finished++; job.done(r.value); }
        const t1 = now();
        if (t1 - s0 > longest) longest = t1 - s0;
        if (t1 - t0 + longest >= budget) break;
      }
      const dt = now() - t0;
      st.slices++; st.steps += steps; if (dt > st.maxSliceMs) st.maxSliceMs = dt;
      return steps;
    },
    stats: () => ({ ...st, pending: queue.length }),
  };
}
