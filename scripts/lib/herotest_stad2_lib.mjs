// Hero-landmarks stad 2: meetfuncties voor scripts/hero_stad2_test.mjs en scripts/hero_stad2_doc.mjs.
import * as GEO from '../../game/js/landmarks/herocity2_geom.js';

// de dakprojectie: de bovenwaarts gerichte driehoeken op het grondvlak gerasterd, tegen de omtrek
export function roofJaccard(B, poly, yMin, cell = 0.6) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  x0 -= 3; z0 -= 3; x1 += 3; z1 += 3;
  const W = Math.ceil((x1 - x0) / cell), H = Math.ceil((z1 - z0) / cell);
  const g = new Uint8Array(W * H);
  for (const grp of B.groups) {
    const p = grp.p;
    for (let o = 0; o < p.length; o += 9) {
      const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
      const ny = uz * vx - ux * vz, l = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
      if (l < 1e-9 || ny / l < 0.5) continue; // only faces looking up ...
      if (Math.min(p[o + 1], p[o + 4], p[o + 7]) < yMin) continue; // ... on the roof itself (balconies, canopies and sills overhang the BAG outline for real)
      const A = [p[o], p[o + 2]], Bq = [p[o + 3], p[o + 5]], C = [p[o + 6], p[o + 8]];
      const bx0 = Math.max(0, Math.floor((Math.min(A[0], Bq[0], C[0]) - x0) / cell)), bx1 = Math.min(W - 1, Math.floor((Math.max(A[0], Bq[0], C[0]) - x0) / cell));
      const bz0 = Math.max(0, Math.floor((Math.min(A[1], Bq[1], C[1]) - z0) / cell)), bz1 = Math.min(H - 1, Math.floor((Math.max(A[1], Bq[1], C[1]) - z0) / cell));
      const d = (Bq[1] - C[1]) * (A[0] - C[0]) + (C[0] - Bq[0]) * (A[1] - C[1]);
      if (Math.abs(d) < 1e-12) continue;
      for (let iz = bz0; iz <= bz1; iz++) for (let ix = bx0; ix <= bx1; ix++) {
        const px = x0 + (ix + 0.5) * cell, pz = z0 + (iz + 0.5) * cell;
        const a = ((Bq[1] - C[1]) * (px - C[0]) + (C[0] - Bq[0]) * (pz - C[1])) / d, b = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (pz - C[1])) / d;
        if (a >= 0 && b >= 0 && 1 - a - b >= 0) g[iz * W + ix] = 1;
      }
    }
  }
  let inter = 0, uni = 0;
  for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
    const a = g[iz * W + ix] === 1, b = GEO.pointInPoly(x0 + (ix + 0.5) * cell, z0 + (iz + 0.5) * cell, poly);
    if (a && b) inter++;
    if (a || b) uni++;
  }
  return uni ? inter / uni : 0;
}

// omtrekdekking: langs de omtrek, elke ~1 m en elke ~2 m in hoogte, ligt er een bijna verticale driehoek binnen 0,3 m
export function perimeterCoverage(B, poly, h) {
  const cell = 4, grid = new Map();
  const add = (k, t) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t); };
  for (const grp of B.groups) {
    const p = grp.p;
    for (let o = 0; o < p.length; o += 9) {
      const t = [[p[o], p[o + 1], p[o + 2]], [p[o + 3], p[o + 4], p[o + 5]], [p[o + 6], p[o + 7], p[o + 8]]];
      const u = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], v = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
      const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], l = Math.hypot(nx, ny, nz);
      if (l < 1e-9 || Math.abs(ny / l) > 0.3) continue;
      const x0 = Math.min(t[0][0], t[1][0], t[2][0]), x1 = Math.max(t[0][0], t[1][0], t[2][0]), z0 = Math.min(t[0][2], t[1][2], t[2][2]), z1 = Math.max(t[0][2], t[1][2], t[2][2]);
      const tri = { t, n: [nx / l, ny / l, nz / l] };
      for (let cx = Math.floor((x0 - 0.5) / cell); cx <= Math.floor((x1 + 0.5) / cell); cx++) for (let cz = Math.floor((z0 - 0.5) / cell); cz <= Math.floor((z1 + 0.5) / cell); cz++) add(cx * 4096 + cz, tri);
    }
  }
  const near = (P, tri) => { // plane distance <= 0.3 m and the point inside the triangle in (along the wall, height), 0.25 m margin
    const d = Math.abs((P[0] - tri.t[0][0]) * tri.n[0] + (P[1] - tri.t[0][1]) * tri.n[1] + (P[2] - tri.t[0][2]) * tri.n[2]);
    if (d > 0.3) return false;
    const hl = Math.hypot(tri.n[0], tri.n[2]) || 1, tx = -tri.n[2] / hl, tz = tri.n[0] / hl;
    const q = (v) => [v[0] * tx + v[2] * tz, v[1]];
    const [a, b, c] = tri.t.map(q), p = q(P);
    const dd = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(dd) < 1e-9) return false;
    const A = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / dd, Bb = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / dd;
    const m = 0.25 / Math.max(0.5, Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - a[0], c[1] - a[1])));
    return A >= -m && Bb >= -m && 1 - A - Bb >= -m;
  };
  let tot = 0, hit = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0.5; s < L; s += 1.0) {
      const x = a[0] + ((b[0] - a[0]) * s) / L, z = a[1] + ((b[1] - a[1]) * s) / L;
      for (let y = 0.4; y < h - 0.5; y += 2) {
        tot++;
        const cand = grid.get(Math.floor(x / cell) * 4096 + Math.floor(z / cell)) || [];
        if (cand.some((tri) => near([x, y, z], tri))) hit++;
      }
    }
  }
  return tot ? hit / tot : 1;
}

