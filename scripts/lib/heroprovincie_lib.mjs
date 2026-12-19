// Hero-landmarks provincie: test helpers (scripts/hero_provincie_test.mjs, hero_provincie_galerij.mjs). On top of herotest_lib.mjs:
//  - sealedShell: the outline coverage ("gesloten schil"): samples along the outline a hair inside, at a few heights, and counts how
//    many lie inside a closed solid of the model (point-in-solid by ray parity), so an open side shows up as missing coverage;
//  - groundRaster / jaccard: the model's ground footprint (the downward faces at the ground) against the outline, on a raster.
import { K, R as CityR, buildModel, manifoldCheck, coplanarPairs, BYTES_PER_TRI } from './herotest_lib.mjs';
const Reg = await import('../../game/js/landmarks/heroprovincie_registry.js');
export { K, buildModel, manifoldCheck, coplanarPairs, BYTES_PER_TRI, Reg, CityR };

const DIR = [1, 0.00131, 0.00277];
function solidBoxes(B) {
  return B.solids.map((so) => {
    const p = B.groups[so.g].p, bx = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = so.from * 9; i < so.to * 9; i += 3) for (let k = 0; k < 3; k++) { bx[k] = Math.min(bx[k], p[i + k]); bx[k + 3] = Math.max(bx[k + 3], p[i + k]); }
    return bx;
  });
}
function insideSolid(B, so, pt) {
  const p = B.groups[so.g].p;
  let hits = 0;
  for (let t = so.from; t < so.to; t++) {
    const o = t * 9;
    const e1 = [p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]], e2 = [p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]];
    const h = [DIR[1] * e2[2] - DIR[2] * e2[1], DIR[2] * e2[0] - DIR[0] * e2[2], DIR[0] * e2[1] - DIR[1] * e2[0]];
    const a = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (Math.abs(a) < 1e-12) continue;
    const f = 1 / a, sv = [pt[0] - p[o], pt[1] - p[o + 1], pt[2] - p[o + 2]];
    const u = f * (sv[0] * h[0] + sv[1] * h[1] + sv[2] * h[2]);
    if (u < 0 || u > 1) continue;
    const q = [sv[1] * e1[2] - sv[2] * e1[1], sv[2] * e1[0] - sv[0] * e1[2], sv[0] * e1[1] - sv[1] * e1[0]];
    const v = f * (DIR[0] * q[0] + DIR[1] * q[1] + DIR[2] * q[2]);
    if (v < 0 || u + v > 1) continue;
    if (f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) > 0) hits++;
  }
  return hits % 2 === 1;
}

// the outline of a model in its frame: the true polygon, or for a round model a circle of its footprint radius
export function outlineOf(e) {
  if (e.poly && !e.round && e.poly.length >= 3) return e.poly;
  const r = Math.min(e.len, e.wid) / 2, n = 48;
  return Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
}
const areaOf = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

// samples along the outline, a hair inside (0.35 m), every `step` m, at heights 1.5 and 4 m (4 only when the model is taller);
// returns { samples, covered, ratio, missing: first uncovered sample }
export function sealedShell(B, e, { step = 1.5, inset = e.fam === 'hangar' ? 0.8 : 0.35 } = {}) { // an arch hall curves in at the foot: its outline is checked 0.8 m inside
  const P = outlineOf(e), sgn = areaOf(P) >= 0 ? 1 : -1;
  const boxes = solidBoxes(B);
  const heights = e.fam === 'mast' || e.fam === 'baken' ? [0.4] : [0.8, 1.8]; // a lattice mast stands on a low pad
  let samples = 0, covered = 0, missing = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.3) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * sgn, nz = ux * sgn; // inward normal
    for (let t = step / 2; t < L; t += step) {
      const x = a[0] + ux * t + nx * inset, z = a[1] + uz * t + nz * inset;
      if (!inPoly(P, x, z)) continue; // a sample that falls outside the outline (a concave corner) is not asked about
      for (const y of heights) {
        samples++;
        let hit = false;
        for (let k = 0; k < boxes.length && !hit; k++) {
          const bx = boxes[k];
          if (x < bx[0] || y < bx[1] || z < bx[2] || x > bx[3] || y > bx[4] || z > bx[5]) continue;
          if (insideSolid(B, B.solids[k], [x, y, z])) hit = true;
        }
        if (hit) covered++; else if (!missing) missing = [+x.toFixed(1), y, +z.toFixed(1)];
      }
    }
  }
  return { samples, covered, ratio: samples ? covered / samples : 1, missing };
}

// raster of the ground contact of the model: the cells under a downward face lying at the ground (y <= 0.6)
export function groundRaster(B, bounds, cell) {
  const nx = Math.ceil((bounds.x1 - bounds.x0) / cell), nz = Math.ceil((bounds.z1 - bounds.z0) / cell);
  const g = new Uint8Array(nx * nz);
  for (const G of B.groups) {
    const p = G.p;
    for (let o = 0; o < p.length; o += 9) {
      if (p[o + 1] > 0.6 || p[o + 4] > 0.6 || p[o + 7] > 0.6) continue;
      const ax = p[o + 3] - p[o], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], bz = p[o + 8] - p[o + 2];
      const ay = p[o + 4] - p[o + 1], by = p[o + 7] - p[o + 1];
      const ny = az * bx - ax * bz; // the y of the normal a x b of a flat face
      if (Math.abs(ay) > 0.05 || Math.abs(by) > 0.05 || ny >= 0) continue; // faces that look down only
      fillTri(g, nx, nz, bounds, cell, [p[o], p[o + 2]], [p[o + 3], p[o + 5]], [p[o + 6], p[o + 8]]);
    }
  }
  return { g, nx, nz };
}
function fillTri(g, nx, nz, bd, cell, A, Bq, C) {
  const x0 = Math.min(A[0], Bq[0], C[0]), x1 = Math.max(A[0], Bq[0], C[0]), z0 = Math.min(A[1], Bq[1], C[1]), z1 = Math.max(A[1], Bq[1], C[1]);
  const i0 = Math.max(0, Math.floor((x0 - bd.x0) / cell)), i1 = Math.min(nx - 1, Math.floor((x1 - bd.x0) / cell));
  const j0 = Math.max(0, Math.floor((z0 - bd.z0) / cell)), j1 = Math.min(nz - 1, Math.floor((z1 - bd.z0) / cell));
  const den = (Bq[1] - C[1]) * (A[0] - C[0]) + (C[0] - Bq[0]) * (A[1] - C[1]);
  if (Math.abs(den) < 1e-12) return;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = bd.x0 + (i + 0.5) * cell, z = bd.z0 + (j + 0.5) * cell;
    const a = ((Bq[1] - C[1]) * (x - C[0]) + (C[0] - Bq[0]) * (z - C[1])) / den, b = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (z - C[1])) / den, c = 1 - a - b;
    if (a >= -1e-9 && b >= -1e-9 && c >= -1e-9) g[j * nx + i] = 1;
  }
}
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// Jaccard of the model's ground footprint against the outline: |A and B| / |A or B| on a raster of `cell` m
export function jaccard(B, e, cell = 0.5) {
  const P = outlineOf(e);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (const G of B.groups) for (let o = 0; o < G.p.length; o += 3) { if (G.p[o + 1] > 0.6) continue; x0 = Math.min(x0, G.p[o]); x1 = Math.max(x1, G.p[o]); z0 = Math.min(z0, G.p[o + 2]); z1 = Math.max(z1, G.p[o + 2]); }
  const bd = { x0: x0 - 1, x1: x1 + 1, z0: z0 - 1, z1: z1 + 1 };
  const m = groundRaster(B, bd, cell);
  let inter = 0, uni = 0;
  for (let j = 0; j < m.nz; j++) for (let i = 0; i < m.nx; i++) {
    const a = m.g[j * m.nx + i] === 1, b = inPoly(P, bd.x0 + (i + 0.5) * cell, bd.z0 + (j + 0.5) * cell);
    if (a && b) inter++;
    if (a || b) uni++;
  }
  return uni ? inter / uni : 1;
}
