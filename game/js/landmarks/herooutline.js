import { triangulate2, wallFrame, windowPane, HC, G_PLAIN, G_BRICK, G_GLASS, G_LIT, G_TILE } from './herokit.js';
import { hash2 } from '../rng.js';
import { HERO_OUTLINES } from './herooutlines.js';
import { HERO_FOOTPRINTS } from './herofootprints.js';

// Hero-landmarks on their real outline (docs/MODELGATEN-19-12.md): the tools for a model that follows the BAG outline of its pand
// (herooutlines.js) instead of a rectangle in its footprint. A ring is [[x, z], ...] in the model's local frame. Everything here
// is a closed solid (HeroBuilder._solid); the wall body is one prism, bands and cornices are slabs a little wider than the body,
// the roof a distance roof (every point pitch x its distance to the eave line high, up to an inset: hipped or mansard on any outline).
// Samen spelen: static and deterministic, the same outline gives the same triangles for every player.

// the BAG outline of a model (herooutlines.js), scaled from its table footprint to the one it stands on
export function outlineFor(id) {
  const fp = HERO_FOOTPRINTS.find((f) => f.entry === id), o = HERO_OUTLINES[id];
  return (P) => ccwRing(scaleRing(o.pts, P.len / fp.len, P.wid / fp.wid));
}

export const ringArea = (R) => { let s = 0; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const ccwRing = (R) => (ringArea(R) < 0 ? R.slice().reverse() : R.slice());
export function insideRing(R, x, z) {
  let c = false;
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
export function scaleRing(R, sx, sz) { return R.map(([x, z]) => [x * sx, z * sz]); }

// Douglas-Peucker on a closed ring (split at the point farthest from the first)
function segDist(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  let k = -1, dm = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[0], pts[pts.length - 1]); if (d > dm) { dm = d; k = i; } }
  if (dm <= tol) return [pts[0], pts[pts.length - 1]];
  return [...dp(pts.slice(0, k + 1), tol).slice(0, -1), ...dp(pts.slice(k), tol)];
}
export function simplifyRing(R, tol) {
  if (tol <= 0 || R.length < 5) return R.slice();
  let far = 0, dm = 0;
  for (let i = 1; i < R.length; i++) { const d = Math.hypot(R[i][0] - R[0][0], R[i][1] - R[0][1]); if (d > dm) { dm = d; far = i; } }
  const a = dp(R.slice(0, far + 1), tol), b = dp([...R.slice(far), R[0]], tol);
  const out = [...a.slice(0, -1), ...b.slice(0, -1)];
  return out.length >= 3 ? out : R.slice();
}

const segX = (a, b, c, d) => {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return false;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
};
export function simpleRing(R) {
  const n = R.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segX(R[i], R[(i + 1) % n], R[j], R[(j + 1) % n])) return false;
  }
  return true;
}
// A mitred offset of a CCW ring: d > 0 out, d < 0 in. Null if it folds (an edge turns round, the ring crosses itself, a spike).
export function offsetRing(R, d) {
  const n = R.length, out = [];
  const nrm = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; }; // outward for CCW in (x, z)
  for (let i = 0; i < n; i++) {
    const p = R[(i + n - 1) % n], c = R[i], q = R[(i + 1) % n];
    const n0 = nrm(p, c), n1 = nrm(c, q);
    const m = [n0[0] + n1[0], n0[1] + n1[1]], ml = n0[0] * n1[0] + n0[1] * n1[1];
    const k = Math.max(0.25, 1 + ml); // a very sharp corner: the mitre is limited (the corner is cut a little short)
    out.push([c[0] + (m[0] * d) / k, c[1] + (m[1] * d) / k]);
  }
  for (let i = 0; i < n; i++) {
    const a = R[i], b = R[(i + 1) % n], a2 = out[i], b2 = out[(i + 1) % n];
    if ((b[0] - a[0]) * (b2[0] - a2[0]) + (b[1] - a[1]) * (b2[1] - a2[1]) <= 0) return null;
  }
  if (ringArea(out) <= 0 || !simpleRing(out)) return null;
  return out;
}
// the deepest inset up to `want` that still holds (halving), or the ring itself
export function safeInset(R, want, min = 0.15) {
  let d = want;
  while (d >= min) { const r = offsetRing(R, -d); if (r) return { ring: r, d }; d *= 0.7; }
  return { ring: R, d: 0 };
}

// the wall frame of edge i of a CCW ring with its normal pointing out of the ring (also on a concave ring), origin at y0
export function edgeFrame(R, i, y0 = 0) {
  const a = R[i], b = R[(i + 1) % R.length];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const out = [(a[0] + b[0]) / 2 + ((b[1] - a[1]) / L) * 5, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / L) * 5];
  const F = wallFrame(a[0], a[1], b[0], b[1], [2 * ((a[0] + b[0]) / 2) - out[0], 2 * ((a[1] + b[1]) / 2) - out[1]]);
  F.o = [F.o[0], y0, F.o[2]];
  return F;
}

// a closed loft between two rings of the same length (heights a number or one per point); the caps are triangulated
export function loftRings(B, A, yA, Bq, yB, color, g = G_PLAIN, vary = 0.03) {
  const ya = (i) => (typeof yA === 'number' ? yA : yA[i]), yb = (i) => (typeof yB === 'number' ? yB : yB[i]);
  const T = [];
  const { tris: ta } = triangulate2(A), { tris: tb } = triangulate2(Bq);
  const pa = (i) => [A[i][0], ya(i), A[i][1]], pb = (i) => [Bq[i][0], yb(i), Bq[i][1]];
  for (const [i, j, k] of ta) T.push([pa(i), pa(j), pa(k)]);
  for (const [i, j, k] of tb) T.push([pb(i), pb(k), pb(j)]);
  const n = A.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push([pa(j), pa(i), pb(i)], [pa(j), pb(i), pb(j)]); }
  B._solid(T, B._rgb(color, A[0][0] * 1.3 + ya(0) * 2.1 + A[0][1], vary), g);
}
export const prism = (B, R, y0, y1, color, g = G_PLAIN, vary = 0.03) => loftRings(B, R, y0, R, y1, color, g, vary);
// an offset that always holds: where the exact ring folds (a sharp spike, a jog shorter than d), of a simplified ring
export function offsetSafe(R, d) {
  // two wings a hand apart (a slit in the outline) cross when both grow by d: then a thinner offset
  for (const f of [1, 0.5, 0.25, 0.12]) for (const tol of [0, 0.5, 1]) { const r = offsetRing(tol ? simplifyRing(R, tol) : R, d * f); if (r) return r; }
  return null;
}
// a slab round the ring, d wider (a plinth, a band, a cornice)
export function slab(B, R, d, y0, y1, color, g = G_PLAIN) { const r = offsetSafe(R, d); if (r) prism(B, r, y0, y1, color, g); }

// A roof on the ring: from `over` outside the eave line up to an inset of `inset` (as deep as the narrowest wing allows), rise
// `pitch` per metre of inset; a flat top where the outline is wider. flat: a flat roof with a coping.
export function* roofOn(B, R, eave, { over = 0.5, inset = 6, pitch = 1.2, color = HC.slateDark, g = G_TILE, flat = false, coping = HC.stone, m = null } = {}) {
  if (flat) { slab(B, R, 0.25, eave - 0.5, eave + 0.25, coping, G_PLAIN); return { top: eave + 0.25, ring: R }; }
  const base = offsetSafe(R, over) || R;
  // A distance roof: every point of the roof stands `pitch` x its distance to the eave line high, up to `inset` in: a narrow wing
  // gets a hipped roof with its ridge down the middle, a wide part a mansard with a flat top. The plan is cut into the triangles
  // of the outline, each split into m x m (the same m everywhere, so neighbours share their points); the underside is flat.
  const { tris } = triangulate2(base);
  // one m for all triangles: the longest triangle edge in pieces of ~2.5 m (hero) or ~7 m (mass)
  let longE = 0;
  for (const t of tris) for (let q = 0; q < 3; q++) { const a = base[t[q]], b = base[t[(q + 1) % 3]]; longE = Math.max(longE, Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const n = m ?? (B.hero ? Math.min(10, Math.max(4, Math.ceil(longE / 2.5))) : Math.min(3, Math.max(2, Math.ceil(longE / 8))));
  const T = [];
  const h = (x, z) => eave + pitch * Math.min(inset, edgeDistance(base, x, z));
  const P3 = (x, z) => [x, h(x, z), z];
  let top = eave;
  let work = 0;
  for (const [ia, ib, ic] of tris) {
    if ((work += n * n) > 500) { work = 0; yield; } // a slice stays small on the big plans
    const A = base[ia], Bp = base[ib], C = base[ic];
    const pt = (i, j) => [A[0] + ((Bp[0] - A[0]) * i + (C[0] - A[0]) * j) / n, A[1] + ((Bp[1] - A[1]) * i + (C[1] - A[1]) * j) / n];
    const V = new Map();
    const v = (i, j) => { const k = i * 64 + j; let p = V.get(k); if (!p) { const q = pt(i, j); p = P3(q[0], q[1]); V.set(k, p); if (p[1] > top) top = p[1]; } return p; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      T.push([v(i, j), v(i, j + 1), v(i + 1, j)]);
      if (i + j < n - 1) T.push([v(i + 1, j), v(i, j + 1), v(i + 1, j + 1)]);
    }
  }
  // a fascia 0.15 m deep under the eave line, so the underside never meets the roof face: per edge a fan from its lower corner
  // up to the n points of the roof edge, so the flat underside keeps the plain outline (a short triangulation)
  yield;
  const yb = eave - 0.15;
  const { tris: tb } = triangulate2(base);
  for (const [i, j, k] of tb) T.push([[base[i][0], yb, base[i][1]], [base[j][0], yb, base[j][1]], [base[k][0], yb, base[k][1]]]);
  for (let i = 0; i < base.length; i++) {
    const a = base[i], b = base[(i + 1) % base.length];
    const ab = [a[0], yb, a[1]], bb = [b[0], yb, b[1]];
    const t = (k) => [a[0] + ((b[0] - a[0]) * k) / n, eave, a[1] + ((b[1] - a[1]) * k) / n];
    for (let k = 0; k < n; k++) T.push([ab, t(k), t(k + 1)]);
    T.push([ab, t(n), bb]);
  }
  B._solid(T, B._rgb(color, base[0][0] * 1.3 + eave * 2.1 + base[0][1], 0.04), g);
  return { top, ring: base };
}

// Windows on every edge of the ring: floors from y0 to y1, a stone surround with a sill and a lintel, a cross mullion at the hero
// level; at the mass level one dark band per floor per edge. spec: { w, h, pitch, floors, sillH, surround, glass, kind }
export function* windowsOn(B, R, y0, y1, spec = {}) {
  const { w = 1.3, h = 2.2, pitch = 3.2, floors = 3, sillH = 0.9, surround = HC.sandstone, d = 0.16, cross = true, skip = null, minEdge = 2.6, litShare = 0.3, kind = null } = spec;
  const fh = (y1 - y0) / floors;
  let work = 0;
  for (let i = 0; i < R.length; i++) {
    const F = edgeFrame(R, i, 0);
    const L = F.len;
    if (L < minEdge) continue;
    const cols = Math.max(1, Math.floor((L - 0.8) / pitch));
    const span = L / cols;
    for (let f = 0; f < floors; f++) {
      const sy = y0 + f * fh + Math.min(sillH, fh - h - 0.3);
      if (!B.hero) {
        if (L >= 4) B.fbox(F, 0.6, L - 0.6, sy, sy + h, 0, 0.05, HC.glass, G_GLASS);
        continue;
      }
      for (let c = 0; c < cols; c++) {
        const a = span * (c + 0.5) - w / 2;
        if (skip && skip(i, a + w / 2, f, F)) continue;
        if (kind) { // a shaped pane (round, pointed) on the wall face with its sill
          windowPane(B, F, a, sy, w, h, { kind, depth: -0.09, sill: true, sillColor: surround });
          if (++work % 45 === 0) yield;
          continue;
        }
        const on = hash2(a * 0.37 + i * 3.1, f * 1.7 + 5) < litShare;
        B.fbox(F, a, a + w, sy, sy + h, 0.02, 0.06, HC.glass, on ? G_LIT : G_GLASS);
        B.fbox(F, a - 0.18, a + w + 0.18, sy - 0.14, sy, 0, d + 0.04, surround, G_PLAIN, 0.03);
        B.fbox(F, a - 0.18, a, sy, sy + h, 0, d, surround, G_PLAIN, 0.03);
        B.fbox(F, a + w, a + w + 0.18, sy, sy + h, 0, d, surround, G_PLAIN, 0.03);
        B.fbox(F, a - 0.18, a + w + 0.18, sy + h, sy + h + 0.2, 0, d, surround, G_PLAIN, 0.03);
        if (cross) { B.fbox(F, a + w / 2 - 0.05, a + w / 2 + 0.05, sy, sy + h, 0.06, 0.1, surround, G_PLAIN); B.fbox(F, a, a + w, sy + h * 0.62 - 0.05, sy + h * 0.62 + 0.05, 0.06, 0.1, surround, G_PLAIN); }
        if (++work % 45 === 0) yield; // about 45 windows per slice
      }
    }
    if (!B.hero && i % 8 === 7) yield;
  }
}
// the point deepest inside the ring on a 1 m grid (a tower, a lift shaft, a roof element), with its distance to the edge
export function deepestPoint(R) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of R) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  let best = [0, 0], bd = -1;
  const probe = (x, z) => {
    if (!insideRing(R, x, z)) return;
    let d = Infinity;
    for (let i = 0; i < R.length; i++) d = Math.min(d, segDist([x, z], R[i], R[(i + 1) % R.length]));
    if (d > bd) { bd = d; best = [x, z]; }
  };
  // coarse (2 m), then fine (0.5 m) round the best coarse point
  for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) probe(x, z);
  const [cx, cz] = best;
  for (let x = cx - 1.5; x <= cx + 1.5; x += 0.5) for (let z = cz - 1.5; z <= cz + 1.5; z += 0.5) probe(x, z);
  return { x: best[0], z: best[1], d: bd };
}
// distance from a point to the ring's edge
export function edgeDistance(R, x, z) { let d = Infinity; for (let i = 0; i < R.length; i++) d = Math.min(d, segDist([x, z], R[i], R[(i + 1) % R.length])); return d; }
export { G_BRICK };

// The BAG outline of a building is its plan seen from above (bovenaanzicht), cornices and roof overhangs included. A model drawn
// on the rectangle (walls on the edge, a cornice and an eave beyond it) is larger than the pand; fitPlan shrinks such a model in
// plan, after it is built, until its mass above minY fits the rectangle (len x wid). The mass is every solid with a plan of at least
// minArea m2 or minLen m long: a hoist beam, a crane jib or a flagpole stands outside it. It never grows a model and never changes
// a height; one pass over the new points, in slices of their own.
export function fitPlan(build, { minY = 1, minArea = 1, minLen = 3 } = {}) {
  return function* fitted(B, P) {
    const from = B.groups.map((g) => g.p.length), s0 = B.solids.length;
    yield* build(B, P);
    yield; // the fit is a slice of its own
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let si = s0; si < B.solids.length; si++) {
      const { g, from: a, to: b } = B.solids[si], p = B.groups[g].p;
      let sx0 = Infinity, sx1 = -Infinity, sz0 = Infinity, sz1 = -Infinity;
      for (let i = a * 9; i < b * 9; i += 3) {
        if (p[i + 1] <= minY) continue;
        const x = p[i], z = p[i + 2];
        if (x < sx0) sx0 = x; if (x > sx1) sx1 = x; if (z < sz0) sz0 = z; if (z > sz1) sz1 = z;
      }
      if (!(sx1 >= sx0)) continue;
      const dx = sx1 - sx0, dz = sz1 - sz0;
      if (dx * dz < minArea && Math.max(dx, dz) < minLen) continue;
      if (sx0 < x0) x0 = sx0; if (sx1 > x1) x1 = sx1; if (sz0 < z0) z0 = sz0; if (sz1 > z1) z1 = sz1;
    }
    if (!(x1 > x0) || !(z1 > z0)) return;
    const sx = Math.min(1, P.len / (x1 - x0)), sz = Math.min(1, P.wid / (z1 - z0));
    const cx = sx < 1 ? (x0 + x1) / 2 : 0, cz = sz < 1 ? (z0 + z1) / 2 : 0;
    if (sx === 1 && sz === 1) return;
    yield;
    B.groups.forEach((g, gi) => {
      for (let i = from[gi]; i < g.p.length; i += 3) { g.p[i] = (g.p[i] - cx) * sx; g.p[i + 2] = (g.p[i + 2] - cz) * sz; }
    });
  };
}

// A brick church body on its outline: a stone plinth, the brick walls (the buttresses are the jogs of the BAG outline), a stone
// cornice, a steep slate roof (the distance roof: ridges over every arm, hips at the ends and round the apse) and tall pointed
// (or round-arched: kind) windows on every wall long enough, with a stone sill. Returns the roof top.
export function* churchOn(B, R, { eave, inset = 12, pitch = 1.15, winH = 9, winY = 2.6, winW = 2.2, minWin = 4.2, wall = HC.brick, roof = HC.slate, skip = null, kind = 'pointed' } = {}) {
  slab(B, R, 0.15, 0, 0.9, HC.stone);
  prism(B, R, 0.5, eave - 0.3, wall, G_BRICK);
  yield;
  slab(B, R, 0.35, eave - 0.6, eave + 0.05, HC.stone);
  const r = yield* roofOn(B, simplifyRing(R, 1.2), eave, { over: 0.5, inset, pitch, color: roof, g: G_TILE });
  let work = 0;
  for (let i = 0; i < R.length; i++) {
    const F = edgeFrame(R, i, 0);
    if (F.len < minWin) continue;
    const cols = Math.max(1, Math.floor(F.len / 6.2));
    for (let c = 0; c < cols; c++) {
      const a = (F.len / cols) * (c + 0.5);
      if (skip && skip(F, a)) continue;
      windowPane(B, F, a - winW / 2, winY, winW, Math.min(winH, eave - winY - 1.2), { kind, depth: -0.09, sill: true, sillColor: HC.stone });
      if (++work % 30 === 0) yield;
    }
  }
  yield;
  return r.top;
}
// where the plan is widest across x (the transept of a church): the x-range of the widest cross-sections and its middle in z
export function widestAt(R, step = 1) {
  let x0 = Infinity, x1 = -Infinity;
  for (const [x] of R) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const spans = [];
  for (let x = x0 + step / 2; x < x1; x += step) {
    const zs = [];
    for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; if ((a[0] > x) !== (b[0] > x)) zs.push(a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])); }
    zs.sort((p, q) => p - q);
    let w = 0;
    for (let j = 0; j + 1 < zs.length; j += 2) w += zs[j + 1] - zs[j];
    spans.push({ x, w, z: zs.length ? (zs[0] + zs[zs.length - 1]) / 2 : 0 });
  }
  const wmax = Math.max(...spans.map((s) => s.w));
  const wide = spans.filter((s) => s.w >= wmax * 0.95);
  return { x: (wide[0].x + wide[wide.length - 1].x) / 2, z: wide.reduce((s, q) => s + q.z, 0) / wide.length, x0: wide[0].x, x1: wide[wide.length - 1].x, w: wmax };
}
// the area centroid of a ring
export function centreOf(R) {
  let a = 0, x = 0, z = 0;
  for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; }
  return { x: x / (3 * a), z: z / (3 * a) };
}
// The part of a ring between x0 and x1 (Sutherland-Hodgman against the two vertical lines); null when nothing is left
export function clipX(R, x0, x1) {
  const cut = (P, keep, xc) => {
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ia = keep(a[0]), ib = keep(b[0]);
      if (ia) out.push(a);
      if (ia !== ib) { const t = (xc - a[0]) / (b[0] - a[0]); out.push([xc, a[1] + t * (b[1] - a[1])]); }
    }
    return out;
  };
  let P = cut(R, (x) => x >= x0, x0);
  if (P.length >= 3) P = cut(P, (x) => x <= x1, x1);
  return P.length >= 3 && Math.abs(ringArea(P)) > 0.5 ? ccwRing(P) : null;
}
