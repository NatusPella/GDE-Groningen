// Erfgoed-hero's: de voetafdruk- en muurcontrole van een model tegenover de echte omtrek (gedeeld door de test en het document).
//   footprintMetrics(B, row, fp, e) -> { jac (Jaccard), pOnly, mOnly (m2), cover (omtrekdekking) }
const CELL = 0.2;
// 2. voetafdruk van het model: de grondvlakken van alle massieven (vloeren, plinten, torens, kolommen): driehoeken die helemaal op het maaiveld liggen
function groundRaster(B, nx, nz, x0, z0) {
  const g = new Uint8Array(nx * nz);
  for (const G of B.groups) {
    const p = G.p;
    for (let t = 0; t < p.length; t += 9) {
      if (p[t + 1] > 0.03 || p[t + 4] > 0.03 || p[t + 7] > 0.03) continue;
      const ax = p[t], az = p[t + 2], bx = p[t + 3], bz = p[t + 5], cx = p[t + 6], cz = p[t + 8];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / CELL)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / CELL)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) - z0) / CELL));
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) * CELL, pz = z0 + (j + 0.5) * CELL;
        const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d, l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d;
        if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) g[j * nx + i] = 1;
      }
    }
  }
  return g;
}
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// de muren: de verticale driehoeken die het maaiveld-niveau (1,5 m) raken, als lijnstukken in het grondvlak, geraster
function wallRaster(B, nx, nz, x0, z0) {
  const g = new Uint8Array(nx * nz);
  for (const G of B.groups) {
    const p = G.p;
    for (let t = 0; t < p.length; t += 9) {
      const ys = [p[t + 1], p[t + 4], p[t + 7]];
      if (Math.min(...ys) > 1.5 || Math.max(...ys) < 1.5) continue;
      const u = [p[t + 3] - p[t], p[t + 4] - p[t + 1], p[t + 5] - p[t + 2]], v = [p[t + 6] - p[t], p[t + 7] - p[t + 1], p[t + 8] - p[t + 2]];
      const ny = u[2] * v[0] - u[0] * v[2], l = Math.hypot(u[1] * v[2] - u[2] * v[1], ny, u[0] * v[1] - u[1] * v[0]);
      if (l < 1e-9 || Math.abs(ny) / l > 0.35) continue;
      let best = null;
      const P = [[p[t], p[t + 2]], [p[t + 3], p[t + 5]], [p[t + 6], p[t + 8]]];
      for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) { const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (!best || d > best.d) best = { d, a, b }; }
      const steps = Math.max(1, Math.ceil(best.d / (CELL * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const x = P[best.a][0] + ((P[best.b][0] - P[best.a][0]) * s) / steps, z = P[best.a][1] + ((P[best.b][1] - P[best.a][1]) * s) / steps;
        const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
        if (i >= 0 && j >= 0 && i < nx && j < nz) g[j * nx + i] = 1;
      }
    }
  }
  return g;
}


// de voetafdruk (grondvlakken) tegenover de omtrek (Jaccard) en de omtrekdekking van de muren (punten op de omtrek met een muur binnen 1,25 m)
export function footprintMetrics(B, row, fp, e) {
  const al = e.allow || 0, pad = 2 + al, x0 = -fp.len / 2 - pad, z0 = -fp.wid / 2 - pad, nx = Math.ceil((fp.len + 2 * pad) / CELL), nz = Math.ceil((fp.wid + 2 * pad) / CELL);
  const gr = groundRaster(B, nx, nz, x0, z0);
  for (const [ox0, ox1, oz0, oz1] of e.open || []) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL; if (x >= ox0 && x <= ox1 && z >= oz0 && z <= oz1) gr[j * nx + i] = 1; } // een doorgang telt als bebouwd (de opening zit in de omtrek)
  let inter = 0, uni = 0, pOnly = 0, mOnly = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const inP = inPoly(row.poly, x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL) ? 1 : 0, inM = gr[j * nx + i];
    if (inP && inM) inter++; else if (inP) { pOnly++;  } else if (inM) { mOnly++; }
    if (inP || inM) uni++;
  }
  const jac = uni ? inter / uni : 0;
  const wr = wallRaster(B, nx, nz, x0, z0);
  // omtrekdekking: punten op de echte omtrek (elke 0,5 m) met een muur binnen 1,25 m
  const near = (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); const r = 6; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx && jj < nz && wr[jj * nx + ii]) return true; } return false; };
  let tot = 0, hit = 0;
  for (let k = 0; k < row.poly.length; k++) {
    const a = row.poly[k], c = row.poly[(k + 1) % row.poly.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), st = Math.max(1, Math.ceil(L / 0.5));
    for (let s = 0; s < st; s++) { tot++; const px = a[0] + ((c[0] - a[0]) * (s + 0.5)) / st, pz = a[1] + ((c[1] - a[1]) * (s + 0.5)) / st; if ((e.open || []).some(([ox0, ox1, oz0, oz1]) => px >= ox0 - 0.4 && px <= ox1 + 0.4 && pz >= oz0 - 0.4 && pz <= oz1 + 0.4) || near(px, pz)) hit++; }
  }
  const cover = hit / tot;

  return { jac, pOnly: pOnly * CELL * CELL, mOnly: mOnly * CELL * CELL, cover };
}
