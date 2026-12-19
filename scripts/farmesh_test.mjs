// Parity van workers/farmesh.js (de pure kant van de verre LOD-laag) met de oude opbouw in farlod.js (hieronder letterlijk als
// referentie): zelfde vertexaantallen, posities, kleuren, indices en bounding spheres per tegel; en de stappen- en de werkerroute
// (farTile) geven hetzelfde.
//   node scripts/farmesh_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const { farTile, farTileSteps } = await import('../game/js/workers/farmesh.js');
const { geometryFromPlain } = await import('../game/js/geoplain.js');

// ---- referentie: de oude code van farlod.js (v0.76) ----
class Buf {
  constructor(Type, cap = 1024) { this.a = new Type(cap); this.n = 0; }
  reserve(k) { if (this.n + k <= this.a.length) return; let cap = this.a.length * 2; while (cap < this.n + k) cap *= 2; const b = new this.a.constructor(cap); b.set(this.a.subarray(0, this.n)); this.a = b; }
  view() { return this.a.slice(0, this.n); }
}
class MeshBuilder {
  constructor(withCenter, withWall = false) {
    this.pos = new Buf(Float32Array, 4096); this.col = new Buf(Uint8Array, 4096); this.idx = new Buf(Uint32Array, 4096);
    this.ctr = withCenter ? new Buf(Float32Array, 4096) : null; this.wall = withWall ? new Buf(Float32Array, 4096) : null; this.hard = withWall ? new Buf(Uint8Array, 4096) : null; this.hardNow = 0;
  }
  get vertCount() { return this.pos.n / 3; }
  vert(x, y, z, c, cx, cy, wb, wt) {
    this.pos.reserve(3); this.col.reserve(3);
    const p = this.pos, k = this.col;
    p.a[p.n++] = x; p.a[p.n++] = y; p.a[p.n++] = z; k.a[k.n++] = c[0]; k.a[k.n++] = c[1]; k.a[k.n++] = c[2];
    if (this.ctr) { this.ctr.reserve(2); this.ctr.a[this.ctr.n++] = cx; this.ctr.a[this.ctr.n++] = cy; }
    if (this.wall) { this.wall.reserve(2); this.wall.a[this.wall.n++] = wb; this.wall.a[this.wall.n++] = wt; }
    if (this.hard) { this.hard.reserve(1); this.hard.a[this.hard.n++] = this.hardNow; }
  }
  tri(a, b, c) { this.idx.reserve(3); const i = this.idx; i.a[i.n++] = a; i.a[i.n++] = b; i.a[i.n++] = c; }
  build(normalUp) {
    if (!this.idx.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.view(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.view(), 3, true));
    if (this.ctr) g.setAttribute('lodCenter', new THREE.BufferAttribute(this.ctr.view(), 2));
    if (this.wall) g.setAttribute('lodWall', new THREE.BufferAttribute(this.wall.view(), 2));
    if (this.hard) g.setAttribute('lodHard', new THREE.BufferAttribute(this.hard.view(), 1, true));
    if (normalUp) { const n = new Int8Array(this.vertCount * 3); for (let i = 1; i < n.length; i += 3) n[i] = 127; g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); }
    g.setIndex(new THREE.BufferAttribute(this.idx.view(), 1));
    g.computeBoundingSphere();
    return g;
  }
}
function refBuilding(B, d) {
  B.hardNow = d.hard;
  const ring = d.ring, n = ring.length;
  if (n < 3) return;
  let area2 = 0;
  for (let i = 0; i < n; i++) { const a = ring[i], c = ring[(i + 1) % n]; area2 += a[0] * c[1] - c[0] * a[1]; }
  const pts = area2 > 0 ? ring.slice().reverse() : ring;
  const { cx, cy, y0, h, wall, roof } = d;
  const base = B.vertCount;
  for (const [x, y] of pts) B.vert(x, y0, y, wall, cx, cy, y0, h);
  for (const [x, y] of pts) B.vert(x, h, y, wall, cx, cy, y0, h);
  for (const [x, y] of pts) B.vert(x, h, y, roof, cx, cy, y0, h);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.tri(base + i, base + j, base + n + i); B.tri(base + j, base + n + j, base + n + i); }
  const contour = pts.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const r0 = base + 2 * n;
  for (const [a, b2, c] of tris) {
    const ux = pts[b2][0] - pts[a][0], uz = pts[b2][1] - pts[a][1], vx = pts[c][0] - pts[a][0], vz = pts[c][1] - pts[a][1];
    if (ux * vz - uz * vx < 0) B.tri(r0 + a, r0 + b2, r0 + c); else B.tri(r0 + a, r0 + c, r0 + b2);
  }
}
function refSilhouette(B, d) {
  B.hardNow = d.hard;
  const p = d.p, c = d.c, y0 = d.y0;
  let top = y0;
  for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i] + y0);
  const base = B.vertCount, col = [0, 0, 0];
  for (let i = 0; i < p.length; i += 3) { col[0] = c[i]; col[1] = c[i + 1]; col[2] = c[i + 2]; B.vert(p[i], p[i + 1] + y0, p[i + 2], col, d.cx, d.cy, y0, top); }
  for (let i = 0; i < p.length / 3; i += 3) { B.tri(base + i, base + i + 1, base + i + 2); B.tri(base + i, base + i + 2, base + i + 1); }
}
function refSegment(B, ax, ay, bx, by, half, c, za, zb, bump) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len * half, ny = dx / len * half, i = B.vertCount;
  const ya = Math.max(0, za) + bump, yb = Math.max(0, zb) + bump;
  B.vert(ax + nx, ya, ay + ny, c); B.vert(ax - nx, ya, ay - ny, c); B.vert(bx + nx, yb, by + ny, c); B.vert(bx - nx, yb, by - ny, c);
  B.tri(i, i + 2, i + 1); B.tri(i + 1, i + 2, i + 3);
}
function refPoly(B, geo, c) {
  const p = geo.attributes.position.array, base = B.vertCount;
  for (let i = 0; i < p.length; i += 3) B.vert(p[i], 0, p[i + 2], c);
  if (geo.index) { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) B.tri(base + ix[i], base + ix[i + 1], base + ix[i + 2]); }
  else for (let i = 0; i < p.length / 3; i += 3) B.tri(base + i, base + i + 1, base + i + 2);
}

// ---- de testtegel: gebouwen van allerlei vorm, een silhouet, wegen, groen en water ----
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const ringOf = (cx, cy, r, n, star = false) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832, rr = star && i % 2 ? r * 0.5 : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
const buildings = [];
for (let k = 0; k < 120; k++) {
  const n = 4 + Math.floor(rnd() * 9), cx = rnd() * 300, cy = rnd() * 300;
  let ring = ringOf(cx, cy, 5 + rnd() * 12, n, k % 4 === 0);
  if (k % 2) ring = ring.slice().reverse();
  if (k % 7 === 0) ring = [...ring, ring[0]]; // met sluitpunt
  const y0 = k % 5 ? 0 : 1.3, depth = 3 + rnd() * 20;
  buildings.push({ ring, hard: k % 9 === 0 ? 1 : 0, cx, cy, y0, h: y0 + depth, wall: [100 + k % 100, 90, 80], roof: [60, 60 + k % 90, 70] });
}
buildings.push({ ring: [[0, 0], [1, 1]], hard: 0, cx: 0, cy: 0, y0: 0, h: 3, wall: [1, 2, 3], roof: [4, 5, 6] }); // te klein: overgeslagen
const sil = { p: Float32Array.from([0, 0, 0, 4, 0, 0, 0, 6, 0, 4, 0, 0, 4, 6, 0, 0, 6, 0]), c: Float32Array.from(Array.from({ length: 18 }, (_, i) => (i * 13) % 255)), y0: 0.5, cx: 50, cy: 60, hard: 1 };
const segs = Array.from({ length: 60 }, (_, k) => [rnd() * 300, rnd() * 300, rnd() * 300, rnd() * 300, 2 + k % 5, [90, 90, 95], k % 3 ? 0 : 6, k % 3 ? 0 : 7, k % 4 ? 0 : 0.05, k % 2]);
const flat = (n, indexed) => { const g = new THREE.BufferGeometry(); const pts = ringOf(rnd() * 300, rnd() * 300, 10 + rnd() * 20, n); const pos = new Float32Array(pts.flatMap(([x, z]) => [x, 0.1, z])); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (indexed) { const t = THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), []); g.setIndex(t.flat()); } return g; };
const greens = [flat(8, true), flat(12, true), flat(5, false), flat(9, true)].map((g, i) => ({ g, c: [30 + i, 120, 40] }));
const waters = [flat(14, true), flat(6, true)].map((g) => ({ g, c: [44, 74, 78] }));

// referentie
const R = { bld: new MeshBuilder(true, true), green: new MeshBuilder(false), path: new MeshBuilder(false), road: new MeshBuilder(false), water: new MeshBuilder(false) };
for (const d of buildings) refBuilding(R.bld, d);
refSilhouette(R.bld, sil);
for (const s of segs) refSegment(s[9] ? R.road : R.path, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8]);
for (const q of greens) refPoly(R.green, q.g, q.c);
for (const q of waters) refPoly(R.water, q.g, q.c);
const ref = { building: R.bld.build(false), green: R.green.build(true), path: R.path.build(true), road: R.road.build(true), water: R.water.build(true) };

// nieuw: ingepakt zoals farlod.js het doet
const J = { b: [], ring: [], sp: [], sc: [], segs: [] };
for (const d of buildings) {
  if (d.ring.length < 3) continue;
  const off = J.ring.length;
  for (const [x, y] of d.ring) J.ring.push(x, y);
  J.b.push(0, d.ring.length, off, d.y0, d.h, d.cx, d.cy, d.hard, ...d.wall, ...d.roof);
}
{ const off = J.sp.length / 3; for (let i = 0; i < sil.p.length; i++) { J.sp.push(sil.p[i]); J.sc.push(sil.c[i]); } J.b.push(1, sil.p.length / 3, off, sil.y0, 0, sil.cx, sil.cy, sil.hard, 0, 0, 0, 0, 0, 0); }
for (const s of segs) J.segs.push(s[0], s[1], s[2], s[3], s[4], s[5][0], s[5][1], s[5][2], s[6], s[7], s[8], s[9]);
const pack = (list) => {
  const p = [], i = [], meta = [];
  for (const q of list) { const a = q.g.attributes.position.array; p.push(...a); if (q.g.index) i.push(...q.g.index.array); meta.push(a.length / 3, q.g.index ? q.g.index.array.length : -1, ...q.c); }
  return { p: Float32Array.from(p), ix: Uint32Array.from(i), meta: Float64Array.from(meta) };
};
const input = () => ({ b: Float64Array.from(J.b), ring: Float64Array.from(J.ring), sp: Float32Array.from(J.sp), sc: Float32Array.from(J.sc), segs: Float64Array.from(J.segs), green: pack(greens), water: pack(waters) });

let n = 0; const ok = (m) => { n++; console.log('ok', m); };
function same(name, a, b) {
  assert.ok(a && b, name + ': beide aanwezig');
  const ga = geometryFromPlain(a);
  assert.equal(ga.attributes.position.count, b.attributes.position.count, name + ': vertexaantal');
  assert.equal(ga.index.count, b.index.count, name + ': indexaantal');
  for (const k of Object.keys(b.attributes)) {
    assert.ok(ga.attributes[k], name + ': attribuut ' + k);
    assert.deepEqual(Array.from(ga.attributes[k].array), Array.from(b.attributes[k].array), name + ': ' + k);
    assert.equal(ga.attributes[k].normalized, b.attributes[k].normalized, name + ': genormaliseerd ' + k);
  }
  assert.deepEqual(Array.from(ga.index.array), Array.from(b.index.array), name + ': index');
  const sa = ga.boundingSphere, sb = b.boundingSphere;
  assert.ok(Math.abs(sa.radius - sb.radius) < 1e-9 && sa.center.distanceTo(sb.center) < 1e-9, name + ': bounding sphere');
  const ba = new THREE.Box3().setFromBufferAttribute(ga.attributes.position), bb = new THREE.Box3().setFromBufferAttribute(b.attributes.position);
  assert.ok(ba.min.equals(bb.min) && ba.max.equals(bb.max), name + ': bounding box');
}
const out = farTile(input()).result;
for (const k of ['building', 'green', 'path', 'road', 'water']) same(k, out[k], ref[k]);
assert.ok(ref.building.attributes.position.count > 1000, 'de proef is niet leeg');
ok('de buffers per laag zijn gelijk aan de oude opbouw (vertexaantal, posities, kleuren, indices, doos, sphere)');

// de stappenroute (het terugvalpad op de hoofdthread) geeft hetzelfde, in meerdere stappen
{
  const g = farTileSteps(input());
  let steps = 0, r = g.next();
  while (!r.done) { steps++; r = g.next(); }
  assert.ok(steps > 100, 'veel kleine stappen: ' + steps);
  for (const k of ['building', 'green', 'path', 'road', 'water']) same(k + ' (stappen)', r.value.result[k], ref[k]);
  ok('de stappenroute geeft hetzelfde in ' + steps + ' stappen');
}
// een lege tegel
{ const e = farTile({}); assert.ok(Object.values(e.result).every((v) => v === null)); ok('lege tegel'); }
// de transferlijst dekt alle buffers
{ const e = farTile(input()); const bufs = new Set(e.transfer); let all = true; for (const k in e.result) if (e.result[k]) { for (const a of Object.values(e.result[k].attrs)) if (!bufs.has(a.array.buffer)) all = false; if (!bufs.has(e.result[k].index.buffer)) all = false; } assert.ok(all); ok('transferlijst compleet'); }
console.log(`farmesh_test: ${n} groepen ok`);
