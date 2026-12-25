// JS-referentie voor de padkern (wasm/src/path.rs, ADR 0076), gebruikt door scripts/wasm_sim_test.mjs. Graaf in CSR-vorm: start (Int32Array n+1),
// to (Int32Array), len (Float32Array), zoals roadgraph.js.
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
