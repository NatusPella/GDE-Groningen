// Stations-hero: een omtrek in het lokale vlak van het model (x langs de lange as, z dwars, midden = midden van de omhullende rechthoek)
// opdelen in een paar rechthoeken (L/T/U-vleugels), zodat een stationsgebouw op zijn ECHTE omtrek komt in plaats van een rechthoek.
// Rasterwerk op CELL m; gulzig de grootste rechthoek uit wat nog niet gedekt is. Pure functies.
export const CELL = 0.25;
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };

// world ring [[x, y]] -> local ring for a box { x, y, angle } (angle as in the footprint table, flip included)
export function toLocal(ring, b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return ring.map(([x, y]) => { const dx = x - b.x, dy = y - b.y; return [c * dx + s * dy, -s * dx + c * dy]; });
}

// the largest rectangle of ones in a grid (histogram method): { area, i0, i1, j0, j1 } in cells or null
function largestRect(grid, nx, nz) {
  const h = new Int32Array(nx);
  let best = null;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) h[i] = grid[j * nx + i] ? h[i] + 1 : 0;
    const st = [];
    for (let i = 0; i <= nx; i++) {
      const cur = i === nx ? 0 : h[i];
      let start = i;
      while (st.length && st[st.length - 1][1] >= cur) {
        const [si, sh] = st.pop();
        const area = sh * (i - si);
        if (!best || area > best.area) best = { area, i0: si, i1: i, j0: j - sh + 1, j1: j + 1 };
        start = si;
      }
      st.push([start, cur]);
    }
  }
  return best;
}

export function decompose(poly, { minArea = 2, maxRects = 6, cover = 0.985 } = {}) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL);
  const g = new Uint8Array(nx * nz);
  let total = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (inPoly(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL, poly)) { g[j * nx + i] = 1; total++; }
  const rem = g.slice();
  const rects = [];
  let left = total;
  while (rects.length < maxRects && left > total * (1 - cover)) {
    const best = largestRect(rem, nx, nz);
    if (!best || best.area * CELL * CELL < minArea) break;
    for (let j = best.j0; j < best.j1; j++) for (let i = best.i0; i < best.i1; i++) { rem[j * nx + i] = 0; }
    left -= best.area;
    rects.push([x0 + best.i0 * CELL, x0 + best.i1 * CELL, z0 + best.j0 * CELL, z0 + best.j1 * CELL]);
  }
  rects.sort((a, b) => (b[1] - b[0]) * (b[3] - b[2]) - (a[1] - a[0]) * (a[3] - a[2]));
  const out = rects.map((r) => [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2, r[1] - r[0], r[3] - r[2], 0]);
  // what is left (a wing at another angle): the cells outside the rectangles, one extra rotated rectangle along their principal axis
  const rest = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (g[j * nx + i] && !rects.some((r) => x0 + (i + 0.5) * CELL >= r[0] && x0 + (i + 0.5) * CELL <= r[1] && z0 + (j + 0.5) * CELL >= r[2] && z0 + (j + 0.5) * CELL <= r[3])) rest.push([x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL]);
  if (rest.length * CELL * CELL > 0.06 * total * CELL * CELL && rest.length * CELL * CELL >= minArea) {
    // the candidate angles: the directions of the long polygon edges that are not along the box axes
    const cands = new Set();
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
      if (Math.hypot(bx - ax, bz - az) < 3) continue;
      let y = Math.atan2(bz - az, bx - ax); y = ((y % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (y > 0.12 && y < Math.PI / 2 - 0.12) cands.add(+y.toFixed(2));
    }
    let bestR = null;
    for (const yaw of cands) {
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const rp = poly.map(([x, z]) => [x * c + z * sn, -x * sn + z * c]);
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [u, v] of rp) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const mx = Math.ceil((u1 - u0) / CELL), mz = Math.ceil((v1 - v0) / CELL);
      const gg = new Uint8Array(mx * mz);
      for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) {
        const u = u0 + (i + 0.5) * CELL, v = v0 + (j + 0.5) * CELL;
        // only cells of the polygon that no axis rectangle covers
        const x = u * c - v * sn, z = u * sn + v * c;
        if (inPoly(x, z, poly) && !rects.some((r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3])) gg[j * mx + i] = 1;
      }
      const best = largestRect(gg, mx, mz);
      if (best && best.area * CELL * CELL >= minArea && (!bestR || best.area > bestR.best.area)) bestR = { best, yaw, u0, v0 };
    }
    if (bestR) {
      const { best, yaw, u0, v0 } = bestR, c = Math.cos(yaw), sn = Math.sin(yaw);
      const mu = u0 + ((best.i0 + best.i1) / 2) * CELL, mv = v0 + ((best.j0 + best.j1) / 2) * CELL;
      out.push([mu * c - mv * sn, mu * sn + mv * c, (best.i1 - best.i0) * CELL, (best.j1 - best.j0) * CELL, yaw]);
    }
  }
  return out.filter((r) => Math.min(r[2], r[3]) >= (r[4] ? 0.7 : 1.5)).map((r) => r.map((v) => +v.toFixed(2)));
}

const inRect = (x, z, [cx, cz, l, w, yaw]) => { const c = Math.cos(yaw), s = Math.sin(yaw), u = (x - cx) * c + (z - cz) * s, v = -(x - cx) * s + (z - cz) * c; return Math.abs(u) <= l / 2 && Math.abs(v) <= w / 2; };

// Jaccard of the union of the rectangles against the polygon (raster on CELL)
export function jaccard(rects, poly) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (const r of rects) { const m = Math.hypot(r[2], r[3]) / 2; x0 = Math.min(x0, r[0] - m); x1 = Math.max(x1, r[0] + m); z0 = Math.min(z0, r[1] - m); z1 = Math.max(z1, r[1] + m); }
  let I = 0, U = 0;
  for (let z = z0 + CELL / 2; z < z1; z += CELL) for (let x = x0 + CELL / 2; x < x1; x += CELL) {
    const a = inPoly(x, z, poly), b = rects.some((r) => inRect(x, z, r));
    if (a && b) I++; if (a || b) U++;
  }
  return U ? I / U : 0;
}
