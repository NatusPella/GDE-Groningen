// De rekenkernen achter een gewone JS-interface (ADR 0076): met WASM als die geladen is, anders (of na een fout) de JS-terugval in ref/.
// Alle kernen werken op typed arrays en geven bitgelijke uitkomsten in beide uitvoeringen (scripts/wasm_kernels_test.mjs).
// Samen spelen: geen kern raakt nu het netwerk; zie docs/WASM-KERNEN.md voor waar WASM-uitkomsten het net mogen raken.
import { wasmEx, scratch, persist, wasmAbort } from './loader.js';
import * as G from './ref/geom.js';
import { RefGrid } from './ref/grid.js';
import * as P from './ref/path.js';
import * as D from './ref/gdt.js';

export const backend = () => (wasmEx() ? 'wasm' : 'js');
// Voer de WASM-versie uit; bij een uitzondering de sessie op JS zetten en de terugval draaien.
function tryWasm(wasmFn, jsFn) {
  if (wasmEx()) {
    try { return wasmFn(); } catch (e) { wasmAbort(String((e && e.message) || e)); }
  }
  return jsFn();
}

// ---------------------------------------------------------------- meetkunde

export function pointInPolygon(px, py, poly, n = poly.length >> 1) {
  return tryWasm(() => scratch((a) => !!a.ex.gde_pip(px, py, a.put(poly), n)), () => G.pointInPolygon(px, py, poly, n));
}
export function pipMany(pts, m, poly, n, out) {
  return tryWasm(() => scratch((a) => {
    const po = a.alloc(m || 1), pp = a.put(pts), pl = a.put(poly);
    a.ex.gde_pip_many(pp, m, pl, n, po);
    out.set(a.u8(po, m));
  }), () => G.pipMany(pts, m, poly, n, out));
}
export function closestOnSegment(px, py, ax, ay, bx, by, out) {
  // een enkele segmentquery is te klein voor de overdracht: altijd JS (zelfde uitkomst)
  return G.closestOnSegment(px, py, ax, ay, bx, by, out);
}
export function nearestOnPolyline(px, py, pts, n, out) {
  return tryWasm(() => scratch((a) => {
    const po = a.alloc(32), pp = a.put(pts);
    const r = a.ex.gde_nearest_on_polyline(px, py, pp, n, po);
    out.set(a.f64(po, 4));
    return r;
  }), () => G.nearestOnPolyline(px, py, pts, n, out));
}
export const circleAabb = G.circleAabb;
export const segmentsIntersect = G.segmentsIntersect;
export function circleVsPolygons(x, y, r, pts, offs, m, out) {
  return tryWasm(() => scratch((a) => {
    const po = a.alloc(40 * (m || 1)), pp = a.put(pts), pf = a.put(offs);
    const hits = a.ex.gde_circle_vs_polygons(x, y, r, pp, pf, m, po);
    out.set(a.f64(po, 5 * m));
    return hits;
  }), () => G.circleVsPolygons(x, y, r, pts, offs, m, out));
}

// ---------------------------------------------------------------- raster

// bounds: Float64Array n x [minx, miny, maxx, maxy]. null als het raster te groot is (de aanroeper houdt dan zijn eigen structuur).
export function buildGrid(bounds, n, cell) {
  const make = () => {
    const g = RefGrid.build(bounds, n, cell);
    return g && { backend: 'js', n, cells: g.cells, query: (a, b, c, d, exact, out) => g.query(a, b, c, d, exact, out), free() {} };
  };
  if (!wasmEx()) return make();
  try {
    const h = persist((a) => {
      const pb = a.put(bounds.subarray(0, 4 * n));
      return a.ex.gde_grid_build(pb, n, cell);
    });
    if (!h.value) { h.free(); return null; } // te groot (de JS-terugval heeft dezelfde grenzen)
    const ex = h.api.ex;
    const g = { backend: 'wasm', n, cells: ex.gde_grid_cells(h.value) };
    g.query = (minx, miny, maxx, maxy, exact, out) => {
      if (wasmEx() !== ex) return fallback().query(minx, miny, maxx, maxy, exact, out); // na een afbreking
      return scratch((a) => {
        const po = a.alloc(4 * (out.length || 1));
        const c = ex.gde_grid_query(h.value, minx, miny, maxx, maxy, exact ? 1 : 0, po, out.length);
        if (c > 0) out.set(a.u32(po, c));
        return c;
      });
    };
    let fb = null;
    const fallback = () => fb || (fb = RefGrid.build(bounds, n, cell));
    g.free = () => h.free();
    return g;
  } catch (e) {
    wasmAbort(String((e && e.message) || e));
    return make();
  }
}

// ---------------------------------------------------------------- grafen

// graph: { n, start: Int32Array(n+1), to: Int32Array, len: Float32Array, xs, ys: Float64Array (voor A*) }.
// De WASM-versie zet de graaf eenmaal in het geheugen (free() geeft hem terug zodra hij als laatste is geplaatst).
export function uploadGraph(graph) {
  const { n, start, to, len, xs, ys } = graph;
  let h = null;
  if (wasmEx()) {
    try {
      h = persist((a) => ({ start: a.put(start), to: a.put(to), len: a.put(len), xs: xs ? a.put(xs) : 0, ys: ys ? a.put(ys) : 0 }));
    } catch (e) { wasmAbort(String((e && e.message) || e)); h = null; }
  }
  const live = () => h && wasmEx() === h.api.ex;
  return {
    n,
    get backend() { return live() ? 'wasm' : 'js'; },
    // zaden: { nodes: Int32Array, d: Float64Array }; need: Int32Array of null. Vult dist (Float64Array n) en prev (Int32Array n).
    dijkstra(seedNodes, seedD, need, dist, prev) {
      const nd = need && need.length ? need : null;
      if (live()) {
        try {
          return scratch((a) => {
            const pd = a.alloc(8 * n), pp = a.alloc(4 * n);
            const r = a.ex.gde_dijkstra(n, h.value.start, h.value.to, h.value.len, seedNodes.length, a.put(seedNodes), a.put(seedD), nd ? nd.length : 0, nd ? a.put(nd) : 0, pd, pp);
            if (r < 0) throw new RangeError('wasm: geen geheugen');
            dist.set(a.f64(pd, n)); prev.set(a.i32(pp, n));
            return r;
          });
        } catch (e) { wasmAbort(String((e && e.message) || e)); }
      }
      return P.dijkstra(n, start, to, len, seedNodes, seedD, nd, dist, prev);
    },
    // geeft het aantal knopen in outPath (van src tot goal), -1 geen pad, -2 outPath te klein; cost[0] = de kosten
    astar(src, goal, hs, outPath, cost) {
      if (!xs || !ys) throw new Error('astar: de graaf heeft geen knoopcoordinaten');
      if (live()) {
        try {
          const r = scratch((a) => {
            const po = a.alloc(4 * (outPath.length || 1)), pc = a.alloc(8);
            const k = a.ex.gde_astar(n, h.value.start, h.value.to, h.value.len, h.value.xs, h.value.ys, src, goal, hs, po, outPath.length, pc);
            if (k === -3) throw new RangeError('wasm: geen geheugen');
            if (k > 0) { outPath.set(a.i32(po, k)); cost[0] = a.f64(pc, 1)[0]; }
            return k;
          });
          return r;
        } catch (e) { wasmAbort(String((e && e.message) || e)); }
      }
      return P.astar(n, start, to, len, xs, ys, src, goal, hs, outPath, cost);
    },
    free() { if (h) h.free(); h = null; },
  };
}
export { buildCsr } from './ref/path.js';

// ---------------------------------------------------------------- tegels

export function xxh32(bytes, seed = 0) {
  return tryWasm(() => scratch((a) => a.ex.gde_xxh32(a.put(bytes), bytes.length, seed) >>> 0), () => D.xxh32(bytes, seed));
}
function run(wasmCall, jsCall, src, count, out) {
  return tryWasm(() => scratch((a) => {
    const po = a.alloc(8 * (count || 1));
    const used = wasmCall(a, a.put(src), po);
    if (used >= 0) out.set(a.f64(po, count));
    return used;
  }), jsCall);
}
export const uvDecode = (src, count, out) => run((a, ps, po) => a.ex.gde_uv_decode(ps, src.length, count, po), () => D.uvDecode(src, count, out), src, count, out);
export const svDecodeDiv = (src, count, div, out) => run((a, ps, po) => a.ex.gde_sv_decode_div(ps, src.length, count, div, po), () => D.svDecodeDiv(src, count, div, out), src, count, out);
export const svCumsumDiv = (src, count, start, div, out) => run((a, ps, po) => a.ex.gde_sv_cumsum_div(ps, src.length, count, start, div, po), () => D.svCumsumDiv(src, count, start, div, out), src, count, out);
