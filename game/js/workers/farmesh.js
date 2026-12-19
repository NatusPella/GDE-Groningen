// The pure side of the far LOD layer (farlod.js): from packed descriptors to vertex, colour and index buffers, no scene and no materials.
// farlod.js (the main thread) works out what needs the game's rules and textures (building style, colours, silhouettes, the flat
// geometry of green and water) and packs it; this file turns it into plain attribute data that the thin THREE side wraps
// (geoplain.js geometryFromPlain). It runs in the geometry worker as the kernel 'farTile' (geokernels.js) and, with ?perfoff=werkerbouw
// or without workers, on the main thread through the same code (geojobs.js), so both give the same buffers (scripts/farmesh_test.mjs).
// Samen spelen: local per player; the same tile data gives the same buffers for host and guest.
import { ShapeUtils, Vector2 } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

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
  constructor(withCenter, withWall = false) {
    this.pos = new Buf(Float32Array, 4096);
    this.col = new Buf(Uint8Array, 4096);
    this.idx = new Buf(Uint32Array, 4096);
    this.ctr = withCenter ? new Buf(Float32Array, 4096) : null;
    // buildings: the foot and the top of the wall this vertex belongs to, for the facade rhythm (farlod.js buildingMaterial, #463)
    this.wall = withWall ? new Buf(Float32Array, 4096) : null;
    // buildings: 1 = no dither band (a landmark: its detail mesh never fades, so its far copy keeps the hard switch on the ring)
    this.hard = withWall ? new Buf(Uint8Array, 4096) : null;
    this.hardNow = 0;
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
export function* farTileSteps({ b = null, ring = null, sp = null, sc = null, segs = null, green = null, water = null }) {
  const bld = new MeshBuilder(true, true), gre = new MeshBuilder(false), pth = new MeshBuilder(false), rod = new MeshBuilder(false), wat = new MeshBuilder(false);
  if (b) {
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
  const result = { building: bld.plain(false, transfer), green: gre.plain(true, transfer), path: pth.plain(true, transfer), road: rod.plain(true, transfer), water: wat.plain(true, transfer) };
  return { result, transfer };
}

// the worker kernel (geokernels.js): the same steps, to the end
export function farTile(input) {
  const g = farTileSteps(input);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
