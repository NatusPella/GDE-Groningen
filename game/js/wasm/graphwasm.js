// A* over wegennetten in WASM (kern b, ADR 0076) voor routing.js (astar) en roadgraph.js (roadPathNear). Elke functie geeft undefined als WASM niet beschikbaar is
// of iets misgaat: de aanroeper draait dan zijn eigen JS-pad (dat blijft de referentie). De graaf (CSR) staat blijvend in het geheugen en wordt alleen
// opnieuw geplaatst als de arrays van de graaf veranderen (een nieuwe bouw).
import { wasmEx, scratch, slotPut, wasmAbort, inScratch } from './loader.js';

// tellers voor de diagnose en de tests (window.__wasmStats in het spel)
export const wasmCalls = { astar: 0, near: 0 };
const cache = new Map(); // sleutel -> { ex, start, to, len, x, y, nodeExtra, p: pointers }
let work = null; // { ex, cap, ptr }

function workPtr(ex, n) {
  if (work && work.ex === ex && work.cap >= n) return work.ptr;
  if (inScratch()) throw new Error('workPtr binnen scratch');
  const cap = Math.max(1024, Math.ceil(n * 1.25));
  const ptr = ex.gde_work_new(cap);
  if (!ptr) throw new RangeError('wasm: geen geheugen');
  work = { ex, cap, ptr };
  return ptr;
}

// sleutel: een naam per soort graaf ('drive', 'walk', 'fwd'...); de slot hergebruikt zijn ruimte bij een nieuwe bouw.
function residentGraph(key, G) {
  const ex = wasmEx();
  const c = cache.get(key);
  if (c && c.ex === ex && c.start === G.start && c.to === G.to && c.len === G.len && c.x === G.x && c.y === G.y && c.nodeExtra === (G.nodeExtra || null)) return c.p;
  if (inScratch()) throw new Error('residentGraph binnen scratch');
  const p = {
    start: slotPut('g.' + key + '.start', G.start), to: slotPut('g.' + key + '.to', G.to.length ? G.to : new Int32Array(1)), len: slotPut('g.' + key + '.len', G.len.length ? G.len : new Float32Array(1)),
    x: slotPut('g.' + key + '.x', G.x), y: slotPut('g.' + key + '.y', G.y), nodeExtra: G.nodeExtra ? slotPut('g.' + key + '.ne', G.nodeExtra) : 0,
  };
  cache.set(key, { ex, start: G.start, to: G.to, len: G.len, x: G.x, y: G.y, nodeExtra: G.nodeExtra || null, p });
  return p;
}

/**
 * astarCsr (sim/graph.js) en de kern van routing.js astar. G: { n, x, y, start, to, len, nodeExtra? } (Float64 x en y).
 * seeds { nodes, cost, count }, goals { nodes, extra, count } zoals astarCsr. De heuristiek is max(0, afstand - slack - slack2).
 * @returns {{ found, cost, endNode, startNode, pathLen, settled }|undefined} zoals astarCsr; pathOut krijgt het pad (start naar doel)
 */
export function astarCsrWasm(key, G, seeds, goals, gx, gy, slack, slack2, pathOut, initBest = Infinity) {
  const ex = wasmEx();
  if (!ex || G.n < 1) return undefined;
  try {
    const rg = residentGraph(key, G);
    const w = workPtr(ex, G.n);
    wasmCalls.astar++;
    return scratch((a) => {
      const info = a.alloc(32), po = a.alloc(4 * Math.max(1, pathOut.length));
      const k = ex.gde_astar_csr(w, G.n, rg.start, rg.to, rg.len, rg.x, rg.y, rg.nodeExtra, seeds.count, a.put(seeds.nodes.subarray(0, seeds.count)), a.put(seeds.cost.subarray(0, seeds.count)),
        goals.count, a.put(goals.nodes.subarray(0, goals.count)), a.put(goals.extra.subarray(0, goals.count)), gx, gy, slack, slack2, initBest, po, pathOut.length, info);
      if (k === -3 || k === -2) throw new RangeError('wasm: astar_csr ' + k);
      const I = a.f64(info, 4);
      if (k > 0) pathOut.set(a.i32(po, k));
      return { found: k >= 0, cost: k >= 0 ? I[0] : Infinity, endNode: k > 0 ? I[1] : -1, startNode: k > 0 ? I[2] : -1, pathLen: k > 0 ? k : 0, settled: I[3] };
    });
  } catch (e) { wasmAbort(String((e && e.message) || e)); return undefined; }
}

/**
 * De begrensde A* van roadgraph.js roadPathNear. G: { n, x, y, start, to, len } (de fwd-graaf), seeds: [[node, kosten], ...], eindknopen endA en endB (-1 = geen).
 * @returns {{ nodes: number[], hit: boolean }|null|undefined} null = geen eindpunt; undefined = WASM niet beschikbaar (de aanroeper doet het zelf)
 */
export function astarNearWasm(key, G, seeds, tx, ty, endA, endB, maxNodes) {
  const ex = wasmEx();
  if (!ex || G.n < 1) return undefined;
  try {
    const rg = residentGraph(key, G);
    const w = workPtr(ex, G.n);
    wasmCalls.near++;
    return scratch((a) => {
      const sn = Int32Array.from(seeds, (s) => s[0]), sc = Float64Array.from(seeds, (s) => s[1]);
      const cap = Math.max(16, maxNodes + 4), info = a.alloc(16), po = a.alloc(4 * cap);
      const k = ex.gde_astar_near(w, G.n, rg.start, rg.to, rg.len, rg.x, rg.y, sn.length, a.put(sn), a.put(sc), tx, ty, endA, endB, maxNodes, po, cap, info);
      if (k === -1) return null;
      if (k < 0) throw new RangeError('wasm: astar_near ' + k);
      return { nodes: Array.from(a.i32(po, k)), hit: a.f64(info, 1)[0] === 1 };
    });
  } catch (e) { wasmAbort(String((e && e.message) || e)); return undefined; }
}
