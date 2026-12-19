// JS-terugval en referentie van de padkernen (wasm/src/path.rs, ADR 0076). Graaf in CSR-vorm: start (Int32Array n+1), to (Int32Array), len (Float32Array),
// zoals roadgraph.js. De heap is die van roadgraph.js, zodat kosten, voorgangers en gelijkspelregels gelijk zijn aan de Rust-kant.
class Heap {
  constructor(cap) { this.hd = new Float64Array(cap); this.hv = new Int32Array(cap); this.size = 0; }
  push(d, v) {
    const hd = this.hd, hv = this.hv;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hd[p] <= d) break;
      hd[i] = hd[p]; hv[i] = hv[p];
      i = p;
    }
    hd[i] = d; hv[i] = v;
  }
  pop(out) {
    const hd = this.hd, hv = this.hv;
    out.d = hd[0]; out.v = hv[0];
    const n = --this.size;
    if (n > 0) {
      const ld = hd[n], lv = hv[n];
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= n) break;
        if (k + 1 < n && hd[k + 1] < hd[k]) k++;
        if (hd[k] >= ld) break;
        hd[i] = hd[k]; hv[i] = hv[k];
        i = k;
      }
      hd[i] = ld; hv[i] = lv;
    }
  }
}

// Dijkstra vanaf zaden (seedNode[i], seedD[i]); vult dist (Float64Array n) en prev (Int32Array n). need: knopen waarop gewacht wordt (of null).
// Geeft het aantal behandelde heapitems.
export function dijkstra(n, start, to, len, seedNode, seedD, need, dist, prev) {
  dist.fill(Infinity, 0, n); prev.fill(-1, 0, n);
  const h = new Heap(start[n] + seedNode.length + 1);
  for (let s = 0; s < seedNode.length; s++) {
    if (seedD[s] < dist[seedNode[s]]) { dist[seedNode[s]] = seedD[s]; h.push(seedD[s], seedNode[s]); }
  }
  const top = { d: 0, v: 0 };
  let tick = 0, pops = 0;
  while (h.size > 0) {
    if (need && need.length) {
      if ((++tick & 63) === 1) {
        let done = true;
        for (let k = 0; k < need.length; k++) if (!(h.size === 0 || dist[need[k]] <= h.hd[0])) { done = false; break; }
        if (done) break;
      }
    }
    h.pop(top); pops++;
    const d = top.d, u = top.v;
    if (d > dist[u]) continue;
    for (let e = start[u]; e < start[u + 1]; e++) {
      const v = to[e], nd = d + len[e];
      if (nd >= dist[v]) continue;
      dist[v] = nd; prev[v] = u;
      h.push(nd, v);
    }
  }
  return pops;
}

const hfn = (xs, ys, v, gx, gy, hs) => { const dx = xs[v] - gx, dy = ys[v] - gy; return Math.sqrt(dx * dx + dy * dy) * hs; };

// A*; geeft het aantal knopen in het pad (in outPath, van src tot goal), -1 geen pad, -2 outPath te klein. cost[0] = de kosten.
export function astar(n, start, to, len, xs, ys, src, goal, hs, outPath, cost) {
  const g = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
  const h = new Heap(start[n] + 2);
  const gx = xs[goal], gy = ys[goal];
  g[src] = 0;
  h.push(hfn(xs, ys, src, gx, gy, hs), src);
  const top = { d: 0, v: 0 };
  let found = false;
  while (h.size > 0) {
    h.pop(top);
    const f = top.d, u = top.v, gu = g[u];
    if (f > gu + hfn(xs, ys, u, gx, gy, hs)) continue;
    if (u === goal) { found = true; break; }
    for (let e = start[u]; e < start[u + 1]; e++) {
      const v = to[e], ng = gu + len[e];
      if (ng >= g[v]) continue;
      g[v] = ng; prev[v] = u;
      h.push(ng + hfn(xs, ys, v, gx, gy, hs), v);
    }
  }
  if (!found) return -1;
  let cnt = 1;
  for (let c = goal; prev[c] >= 0; c = prev[c]) cnt++;
  if (cnt > outPath.length) return -2;
  let i = cnt;
  for (let c = goal; ; c = prev[c]) { outPath[--i] = c; if (prev[c] < 0) break; }
  cost[0] = g[goal];
  return cnt;
}

// De CSR-vorm uit kanten (a, b, lengte, eenrichting) zoals roadgraph.js adjacency(): voor n knopen; dir 'fwd' | 'rev' | 'und'.
export function buildCsr(n, edgesFlat, dir = 'und') {
  const m = edgesFlat.length / 4;
  const pairs = [];
  for (let e = 0; e < m; e++) {
    const a = edgesFlat[e * 4], b = edgesFlat[e * 4 + 1], L = edgesFlat[e * 4 + 2], one = edgesFlat[e * 4 + 3];
    if (dir === 'und' || !one) pairs.push(a, b, L, b, a, L);
    else if (dir === 'fwd') pairs.push(a, b, L);
    else pairs.push(b, a, L);
  }
  const k = pairs.length / 3;
  const start = new Int32Array(n + 1);
  for (let e = 0; e < k; e++) start[pairs[e * 3] + 1]++;
  for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const fill = start.slice(0, n);
  const to = new Int32Array(k), len = new Float32Array(k);
  for (let e = 0; e < k; e++) { const q = fill[pairs[e * 3]]++; to[q] = pairs[e * 3 + 1]; len[q] = pairs[e * 3 + 2]; }
  return { n, start, to, len };
}

// De begrensde A* van roadgraph.js roadPathNear op een CSR-graaf (met Map/Set zoals het origineel). Geeft { nodes (zaad -> eind), hit } of null.
// Referentie voor gde_astar_near; roadgraph.js zelf houdt zijn eigen JS-pad als terugval.
export function astarNearRef(G, seeds, tx, ty, endA, endB, maxNodes) {
  const h = (n) => Math.hypot(G.x[n] - tx, G.y[n] - ty);
  const dist = new Map(), prev = new Map(), done = new Set();
  const heap = [];
  const push = (f, n) => {
    heap.push([f, n]);
    for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let k = 2 * i + 1;
        if (k >= heap.length) break;
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
        if (heap[k][0] >= heap[i][0]) break;
        [heap[i], heap[k]] = [heap[k], heap[i]];
        i = k;
      }
    }
    return top;
  };
  for (const [n, d] of seeds) if (!(dist.get(n) <= d)) { dist.set(n, d); prev.set(n, -1); push(d + h(n), n); }
  let best = -1, bestH = Infinity, hit = -1;
  while (heap.length && done.size < maxNodes) {
    const [, u] = pop();
    if (done.has(u)) continue;
    done.add(u);
    const hu = h(u);
    if (hu < bestH) { bestH = hu; best = u; }
    if (u === endA || u === endB) { hit = u; break; }
    const du = dist.get(u);
    for (let e = G.start[u]; e < G.start[u + 1]; e++) {
      const v = G.to[e], nd = du + G.len[e];
      if (dist.get(v) <= nd) continue;
      dist.set(v, nd); prev.set(v, u);
      push(nd + h(v), v);
    }
  }
  const end = hit >= 0 ? hit : best;
  if (end < 0) return null;
  const nodes = [];
  for (let n = end; n >= 0; n = prev.get(n)) nodes.push(n);
  nodes.reverse();
  return { nodes, hit: hit >= 0 };
}
