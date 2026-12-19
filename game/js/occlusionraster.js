// Occlusion culling without a GPU read-back (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 2). Pure: no three.js, no DOM,
// no timers (the caller passes a deadline), so scripts/occlusionraster_test.mjs checks every rule in node and the same code can run
// in a worker.
//
// A small software depth buffer (OCC_W x OCC_H, default 256 x 128) is filled with the big near occluders (inscribed, eroded boxes of
// buildings) as seen from the eye, and everything behind them (buildings, props, vehicles, people) is tested against it with a
// conservative box test. Every step errs on the side of "visible":
//  - an occluder writes a pixel only when the pixel square lies wholly inside its triangle, and then the FARTHEST depth of the
//    triangle over that square (1/w is affine in screen space, so the minimum over the four corners is the minimum over the square);
//  - an occluder box lies inside the building (inscribedRect below) and is eroded by `erode` metres on every side;
//  - an occludee counts as hidden only when every pixel its projected box touches holds an occluder strictly nearer than the
//    box's nearest corner; a box that crosses the near plane or leaves the buffer is visible.
// Orientation does not matter: the buffer is built from the eye with a wider field of view than the camera's, and anything that
// projects outside it is visible. Translation does: the result stays valid while the eye has moved at most `erode` metres from
// where the buffer was built, because the occludee boxes are expanded by `erode` too (erode(O, d) is inside O - delta for every
// |delta| <= d, so a box hidden by the eroded occluders from the old eye is hidden by the real ones from the new eye).
//
// Depth is stored as 1/w (w = distance along the view axis): larger is nearer, 0 is "nothing here".

// 192 x 96: about 0.4 ms for 60 to 70 near occluders on a busy street (256 x 128 was ~1.1 ms; scripts/perf/renderstream_profile.mjs)
export const OCC_W = 192, OCC_H = 96;
// how much wider than the camera the occlusion view looks (each axis), so a turn of the head keeps the buffer useful
export const OCC_FOV_PAD = 1.25;

export function makeOcclusionBuffer(W = OCC_W, H = OCC_H) {
  return {
    W, H, depth: new Float32Array(W * H), vp: new Float64Array(16), eye: new Float64Array(3), fwd: new Float64Array(3),
    near: 0.5, erode: 1, built: false, stats: { occluders: 0, triangles: 0, pixels: 0, tests: 0, hidden: 0, skipped: 0 },
    _c: new Float64Array(80), // scratch: 8 projected corners (x, y, invw, ok), then up to 12 hull points
    _b: new Float64Array(7), // scratch: the box under test (min x, y, z, max x, y, z, grow)
    _o: new Int8Array(8), _h: new Int8Array(20),
  };
}

// The view-projection (column-major, like three) of a camera at eye looking along (fx, fy, fz) with world up +y.
export function setOcclusionView(buf, eye, fwd, fovYDeg, aspect, near = 0.5, far = 2000) {
  let fx = fwd[0], fy = fwd[1], fz = fwd[2];
  const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  // right = fwd x up(0,1,0); a camera looking straight down gets a fixed right
  let rx = -fz, ry = 0, rz = fx;
  let rl = Math.hypot(rx, ry, rz);
  if (rl < 1e-6) { rx = 1; ry = 0; rz = 0; rl = 1; }
  rx /= rl; ry /= rl; rz /= rl;
  const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx; // up = right x fwd
  const ex = eye[0], ey = eye[1], ez = eye[2];
  const f = 1 / Math.tan((Math.min(170, fovYDeg) * Math.PI) / 360);
  const a = -(far + near) / (far - near), b = (-2 * far * near) / (far - near);
  // view matrix rows: right, up, -fwd (three's camera looks down -z)
  const V = [rx, ry, rz, -(rx * ex + ry * ey + rz * ez), ux, uy, uz, -(ux * ex + uy * ey + uz * ez), -fx, -fy, -fz, fx * ex + fy * ey + fz * ez];
  const m = buf.vp;
  // P * V, written column-major: m[col * 4 + row]
  for (let c = 0; c < 4; c++) {
    const v0 = V[c], v1 = V[4 + c], v2 = V[8 + c];
    const v3 = c === 3 ? 1 : 0;
    m[c * 4 + 0] = (f / aspect) * v0;
    m[c * 4 + 1] = f * v1;
    m[c * 4 + 2] = a * v2 + b * v3;
    m[c * 4 + 3] = -v2;
  }
  buf.eye[0] = ex; buf.eye[1] = ey; buf.eye[2] = ez;
  buf.fwd[0] = fx; buf.fwd[1] = fy; buf.fwd[2] = fz;
  buf.near = near;
  return buf;
}

export function clearOcclusion(buf, erode = 1) {
  buf.depth.fill(0);
  buf.erode = erode;
  buf.built = false;
  const s = buf.stats; s.occluders = 0; s.triangles = 0; s.pixels = 0; s.tests = 0; s.hidden = 0; s.skipped = 0;
}

// project world point into scratch slot i: screen x, y (pixels), 1/w and whether it is in front of the near plane
function project(buf, i, x, y, z) {
  const m = buf.vp, c = buf._c, o = i * 4;
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (!(w > buf.near)) { c[o + 3] = 0; return false; }
  const iw = 1 / w;
  c[o] = (cx * iw * 0.5 + 0.5) * buf.W;
  c[o + 1] = (cy * iw * 0.5 + 0.5) * buf.H;
  c[o + 2] = iw;
  c[o + 3] = 1;
  return true;
}

// one triangle of an occluder, conservative inner rasterisation with the farthest depth over each pixel
function rasterTri(buf, a, b, d) {
  const c = buf._c, W = buf.W, H = buf.H, depth = buf.depth;
  const ax = c[a * 4], ay = c[a * 4 + 1], az = c[a * 4 + 2];
  let bx = c[b * 4], by = c[b * 4 + 1], bz = c[b * 4 + 2];
  let dx = c[d * 4], dy = c[d * 4 + 1], dz = c[d * 4 + 2];
  let area = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  if (area === 0) return;
  if (area < 0) { // make it counter-clockwise; the far side of a box writes smaller depths and never wins anyway
    let t = bx; bx = dx; dx = t; t = by; by = dy; dy = t; t = bz; bz = dz; dz = t;
    area = -area;
  }
  buf.stats.triangles++;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, dx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, dx)) - 1);
  const y0 = Math.max(0, Math.floor(Math.min(ay, by, dy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, dy)) - 1);
  if (x0 > x1 || y0 > y1) return;
  // edge functions E(x, y) = A x + B y + C, >= 0 inside (counter-clockwise)
  const A0 = ay - by, B0 = bx - ax, C0 = ax * by - ay * bx;
  const A1 = by - dy, B1 = dx - bx, C1 = bx * dy - by * dx;
  const A2 = dy - ay, B2 = ax - dx, C2 = dx * ay - dy * ax;
  // the slack that makes a test at the pixel centre a test of the whole square
  const s0 = 0.5 * (Math.abs(A0) + Math.abs(B0)), s1 = 0.5 * (Math.abs(A1) + Math.abs(B1)), s2 = 0.5 * (Math.abs(A2) + Math.abs(B2));
  // depth plane z = P x + Q y + R through the three corners
  const P = ((bz - az) * (dy - ay) - (by - ay) * (dz - az)) / area;
  const Q = ((bx - ax) * (dz - az) - (bz - az) * (dx - ax)) / area;
  const R = az - P * ax - Q * ay;
  const zs = 0.5 * (Math.abs(P) + Math.abs(Q));
  let n = 0;
  for (let y = y0; y <= y1; y++) {
    const py = y + 0.5;
    const row = y * W;
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      if (A0 * px + B0 * py + C0 < s0 || A1 * px + B1 * py + C1 < s1 || A2 * px + B2 * py + C2 < s2) continue;
      const z = P * px + Q * py + R - zs;
      if (z > depth[row + x]) { depth[row + x] = z; n++; }
    }
  }
  buf.stats.pixels += n;
}

// The six faces of a box as quads of corner indices (bit 0 = local x max, bit 1 = y max, bit 2 = local z max), with the face's axis
// (0 = local x, 1 = y, 2 = local z) and side. Only the faces turned to the eye are drawn (at most three): the far side of a closed
// box is always behind its near side, so it could never win the depth test anyway.
const FACES = [[0, 2, 6, 4, 0, -1], [1, 3, 7, 5, 0, 1], [0, 1, 5, 4, 1, -1], [2, 3, 7, 6, 1, 1], [0, 1, 3, 2, 2, -1], [4, 5, 7, 6, 2, 1]];

// An occluder: an oriented box (centre cx, cz on the ground plane, half extents hx, hz along the unit axis (ux, uz) and its normal,
// from y0 to y1). It must already lie inside the solid it stands for and be eroded (occluderFromBuilding does both).
// Returns false when the eye is inside (or within `erode` of) the box: such an occluder would hide the whole world.
export function rasterOccluder(buf, o) {
  const { cx, cz, ux, uz, hx, hz, y0, y1 } = o;
  // the eye inside the box (in its own frame) plus the erosion margin: skip
  const ex = buf.eye[0] - cx, ez = buf.eye[2] - cz, ey = buf.eye[1];
  const lx = ex * ux + ez * uz, lz = -ex * uz + ez * ux, m = buf.erode + buf.near;
  if (Math.abs(lx) <= hx + m && Math.abs(lz) <= hz + m && ey >= y0 - m && ey <= y1 + m) { buf.stats.skipped++; return false; }
  let ok = true;
  for (let i = 0; i < 8; i++) {
    const sx = i & 1 ? hx : -hx, sz = i & 4 ? hz : -hz;
    if (!project(buf, i, cx + sx * ux - sz * uz, i & 2 ? y1 : y0, cz + sx * uz + sz * ux)) ok = false;
  }
  // the silhouette first, at the FARTHEST corner's depth: the seams between two front faces (a pixel covered by their union but by
  // neither alone) are covered too, and conservatively (the box's front surface is nowhere farther than its farthest corner)
  if (ok) hullFill(buf);
  const ym = (y0 + y1) / 2;
  for (let f = 0; f < 6; f++) {
    const F = FACES[f], side = F[5];
    // is the face turned to the eye? (the eye's offset from the centre along the face's axis beyond the half extent)
    const off = F[4] === 0 ? lx * side - hx : F[4] === 2 ? lz * side - hz : (ey - ym) * side - (y1 - y0) / 2;
    if (!(off > 0)) continue;
    for (let t = 0; t < 2; t++) {
      const a = F[0], b = F[1 + t], d = F[2 + t];
      // a triangle with a corner behind the near plane is left out (it only loses occlusion)
      if (!ok && (!buf._c[a * 4 + 3] || !buf._c[b * 4 + 3] || !buf._c[d * 4 + 3])) continue;
      rasterTri(buf, a, b, d);
    }
  }
  buf.stats.occluders++;
  return true;
}

// The convex hull of the 8 projected corners (monotone chain, no allocation) as a fan at the farthest corner's 1/w.
function hullFill(buf) {
  const c = buf._c, o = buf._o, h = buf._h;
  for (let i = 0; i < 8; i++) o[i] = i;
  for (let i = 1; i < 8; i++) { const v = o[i]; let j = i - 1; while (j >= 0 && (c[o[j] * 4] > c[v * 4] || (c[o[j] * 4] === c[v * 4] && c[o[j] * 4 + 1] > c[v * 4 + 1]))) { o[j + 1] = o[j]; j--; } o[j + 1] = v; }
  const cross = (a, b, d) => (c[b * 4] - c[a * 4]) * (c[d * 4 + 1] - c[a * 4 + 1]) - (c[b * 4 + 1] - c[a * 4 + 1]) * (c[d * 4] - c[a * 4]);
  let k = 0;
  for (let i = 0; i < 8; i++) { while (k >= 2 && cross(h[k - 2], h[k - 1], o[i]) <= 0) k--; h[k++] = o[i]; }
  for (let i = 6, t = k + 1; i >= 0; i--) { while (k >= t && cross(h[k - 2], h[k - 1], o[i]) <= 0) k--; h[k++] = o[i]; }
  k--; // the last point is the first
  if (k < 3) return;
  let zf = Infinity;
  for (let i = 0; i < 8; i++) if (c[i * 4 + 2] < zf) zf = c[i * 4 + 2];
  // copy the hull into slots 8.. with the far depth
  for (let i = 0; i < k; i++) { const s = (8 + i) * 4, q = h[i] * 4; c[s] = c[q]; c[s + 1] = c[q + 1]; c[s + 2] = zf; c[s + 3] = 1; }
  for (let i = 1; i < k - 1; i++) rasterTri(buf, 8, 8 + i, 9 + i);
}

// Is the axis-aligned box (min x, y, z, max x, y, z) hidden? `grow` (m) expands it first; the buffer's erosion is always added.
export function boxOccluded(buf, x0, y0, z0, x1, y1, z1, grow = 0) {
  if (!buf.built) return false;
  const b = buf._b;
  b[0] = x0; b[1] = y0; b[2] = z0; b[3] = x1; b[4] = y1; b[5] = z1; b[6] = grow;
  return occludedScratch(buf);
}
// the test on the box in buf._b (min x, y, z, max x, y, z, grow): the hot callers fill it from their typed arrays, so no call boxes a double
function occludedScratch(buf) {
  buf.stats.tests++;
  const b = buf._b, g = b[6] + buf.erode;
  const x0 = b[0] - g, y0 = b[1] - g, z0 = b[2] - g, x1 = b[3] + g, y1 = b[4] + g, z1 = b[5] + g;
  // the eye inside the box: visible
  const e = buf.eye;
  if (e[0] >= x0 && e[0] <= x1 && e[1] >= y0 && e[1] <= y1 && e[2] >= z0 && e[2] <= z1) return false;
  const c = buf._c;
  let mx = Infinity, my = Infinity, Mx = -Infinity, My = -Infinity, near = 0;
  for (let i = 0; i < 8; i++) {
    if (!project(buf, i, i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0)) return false;
    const o = i * 4;
    if (c[o] < mx) mx = c[o]; if (c[o] > Mx) Mx = c[o];
    if (c[o + 1] < my) my = c[o + 1]; if (c[o + 1] > My) My = c[o + 1];
    if (c[o + 2] > near) near = c[o + 2];
  }
  const W = buf.W, H = buf.H;
  if (mx < 0 || my < 0 || Mx > W || My > H) return false; // partly outside the occlusion view: cannot be proven
  const px0 = Math.floor(mx), px1 = Math.min(W - 1, Math.floor(Mx)), py0 = Math.floor(my), py1 = Math.min(H - 1, Math.floor(My));
  const depth = buf.depth;
  for (let y = py0; y <= py1; y++) {
    const row = y * W;
    for (let x = px0; x <= px1; x++) if (!(depth[row + x] > near)) return false;
  }
  buf.stats.hidden++;
  return true;
}

// a sphere as its box
export const sphereOccluded = (buf, x, y, z, r, grow = 0) => boxOccluded(buf, x - r, y - r, z - r, x + r, y + r, z + r, grow);
// The same for a box or sphere stored in a typed array at offset o (box: min x, y, z, max x, y, z; sphere: x, y, z, r): callers in a
// hot loop pass (array, offset) so no doubles are boxed for the call (scripts/renderstream_alloc_test.mjs).
export function boxOccludedAt(buf, A, o, grow = 0) {
  if (!buf.built) return false;
  const b = buf._b;
  b[0] = A[o]; b[1] = A[o + 1]; b[2] = A[o + 2]; b[3] = A[o + 3]; b[4] = A[o + 4]; b[5] = A[o + 5]; b[6] = grow;
  return occludedScratch(buf);
}
export function sphereOccludedAt(buf, A, o, grow = 0) {
  if (!buf.built) return false;
  const b = buf._b;
  const r = A[o + 3];
  b[0] = A[o] - r; b[1] = A[o + 1] - r; b[2] = A[o + 2] - r; b[3] = A[o] + r; b[4] = A[o + 1] + r; b[5] = A[o + 2] + r; b[6] = grow;
  return occludedScratch(buf);
}

// May a buffer built at `buf.eye` still be used from `eye`? Only while the eye moved at most the erosion margin.
export function occlusionValidFrom(buf, eye) {
  if (!buf.built) return false;
  const dx = eye[0] - buf.eye[0], dy = eye[1] - buf.eye[1], dz = eye[2] - buf.eye[2];
  return dx * dx + dy * dy + dz * dz <= buf.erode * buf.erode;
}

// --- occluders from buildings ---------------------------------------------------------------------------------------------

function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}
// Is the rectangle (corners in order) wholly inside the polygon? Corners inside, no polygon vertex inside, no edge crossing.
export function rectInsidePoly(rc, pts) {
  for (const p of rc) if (!pointInPoly(p[0], p[1], pts)) return false;
  for (let i = 0; i < pts.length; i++) if (pointInPoly(pts[i][0], pts[i][1], rc)) return false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    for (let k = 0; k < 4; k++) {
      const a = rc[k], b = rc[(k + 1) & 3];
      if (segCross(a[0], a[1], b[0], b[1], pts[j][0], pts[j][1], pts[i][0], pts[i][1])) return false;
    }
  }
  return true;
}

// The largest rectangle (aligned with the longest edge) of a footprint that we can prove lies inside it: the oriented bounds
// shrunk towards their centre until rectInsidePoly holds. -> { cx, cy, ux, uy, hx, hy } in map coordinates, or null.
export function inscribedRect(pts) {
  let n = pts.length;
  if (n > 1 && pts[0][0] === pts[n - 1][0] && pts[0][1] === pts[n - 1][1]) n--;
  if (n < 3) return null;
  const P = pts.slice(0, n);
  let best = 0, ux = 1, uy = 0;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > best) { best = l; ux = (b[0] - a[0]) / l; uy = (b[1] - a[1]) / l; }
  }
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (const p of P) { const s = p[0] * ux + p[1] * uy, t = -p[0] * uy + p[1] * ux; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
  // centres to try: the oriented box's middle and a 5 x 5 grid over it (an L or a U has its best rectangle in an arm); per centre the
  // rectangle shrinks (each axis on its own, then both) until it fits; the largest wins. Once per building, so the cost is fine.
  const toXY = (s, t) => [s * ux - t * uy, s * uy + t * ux];
  let bestA = 0, out = null;
  const tryAt = (cs, ct) => {
    const c = toXY(cs, ct);
    if (!pointInPoly(c[0], c[1], P)) return;
    let hx = Math.min(cs - a0, a1 - cs), hy = Math.min(ct - b0, b1 - ct);
    for (let k = 0; k < 14 && hx > 0.5 && hy > 0.5; k++) {
      if (hx * hy * 4 <= bestA) return;
      const rc = [toXY(cs - hx, ct - hy), toXY(cs + hx, ct - hy), toXY(cs + hx, ct + hy), toXY(cs - hx, ct + hy)];
      if (rectInsidePoly(rc, P)) { bestA = hx * hy * 4; out = { cx: c[0], cy: c[1], ux, uy, hx, hy }; return; }
      if (k % 3 === 0) hx *= 0.8; else if (k % 3 === 1) hy *= 0.8; else { hx *= 0.9; hy *= 0.9; }
    }
  };
  tryAt((a0 + a1) / 2, (b0 + b1) / 2);
  for (let i = 1; i <= 5; i++) for (let j = 1; j <= 5; j++) tryAt(a0 + ((a1 - a0) * i) / 6, b0 + ((b1 - b0) * j) / 6);
  return out;
}

const LEVEL_M = 3.1; // worldscale.js LEVEL_HEIGHT: models3d_buildings.js draws the walls max(2.4, h x LEVEL_HEIGHT) high
export const OCC_MIN_HALF = 1.5; // an occluder thinner than 3 m after erosion is not worth its triangles

// A building row (pts, h) as an occluder, or null. Leaves out what may have holes or may not be drawn as a solid: landmarks,
// interiors with rooms, house boats, raised buildings, and any footprint a road or path crosses (a passage through the building).
// `ground` is the terrain height under the centre; the walls are taken as 95% of the model's wall height, so the roof never counts.
export function occluderFromBuilding(b, erode = 1, ground = 0, crosses = null) {
  if (!b || !b.pts || b.landmark || b.rooms || b.lift || b.type === 'houseboat' || b.archetype === 'houseboat') return null;
  const wall = Math.max(2.4, (b.h || 0) * LEVEL_M) * 0.95;
  const r = inscribedRect(b.pts);
  if (!r) return null;
  // the ground under a building is solid too: the eroded union of building and ground keeps the occluder's foot on the ground
  const hx = r.hx - erode, hz = r.hy - erode, y0 = ground, y1 = ground + wall - erode;
  if (hx < OCC_MIN_HALF || hz < OCC_MIN_HALF || y1 - y0 < 2) return null;
  const o = { cx: r.cx, cz: r.cy, ux: r.ux, uz: r.uy, hx, hz, y0, y1, area: hx * hz * 4 };
  if (crosses && crosses(o)) return null;
  return o;
}

// Does the segment (map coords) cross the occluder's rectangle (or lie in it)? For the passage check with roads and paths.
export function segmentHitsOccluder(o, ax, ay, bx, by, pad = 0.5) {
  const tx = (x, y) => { const dx = x - o.cx, dy = y - o.cz; return [dx * o.ux + dy * o.uz, -dx * o.uz + dy * o.ux]; };
  const a = tx(ax, ay), b = tx(bx, by), hx = o.hx + pad, hz = o.hz + pad;
  // Liang-Barsky clip of the segment against the rectangle
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] + hx], [dx, hx - a[0]], [-dy, a[1] + hz], [dy, hz - a[1]]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}

// Which occluders to draw: the ones that cover the most of the view first (area over squared distance), at most `max`.
export function rankOccluders(list, ex, ez, max = 64, out = []) {
  // the best max by insertion into out (no sort callback, no growing array once warm: the same length every frame)
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const o = list[i], dx = o.cx - ex, dz = o.cz - ez;
    const rk = o.area * (o.y1 - o.y0) / Math.max(4, dx * dx + dz * dz);
    o._rank = rk;
    if (n === max && !(rk > out[n - 1]._rank)) continue;
    let j = n < max ? n++ : n - 1;
    while (j > 0 && out[j - 1]._rank < rk) { out[j] = out[j - 1]; j--; }
    out[j] = o;
  }
  if (out.length !== n) out.length = n;
  return out;
}

// Build the buffer from ranked occluders until the deadline (now() in ms); fewer occluders only hide less.
export function buildOcclusion(buf, ranked, now = null, deadline = Infinity) {
  for (let i = 0; i < ranked.length; i++) {
    if (now && (i & 3) === 0 && now() > deadline) break;
    rasterOccluder(buf, ranked[i]);
  }
  buf.built = true;
  return buf.stats.occluders;
}

// When is occlusion culling worth it and safe? Fast travel (the eye leaves the erosion margin within a frame or two) and
// flying (few occluders, big view) turn it off; the caller then culls by frustum only.
export const OCC_MAX_SPEED = 45; // m/s
export const OCC_MAX_ALT = 60; // m above the ground
export function occlusionWanted(speed, altitude) {
  return speed <= OCC_MAX_SPEED && altitude <= OCC_MAX_ALT;
}
// The erosion margin for a speed: the eye may move this far before the buffer must be rebuilt (two frames at 30 fps, at least 1 m)
export const erodeFor = (speed) => Math.min(3, Math.max(1, speed * (2 / 30)));
