// Hero-landmarks: shared test helpers (scripts/landmarks_hero_test.mjs, landmarks_hero_gallery.mjs, scenebudget_test.mjs). Builds the
// models on the footprints of game/js/landmarks/herofootprints.js and measures what the rules ask for: triangles, bounding box,
// closed solids (every edge used once in each direction), coplanar overlaps (z-fight) and build time per generator step.
import '../node3d.mjs';

const K = await import('../../game/js/landmarks/herokit.js');
const R = await import('../../game/js/landmarks/heroregistry.js');
const F = await import('../../game/js/landmarks/herofootprints.js');
export { K, R, F };

const now = () => performance.now();

// Build one model at a level; the generator runs to the end, the longest step (the part between two yields) is measured.
export function buildModel(entry, fp, lod) {
  const B = new K.HeroBuilder(lod);
  const P = { len: fp.len, wid: fp.wid, h: entry.realH, rects: fp.rects, rk: fp.rk };
  const t0 = now();
  let last = t0, maxChunk = 0;
  for (const _ of entry.build(B, P)) { const t = now(); maxChunk = Math.max(maxChunk, t - last); last = t; void _; }
  const t = now(); maxChunk = Math.max(maxChunk, t - last);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const g of B.groups) for (let i = 0; i < g.p.length; i += 3) {
    const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return { B, P, tris: B.triangleCount, solids: B.solids.length, ms: t - t0, maxChunk, bbox: { x0, x1, y0, y1, z0, z1 } };
}

// the footprint instances (Euroborg has four): [{ entry, fp, key }]
// the 17 city heroes; the hero-steden models (ids 'steden-...') have their own test, scripts/hero_steden_test.mjs
export const instances = () => F.HERO_FOOTPRINTS.filter((fp) => !fp.entry.startsWith('steden-')).map((fp) => ({ entry: R.heroEntry(fp.entry), fp }));
// distinct models: one per entry and footprint size (the layer shares the geometry between buildings of the same size)
export const modelKey = (fp) => `${fp.entry}:${Math.round(fp.len * 10)}x${Math.round(fp.wid * 10)}`;

const Q = 1e5;
const qv = (p, i) => `${Math.round(p[i] * Q)},${Math.round(p[i + 1] * Q)},${Math.round(p[i + 2] * Q)}`;

// Closed-solid check: inside every solid each directed edge appears exactly once and its reverse exactly once (a watertight,
// consistently wound mesh). Returns { solids, bad: [{ g, from, edges }] }.
export function manifoldCheck(B) {
  const bad = [];
  for (const s of B.solids) {
    const p = B.groups[s.g].p;
    const m = new Map();
    for (let t = s.from; t < s.to; t++) {
      const o = t * 9;
      const v = [qv(p, o), qv(p, o + 3), qv(p, o + 6)];
      if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; // a degenerate sliver carries no edge
      for (let e = 0; e < 3; e++) { const k = v[e] + '>' + v[(e + 1) % 3]; m.set(k, (m.get(k) || 0) + 1); }
    }
    let open = 0;
    for (const [k, n] of m) {
      const [a, b] = k.split('>');
      if (n !== 1 || m.get(b + '>' + a) !== 1) open++;
    }
    if (open) bad.push({ g: s.g, from: s.from, edges: open });
  }
  return { solids: B.solids.length, bad };
}

// Coplanar overlaps: two triangles of different solids in the same plane (within `tol` m), facing the same way, overlapping by
// more than `minArea` m2 z-fight in the renderer. Returns { pairs, area, worst }.
export function coplanarPairs(B, { tol = 0.004, minArea = 0.02 } = {}) {
  const tris = [];
  B.solids.forEach((s, si) => {
    const p = B.groups[s.g].p;
    for (let t = s.from; t < s.to; t++) {
      const o = t * 9;
      const a = [p[o], p[o + 1], p[o + 2]], b = [p[o + 3], p[o + 4], p[o + 5]], c = [p[o + 6], p[o + 7], p[o + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n);
      if (l < 1e-9 || l / 2 < minArea) continue;
      const nn = [n[0] / l, n[1] / l, n[2] / l];
      if (nn[1] < -0.5) continue; // undersides are not seen from above; they are never the fight that shows
      tris.push({ si, a, b, c, n: nn, d: nn[0] * a[0] + nn[1] * a[1] + nn[2] * a[2], area: l / 2 });
    }
  });
  // exposure: an overlap whose spot (a hair in front of the faces) lies inside another solid is hidden, not a fight
  const boxes = B.solids.map((so) => {
    const p = B.groups[so.g].p;
    const bx = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = so.from * 9; i < so.to * 9; i += 3) for (let k = 0; k < 3; k++) { bx[k] = Math.min(bx[k], p[i + k]); bx[k + 3] = Math.max(bx[k + 3], p[i + k]); }
    return bx;
  });
  const DIR = [1, 0.00131, 0.00277];
  const inside = (pt, si) => {
    const so = B.solids[si], p = B.groups[so.g].p;
    let hits = 0;
    for (let t = so.from; t < so.to; t++) {
      const o = t * 9;
      const e1 = [p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]], e2 = [p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]];
      const h = [DIR[1] * e2[2] - DIR[2] * e2[1], DIR[2] * e2[0] - DIR[0] * e2[2], DIR[0] * e2[1] - DIR[1] * e2[0]];
      const a = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
      if (Math.abs(a) < 1e-12) continue;
      const f = 1 / a, sv = [pt[0] - p[o], pt[1] - p[o + 1], pt[2] - p[o + 2]];
      const u = f * (sv[0] * h[0] + sv[1] * h[1] + sv[2] * h[2]);
      if (u < 0 || u > 1) continue;
      const q = [sv[1] * e1[2] - sv[2] * e1[1], sv[2] * e1[0] - sv[0] * e1[2], sv[0] * e1[1] - sv[1] * e1[0]];
      const v = f * (DIR[0] * q[0] + DIR[1] * q[1] + DIR[2] * q[2]);
      if (v < 0 || u + v > 1) continue;
      if (f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) > 0) hits++;
    }
    return hits % 2 === 1;
  };
  const hidden = (pt) => {
    for (let si = 0; si < boxes.length; si++) {
      const bx = boxes[si];
      if (pt[0] < bx[0] || pt[1] < bx[1] || pt[2] < bx[2] || pt[0] > bx[3] || pt[1] > bx[4] || pt[2] > bx[5]) continue;
      if (inside(pt, si)) return true;
    }
    return false;
  };
  const buckets = new Map();
  for (const t of tris) {
    const key = `${Math.round(t.n[0] * 20)},${Math.round(t.n[1] * 20)},${Math.round(t.n[2] * 20)},${Math.floor(t.d / 0.05)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(t);
  }
  const proj = (t, ax) => [t.a, t.b, t.c].map((q) => (ax === 0 ? [q[1], q[2]] : ax === 1 ? [q[0], q[2]] : [q[0], q[1]]));
  const areaOf = (P) => Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) / 2;
  const clip = (subject, clipper) => { // Sutherland-Hodgman, clipper a CCW triangle
    const ccw = (P) => ((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) > 0;
    const C = ccw(clipper) ? clipper : [clipper[0], clipper[2], clipper[1]];
    let out = subject;
    for (let i = 0; i < 3 && out.length; i++) {
      const A = C[i], Bq = C[(i + 1) % 3], inp = out; out = [];
      const side = (p) => (Bq[0] - A[0]) * (p[1] - A[1]) - (Bq[1] - A[1]) * (p[0] - A[0]);
      for (let j = 0; j < inp.length; j++) {
        const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
        if (sp >= 0) out.push(p);
        if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
      }
    }
    return out;
  };
  const polyArea = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
  let pairs = 0, area = 0, worst = 0, worstInfo = null; const top = [];
  const bb = (P) => [Math.min(P[0][0], P[1][0], P[2][0]), Math.min(P[0][1], P[1][1], P[2][1]), Math.max(P[0][0], P[1][0], P[2][0]), Math.max(P[0][1], P[1][1], P[2][1])];
  for (const t of tris) { t.ax = Math.abs(t.n[0]) > Math.abs(t.n[1]) && Math.abs(t.n[0]) > Math.abs(t.n[2]) ? 0 : Math.abs(t.n[1]) > Math.abs(t.n[2]) ? 1 : 2; t.P = proj(t, t.ax); t.bb = bb(t.P); }
  const test = (A, Bq) => {
    if (A.si === Bq.si || Math.abs(A.d - Bq.d) > tol) return;
    if (A.n[0] * Bq.n[0] + A.n[1] * Bq.n[1] + A.n[2] * Bq.n[2] < 0.999) return;
    const a = A.bb, b = Bq.bb;
    if (a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3]) return;
    const poly = clip(A.P, Bq.P);
    const ov = polyArea(poly);
    if (ov > minArea) {
      // two planes with slightly different normals (a wall that is a degree off an axis against an axis-aligned part) count as one
      // plane by their offsets alone; the real gap at the overlap is measured at its centre
      let cu = 0, cv = 0; for (const q of poly) { cu += q[0]; cv += q[1]; } cu /= poly.length; cv /= poly.length;
      const ax = A.ax, [i1, i2] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1];
      const pt = [0, 0, 0]; pt[i1] = cu; pt[i2] = cv;
      pt[ax] = (A.d - A.n[i1] * cu - A.n[i2] * cv) / A.n[ax];
      if (Math.abs(Bq.n[0] * pt[0] + Bq.n[1] * pt[1] + Bq.n[2] * pt[2] - Bq.d) > tol * 2) return;
      // the spot: the centre of the first triangle's centroid, a hair in front
      const c = [(A.a[0] + A.b[0] + A.c[0]) / 3 + A.n[0] * 0.01, (A.a[1] + A.b[1] + A.c[1]) / 3 + A.n[1] * 0.01, (A.a[2] + A.b[2] + A.c[2]) / 3 + A.n[2] * 0.01];
      if (hidden(c)) return;
      pairs++; area += ov; top.push({ ov, a: A.a.map((v) => +v.toFixed(2)), n: A.n.map((v) => +v.toFixed(2)), solids: [A.si, Bq.si] }); if (ov > worst) { worst = ov; worstInfo = { a: A.a.map((v) => +v.toFixed(2)), n: A.n.map((v) => +v.toFixed(2)), solids: [A.si, Bq.si] }; } }
  };
  for (const [key, list] of buckets) {
    const [nx, ny, nz, db] = key.split(',').map(Number);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) test(list[i], list[j]);
    const nb = buckets.get(`${nx},${ny},${nz},${db + 1}`);
    if (nb) for (const A of list) for (const Bq of nb) test(A, Bq);
  }
  top.sort((x, y) => y.ov - x.ov);
  return { pairs, area, worst, worstInfo, top: top.slice(0, 6) };
}

// Geometry bytes of one model as the game stores it (GeoBuilder.build: non-indexed, f32 position and uv, u8 colour, i8 normal)
export const BYTES_PER_TRI = 3 * (12 + 8 + 3 + 3);
