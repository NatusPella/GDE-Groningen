import { roofPlan, planToWorld } from '../roofwings.js';
import { HC, G_TILE, G_PLAIN } from './herokit.js';
import { orthoBest } from './herosteden_ortho.js';

// Hero-steden: the real roof shape (docs/LANDMARKS-HERO-STEDEN.md). Source: the 3D BAG LoD 2.2 roof planes summarised per pand (data/world/3dbag_dak.json.gz:
// shape flat / gable / hip / mansard / shed, eaves, ridge, the ridge's direction, the slope, the number of ridges and the flat share of the roof area), the
// same record the tile build uses (the per-plane geometry itself is not in the file). The footprint is cut into wings (roofwings.js: L, T and U wings with
// the ridge along the measured direction; a raster cut for outlines too intricate for it); a wing wider than one bay gets several ridges side by side with the
// measured slope (a shed hall has a row of gables, not one huge roof). What the wings do not cover, and the flat share of the roof, stays flat (the roof
// deck of herosteden_core.js). The wings are computed once by scripts/hero_steden/maak_data.mjs (`planRoof`) and stored in herosteden_data.js; at runtime
// `addRoof` only builds closed solids from them. Pure: the same data gives the same triangles.

const DEG = Math.PI / 180;
// a pitched roof record counts when the eaves are the building's own height: a record whose eaves lie far under the median roof height (d.h) belongs to
// a low wing beside a tall part (the same footprint for a tower and its plinth), and the tall part decides the building (buildingheights.js says the same)
export const isPitched = (roof, h = null) => !!roof && roof.shape !== 'flat' && roof.ridge - roof.eave >= 0.8 && roof.eave >= 2.4 && (h == null || roof.eave >= 0.6 * h);
const clampSlope = (s) => Math.max(8, Math.min(45, s || 20));

// largest all-true rectangle of a grid (histogram method): { i0, i1, j0, j1 } inclusive or null
function bigRect(g, nu, nv) {
  const h = new Int32Array(nv); let best = null, bestA = 0;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) h[j] = g[i * nv + j] ? h[j] + 1 : 0;
    const st = [];
    for (let j = 0; j <= nv; j++) {
      const cur = j < nv ? h[j] : 0;
      while (st.length && h[st[st.length - 1]] >= cur) {
        const top = st.pop(), left = st.length ? st[st.length - 1] + 1 : 0, w = j - left, a = w * h[top];
        if (a > bestA) { bestA = a; best = { i0: i - h[top] + 1, i1: i, j0: left, j1: j - 1 }; }
      }
      st.push(j);
    }
  }
  return best;
}
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// a plan for an outline too intricate for roofPlan: rectangles cut out of a raster (cells of 1,5 m) in the main direction of the outline
function rasterPlan(pts, rd, maxWings = 8) {
  let sx = 0, sy = 0, a2 = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); sx += L * Math.cos(4 * Math.atan2(dy, dx)); sy += L * Math.sin(4 * Math.atan2(dy, dx)); a2 += p[0] * q[1] - q[0] * p[1]; }
  const th = Math.atan2(sy, sx) / 4, ux = Math.cos(th), uy = Math.sin(th), area = Math.abs(a2) / 2;
  const poly = pts.map(([x, y]) => [x * ux + y * uy, -x * uy + y * ux]);
  const u0 = Math.min(...poly.map((p) => p[0])), u1 = Math.max(...poly.map((p) => p[0])), v0 = Math.min(...poly.map((p) => p[1])), v1 = Math.max(...poly.map((p) => p[1]));
  const cell = Math.max(1.5, Math.max(u1 - u0, v1 - v0) / 160), nu = Math.ceil((u1 - u0) / cell), nv = Math.ceil((v1 - v0) / cell);
  const g = new Uint8Array(nu * nv);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) g[i * nv + j] = inPoly(u0 + (i + 0.5) * cell, v0 + (j + 0.5) * cell, poly) ? 1 : 0;
  const wings = [];
  for (let k = 0; k < maxWings; k++) {
    const r = bigRect(g, nu, nv);
    if (!r || (r.i1 - r.i0 + 1) * (r.j1 - r.j0 + 1) * cell * cell < 40) break;
    for (let i = r.i0; i <= r.i1; i++) for (let j = r.j0; j <= r.j1; j++) g[i * nv + j] = 0;
    const R = { u0: u0 + r.i0 * cell, u1: u0 + (r.i1 + 1) * cell, v0: v0 + r.j0 * cell, v1: v0 + (r.j1 + 1) * cell };
    const wantU = Number.isFinite(rd) ? Math.abs(Math.cos((th * 180) / Math.PI - rd) * 0 + Math.cos(((th * 180) / Math.PI - rd) * DEG)) >= 0.7071 : R.u1 - R.u0 >= R.v1 - R.v0;
    const alongU = k === 0 ? wantU : R.u1 - R.u0 >= R.v1 - R.v0;
    wings.push(alongU ? { a0: R.u0, a1: R.u1, c0: R.v0, c1: R.v1, alongU, ends: [true, true], main: k === 0, abut: [false, false] } : { a0: R.v0, a1: R.v1, c0: R.u0, c1: R.u1, alongU, ends: [true, true], main: k === 0, abut: [false, false] });
  }
  return wings.length ? { ux, uy, poly, area, wings, cover: 1 } : null;
}

// The roof plan of a building from its 3D BAG roof record: { ux, uy, area, pitchedArea, wings: [{ a0, a1, c0, c1, alongU, hip: [bool, bool], H }] } or null.
// Run at data time (maak_data.mjs); d: { ring (map metres), local, angle, x, y }.
export function planRoof(d, roof) {
  if (!isPitched(roof, d.h)) return null;
  const rd = Number.isFinite(roof.rd) ? roof.rd : null;
  let plan = roofPlan(d.ring, rd, 1000);
  if (!plan) { // too intricate for the grid (more than 12 lines): the outline made coarser and rectilinear, then the wings of that; else the raster cut
    const c = Math.cos(d.angle), s = Math.sin(d.angle);
    plan = roofPlan(orthoBest(d.local, { minLen: 3 }).map(([lx, lz]) => [d.x + lx * c - lz * s, d.y + lx * s + lz * c]), rd, 1000) || rasterPlan(d.ring, rd);
  }
  if (!plan) return null;
  const Hfull = roof.ridge - roof.eave, tan = Math.tan(clampSlope(roof.slope) * DEG), hip = roof.shape === 'hip' || roof.shape === 'mansard';
  const want = Math.max(0.15, 1 - (roof.flat ?? 0) / 100) * plan.area; // the pitched share of the roof area
  const out = []; let got = 0;
  plan.wings.forEach((w, i) => {
    if (i > 0 && got >= want) return; // the rest of the roof is flat (the measured flat share)
    const span = w.c1 - w.c0, k = Math.max(1, Math.round((span * tan) / (2 * Hfull))), bay = span / k; // bays across: the measured slope at the measured height
    // the main wing and every bay of a row get the measured height (cap 60 degrees); a side wing the same pitch, never higher (roofwings.js)
    const H = i === 0 || k > 1 ? Math.min(Hfull, (bay / 2) * 1.73) : Math.min(Hfull, (span / 2) * tan); // cap 60 degrees
    for (let q = 0; q < k; q++) {
      const ends = k > 1 ? [true, true] : w.ends, abut = k > 1 ? [false, false] : w.abut;
      out.push({ a0: +w.a0.toFixed(2), a1: +w.a1.toFixed(2), c0: +(w.c0 + bay * q).toFixed(2), c1: +(w.c0 + bay * (q + 1)).toFixed(2), alongU: w.alongU, hip: [hip && ends[0] && !abut[0], hip && ends[1] && !abut[1]], H: +H.toFixed(2), shed: roof.shape === 'shed' });
    }
    got += span * (w.a1 - w.a0);
  });
  return { ux: +plan.ux.toFixed(5), uy: +plan.uy.toFixed(5), area: Math.round(plan.area), pitchedArea: Math.round(got), wings: out };
}

// One wing as a closed solid: a gable, a hip (a pyramid when the ridge is shorter than zero) or a shed (one slope), in the plan frame [u, v, y].
export function wingTris(w, baseY) {
  const P = (a, c, y) => (w.alongU ? [a, c, y] : [c, a, y]);
  const cm = (w.c0 + w.c1) / 2, half = (w.c1 - w.c0) / 2, top = baseY + w.H;
  const T = [];
  const quad = (p, q, r, s) => { T.push([p, q, r], [p, r, s]); };
  const base = [P(w.a0, w.c0, baseY), P(w.a1, w.c0, baseY), P(w.a1, w.c1, baseY), P(w.a0, w.c1, baseY)];
  quad(base[0], base[1], base[2], base[3]);
  if (w.shed) { // the low side at c0, the high side at c1
    const t0 = P(w.a0, w.c1, top), t1 = P(w.a1, w.c1, top);
    quad(base[0], base[1], t1, t0); // the slope
    quad(base[3], t0, t1, base[2]); // the high wall
    T.push([base[0], base[3], t0], [base[1], t1, base[2]]); // the two ends
    return orient(T);
  }
  let r0 = w.hip[0] ? w.a0 + half : w.a0, r1 = w.hip[1] ? w.a1 - half : w.a1;
  if (r1 < r0) r0 = r1 = (w.hip[0] && w.hip[1]) ? (w.a0 + w.a1) / 2 : w.hip[0] ? w.a1 : w.a0;
  const R0 = P(r0, cm, top), R1 = P(r1, cm, top);
  const E = [[P(w.a0, w.c0, baseY), P(w.a1, w.c0, baseY)], [P(w.a0, w.c1, baseY), P(w.a1, w.c1, baseY)]];
  const sl = (a, b, ra, rb) => { if (r1 - r0 < 1e-6) T.push([a, b, ra]); else quad(a, b, rb, ra); };
  sl(E[0][0], E[0][1], R0, R1); // the slope at c0
  sl(E[1][1], E[1][0], R1, R0); // the slope at c1
  for (const k of [0, 1]) { // the end at a0 / a1: a hip triangle or a gable triangle
    const a = k ? w.a1 : w.a0, ra = k ? R1 : R0, L = P(a, w.c0, baseY), R = P(a, w.c1, baseY);
    if (k) T.push([R, L, ra]); else T.push([L, R, ra]);
  }
  return orient(T);
}
// every triangle wound outward (the wing is convex: the normal points away from the middle of the solid)
function orient(T) {
  let cx = 0, cy = 0, cz = 0, n = 0;
  for (const t of T) for (const p of t) { cx += p[0]; cy += p[1]; cz += p[2]; n++; }
  cx /= n; cy /= n; cz /= n;
  return T.map(([a, b, c]) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const mx = (a[0] + b[0] + c[0]) / 3 - cx, my = (a[1] + b[1] + c[1]) / 3 - cy, mz = (a[2] + b[2] + c[2]) / 3 - cz;
    return nx * mx + ny * my + nz * mz < 0 ? [a, c, b] : [a, b, c];
  });
}

// Add the roof to a builder: baseY = the eaves, in the local frame of the model (x along the long axis of the footprint).
export function addRoof(B, d, baseY, color = HC.tile, group = G_TILE) {
  const rp = d.roofPlan;
  if (!rp) return 0;
  const c = Math.cos(d.angle), s = Math.sin(d.angle), plan = { ux: rp.ux, uy: rp.uy };
  const toLocal = ([u, v, y]) => { const [X, Y, Z] = planToWorld(plan, [u, v, y]); const dx = X - d.x, dz = Z - d.y; return [dx * c + dz * s, Y, -dx * s + dz * c]; };
  for (const w of rp.wings) B._solid(wingTris(w, baseY).map((t) => t.map(toLocal)), B._rgb(color, w.a0 * 1.3 + w.c0 * 2.1 + baseY, 0.05), group);
  return rp.wings.length;
}
export { G_PLAIN };
