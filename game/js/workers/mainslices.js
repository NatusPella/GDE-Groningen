// The one frame slicer of the game (v0.77 B2): work that has to stay on the main thread is queued here as a function or a generator and
// runs in slices inside the streaming budget of the frame (framebudget.js remaining(streaming)), and in idle time when the tab has any.
// scene3d.js update3D calls sliceFrame() once per frame (next to geoFrame()); a caller does
//     slice(function* () { for (const part of parts) { build(part); yield; } }, { priority: distance, label: 'meubilair' });
// ?perfoff=framesnijder runs a queued task to the end right away (the A/B baseline: the spike as it was).
// Samen spelen: per player, local; the same code for host and guest, nothing goes over the net.
import { createSlicer } from './slicer.js';
import { workerSource } from './workerstats.js';
import { frameBudget, SYS } from '../framebudget.js';
import { perfOff } from '../devflags.js';

// 0.3 ms at the least so a frame with an empty budget still moves the queue (the slicer also starves nothing); never more than 3 ms
const sliceMs = () => Math.min(3, Math.max(0.3, frameBudget.remaining(SYS.streaming)));
export const mainSlicer = createSlicer({ budgetMs: sliceMs });
workerSource('slicer', () => mainSlicer.stats);

let idleOn = false;
function armIdle() {
  if (idleOn || typeof requestIdleCallback !== 'function' || !mainSlicer.pending) return;
  idleOn = true;
  requestIdleCallback((d) => { idleOn = false; mainSlicer.idle(() => d.timeRemaining()); armIdle(); }, { timeout: 500 });
}

// queue work; returns { cancel(), done }
export function slice(fn, opts) {
  if (perfOff('framesnijder')) {
    const r = fn();
    if (r && typeof r.next === 'function') while (!r.next().done);
    return { cancel() {}, done: true };
  }
  const h = mainSlicer.add(fn, opts);
  armIdle();
  return h;
}

// once per frame
export function sliceFrame() { return mainSlicer.pending ? mainSlicer.frame() : 0; }
