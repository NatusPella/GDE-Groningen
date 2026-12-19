// The pure side of the far LOD layer (farlod.js): from packed descriptors to vertex, colour and index buffers, no scene and no materials.
// farlod.js (the main thread) works out what needs the game's rules and textures (building style, colours, silhouettes, the flat
// geometry of green and water) and packs it; this file turns it into plain attribute data that the thin THREE side wraps
// (geoplain.js geometryFromPlain). It runs in the geometry worker as the kernel 'farTile' (geokernels.js) and, with ?perfoff=werkerbouw
// or without workers, on the main thread through the same code (geojobs.js), so both give the same buffers (scripts/farmesh_test.mjs).
// Samen spelen: local per player; the same tile data gives the same buffers for host and guest.
import { ShapeUtils, Vector2 } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { footprintBox, boxError, HLOD_CELL } from '../hlodblocks.js';

class Buf {
  constructor(Type, cap = 1024) { this.a = new Type(cap); this.n = 0; }
  reserve(k) {
    if (this.n + k <= this.a.length) return;
    let cap = this.a.length * 2;
    while (cap < this.n + k) cap *= 2;
    const b = new this.a.constructor(cap);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
  view() { return this.a.slice(0, this.n); }
}

export class MeshBuilder {
  constructor(withCenter, withWall = false, withLevel = false) {
    this.pos = new Buf(Float32Array, 4096);
    this.col = new Buf(Uint8Array, 4096);
    this.idx = new Buf(Uint32Array, 4096);
    this.ctr = withCenter ? new Buf(Float32Array, 4096) : null;
    // buildings: the foot and the top of the wall this vertex belongs to, for the facade rhythm (farlod.js buildingMaterial, #463)
    this.wall = withWall ? new Buf(Float32Array, 4096) : null;
    // buildings: 1 = no dither band (a landmark: its detail mesh never fades, so its far copy keeps the hard switch on the ring)
    this.hard = withWall ? new Buf(Uint8Array, 4096) : null;
    this.hardNow = 0;
    // buildings with levels (docs/LOD-GEBOUWEN.md): the first and the last far level (1..3) this vertex draws in; the shader
    // (farlod.js, buildingfade.js GLSL_FAR_LEVEL_VERT) collapses it outside that window and dithers in the bands round its edges
    this.lvl = withLevel ? new Buf(Uint8Array, 4096) : null;
    this.lvlFirst = 1; this.lvlLast = 3;
  }
  get vertCount() { return this.pos.n / 3; }
  vert(x, y, z, r, g, b, cx, cy, wb, wt) {
    this.pos.reserve(3); this.col.reserve(3);
    const p = this.pos, k = this.col;
    p.a[p.n++] = x; p.a[p.n++] = y; p.a[p.n++] = z;
    k.a[k.n++] = r; k.a[k.n++] = g; k.a[k.n++] = b;
    if (this.ctr) { this.ctr.reserve(2); this.ctr.a[this.ctr.n++] = cx; this.ctr.a[this.ctr.n++] = cy; }
    if (this.wall) { this.wall.reserve(2); this.wall.a[this.wall.n++] = wb; this.wall.a[this.wall.n++] = wt; }
    if (this.hard) { this.hard.reserve(1); this.hard.a[this.hard.n++] = this.hardNow; }
    if (this.lvl) { this.lvl.reserve(2); this.lvl.a[this.lvl.n++] = this.lvlFirst; this.lvl.a[this.lvl.n++] = this.lvlLast; }
  }
  tri(a, b, c) {
    this.idx.reserve(3);
    const i = this.idx;
    i.a[i.n++] = a; i.a[i.n++] = b; i.a[i.n++] = c;
  }
  // plain attribute data in the shape geoplain.js geometryFromPlain takes; null when nothing was added. The bounding sphere is
  // THREE's own rule (box centre, the farthest vertex), so the thin side does not walk the vertices again.
  plain(normalUp, transfer) {
    if (!this.idx.n) return null;
    const pos = this.pos.view();
    const attrs = { position: { array: pos, itemSize: 3, normalized: false }, color: { array: this.col.view(), itemSize: 3, normalized: true } };
    if (this.ctr) attrs.lodCenter = { array: this.ctr.view(), itemSize: 2, normalized: false };
    if (this.wall) attrs.lodWall = { array: this.wall.view(), itemSize: 2, normalized: false };
    if (this.hard) attrs.lodHard = { array: this.hard.view(), itemSize: 1, normalized: true };
    if (this.lvl) attrs.lodLvl = { array: this.lvl.view(), itemSize: 2, normalized: false };
    if (normalUp) {
      const n = new Int8Array(this.vertCount * 3);
      for (let i = 1; i < n.length; i += 3) n[i] = 127;
      attrs.normal = { array: n, itemSize: 3, normalized: true };
    }
    const index = this.idx.view();
    for (const k in attrs) transfer.push(attrs[k].array.buffer);
    transfer.push(index.buffer);
    return { attrs, index, groups: [], sphere: sphereOf(pos) };
  }
}

function sphereOf(p) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
    if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1];
    if (p[i + 2] < z0) z0 = p[i + 2]; if (p[i + 2] > z1) z1 = p[i + 2];
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  let r2 = 0;
  for (let i = 0; i < p.length; i += 3) {
    const dx = cx - p[i], dy = cy - p[i + 1], dz = cz - p[i + 2];
    const d = dx * dx + dy * dy + dz * dz;
    if (d > r2) r2 = d;
  }
  return [cx, cy, cz, Math.sqrt(r2)];
}

// ------------------------------------------------------------------ the packed formats

// Buildings: `b` is a Float64Array of BSTRIDE numbers per building, `ring` the x,y pairs of the rings (and the silhouette's
// positions in `sp`, colours in `sc`, 0..255), in building order.
//   [kind (0 ring, 1 silhouette), n (points or vertices), off (into ring / sp), y0, top, cx, cy, hard, wallRGB, roofRGB]
export const BSTRIDE = 14;
// Segments: SSTRIDE numbers per segment: [ax, ay, bx, by, half, r, g, b, za, zb, bump, road (1) or path (0)]
export const SSTRIDE = 12;
// Flat polygons (green, water) as { p: Float32Array positions xyz, ix: Uint32Array|null, meta: Float64Array [nv, nix, r, g, b] per poly }.
export const PSTRIDE = 5;

function addRing(B, n, ring, off, y0, h, cx, cy, wr, wg, wb, rr, rg, rb) {
  const xs = new Array(n), ys = new Array(n);
  for (let i = 0; i < n; i++) { xs[i] = ring[off + 2 * i]; ys[i] = ring[off + 2 * i + 1]; }
  let area2 = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; area2 += xs[i] * ys[j] - xs[j] * ys[i]; }
  if (area2 > 0) { xs.reverse(); ys.reverse(); }
  const base = B.vertCount;
  for (let i = 0; i < n; i++) B.vert(xs[i], y0, ys[i], wr, wg, wb, cx, cy, y0, h);
  for (let i = 0; i < n; i++) B.vert(xs[i], h, ys[i], wr, wg, wb, cx, cy, y0, h);
  for (let i = 0; i < n; i++) B.vert(xs[i], h, ys[i], rr, rg, rb, cx, cy, y0, h);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    B.tri(base + i, base + j, base + n + i);
    B.tri(base + j, base + n + j, base + n + i);
  }
  const contour = new Array(n);
  for (let i = 0; i < n; i++) contour[i] = new Vector2(xs[i], ys[i]);
  const tris = ShapeUtils.triangulateShape(contour, []);
  const r0 = base + 2 * n;
  for (const [a, b2, c] of tris) {
    const ux = xs[b2] - xs[a], uz = ys[b2] - ys[a];
    const vx = xs[c] - xs[a], vz = ys[c] - ys[a];
    if (ux * vz - uz * vx < 0) B.tri(r0 + a, r0 + b2, r0 + c);
    else B.tri(r0 + a, r0 + c, r0 + b2);
  }
}

// the silhouette geometry (non-indexed, linear colours 0-255): the wall band is the whole height of the model; both faces
function addSilhouette(B, n, sp, sc, off, y0, cx, cy) {
  let top = y0;
  for (let i = 1; i < n * 3; i += 3) top = Math.max(top, sp[off * 3 + i] + y0);
  const base = B.vertCount;
  for (let i = 0; i < n; i++) {
    const o = (off + i) * 3;
    B.vert(sp[o], sp[o + 1] + y0, sp[o + 2], sc[o], sc[o + 1], sc[o + 2], cx, cy, y0, top);
  }
  for (let i = 0; i < n; i += 3) { B.tri(base + i, base + i + 1, base + i + 2); B.tri(base + i, base + i + 2, base + i + 1); }
}

// ------------------------------------------------------------------ building levels (docs/LOD-GEBOUWEN.md)
// N0 is the detail building (scene3d.js, up to the detail ring). The far layer has three levels of its own:
//   N1 mass with its roof shape: the walls up to the eaves and a gable or hip roof over the minimal box of the footprint (only for a
//      pitched roof on a footprint that is nearly that box; anything else is the same as N2 and is not drawn twice);
//   N2 the extruded block (as before: a pitched roof is a block raised by part of its ridge);
//   N3 HLOD per block (hlodblocks.js): the walls that coincide with a neighbour at least as high on the same base are left out (in
//      the block itself: those quads stop at N2), and a building whose minimal box lies within n3Err of its footprint is that box,
//      its colours leaning towards the area-weighted mean of its block (HLOD_CELL m).
// A building is drawn by exactly one level at a time (the window [first, last] in the attribute lodLvl): a level that is the same as
// the next one is not built, the window of that next one starts earlier instead.
export const RSTRIDE = 3; // roofs: [kind (0 flat, 1 gable, 2 hip), eave (m above y0), ridge (m above the eave)]
export const ROOF_RECT_MIN = 0.85; // N1: the footprint fills at least this share of its minimal box, else no roof shape
export const N3_TINT = 0.5; // N3: how far wall and roof colours move to the area-weighted mean of their block (the block mean stays)
export const N3_BOX_FILL = 0.8; // N3: no box when the footprint fills less of it (boxError is not even tried: it would be too large)
export const N3_BOX_MAX_N = 48; // N3: a footprint with more corners keeps its walls (boxError samples the box against every edge: per tile time)

// the ring as the far layer draws it (clockwise in x, z: area2 <= 0), as two arrays
function orientRing(ring, off, n) {
  const xs = new Array(n), ys = new Array(n);
  for (let i = 0; i < n; i++) { xs[i] = ring[off + 2 * i]; ys[i] = ring[off + 2 * i + 1]; }
  let area2 = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; area2 += xs[i] * ys[j] - xs[j] * ys[i]; }
  if (area2 > 0) { xs.reverse(); ys.reverse(); }
  return { xs, ys, area: Math.abs(area2) / 2 };
}

// a triangle whose normal points away from (ox, oy, oz) (the inside of the solid)
function triOut(B, a, b, c, ox, oy, oz) {
  const p = B.pos.a;
  const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
  const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
  const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const gx = (ax + p[b * 3] + p[c * 3]) / 3 - ox, gy = (ay + p[b * 3 + 1] + p[c * 3 + 1]) / 3 - oy, gz = (az + p[b * 3 + 2] + p[c * 3 + 2]) / 3 - oz;
  if (nx * gx + ny * gy + nz * gz >= 0) B.tri(a, b, c); else B.tri(a, c, b);
}

// walls of an oriented ring from y0 to h, without the edges in skip (index i: from point i to i + 1), and with or without its flat roof
function addWalls(B, xs, ys, y0, h, wr, wg, wb, cx, cy, skip = null) {
  const n = xs.length, base = B.vertCount;
  for (let i = 0; i < n; i++) B.vert(xs[i], y0, ys[i], wr, wg, wb, cx, cy, y0, h);
  for (let i = 0; i < n; i++) B.vert(xs[i], h, ys[i], wr, wg, wb, cx, cy, y0, h);
  for (let i = 0; i < n; i++) {
    if (skip && skip[i]) continue;
    const j = (i + 1) % n;
    B.tri(base + i, base + j, base + n + i);
    B.tri(base + j, base + n + j, base + n + i);
  }
}
function addFlatRoof(B, xs, ys, h, rr, rg, rb, cx, cy, y0) {
  const n = xs.length, r0 = B.vertCount;
  for (let i = 0; i < n; i++) B.vert(xs[i], h, ys[i], rr, rg, rb, cx, cy, y0, h);
  const contour = new Array(n);
  for (let i = 0; i < n; i++) contour[i] = new Vector2(xs[i], ys[i]);
  for (const [a, b2, c] of ShapeUtils.triangulateShape(contour, [])) {
    const ux = xs[b2] - xs[a], uz = ys[b2] - ys[a], vx = xs[c] - xs[a], vz = ys[c] - ys[a];
    if (ux * vz - uz * vx < 0) B.tri(r0 + a, r0 + b2, r0 + c);
    else B.tri(r0 + a, r0 + c, r0 + b2);
  }
}

// N1: the gable (kind 1) or hip (kind 2) roof over the box fb from the eaves e to e + ridge; walls in the wall colour, slopes in the roof
// colour. 6 triangles. The gables are walls for the facade shader (lodWall from y0 to the ridge).
function addRoofPrism(B, fb, kind, y0, e, ridge, wr, wg, wb, rr, rg, rb, cx, cy) {
  const alongU = fb.hu >= fb.hv;
  const half = alongU ? fb.hv : fb.hu, len = alongU ? fb.hu : fb.hv;
  const ax = alongU ? fb.ux : -fb.uy, ay = alongU ? fb.uy : fb.ux; // along the ridge
  const sx = -ay, sy = ax; // across
  const at = (a, s) => [fb.cx + ax * a + sx * s, fb.cy + ay * a + sy * s];
  const top = e + ridge;
  const inset = kind === 2 ? Math.min(half, len * 0.999) : 0;
  const c = [at(-len, -half), at(len, -half), at(len, half), at(-len, half)];
  const r0 = at(-len + inset, 0), r1 = at(len - inset, 0);
  const ox = fb.cx, oz = fb.cy, oy = e + ridge * 0.3;
  // slopes
  const s = B.vertCount;
  for (const q of c) B.vert(q[0], e, q[1], rr, rg, rb, cx, cy, y0, top);
  B.vert(r0[0], top, r0[1], rr, rg, rb, cx, cy, y0, top);
  B.vert(r1[0], top, r1[1], rr, rg, rb, cx, cy, y0, top);
  triOut(B, s, s + 1, s + 5, ox, oy, oz); triOut(B, s, s + 5, s + 4, ox, oy, oz); // side -half
  triOut(B, s + 2, s + 3, s + 4, ox, oy, oz); triOut(B, s + 2, s + 4, s + 5, ox, oy, oz); // side +half
  if (kind === 2) { // hip ends in the roof colour
    triOut(B, s + 3, s, s + 4, ox, oy, oz); triOut(B, s + 1, s + 2, s + 5, ox, oy, oz);
    return;
  }
  const g = B.vertCount; // gables in the wall colour
  for (const [q, y] of [[c[3], e], [c[0], e], [r0, top], [c[1], e], [c[2], e], [r1, top]]) B.vert(q[0], y, q[1], wr, wg, wb, cx, cy, y0, top);
  triOut(B, g, g + 1, g + 2, ox, oy, oz); triOut(B, g + 3, g + 4, g + 5, ox, oy, oz);
}

// The triangles of one building per level, for the tests and the measurements (gebouwlod_test.mjs, perf/gebouwlod_meet.mjs)
export const levelTris = { n2: (n) => 2 * n + Math.max(0, n - 2), n1Roof: (n) => 2 * n + 6, box: 2 * 4 + 2 };

const orientPts = (pts) => {
  const flat = [];
  for (const q of pts) flat.push(q[0], q[1]);
  return orientRing(flat, 0, pts.length);
};

// The buildings of a tile in their levels: B1 (N1 only), B2 (the block, window [first, last]), B3 (N3 only). A yield per building.
// Returns per building what it got (for the tests): { n1, n3, boxed, hidden }.
function* buildingLevels(b, ring, sp, sc, roofs, n3Err, B1, B2, B3, info) {
  const nb = b.length / BSTRIDE;
  const R = new Array(nb);
  const blocks = new Map();
  let E = 0;
  for (let k = 0; k < nb; k++) if (b[k * BSTRIDE] === 0 && b[k * BSTRIDE + 1] >= 3) E += b[k * BSTRIDE + 1];
  // the walls of all buildings as two corner keys on a 10 cm grid (as hlodblocks.js edgeKey), smaller first, sorted: walls that
  // coincide end up next to each other (typed arrays and one sort: no map or string per wall for the GC)
  const KA = new Float64Array(E), KC = new Float64Array(E), EB = new Int32Array(E), hiddenE = new Uint8Array(E), eOff = new Int32Array(nb);
  let e = 0;
  for (let k = 0; k < nb; k++) {
    const o = k * BSTRIDE, n = b[o + 1];
    if (b[o] !== 0 || n < 3) continue;
    const r = orientRing(ring, b[o + 2], n);
    R[k] = r;
    eOff[k] = e;
    for (let i = 0; i < n; i++, e++) {
      const j = (i + 1) % n;
      const ka = Math.round(r.xs[i] * 10) * 4194304 + Math.round(r.ys[i] * 10), kc = Math.round(r.xs[j] * 10) * 4194304 + Math.round(r.ys[j] * 10);
      KA[e] = Math.min(ka, kc); KC[e] = Math.max(ka, kc); EB[e] = k;
    }
    const bk = Math.floor(b[o + 5] / HLOD_CELL) * 100003 + Math.floor(b[o + 6] / HLOD_CELL);
    let m = blocks.get(bk);
    if (!m) blocks.set(bk, (m = [0, 0, 0, 0, 0, 0, 0]));
    const a = Math.max(r.area, 1e-3);
    m[0] += a; for (let c = 0; c < 6; c++) m[c + 1] += a * b[o + 8 + c];
  }
  // a wall is hidden when another building on the same wall is at least as high on the same base
  const ord = new Uint32Array(E);
  for (let q = 0; q < E; q++) ord[q] = q;
  ord.sort((x, y) => KA[x] - KA[y] || KC[x] - KC[y]);
  for (let s0 = 0; s0 < E;) {
    let s1 = s0 + 1;
    while (s1 < E && KA[ord[s1]] === KA[ord[s0]] && KC[ord[s1]] === KC[ord[s0]]) s1++;
    if (s1 - s0 > 1) {
      for (let x = s0; x < s1; x++) {
        const ex = ord[x], ox = EB[ex] * BSTRIDE;
        for (let y = s0; y < s1; y++) {
          const oy = EB[ord[y]] * BSTRIDE;
          if (y !== x && EB[ord[y]] !== EB[ex] && b[oy + 4] >= b[ox + 4] && Math.abs(b[oy + 3] - b[ox + 3]) < 0.05) { hiddenE[ex] = 1; break; }
        }
      }
    }
    s0 = s1;
  }
  yield;
  const tint = (v, mean) => Math.round(v + (mean - v) * N3_TINT);
  for (let k = 0; k < nb; k++) {
    const o = k * BSTRIDE, n = b[o + 1];
    B1.hardNow = B2.hardNow = B3.hardNow = b[o + 7];
    if (b[o] === 1) {
      B2.lvlFirst = 1; B2.lvlLast = 3;
      addSilhouette(B2, n, sp, sc, b[o + 2], b[o + 3], b[o + 5], b[o + 6]);
      if (info) info.push({ n1: false, n3: false, boxed: false, hidden: 0 });
      yield;
      continue;
    }
    if (n < 3) continue;
    const r = R[k], xs = r.xs, ys = r.ys;
    const y0 = b[o + 3], h = b[o + 4], cx = b[o + 5], cy = b[o + 6];
    const pts = xs.map((x, i) => [x, ys[i]]);
    const fb = footprintBox(pts);
    const boxArea = fb ? 4 * fb.hu * fb.hv : 0;
    const kind = roofs ? roofs[k * RSTRIDE] : 0;
    const hasN1 = kind > 0 && fb && r.area >= ROOF_RECT_MIN * boxArea;
    // N3: the hidden walls (a neighbour at least as high on the same base) and the box
    const skip = hiddenE.subarray(eOff[k], eOff[k] + n);
    let hidden = 0;
    for (let i = 0; i < n; i++) hidden += skip[i];
    // a box only where it can be within n3Err: the overfill (box minus footprint) lies within err of the outline, so an overfill larger
    // than perimeter * n3Err + pi * n3Err^2 cannot (a cheap necessary test before the sampled boxError)
    let perim = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; perim += Math.hypot(xs[j] - xs[i], ys[j] - ys[i]); }
    const over = boxArea - r.area;
    const boxed = n > 4 && n <= N3_BOX_MAX_N && !!fb && r.area >= N3_BOX_FILL * boxArea && over <= perim * n3Err + Math.PI * n3Err * n3Err && boxError(pts, fb) <= n3Err;
    if (info) info.push({ n1: !!hasN1, n3: boxed || hidden > 0, boxed, hidden: boxed ? 0 : hidden });
    // N2: the block, in the levels no other level takes. Its hidden walls (N3 step 1) are quads of their own that stop at N2, so N3 of a
    // building in a row is its own block without those walls: no second copy in memory
    const wr = b[o + 8], wg = b[o + 9], wb = b[o + 10];
    B2.lvlFirst = hasN1 ? 2 : 1; B2.lvlLast = boxed ? 2 : 3;
    addWalls(B2, xs, ys, y0, h, wr, wg, wb, cx, cy, boxed || !hidden ? null : skip);
    addFlatRoof(B2, xs, ys, h, b[o + 11], b[o + 12], b[o + 13], cx, cy, y0);
    if (!boxed && hidden) {
      B2.lvlLast = 2;
      for (let i = 0; i < n; i++) {
        if (!skip[i]) continue;
        const j = (i + 1) % n, q = B2.vertCount;
        B2.vert(xs[i], y0, ys[i], wr, wg, wb, cx, cy, y0, h); B2.vert(xs[j], y0, ys[j], wr, wg, wb, cx, cy, y0, h);
        B2.vert(xs[i], h, ys[i], wr, wg, wb, cx, cy, y0, h); B2.vert(xs[j], h, ys[j], wr, wg, wb, cx, cy, y0, h);
        B2.tri(q, q + 1, q + 2); B2.tri(q + 1, q + 3, q + 2);
      }
    }
    if (hasN1) {
      B1.lvlFirst = 1; B1.lvlLast = 1;
      const e = y0 + roofs[k * RSTRIDE + 1], ridge = roofs[k * RSTRIDE + 2];
      addWalls(B1, xs, ys, y0, e, wr, wg, wb, cx, cy);
      addRoofPrism(B1, fb, kind, y0, e, ridge, wr, wg, wb, b[o + 11], b[o + 12], b[o + 13], cx, cy);
    }
    if (boxed) {
      // N3 step 2: the box, its colours leaning towards the block's mean
      B3.lvlFirst = 3; B3.lvlLast = 3;
      const m = blocks.get(Math.floor(cx / HLOD_CELL) * 100003 + Math.floor(cy / HLOD_CELL));
      const c = [];
      for (let q = 0; q < 6; q++) c.push(tint(b[o + 8 + q], m[q + 1] / m[0]));
      const bx = orientPts(fb.corners);
      addWalls(B3, bx.xs, bx.ys, y0, h, c[0], c[1], c[2], cx, cy);
      addFlatRoof(B3, bx.xs, bx.ys, h, c[3], c[4], c[5], cx, cy, y0);
    }
    yield;
  }
}

// za/zb: height of a raised ring road; bump: a bridge deck lies a hair above the water (#919)
function addSegment(B, s, o) {
  const ax = s[o], ay = s[o + 1], bx = s[o + 2], by = s[o + 3], half = s[o + 4];
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len * half, ny = dx / len * half;
  const i = B.vertCount;
  const ya = Math.max(0, s[o + 8]) + s[o + 10], yb = Math.max(0, s[o + 9]) + s[o + 10];
  const r = s[o + 5], g = s[o + 6], b = s[o + 7];
  B.vert(ax + nx, ya, ay + ny, r, g, b);
  B.vert(ax - nx, ya, ay - ny, r, g, b);
  B.vert(bx + nx, yb, by + ny, r, g, b);
  B.vert(bx - nx, yb, by - ny, r, g, b);
  B.tri(i, i + 2, i + 1);
  B.tri(i + 1, i + 2, i + 3);
}

function* addPolys(B, polys) {
  if (!polys) return;
  const { p, ix, meta } = polys;
  let po = 0, io = 0;
  for (let q = 0; q < meta.length; q += PSTRIDE) {
    yield;
    const nv = meta[q], nix = meta[q + 1], r = meta[q + 2], g = meta[q + 3], b = meta[q + 4];
    const base = B.vertCount;
    for (let i = 0; i < nv; i++) B.vert(p[(po + i) * 3], 0, p[(po + i) * 3 + 2], r, g, b);
    if (nix >= 0) for (let i = 0; i < nix; i += 3) B.tri(base + ix[io + i], base + ix[io + i + 1], base + ix[io + i + 2]);
    else for (let i = 0; i < nv; i += 3) B.tri(base + i, base + i + 1, base + i + 2);
    po += nv; if (nix > 0) io += nix;
  }
}

// One tile as steps (a yield after every building, 16 segments or polygon): the main thread's fallback runs them inside its frame
// budget, the worker kernel runs them to the end. The return value is
// { result: { building, green, path, road, water } (plain or null), transfer }.
// With `levels` (the far layer's building levels, docs/LOD-GEBOUWEN.md) the buildings come as building1, building2 and building3
// (null when empty) instead of building; `roofs` (RSTRIDE per building) and `n3Err` (m) feed N1 and N3.
export function* farTileSteps({ b = null, ring = null, sp = null, sc = null, segs = null, green = null, water = null, levels = 0, roofs = null, n3Err = 0, info = null }) {
  const bld = new MeshBuilder(true, true), gre = new MeshBuilder(false), pth = new MeshBuilder(false), rod = new MeshBuilder(false), wat = new MeshBuilder(false);
  const lv = levels ? [new MeshBuilder(true, true, true), new MeshBuilder(true, true, true), new MeshBuilder(true, true, true)] : null;
  if (b && lv) yield* buildingLevels(b, ring, sp, sc, roofs, n3Err, lv[0], lv[1], lv[2], info);
  else if (b) {
    for (let o = 0; o < b.length; o += BSTRIDE) {
      bld.hardNow = b[o + 7];
      const n = b[o + 1];
      if (b[o] === 1) addSilhouette(bld, n, sp, sc, b[o + 2], b[o + 3], b[o + 5], b[o + 6]);
      else if (n >= 3) addRing(bld, n, ring, b[o + 2], b[o + 3], b[o + 4], b[o + 5], b[o + 6], b[o + 8], b[o + 9], b[o + 10], b[o + 11], b[o + 12], b[o + 13]);
      yield;
    }
  }
  if (segs) for (let o = 0; o < segs.length; o += SSTRIDE) { addSegment(segs[o + 11] ? rod : pth, segs, o); if ((o / SSTRIDE & 15) === 15) yield; }
  yield* addPolys(gre, green);
  yield* addPolys(wat, water);
  const transfer = [];
  const result = lv ? { building1: lv[0].plain(false, transfer), building2: lv[1].plain(false, transfer), building3: lv[2].plain(false, transfer) } : { building: bld.plain(false, transfer) };
  Object.assign(result, { green: gre.plain(true, transfer), path: pth.plain(true, transfer), road: rod.plain(true, transfer), water: wat.plain(true, transfer) });
  return { result, transfer };
}

// the worker kernel (geokernels.js): the same steps, to the end
export function farTile(input) {
  const g = farTileSteps(input);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
