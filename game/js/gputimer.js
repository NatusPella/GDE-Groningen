// GPU time of the main pass per frame (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 7) via EXT_disjoint_timer_query_webgl2,
// for the quality governor (qualitygovernor.js: is the frame GPU- or CPU-bound?). No read-back stall: a query is ended after the
// render and its result is picked up a few frames later when it is available; at most QUERY_MAX in flight. Without the extension
// (or with ?perfoff=gputijd) gpuFrameMs() stays NaN and the governor judges by the frame time alone.
// Samen spelen: local per player; nothing goes over the net.
import { perfOff } from './devflags.js';

const QUERY_MAX = 4;
let gl = null, ext = null, tried = false, open = null, lastMs = NaN, at = 0;
const pending = [], spare = [];

function init(renderer) {
  tried = true;
  if (perfOff('gputijd') || !renderer || !renderer.getContext) return;
  const c = renderer.getContext();
  if (typeof WebGL2RenderingContext === 'undefined' || !(c instanceof WebGL2RenderingContext)) return;
  ext = c.getExtension('EXT_disjoint_timer_query_webgl2');
  if (ext) gl = c;
}

// just before the main render (cull3d.js cullOffscreenActors)
export function beginGpuFrame(renderer) {
  const ph = globalThis.__perfHook; // measuring run (scripts/perf/hook.js): its timer brackets the render; TIME_ELAPSED queries cannot nest
  if (ph && ph.ext && ph.renderBegin) { ph.renderBegin(); return; }
  if (!tried) init(renderer);
  if (!ext || open || pending.length >= QUERY_MAX) return;
  const q = spare.pop() || gl.createQuery();
  gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
  open = q;
}
// just after it (cull3d.js restoreCulledActors); collects what finished earlier
export function endGpuFrame() {
  const ph = globalThis.__perfHook;
  if (ph && ph.ext && ph.renderEnd) { ph.renderEnd(); return; }
  if (!ext) return;
  if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(open); open = null; }
  const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
  while (pending.length) {
    const q = pending[0];
    if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
    pending.shift();
    if (!disjoint) { lastMs = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; at = performance.now(); }
    spare.push(q);
  }
}
// the GPU ms of a recent frame (NaN when there is none, or the last one is older than a second)
export const gpuFrameMs = () => (performance.now() - at < 1000 ? lastMs : NaN);
