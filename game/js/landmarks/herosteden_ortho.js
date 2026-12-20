// Rechthoekige omtrek uit een gewone omtrek, in het vlak van de omhullende rechthoek (x en z langs de assen). Puur.
export function ringArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a) / 2; }

// Elke zijde is horizontaal (langs x) of verticaal (langs z), naar de overheersende richting; opeenvolgende zijden van dezelfde soort
// worden samengevoegd (op de lengte gewogen gemiddelde); zijden korter dan minLen verdwijnen; het resultaat wisselt H en V af.
export function orthogonalize(pts, { minLen = 1.4, step = 0 } = {}) {
  let edges = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    // a diagonal wall becomes a staircase of steps about `step` m long (a curved front too), alternating along x and along z
    if (step > 0 && len > step * 1.2 && Math.min(Math.abs(dx), Math.abs(dz)) > 0.3 * Math.max(Math.abs(dx), Math.abs(dz))) {
      const k = Math.max(2, Math.round(len / step));
      for (let j = 0; j < k; j++) {
        const sx = a[0] + (dx * j) / k, sz = a[1] + (dz * j) / k, ex = a[0] + (dx * (j + 1)) / k;
        edges.push({ h: true, c: sz, w: Math.abs(dx) / k, len: Math.abs(dx) / k }, { h: false, c: ex, w: Math.abs(dz) / k, len: Math.abs(dz) / k });
        void sx;
      }
      continue;
    }
    const h = Math.abs(dx) >= Math.abs(dz);
    edges.push({ h, c: h ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2, w: len, len: h ? Math.abs(dx) : Math.abs(dz) });
  }
  for (let guard = 0; guard < 50; guard++) {
    // merge neighbours of the same kind (circular)
    let merged = true;
    while (merged && edges.length > 3) {
      merged = false;
      for (let i = 0; i < edges.length; i++) {
        const j = (i + 1) % edges.length;
        if (edges[i].h === edges[j].h) {
          const a = edges[i], b = edges[j], w = a.w + b.w;
          const m = { h: a.h, c: (a.c * a.w + b.c * b.w) / w, w, len: a.len + b.len };
          if (j === 0) { edges[0] = m; edges.splice(i, 1); } else { edges[i] = m; edges.splice(j, 1); }
          merged = true; break;
        }
      }
    }
    // drop the shortest edge below minLen (its neighbours then become the same kind and merge)
    let k = -1, best = minLen;
    for (let i = 0; i < edges.length; i++) if (edges[i].len < best && edges.length > 4) { best = edges[i].len; k = i; }
    if (k < 0) break;
    edges.splice(k, 1);
  }
  if (edges.length % 2) edges.pop();
  const out = [];
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i], f = edges[(i + 1) % edges.length];
    out.push(e.h ? [f.c, e.c] : [e.c, f.c]);
  }
  // out[i] is the vertex between edge i and edge i+1: rotate so the ring starts after a clean pair; remove repeats
  const res = [];
  for (const p of out) if (!res.length || Math.hypot(p[0] - res[res.length - 1][0], p[1] - res[res.length - 1][1]) > 0.05) res.push(p);
  return res;
}

const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// raster overlap (intersection over union) of two simple polygons
export function jaccard(A, B, cells = 160) {
  const all = A.concat(B), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), st = Math.max(0.4, Math.max(x1 - x0, z1 - z0) / cells);
  let i = 0, u = 0;
  for (let x = x0 + st / 2; x < x1; x += st) for (let z = z0 + st / 2; z < z1; z += st) { const a = inPoly([x, z], A), b = inPoly([x, z], B); if (a && b) i++; if (a || b) u++; }
  return u ? i / u : 0;
}
const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
// the best rectilinear outline: the same as orthogonalize, but in the frame of the building's own main direction when that fits better
// (a wing at an angle to the footprint rectangle). Tries the frame itself and the directions of the longest walls; keeps the best raster overlap.
export function orthoBest(pts, opts = {}) {
  const cand = [0];
  const edges = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return { a: Math.atan2(q[1] - p[1], q[0] - p[0]), L: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }).sort((x, y) => y.L - x.L);
  for (const e of edges.slice(0, 5)) { const a = ((e.a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2); if (a > 0.03 && a < Math.PI / 2 - 0.03 && !cand.some((c) => Math.abs(c - a) < 0.03)) cand.push(a); }
  const found = [];
  for (const a of cand) {
    for (const o of [{}, { step: 2.4, minLen: 1.0 }, { step: 1.6, minLen: 0.7 }, { minLen: 0.8 }, { step: 3.6, minLen: 1.6 }, { step: 5, minLen: 2.2 }]) {
      let r = orthogonalize(pts.map((p) => rot(p, -a)), { ...opts, ...o });
      if (r.length < 4) continue;
      r = r.map((p) => rot(p, a));
      found.push({ r, j: jaccard(pts, r) });
    }
  }
  if (!found.length) return orthogonalize(pts, opts);
  const top = Math.max(...found.map((f) => f.j));
  // the simplest outline that is within 0.02 of the best overlap (and at least 0.93 when that is reachable)
  const ok = found.filter((f) => f.j >= Math.min(top, Math.max(0.93, top - 0.02))).sort((x, y) => x.r.length - y.r.length || y.j - x.j);
  return ok[0].r;
}

// Douglas-Peucker on a closed ring (tolerance in metres), then edges shorter than minEdge are merged away
export function simplifyRing(pts, tol = 0.5, minEdge = 1.2) {
  const dp = (a, b, list) => {
    let idx = -1, dm = tol;
    const [ax, az] = list[a], [bx, bz] = list[b], L = Math.hypot(bx - ax, bz - az) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((list[i][0] - ax) * (bz - az) - (list[i][1] - az) * (bx - ax)) / L; if (d > dm) { dm = d; idx = i; } }
    return idx < 0 ? [a, b] : [...dp(a, idx, list).slice(0, -1), ...dp(idx, b, list)];
  };
  // split the ring at its two farthest points so both halves are open chains
  let i0 = 0, i1 = 0, dmax = -1;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d > dmax) { dmax = d; i0 = i; i1 = j; } }
  const A = pts.slice(i0, i1 + 1), Bc = pts.slice(i1).concat(pts.slice(0, i0 + 1));
  const ka = dp(0, A.length - 1, A).map((k) => A[k]), kb = dp(0, Bc.length - 1, Bc).map((k) => Bc[k]);
  let r = ka.slice(0, -1).concat(kb.slice(0, -1));
  for (let g = 0; g < 20; g++) { // drop the shortest edge's end vertex while an edge is below minEdge
    let k = -1, m = minEdge;
    for (let i = 0; i < r.length; i++) { const q = r[(i + 1) % r.length], d = Math.hypot(q[0] - r[i][0], q[1] - r[i][1]); if (d < m && r.length > 4) { m = d; k = i; } }
    if (k < 0) break;
    const a = r[k], q = r[(k + 1) % r.length]; r[(k + 1) % r.length] = [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2]; r.splice(k, 1);
  }
  return r;
}

// remove vertices that lie within `tol` metres of the line between their neighbours (a straight wall drawn with a bend: it would make two wall
// pieces that overlap at the bend)
export function cleanRing(pts, tol = 0.25) {
  let r = pts.slice();
  for (let g = 0; g < 200; g++) {
    let k = -1, m = tol;
    for (let i = 0; i < r.length && r.length > 4; i++) {
      const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-9;
      const d = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / L;
      const along = ((b[0] - a[0]) * (c[0] - a[0]) + (b[1] - a[1]) * (c[1] - a[1])) / (L * L);
      const sinA = Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / ((Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9) * (Math.hypot(c[0] - b[0], c[1] - b[1]) || 1e-9));
      if ((d < m || (sinA < 0.14 && d < Math.max(m, 1.0))) && along > 0 && along < 1) { m = Math.min(m, d); k = i; } // a bend under 8 degrees that moves the wall under a metre is a straight wall
    }
    if (k < 0) break;
    r.splice(k, 1);
  }
  return r;
}
