// Hero-landmarks stad 3: de metingen op een model (voor scripts/hero3_test.mjs en de vergelijkingspagina): buitenwanden, dekking van de omtrek,
// de voetafdruk van het model op een raster en de Jaccard tegen de BAG-omtrek.
import '../node3d.mjs';
const Kit = await import('../../game/js/landmarks/stad3kit.js');

const startsInside = (ring, x, z) => Kit.pointInRing(x, z, ring);
export function verticalSegments(B) {
  // buitenwanden: driehoeken met een (bijna) horizontale normaal; als lijnstuk in het grondvlak met hun normaal en hoogtebereik
  const segs = [];
  for (const g of B.groups) {
    const p = g.p;
    for (let o = 0; o < p.length; o += 9) {
      const a = [p[o], p[o + 1], p[o + 2]], b = [p[o + 3], p[o + 4], p[o + 5]], c = [p[o + 6], p[o + 7], p[o + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...nn);
      if (l < 1e-6 || Math.abs(nn[1] / l) > 0.15) continue;
      const xs = [a[0], b[0], c[0]], zs = [a[2], b[2], c[2]], ys = [a[1], b[1], c[1]];
      let i0 = 0, i1 = 0;
      for (let i = 1; i < 3; i++) { if (xs[i] * 1e3 + zs[i] < xs[i0] * 1e3 + zs[i0]) i0 = i; if (xs[i] * 1e3 + zs[i] > xs[i1] * 1e3 + zs[i1]) i1 = i; }
      segs.push({ x0: xs[i0], z0: zs[i0], x1: xs[i1], z1: zs[i1], nx: nn[0] / l, nz: nn[2] / l, y0: Math.min(...ys), y1: Math.max(...ys) });
    }
  }
  return segs;
}
const distSeg = (px, pz, s) => {
  const dx = s.x1 - s.x0, dz = s.z1 - s.z0, L2 = dx * dx + dz * dz;
  let t = L2 < 1e-12 ? 0 : ((px - s.x0) * dx + (pz - s.z0) * dz) / L2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (s.x0 + t * dx), pz - (s.z0 + t * dz));
};
// de dekking van de omtrek: het deel van de omtrek (in lengte) met een buitenwand van het model binnen `tol` m en op hoogte 1,5 m
export function perimeterCoverage(ring, segs, tol, skip = null) {
  const cw = Kit.ccwRing(ring), step = 0.5;
  let total = 0, covered = 0;
  for (let i = 0; i < cw.length; i++) {
    const a = cw[i], b = cw[(i + 1) % cw.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; // naar buiten
    for (let t = step / 2; t < L; t += step) {
      const px = a[0] + ((b[0] - a[0]) * t) / L, pz = a[1] + ((b[1] - a[1]) * t) / L;
      if (skip && skip(px, pz)) continue; // open terrain inside the outline (a courtyard, a gateway): there is no wall to find
      total += step;
      let hit = false;
      for (const s of segs) {
        if (s.y0 > 1.5 || s.y1 < 1.5) continue;
        if (s.nx * nx + s.nz * nz < 0.5) continue; // kijkt dezelfde kant op als de omtrek
        if (distSeg(px, pz, s) <= tol) { hit = true; break; }
      }
      if (hit) covered += step;
    }
  }
  return covered / total;
}
// de voetafdruk van het model: de bovenvlakken (naar boven kijkende driehoeken) op een raster van 1 m, tegen de BAG-omtrek
export function footprintMask(ring, B) {
  const tris = [];
  for (const g of B.groups) {
    const p = g.p;
    for (let o = 0; o < p.length; o += 9) {
      const a = [p[o], p[o + 1], p[o + 2]], b = [p[o + 3], p[o + 4], p[o + 5]], c = [p[o + 6], p[o + 7], p[o + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const ny = u[2] * v[0] - u[0] * v[2];
      if (ny / (Math.hypot(u[1] * v[2] - u[2] * v[1], ny, u[0] * v[1] - u[1] * v[0]) || 1) < 0.9) continue;
      tris.push([[a[0], a[2]], [b[0], b[2]], [c[0], c[2]]]);
    }
  }
  const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]);
  const X0 = Math.floor(Math.min(...xs)) - 4, X1 = Math.ceil(Math.max(...xs)) + 4, Z0 = Math.floor(Math.min(...zs)) - 4, Z1 = Math.ceil(Math.max(...zs)) + 4;
  const W = X1 - X0, Hh = Z1 - Z0, grid = new Uint8Array(W * Hh);
  const inTri = (t, x, z) => {
    const s = (p, q) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
    const d1 = s(t[0], t[1]), d2 = s(t[1], t[2]), d3 = s(t[2], t[0]);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  for (const t of tris) {
    const tx0 = Math.max(X0, Math.floor(Math.min(t[0][0], t[1][0], t[2][0]))), tx1 = Math.min(X1 - 1, Math.ceil(Math.max(t[0][0], t[1][0], t[2][0])));
    const tz0 = Math.max(Z0, Math.floor(Math.min(t[0][1], t[1][1], t[2][1]))), tz1 = Math.min(Z1 - 1, Math.ceil(Math.max(t[0][1], t[1][1], t[2][1])));
    for (let x = tx0; x <= tx1; x++) for (let z = tz0; z <= tz1; z++) if (inTri(t, x + 0.5, z + 0.5)) grid[(x - X0) + (z - Z0) * W] = 1;
  }
  let I = 0, U = 0;
  for (let x = X0; x < X1; x++) for (let z = Z0; z < Z1; z++) {
    const m = grid[(x - X0) + (z - Z0) * W] === 1, r = startsInside(ring, x + 0.5, z + 0.5);
    if (m && r) I++;
    if (m || r) U++;
  }
  return { grid, X0, Z0, W, H: Hh, I, U, J: I / U };
}
export const footprintJaccard = (ring, B) => footprintMask(ring, B).J;


// Per volume (een dakniveau uit stad3volumes.js): wat het model op dat niveau doet. Bovenvlakken (naar boven kijkende driehoeken) met hun hoogte binnen
// [h - 0.4, h + 0.05] en hun middelpunt in de polygonen van het niveau (de rechthoeken op de omtrek): de mediane hoogte, het deel van het niveau dat dak heeft
// en de Jaccard van die bovenvlakken (raster 1 m) tegen de polygonen.
export function volumeMeasure(ring, level, B) {
  const polys = [];
  for (const [x0, x1, z0, z1] of level.rects) for (const q of Kit.sliceBox(Kit.ccwRing(ring), x0, x1, z0, z1)) polys.push(q);
  const inPolys = (x, z) => polys.some((q) => Kit.pointInRing(x, z, q));
  const tops = [];
  for (const g of B.groups) {
    const p = g.p;
    for (let o = 0; o < p.length; o += 9) {
      const a = [p[o], p[o + 1], p[o + 2]], b = [p[o + 3], p[o + 4], p[o + 5]], c = [p[o + 6], p[o + 7], p[o + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...nn);
      if (l < 1e-9 || nn[1] / l < 0.95) continue;
      const y = (a[1] + b[1] + c[1]) / 3;
      if (y < level.h - 0.4 || y > level.h + 0.05) continue;
      tops.push({ y, t: [[a[0], a[2]], [b[0], b[2]], [c[0], c[2]]] });
    }
  }
  const mid = (t) => [(t.t[0][0] + t.t[1][0] + t.t[2][0]) / 3, (t.t[0][1] + t.t[1][1] + t.t[2][1]) / 3];
  const own = tops.filter((t) => { const m = mid(t); return inPolys(m[0], m[1]); });
  const ys = own.map((t) => t.y).sort((a, b) => a - b);
  const xs = polys.flatMap((q) => q.map((p) => p[0])), zs = polys.flatMap((q) => q.map((p) => p[1]));
  const X0 = Math.floor(Math.min(...xs)), X1 = Math.ceil(Math.max(...xs)), Z0 = Math.floor(Math.min(...zs)), Z1 = Math.ceil(Math.max(...zs));
  const inTri = (t, x, z) => { const s = (p, q) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]); const d1 = s(t[0], t[1]), d2 = s(t[1], t[2]), d3 = s(t[2], t[0]); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  let I = 0, U = 0, area = 0;
  for (let x = X0; x < X1; x++) for (let z = Z0; z < Z1; z++) {
    const m = own.some((t) => inTri(t.t, x + 0.5, z + 0.5)), r = inPolys(x + 0.5, z + 0.5);
    if (m && r) I++; if (m || r) U++; if (r) area++;
  }
  return { area, J: U ? I / U : 1, medianY: ys.length ? ys[Math.floor(ys.length / 2)] : NaN, tris: own.length };
}
