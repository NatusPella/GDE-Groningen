// JS-terugval en referentie van de meetkundekernen (wasm/src/geom.rs, ADR 0076). Polygonen zijn Float64Array met xy-paren.
// Rekenvolgorde gelijk aan de Rust-kant: de uitkomsten zijn bitgelijk (alleen + - * / sqrt).
export function pointInPolygon(px, py, poly, n = poly.length >> 1) {
  let inside = false;
  if (n === 0) return false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[2 * i], yi = poly[2 * i + 1], xj = poly[2 * j], yj = poly[2 * j + 1];
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

export function pipMany(pts, m, poly, n, out) {
  for (let k = 0; k < m; k++) out[k] = pointInPolygon(pts[2 * k], pts[2 * k + 1], poly, n) ? 1 : 0;
}

// out: x, y, t, dist2
export function closestOnSegment(px, py, ax, ay, bx, by, out) {
  const abx = bx - ax, aby = by - ay;
  const len2 = abx * abx + aby * aby;
  let t = len2 > 1e-9 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
  t = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const cx = ax + abx * t, cy = ay + aby * t;
  const dx = px - cx, dy = py - cy;
  out[0] = cx; out[1] = cy; out[2] = t; out[3] = dx * dx + dy * dy;
  return out;
}

const T = new Float64Array(4);
// out: x, y, dist2, segmentindex; geeft het segmentindex, -1 bij minder dan twee punten
export function nearestOnPolyline(px, py, pts, n, out) {
  if (n < 2) return -1;
  let best = Infinity, bx = 0, by = 0, bi = 0;
  for (let i = 0; i < n - 1; i++) {
    closestOnSegment(px, py, pts[2 * i], pts[2 * i + 1], pts[2 * i + 2], pts[2 * i + 3], T);
    if (T[3] < best) { best = T[3]; bx = T[0]; by = T[1]; bi = i; }
  }
  out[0] = bx; out[1] = by; out[2] = best; out[3] = bi;
  return bi;
}

export function circleAabb(cx, cy, r, minx, miny, maxx, maxy) {
  const nx = cx < minx ? minx : cx > maxx ? maxx : cx;
  const ny = cy < miny ? miny : cy > maxy ? maxy : cy;
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

const orient = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const onSeg = (ax, ay, bx, by, px, py, o) => o === 0 && px >= Math.min(ax, bx) && px <= Math.max(ax, bx) && py >= Math.min(ay, by) && py <= Math.max(ay, by);
export function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = orient(cx, cy, dx, dy, ax, ay), d2 = orient(cx, cy, dx, dy, bx, by);
  const d3 = orient(ax, ay, bx, by, cx, cy), d4 = orient(ax, ay, bx, by, dx, dy);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return onSeg(cx, cy, dx, dy, ax, ay, d1) || onSeg(cx, cy, dx, dy, bx, by, d2) || onSeg(ax, ay, bx, by, cx, cy, d3) || onSeg(ax, ay, bx, by, dx, dy, d4);
}

// Cirkel tegen m gesloten polygonen: polygoon p loopt van punt offs[p] tot offs[p+1]. out[5p..]: bestX, bestY, d, inside, bestI.
export function circleVsPolygons(x, y, r, pts, offs, m, out) {
  let hits = 0;
  for (let p = 0; p < m; p++) {
    const a = offs[p], n = offs[p + 1] - a;
    let best = Infinity, bx = 0, by = 0, bi = 0;
    for (let i = 0; i < n - 1; i++) {
      closestOnSegment(x, y, pts[2 * (a + i)], pts[2 * (a + i) + 1], pts[2 * (a + i) + 2], pts[2 * (a + i) + 3], T);
      if (T[3] < best) { best = T[3]; bx = T[0]; by = T[1]; bi = i; }
    }
    const d = Math.sqrt(best);
    const inside = pointInPolygon(x, y, pts.subarray(2 * a, 2 * (a + n)), n);
    const o = 5 * p;
    out[o] = bx; out[o + 1] = by; out[o + 2] = d; out[o + 3] = inside ? 1 : 0; out[o + 4] = bi;
    if (inside || d < r) hits++;
  }
  return hits;
}
