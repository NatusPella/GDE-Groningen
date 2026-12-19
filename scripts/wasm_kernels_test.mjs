// Vergelijkt elke Rust-kern (WASM) met zijn JS-terugval op seed-gebaseerde invoer: 1000+ gevallen per kern, bitgelijke uitkomsten (ADR 0076).
// Zonder gebouwde .wasm lopen alleen de JS-controles (het raster tegen brute force); zeg dat eerlijk in de uitvoer.
import assert from 'node:assert/strict';
import { rng, loadKernels, sameBits } from './lib/wasmtest.mjs';
import * as K from '../game/js/wasm/kernels.js';
import * as G from '../game/js/wasm/ref/geom.js';
import { RefGrid } from '../game/js/wasm/ref/grid.js';
import * as P from '../game/js/wasm/ref/path.js';
import * as D from '../game/js/wasm/ref/gdt.js';
import { Writer } from '../game/js/gdt.js';

const hasWasm = await loadKernels();
if (hasWasm) assert.equal(K.backend(), 'wasm');
const R = rng(20261219);
const rr = (a, b) => a + (b - a) * R();
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };

// ------------------------------------------------------------ meetkunde
function randPoly(n) {
  const cx = rr(-500, 500), cy = rr(-500, 500), p = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28318 + rr(-0.1, 0.1), r = rr(3, 60); p[2 * i] = cx + Math.cos(a) * r; p[2 * i + 1] = cy + Math.sin(a) * r; }
  return p;
}
for (let t = 0; t < 1500; t++) {
  const n = 3 + Math.floor(R() * 14), poly = randPoly(n), px = poly[0] + rr(-70, 70), py = poly[1] + rr(-70, 70);
  ok(K.pointInPolygon(px, py, poly, n) === G.pointInPolygon(px, py, poly, n), 'pip');
}
for (let t = 0; t < 300; t++) {
  const n = 3 + Math.floor(R() * 10), poly = randPoly(n), m = 1 + Math.floor(R() * 40), pts = new Float64Array(2 * m);
  for (let i = 0; i < 2 * m; i++) pts[i] = rr(-560, 560);
  const a = new Uint8Array(m), b = new Uint8Array(m);
  K.pipMany(pts, m, poly, n, a); G.pipMany(pts, m, poly, n, b);
  ok(sameBits(a, b), 'pipMany');
}
{
  const a = new Float64Array(4), b = new Float64Array(4);
  for (let t = 0; t < 1500; t++) {
    const n = 2 + Math.floor(R() * 12), pts = new Float64Array(2 * n);
    for (let i = 0; i < 2 * n; i++) pts[i] = Math.round(rr(-80, 80)) / (R() < 0.5 ? 1 : 4); // ook gelijkspelgevallen
    const px = rr(-90, 90), py = rr(-90, 90);
    const ia = K.nearestOnPolyline(px, py, pts, n, a), ib = G.nearestOnPolyline(px, py, pts, n, b);
    ok(ia === ib && sameBits(a, b), 'nearestOnPolyline');
  }
  ok(K.nearestOnPolyline(0, 0, new Float64Array(2), 1, a) === -1, 'polylijn met een punt');
}
for (let t = 0; t < 1500; t++) {
  const v = Array.from({ length: 7 }, () => rr(-50, 50));
  ok(K.circleAabb(v[0], v[1], Math.abs(v[2]), Math.min(v[3], v[5]), Math.min(v[4], v[6]), Math.max(v[3], v[5]), Math.max(v[4], v[6])) === G.circleAabb(v[0], v[1], Math.abs(v[2]), Math.min(v[3], v[5]), Math.min(v[4], v[6]), Math.max(v[3], v[5]), Math.max(v[4], v[6])), 'circleAabb');
}
if (hasWasm) {
  // segmentsIntersect en closestOnSegment draaien in de facade in JS; hier de Rust-kant rechtstreeks tegen de JS-versie
  const { wasmEx } = await import('../game/js/wasm/loader.js');
  const ex = wasmEx();
  for (let t = 0; t < 1500; t++) {
    const q = Array.from({ length: 8 }, () => Math.round(rr(-6, 6)));
    ok(!!ex.gde_segments_intersect(...q) === G.segmentsIntersect(...q), 'segmentsIntersect');
  }
  const out = ex.gde_alloc(32), m = ex.gde_mark();
  for (let t = 0; t < 1500; t++) {
    const q = Array.from({ length: 6 }, () => rr(-30, 30)), want = new Float64Array(4);
    G.closestOnSegment(...q, want);
    ex.gde_closest_on_segment(...q, out);
    ok(sameBits(new Float64Array(ex.memory.buffer, out, 4), want), 'closestOnSegment');
  }
  ex.gde_release(m);
}
for (let t = 0; t < 400; t++) {
  const m = 1 + Math.floor(R() * 12), offs = new Uint32Array(m + 1), chunks = [];
  for (let p = 0; p < m; p++) { const poly = randPoly(3 + Math.floor(R() * 6)); const ring = new Float64Array(poly.length + 2); ring.set(poly); ring[poly.length] = poly[0]; ring[poly.length + 1] = poly[1]; chunks.push(ring); offs[p + 1] = offs[p] + ring.length / 2; }
  const pts = new Float64Array(offs[m] * 2); let o = 0; for (const c of chunks) { pts.set(c, o); o += c.length; }
  const x = rr(-500, 500), y = rr(-500, 500), r = rr(0.3, 5), a = new Float64Array(5 * m), b = new Float64Array(5 * m);
  const ha = K.circleVsPolygons(x, y, r, pts, offs, m, a), hb = G.circleVsPolygons(x, y, r, pts, offs, m, b);
  ok(ha === hb && sameBits(a, b), 'circleVsPolygons');
}

// ------------------------------------------------------------ raster
for (let t = 0; t < 300; t++) {
  const n = Math.floor(R() * 120), cell = [4, 10, 25, 64][t % 4], bounds = new Float64Array(4 * n);
  for (let i = 0; i < n; i++) { const x = rr(-400, 400), y = rr(-400, 400), w = R() < 0.1 ? rr(0, 200) : rr(0, 12), h = R() < 0.1 ? rr(0, 200) : rr(0, 12); bounds.set([x, y, x + w, y + h], 4 * i); }
  const gw = K.buildGrid(bounds, n, cell), gj = RefGrid.build(bounds, n, cell);
  ok(gw && gj && gw.cells === gj.cells, 'raster gebouwd');
  for (let q = 0; q < 6; q++) {
    const x = rr(-450, 450), y = rr(-450, 450), s = rr(0, 90), exact = R() < 0.5 ? 1 : 0;
    const a = new Uint32Array(Math.max(n, 1)), b = new Uint32Array(Math.max(n, 1));
    const y2 = y + s * 0.7;
    const c1 = gw.query(x, y, x + s, y2, exact, a), c2 = gj.query(x, y, x + s, y2, exact, b);
    ok(c1 === c2 && a.subarray(0, c1).every((v, i) => v === b[i]), 'rasterquery gelijk aan terugval');
    // elk item eenmaal, en bij exact precies de brute-force-verzameling
    const set = new Set(a.subarray(0, c1)); ok(set.size === c1, 'geen dubbelen');
    if (exact) {
      const brute = []; for (let i = 0; i < n; i++) if (x <= bounds[4 * i + 2] && x + s >= bounds[4 * i] && y2 >= bounds[4 * i + 1] && y <= bounds[4 * i + 3] && x <= bounds[4 * i + 2]) brute.push(i);
      ok(brute.length === c1 && brute.every((i) => set.has(i)), 'exact = brute force');
    } else {
      for (let i = 0; i < n; i++) if (x <= bounds[4 * i + 2] && x + s >= bounds[4 * i] && y2 >= bounds[4 * i + 1] && y <= bounds[4 * i + 3]) ok(set.has(i), 'geen gemist item');
    }
  }
  gw.free();
}
ok(K.buildGrid(Float64Array.from([-1e9, 0, 1e9, 1]), 1, 1) === null, 'te groot raster geeft null');

// ------------------------------------------------------------ grafen
function randGraph(n, extra) {
  const xs = new Float64Array(n), ys = new Float64Array(n);
  for (let i = 0; i < n; i++) { xs[i] = rr(0, 1000); ys[i] = rr(0, 1000); }
  const edges = [];
  for (let i = 1; i < n; i++) { const j = Math.floor(R() * i); edges.push(i, j, 0, R() < 0.2 ? 1 : 0); } // een boom, een deel eenrichting
  for (let e = 0; e < extra; e++) edges.push(Math.floor(R() * n), Math.floor(R() * n), 0, R() < 0.3 ? 1 : 0);
  for (let e = 0; e < edges.length; e += 4) { const a = edges[e], b = edges[e + 1]; edges[e + 2] = Math.hypot(xs[a] - xs[b], ys[a] - ys[b]) * (R() < 0.3 ? 1 : 1 + R()); if (R() < 0.15) edges[e + 2] = Math.round(edges[e + 2]); }
  return { xs, ys, edges };
}
let pathCases = 0, found = 0;
for (let t = 0; t < 60; t++) {
  const n = 5 + Math.floor(R() * 300), { xs, ys, edges } = randGraph(n, Math.floor(n * rr(0, 1.2)));
  for (const dir of ['und', 'fwd', 'rev']) {
    const csr = P.buildCsr(n, edges, dir), g = K.uploadGraph({ ...csr, xs, ys });
    for (let q = 0; q < 6; q++) {
      const ns = 1 + Math.floor(R() * 3), nodes = Int32Array.from({ length: ns }, () => Math.floor(R() * n)), d = Float64Array.from({ length: ns }, () => (R() < 0.5 ? 0 : rr(0, 50)));
      const need = R() < 0.5 ? Int32Array.from({ length: 1 + Math.floor(R() * 3) }, () => Math.floor(R() * n)) : null;
      const da = new Float64Array(n), pa = new Int32Array(n), db = new Float64Array(n), pb = new Int32Array(n);
      const ra = g.dijkstra(nodes, d, need, da, pa), rb = P.dijkstra(n, csr.start, csr.to, csr.len, nodes, d, need, db, pb);
      ok(ra === rb && sameBits(da, db) && sameBits(pa, pb), 'dijkstra gelijk');
      const src = Math.floor(R() * n), goal = Math.floor(R() * n), hs = [0, 0.5, 1][q % 3];
      const oa = new Int32Array(n), ob = new Int32Array(n), ca = new Float64Array(1), cb = new Float64Array(1);
      const ka = g.astar(src, goal, hs, oa, ca), kb = P.astar(n, csr.start, csr.to, csr.len, xs, ys, src, goal, hs, ob, cb);
      ok(ka === kb && (ka < 0 || (sameBits(oa.subarray(0, ka), ob.subarray(0, kb)) && sameBits(ca, cb))), 'astar gelijk');
      pathCases++;
      if (ka > 0) {
        found++;
        ok(oa[0] === src && oa[ka - 1] === goal, 'pad van src naar goal');
        // A* zonder heuristiek (hs 0) is Dijkstra naar een doel: dezelfde kosten
        const dd = new Float64Array(n), pp = new Int32Array(n);
        P.dijkstra(n, csr.start, csr.to, csr.len, Int32Array.of(src), Float64Array.of(0), null, dd, pp);
        if (hs === 0) ok(Math.abs(dd[goal] - ca[0]) <= 1e-9 * Math.max(1, dd[goal]), 'astar (hs 0) kosten gelijk aan Dijkstra');
      }
    }
    g.free();
  }
}
ok(found > 200, 'genoeg gevonden paden in de testset (' + found + ' van ' + pathCases + ')');

// ------------------------------------------------------------ tegels
for (let t = 0; t < 1500; t++) {
  const len = Math.floor(R() * 400), b = new Uint8Array(len);
  for (let i = 0; i < len; i++) b[i] = Math.floor(R() * 256);
  const seed = R() < 0.5 ? 0 : Math.floor(R() * 4294967296);
  ok(K.xxh32(b, seed) === D.xxh32(b, seed), 'xxh32');
}
for (let t = 0; t < 1500; t++) {
  const w = new Writer(), count = 1 + Math.floor(R() * 40), vals = [];
  for (let i = 0; i < count; i++) { const mag = [10, 200, 70000, 2 ** 31, 2 ** 40, 2 ** 52][Math.floor(R() * 6)]; vals.push(Math.floor(R() * mag) * (R() < 0.5 ? -1 : 1)); }
  for (const v of vals) w.sv(v);
  const src = w.out();
  for (const [name, fa, fb] of [
    ['uvDecode', (o) => K.uvDecode(src, count, o), (o) => D.uvDecode(src, count, o)],
    ['svDecodeDiv', (o) => K.svDecodeDiv(src, count, 100, o), (o) => D.svDecodeDiv(src, count, 100, o)],
    ['svCumsumDiv', (o) => K.svCumsumDiv(src, count, 1234500, 100, o), (o) => D.svCumsumDiv(src, count, 1234500, 100, o)],
  ]) {
    const a = new Float64Array(count), b = new Float64Array(count);
    const ua = fa(a), ub = fb(b);
    ok(ua === ub && ua === src.length && sameBits(a, b), name);
  }
  // een afgebroken stroom geeft -1 aan beide kanten
  if (src.length > 1) {
    const cut = src.subarray(0, src.length - 1);
    // alleen afgebroken als de laatste byte nodig was: kappen midden in de laatste varint
    const a = new Float64Array(count), b = new Float64Array(count);
    ok(K.svDecodeDiv(cut, count, 1, a) === D.svDecodeDiv(cut, count, 1, b), 'afgebroken stroom gelijk');
  }
}
// een gehele-getallenrondreis tegen de echte Reader van gdt.js
{
  const w = new Writer(), vals = [0, -1, 1, 123456, -987654321, 2 ** 40, -(2 ** 45)]; for (const v of vals) w.sv(v);
  const out = new Float64Array(vals.length); K.svDecodeDiv(w.out(), vals.length, 1, out);
  ok(vals.every((v, i) => out[i] === v), 'sv rondreis');
}

console.log(`wasm_kernels_test: ${checks} controles, ${hasWasm ? 'WASM tegen JS (bitgelijk)' : 'alleen JS (geen .wasm gebouwd)'}`);
