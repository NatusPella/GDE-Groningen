// Sim-kern (#1460, v077-b): A* op een CSR-graaf met typed arrays. Dezelfde zoekvolgorde als astar() in routing.js (zelfde heuristiek,
// zelfde sift-volgorde in de heap), dus dezelfde route; geen Map, geen closure en geen array per knoop.
//
// Graaf (CSR, alleen lezen):
//   n            aantal knopen
//   x, y         Float64Array(n) of Float32Array(n)  knooppositie in m
//   start        Int32Array(n+1)                     start[k]..start[k+1] = uitgaande bogen van k
//   to           Int32Array(m)                       doelknoop per boog
//   len          Float32Array(m)                     lengte per boog in m
//   nodeExtra    Float32Array(n), optioneel          extra kosten bij het BETREDEN van een knoop (afsluitingen)
// Werkgeheugen (AStarWork, per graaf te hergebruiken): seen/done Int32Array stempels, g Float64Array, prev Int32Array.
import { TypedHeap } from './heap.js';

export class AStarWork {
  constructor(n = 0) { this.stamp = 0; this.heap = new TypedHeap(1024); this.g = null; this.resize(n); }
  resize(n) {
    if (this.g && this.g.length >= n) return;
    this.seen = new Int32Array(n); this.done = new Int32Array(n);
    this.g = new Float64Array(n); this.prev = new Int32Array(n);
    this.goalExtra = new Float64Array(n); this.goalStamp = new Int32Array(n);
    this.stamp = 0;
  }
}

/**
 * @param {object} G graaf (zie boven)
 * @param {AStarWork} W werkgeheugen
 * @param {{ nodes: Int32Array, cost: Float64Array, count: number }} seeds startknopen met kosten tot daar
 * @param {{ nodes: Int32Array, extra: Float64Array, count: number }} goals doelknopen met de meters van de knoop tot het doelpunt
 *   (een knoop die twee keer voorkomt houdt de kleinste extra)
 * @param {number} gx doelpunt x (voor de heuristiek)  @param {number} gy doelpunt y
 * @param {number} slack m die van de heuristiek af gaan (2 * SNAP_TIE_M + 0.1 in routing.js)
 * @param {Int32Array} pathOut knopen van start naar doel (capaciteit n)
 * @param {number} initBest beste kosten die al bekend zijn (bv. binnen een segment); Infinity zo niet
 * @returns {{ found: boolean, cost: number, endNode: number, startNode: number, pathLen: number, settled: number }}
 *   endNode -1 en found true betekent: de initBest was al de beste (de beller kent zijn eigen route)
 */
export function astarCsr(G, W, seeds, goals, gx, gy, slack, pathOut, initBest = Infinity) {
  W.resize(G.n);
  const stamp = ++W.stamp;
  const { x, y, start, to, len, nodeExtra } = G;
  const seen = W.seen, done = W.done, g = W.g, prev = W.prev, heap = W.heap;
  const gStamp = W.goalStamp, gExtra = W.goalExtra;
  heap.clear();
  for (let i = 0; i < goals.count; i++) {
    const n = goals.nodes[i];
    if (gStamp[n] !== stamp || goals.extra[i] < gExtra[n]) { gStamp[n] = stamp; gExtra[n] = goals.extra[i]; }
  }
  const h = (n) => Math.max(0, Math.hypot(x[n] - gx, y[n] - gy) - slack);
  for (let i = 0; i < seeds.count; i++) {
    const n = seeds.nodes[i], c = seeds.cost[i];
    if (seen[n] === stamp && g[n] <= c) continue;
    seen[n] = stamp; g[n] = c; prev[n] = -1;
    heap.push(c + h(n), n);
  }
  let best = initBest, bestEnd = -1, settled = 0;
  while (heap.size) {
    if (heap.peekF() >= best) break;
    const n = heap.pop();
    if (done[n] === stamp) continue;
    done[n] = stamp; settled++;
    const gn = g[n];
    if (gStamp[n] === stamp && gn + gExtra[n] < best) { best = gn + gExtra[n]; bestEnd = n; }
    for (let e = start[n], end = start[n + 1]; e < end; e++) {
      const m = to[e];
      if (done[m] === stamp) continue;
      const c = gn + len[e] + (nodeExtra ? nodeExtra[m] : 0);
      if (seen[m] === stamp && g[m] <= c) continue;
      seen[m] = stamp; g[m] = c; prev[m] = n;
      heap.push(c + h(m), m);
    }
  }
  if (best === Infinity) return { found: false, cost: Infinity, endNode: -1, startNode: -1, pathLen: 0, settled };
  if (bestEnd < 0) return { found: true, cost: best, endNode: -1, startNode: -1, pathLen: 0, settled };
  // terug langs prev, daarna omkeren
  let k = 0, n = bestEnd, startNode = bestEnd;
  for (; n >= 0; n = prev[n]) { pathOut[k++] = n; startNode = n; }
  for (let i = 0, j = k - 1; i < j; i++, j--) { const t = pathOut[i]; pathOut[i] = pathOut[j]; pathOut[j] = t; }
  return { found: true, cost: best, endNode: bestEnd, startNode, pathLen: k, settled };
}

/** Bouwt een CSR uit een lijst bogen (from, to, len); voor tests en voor tools die geen CSR hebben. */
export function buildCsr(n, xs, ys, edgesFrom, edgesTo, edgesLen) {
  const m = edgesFrom.length;
  const start = new Int32Array(n + 1);
  for (let i = 0; i < m; i++) start[edgesFrom[i] + 1]++;
  for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const cur = start.slice(0, n), to = new Int32Array(m), len = new Float32Array(m);
  for (let i = 0; i < m; i++) { const k = cur[edgesFrom[i]]++; to[k] = edgesTo[i]; len[k] = edgesLen[i]; }
  return { n, x: Float64Array.from(xs), y: Float64Array.from(ys), start, to, len, nodeExtra: null };
}
