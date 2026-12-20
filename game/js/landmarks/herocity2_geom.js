// Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): pure plan geometry for polygons in the local frame of a model
// (metres, x along the long axis of the footprint box, z across; the same frame as herokit.js). No three.js, no state.
// A polygon here is a list of [x, z] with no repeated closing point. Models want it clockwise in (x, z) (negative signed area):
// then the edge frame n = (-uz, 0, ux) of herokit.js points outward.

export const signedArea = (p) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
  return a / 2;
};
export const area = (p) => Math.abs(signedArea(p));
// clockwise in (x, z): negative signed area
export const clockwise = (p) => (signedArea(p) > 0 ? p.slice().reverse() : p.slice());

export function pointInPoly(x, z, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

const cross2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
// proper crossing of segments ab and cd (shared end points do not count)
function segCross(a, b, c, d) {
  const d1 = cross2(a, b, c), d2 = cross2(a, b, d), d3 = cross2(c, d, a), d4 = cross2(c, d, b);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}
export function isSimple(p) {
  const n = p.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segCross(a, b, p[j], p[(j + 1) % n])) return false;
    }
  }
  return true;
}

// Douglas-Peucker on a closed ring (the two points farthest apart are the anchors), then drop near-collinear corners.
export function simplifyRing(p, tol = 0.35, minEdge = 0.8) {
  if (p.length <= 4) return p.slice();
  let i0 = 0, i1 = 0, best = -1;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
    const d = (p[i][0] - p[j][0]) ** 2 + (p[i][1] - p[j][1]) ** 2;
    if (d > best) { best = d; i0 = i; i1 = j; }
  }
  const dp = (pts) => {
    if (pts.length <= 2) return pts.slice(0, -1);
    const a = pts[0], b = pts[pts.length - 1];
    let md = -1, mi = -1;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs(cross2(a, b, pts[i])) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md <= tol) return [a];
    return [...dp(pts.slice(0, mi + 1)), ...dp(pts.slice(mi))];
  };
  const r = p.slice(i0).concat(p.slice(0, i0));
  const k = (i1 - i0 + p.length) % p.length;
  const A = r.slice(0, k + 1), Bp = r.slice(k).concat([r[0]]);
  const out = [...dp(A), ...dp(Bp)];
  // drop corners that are (nearly) straight and edges that are tiny
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const sin = Math.abs(cross2(a, b, c)) / ((l1 * l2) || 1e-9);
      if (sin < 0.02 || l2 < minEdge) { out.splice(i, 1); changed = true; break; }
    }
  }
  return out;
}

// Mitre offset of a clockwise polygon: d > 0 outward, d < 0 inward. null when the result is not a simple polygon of the same
// orientation (a sharp spike, a part that vanishes). Vertices of the result match the input one to one.
export function offsetPoly(p, d) {
  const n = p.length;
  const nrm = [];
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    nrm.push([-(b[1] - a[1]) / L, (b[0] - a[0]) / L]); // (-uz, ux): outward for a clockwise ring
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const m = nrm[(i + n - 1) % n], k = nrm[i];
    const den = 1 + m[0] * k[0] + m[1] * k[1];
    if (den < 0.12) return null;
    out.push([p[i][0] + (d * (m[0] + k[0])) / den, p[i][1] + (d * (m[1] + k[1])) / den]);
  }
  if (!isSimple(out)) return null;
  const a0 = signedArea(p), a1 = signedArea(out);
  if (a0 * a1 <= 0 || (d < 0 && Math.abs(a1) >= Math.abs(a0))) return null;
  // no edge may flip direction (a short edge swallowed by the inward offset)
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], c = out[i], e = out[(i + 1) % n];
    if ((b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) <= 0) return null;
  }
  return out;
}

// the edges of a clockwise polygon as wall frames (herokit.js frame shape): o on the ground at the start, u along, n outward
export function edgeFrames(p, y = 0) {
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    out.push({ i, len: L, o: [a[0], y, a[1]], u: [ux, 0, uz], v: [0, 1, 0], n: [-uz, 0, ux] });
  }
  return out;
}

// Jaccard overlap of two polygons by sampling a grid (cell metres): used by the tests and the data builder
export function jaccard(pa, pb, cell = 0.5) {
  const all = pa.concat(pb);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of all) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  let inter = 0, uni = 0;
  for (let x = x0 + cell / 2; x < x1; x += cell) for (let z = z0 + cell / 2; z < z1; z += cell) {
    const a = pointInPoly(x, z, pa), b = pointInPoly(x, z, pb);
    if (a && b) inter++;
    if (a || b) uni++;
  }
  return uni ? inter / uni : 0;
}

// deterministic roof spots for a w x d box with clearance `clear` from every edge (a small seeded walk, no Math.random)
export function roofSpots(p, w, d, clear, n, seed = 1) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  const ok = (x, z) => {
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (!pointInPoly(x + sx * (w / 2 + clear), z + sz * (d / 2 + clear), p)) return false;
    return true;
  };
  const out = [];
  let s = (seed * 9301 + 49297) % 233280;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let t = 0; t < 400 && out.length < n; t++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
    if (!ok(x, z)) continue;
    if (out.some((q) => Math.abs(q[0] - x) < w + 1.2 && Math.abs(q[1] - z) < d + 1.2)) continue;
    out.push([x, z]);
  }
  return out;
}
