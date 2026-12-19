// Micro-benchmark van de rekenkernen: WASM tegen de JS-terugval in node (geen Electron, geen drempel; alleen informatief, ADR 0076).
//   node scripts/wasm_bench.mjs [--herhaal=N]
// Meet inclusief de overdracht naar het geheugen (de kosten die de aanroeper echt betaalt), dus kleine invoer wint niets.
import { rng, loadKernels, simScenario } from './lib/wasmtest.mjs';
import { stepSim } from '../game/js/sim/kernel.js';
import { stepSimWasm } from '../game/js/wasm/simwasm.js';
import * as K from '../game/js/wasm/kernels.js';
import * as G from '../game/js/wasm/ref/geom.js';
import { RefGrid } from '../game/js/wasm/ref/grid.js';
import * as P from '../game/js/wasm/ref/path.js';
import * as D from '../game/js/wasm/ref/gdt.js';
import { Writer } from '../game/js/gdt.js';

if (!(await loadKernels())) process.exit(0);
const rep = Number((process.argv.find((a) => a.startsWith('--herhaal=')) || '=3').split('=')[1]) || 3;
const R = rng(77), rr = (a, b) => a + (b - a) * R();
const rows = [];
function bench(naam, eenheden, wasm, js) {
  const tijd = (f) => { f(); f(); let best = Infinity; for (let i = 0; i < rep; i++) { const t = performance.now(); f(); best = Math.min(best, performance.now() - t); } return best; };
  const tw = tijd(wasm), tj = tijd(js);
  rows.push({ kern: naam, werk: eenheden, 'js ms': +tj.toFixed(2), 'wasm ms': +tw.toFixed(2), winst: (tj / tw).toFixed(2) + 'x' });
}

// punt-in-polygoon: 20000 punten tegen een polygoon van 200 punten
{
  const n = 200, poly = new Float64Array(2 * n); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, r = rr(50, 100); poly[2 * i] = Math.cos(a) * r; poly[2 * i + 1] = Math.sin(a) * r; }
  const m = 20000, pts = new Float64Array(2 * m); for (let i = 0; i < 2 * m; i++) pts[i] = rr(-110, 110);
  const a = new Uint8Array(m);
  bench('pip_many (punten x 200-hoek)', m, () => K.pipMany(pts, m, poly, n, a), () => G.pipMany(pts, m, poly, n, a));
}
// cirkel tegen 400 gebouwen van 12 hoeken
{
  const m = 400, offs = new Uint32Array(m + 1), pts = new Float64Array(2 * 13 * m);
  for (let p = 0; p < m; p++) { offs[p + 1] = (p + 1) * 13; const cx = rr(-300, 300), cy = rr(-300, 300); for (let i = 0; i < 13; i++) { const a = (i % 12) / 12 * 6.2832; pts[2 * (p * 13 + i)] = cx + Math.cos(a) * 8; pts[2 * (p * 13 + i) + 1] = cy + Math.sin(a) * 8; } }
  const out = new Float64Array(5 * m);
  bench('circle_vs_polygons (400 gebouwen, 100 aanroepen)', 100, () => { for (let k = 0; k < 100; k++) K.circleVsPolygons(k, k, 2, pts, offs, m, out); }, () => { for (let k = 0; k < 100; k++) G.circleVsPolygons(k, k, 2, pts, offs, m, out); });
}
// raster: 50000 dozen, 20000 queries (het raster blijft staan; alleen de query telt) en de bouw
{
  const n = 50000, b = new Float64Array(4 * n); for (let i = 0; i < n; i++) { const x = rr(-2000, 2000), y = rr(-2000, 2000); b.set([x, y, x + rr(0, 20), y + rr(0, 20)], 4 * i); }
  bench('grid bouw (50000 dozen)', n, () => K.buildGrid(b, n, 25).free(), () => RefGrid.build(b, n, 25));
  const gw = K.buildGrid(b, n, 25), gj = RefGrid.build(b, n, 25), out = new Uint32Array(n), q = 20000;
  const qs = new Float64Array(2 * q); for (let i = 0; i < 2 * q; i++) qs[i] = rr(-2000, 2000);
  bench('grid query (20000 queries van 40 m, exact)', q, () => { for (let i = 0; i < q; i++) gw.query(qs[2 * i], qs[2 * i + 1], qs[2 * i] + 40, qs[2 * i + 1] + 40, 1, out); }, () => { for (let i = 0; i < q; i++) gj.query(qs[2 * i], qs[2 * i + 1], qs[2 * i] + 40, qs[2 * i + 1] + 40, 1, out); });
}
// graaf: 200000 knopen (provincienet), Dijkstra over alles en 200 A*-vragen
{
  const n = 200000, xs = new Float64Array(n), ys = new Float64Array(n), edges = [];
  for (let i = 0; i < n; i++) { xs[i] = rr(0, 50000); ys[i] = rr(0, 50000); }
  for (let i = 1; i < n; i++) { const j = Math.max(0, i - 1 - Math.floor(R() * 30)); edges.push(i, j, Math.hypot(xs[i] - xs[j], ys[i] - ys[j]) * 1.1, 0); }
  for (let e = 0; e < n / 2; e++) { const a = Math.floor(R() * n), b2 = Math.max(0, a - 1 - Math.floor(R() * 200)); edges.push(a, b2, Math.hypot(xs[a] - xs[b2], ys[a] - ys[b2]) * 1.2, 0); }
  const csr = P.buildCsr(n, edges, 'und'), g = K.uploadGraph({ ...csr, xs, ys });
  const dist = new Float64Array(n), prev = new Int32Array(n);
  bench('dijkstra (hele net, 200000 knopen)', 1, () => g.dijkstra(Int32Array.of(0), Float64Array.of(0), null, dist, prev), () => P.dijkstra(n, csr.start, csr.to, csr.len, Int32Array.of(0), Float64Array.of(0), null, dist, prev));
  const out = new Int32Array(n), cost = new Float64Array(1), pairs = Array.from({ length: 50 }, () => [Math.floor(R() * n), Math.floor(R() * n)]);
  bench('astar (50 vragen, 200000 knopen)', 50, () => { for (const [s, t] of pairs) g.astar(s, t, 0.9, out, cost); }, () => { for (const [s, t] of pairs) P.astar(n, csr.start, csr.to, csr.len, xs, ys, s, t, 0.9, out, cost); });
  g.free();
}
// tegeldecoder: 4 MB varints en 4 MB hash
{
  const w = new Writer(), count = 1_000_000; for (let i = 0; i < count; i++) w.sv(Math.round(rr(-3000, 3000))); const src = w.out(), out = new Float64Array(count);
  bench('sv_cumsum_div (1 miljoen waarden)', count, () => K.svCumsumDiv(src, count, 0, 100, out), () => D.svCumsumDiv(src, count, 0, 100, out));
  const blob = new Uint8Array(4 << 20); for (let i = 0; i < blob.length; i++) blob[i] = (i * 2654435761) >>> 24;
  bench('xxh32 (4 MB)', blob.length, () => K.xxh32(blob, 0), () => D.xxh32(blob, 0));
}
// de sim-kern: een stap voor 150 auto's, 200 lopers en 60 dieren (en tien keer zoveel)
for (const big of [1, 4]) {
  const A = simScenario(99, big === 1 ? 2 : big), B = simScenario(99, big === 1 ? 2 : big);
  bench(`sim-stap (${A.nCars} auto's, ${A.nWalkers} lopers, ${A.nAnimals} dieren)`, 1, () => stepSimWasm(B, 0.05), () => stepSim(A, 0.05));
}
console.table(rows);
