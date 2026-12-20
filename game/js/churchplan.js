// Church plan from the building outline (BAG): the church kits (landmarkkit.js church()) used to be a box of the outline's minimum rectangle
// with a tower and a choir drawn at fixed fractions. The outline itself says where the tower is (a squarish narrower end), how wide and long
// the nave is and whether the choir is a narrower chancel with a rounded or three-sided end. Checked against photos of 25 churches
// (docs/KERKEN-VERGELIJK.md). Pure functions, no THREE; local frame as the kit has it: long axis x, tower at -x, z across.

// outline [x0, y0, x1, y1, ...] + box { x, y, len, wid, angle } (outlineBox) -> local polygon [[u, v], ...]
export function toLocal(o, box) {
  const c = Math.cos(box.angle), s = Math.sin(box.angle), P = [];
  for (let i = 0; i < o.length; i += 2) { const dx = o[i] - box.x, dy = o[i + 1] - box.y; P.push([dx * c + dy * s, -dx * s + dy * c]); }
  return P;
}
// v extent of the polygon on the line u = u0 (all crossings; the extent from the lowest to the highest)
function extentAt(P, u0) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if ((a[0] - u0) * (b[0] - u0) > 0 || a[0] === b[0]) continue;
    const t = (u0 - a[0]) / (b[0] - a[0]), v = a[1] + (b[1] - a[1]) * t;
    if (v < lo) lo = v; if (v > hi) hi = v;
  }
  return hi > lo ? [lo, hi] : null;
}
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// -> { flip, L, nave: { w }, tower: { len, wid, v } | null, choir: { len, wid, v, shape: 'flat' | 'poly' | 'apse' } | null } or null for an outline that is no church plan.
// flip: the tower is at +u, so the kit has to turn the building by half a turn.
export function planFromOutline(o, box) {
  if (!o || o.length < 8 || !box) return null;
  const P = toLocal(o, box), L = box.len, step = 0.5, n = Math.max(8, Math.floor(L / step));
  const us = [], ws = [], vs = [];
  for (let i = 0; i < n; i++) {
    const u = -L / 2 + (i + 0.5) * (L / n), e = extentAt(P, u);
    us.push(u); ws.push(e ? e[1] - e[0] : 0); vs.push(e ? (e[0] + e[1]) / 2 : 0);
  }
  const mid = ws.slice(Math.floor(n * 0.3), Math.ceil(n * 0.7)).filter((w) => w > 0);
  if (!mid.length) return null;
  // the nave: the typical width over the middle (a transept bump is a few metres of the middle, so the median holds)
  const W = median(mid);
  const appendage = (dir) => {
    // walk in from the end while the width stays under 85% of the nave
    let k = 0;
    while (k < n * 0.5) { const i = dir < 0 ? k : n - 1 - k; if (ws[i] >= 0.85 * W) break; k++; }
    if (k * (L / n) < 2.5) return null;
    const idx = Array.from({ length: k }, (_, j) => (dir < 0 ? j : n - 1 - j)).filter((i) => ws[i] > 0);
    if (!idx.length) return null;
    const len = k * (L / n), wid = median(idx.map((i) => ws[i])), v = median(idx.map((i) => vs[i]));
    return { len, wid, v, aspect: len / Math.max(wid, 0.1), end: dir < 0 ? 0 : n - 1 };
  };
  const A = appendage(-1), Bk = appendage(1);
  let tower = null, choir = null, flip = false;
  const squarish = (q) => q && q.aspect <= 1.35 && q.wid >= 3.2 && q.len >= 3.2;
  if (squarish(A) && squarish(Bk)) {
    // two squarish ends: the wider-than-long one is the choir; if equal, the larger one is the tower
    if (A.aspect <= Bk.aspect) { tower = A; choir = Bk; } else { tower = Bk; choir = A; flip = true; }
  } else if (squarish(A) && !squarish(Bk)) { tower = A; choir = Bk; }
  else if (squarish(Bk) && !squarish(A)) { tower = Bk; choir = A; flip = true; }
  else if (A && Bk) { choir = A.aspect > Bk.aspect ? A : Bk; flip = choir === A; } // two long narrow ends: the longer one is the choir, no tower appendage
  else if (A || Bk) { choir = A || Bk; flip = !!A; }
  if (choir && choir.len < 3) choir = null;
  const out = { flip, L, nave: { w: W }, tower: tower ? { len: tower.len, wid: tower.wid, v: tower.v } : null, choir: null };
  if (choir) {
    // the end of the choir: does the polygon taper (a rounded or three-sided end) or stay square? count outline points in the last third
    const endU = flip ? (choir === A ? L / 2 : -L / 2) : (choir === Bk ? L / 2 : -L / 2);
    const lastLen = Math.min(choir.len * 0.5, 4);
    const tail = P.filter((p) => Math.abs(p[0] - endU) < lastLen);
    const idxEnd = choir.end, wEnd = ws[Math.max(0, Math.min(n - 1, idxEnd + (choir === A ? 2 : -2)))] || 0;
    const taper = wEnd < choir.wid * 0.72;
    out.choir = { len: choir.len, wid: choir.wid, v: choir.v, shape: !taper ? 'flat' : tail.length >= 5 ? 'apse' : 'poly' };
  }
  // in the kit's frame the tower is at -x: with flip the coordinates are mirrored
  return out;
}

// the plan the kit actually draws, as polygons in the kit's frame (tower at -x): what the Jaccard test compares with the outline.
// p: { len, wid, tw, cw, cr, choirShape }  (the numbers church() uses)
export function planPolygons({ len: L, wid: W, tw, cw, cr, choir }) {
  const x0 = -L / 2, x1 = L / 2, polys = [];
  const rect = (a, b, hz) => [[a, -hz], [b, -hz], [b, hz], [a, hz]];
  const nx0 = x0 + tw, nx1 = x1 - cw;
  polys.push(rect(nx0, nx1, W / 2));
  if (tw) polys.push(rect(x0, nx0 + 0.01, tw / 2));
  if (cw) {
    const apse = choir === 'apse' || choir === 'poly', flatEnd = apse ? x1 - cr : x1;
    if (flatEnd > nx1) polys.push(rect(nx1 - 0.01, flatEnd, cr));
    if (apse) { const pts = [], segs = choir === 'apse' ? 10 : 3; for (let i = 0; i <= segs; i++) { const a = -Math.PI / 2 + (i / segs) * Math.PI; pts.push([flatEnd + Math.cos(a) * cr, Math.sin(a) * cr]); } polys.push(pts); }
  }
  return polys;
}
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// Jaccard index of a union of polygons against one outline polygon, on a 0.25 m grid (local frame, both polygons in the same frame)
export function jaccard(polysA, polyB, cell = 0.25) {
  const all = [...polysA.flat(), ...polyB];
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1]));
  let I = 0, U = 0;
  for (let y = y0 + cell / 2; y < y1; y += cell) for (let x = x0 + cell / 2; x < x1; x += cell) {
    const a = polysA.some((q) => inPoly(q, x, y)), b = inPoly(polyB, x, y);
    if (a && b) I++; if (a || b) U++;
  }
  return U ? I / U : 0;
}
// the outline in the kit's frame (mirrored by half a turn when the tower is at +u)
export function kitOutline(o, box, flip) { const P = toLocal(o, box); return flip ? P.map(([u, v]) => [-u, -v]) : P; }

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
// The numbers church() builds with (tower side, choir length and radius), from the params and the plan: one place for the kit and the test.
export function churchNumbers(p) {
  const L = p.len, W = p.wid, hw = W / 2, plan = p.plan;
  const towerBody = p.tower === 'saddle' || p.tower === 'spire' || p.tower === 'needle';
  const tw = towerBody ? (plan && plan.tower ? clampN(plan.tower.wid, 3.5, 10) : clampN(W * 0.62, 4.5, 8.5)) : 0;
  let cw = 0, cr = 0;
  if (p.choir !== 'flat') { if (plan && plan.choir) { cw = plan.choir.len; cr = clampN(plan.choir.wid / 2, 1.5, hw); } else { cw = Math.min(hw * 0.85, L * 0.18); cr = hw * 0.92; } }
  else if (plan && plan.choir && plan.choir.wid <= W * 0.85 && plan.choir.len >= 3) { cw = plan.choir.len; cr = clampN(plan.choir.wid / 2, 1.5, hw); }
  return { len: L, wid: W, tw, cw, cr, choir: p.choir };
}

// ---- the plan as a union of rectangles ----------------------------------------------------------------------------------------
// A church plan is mostly rectilinear (nave, transept, chancel, tower, annexes). Greedy maximal rectangles on a 0.5 m raster of the outline give
// the parts the kit builds: each a box with its own gable roof. Rectangles in the local frame of outlineBox (x along the long axis).
function largestRect(grid, nx, ny) {
  const h = new Int32Array(nx);
  let best = null;
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) h[x] = grid[y * nx + x] ? h[x] + 1 : 0;
    const st = [];
    for (let x = 0; x <= nx; x++) {
      const cur = x === nx ? 0 : h[x];
      let start = x;
      while (st.length && st[st.length - 1][1] >= cur) {
        const [sx, sh] = st.pop();
        const area = sh * (x - sx);
        if (!best || area > best.area) best = { area, x0: sx, x1: x, y0: y - sh + 1, y1: y + 1 };
        start = sx;
      }
      st.push([start, cur]);
    }
  }
  return best;
}
// -> { rects: [{ x0, x1, z0, z1, role }], coverage } roles: 'nave' (the largest), 'tower' (squarish, at an end of the plan), 'wing'
export function rectsFromOutline(o, box, { cell = 0.5, maxRects = 7, minArea = 10 } = {}) {
  if (!o || o.length < 8 || !box) return null;
  const P = toLocal(o, box), L = box.len, W = box.wid;
  const nx = Math.ceil((L + 2) / cell), ny = Math.ceil((W + 2) / cell), ox = -L / 2 - 1, oz = -W / 2 - 1;
  const grid = new Uint8Array(nx * ny);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) grid[y * nx + x] = inPoly(P, ox + (x + 0.5) * cell, oz + (y + 0.5) * cell) ? 1 : 0;
  const total = grid.reduce((s, v) => s + v, 0);
  const rects = [];
  let covered = 0, guard = 0;
  for (let k = 0; k < maxRects; k++) {
    const r = largestRect(grid, nx, ny);
    if (!r || r.area * cell * cell < minArea) break;
    for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) grid[y * nx + x] = 0;
    if (Math.min(r.x1 - r.x0, r.y1 - r.y0) * cell < 2.5) { k--; if (++guard > 40) break; continue; } // a sliver of the outline (a wall thickness, a step): no building part
    covered += r.area;
    rects.push({ x0: ox + r.x0 * cell, x1: ox + r.x1 * cell, z0: oz + r.y0 * cell, z1: oz + r.y1 * cell, role: 'wing', area: r.area * cell * cell });
  }
  if (!rects.length) return null;
  const nave = rects.reduce((a, b) => (b.area > a.area ? b : a));
  nave.role = 'nave';
  // the tower: a squarish rectangle at an end of the plan, a good deal smaller than the nave
  let tower = null;
  for (const r of rects) {
    if (r === nave) continue;
    const w = r.x1 - r.x0, d = r.z1 - r.z0, asp = Math.max(w, d) / Math.min(w, d);
    const atEnd = r.x0 < -L / 2 + 1.5 || r.x1 > L / 2 - 1.5;
    if (asp <= 1.5 && Math.min(w, d) >= 3.2 && r.area <= nave.area * 0.4 && atEnd && (!tower || r.area > tower.area)) tower = r;
  }
  if (tower) tower.role = 'tower';
  return { rects, coverage: covered / Math.max(1, total) };
}
export const rectPolygons = (rects) => rects.map((r) => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]]);

// the shape of an end of a plan rectangle: 'flat' (the outline stays as wide), 'poly' (a three-sided end) or 'apse' (rounded); dir -1 = low x, +1 = high x
export function endShape(o, box, rect, dir) {
  const P = toLocal(o, box), u = dir > 0 ? rect.x1 : rect.x0, w = rect.z1 - rect.z0;
  const e = extentAt(P, u - dir * 0.9);
  if (!e || e[1] - e[0] > w * 0.7) return 'flat';
  const near = P.filter((q) => Math.abs(q[0] - u) < Math.min(4, w * 0.8) && (dir > 0 ? q[0] >= u - 4 : q[0] <= u + 4));
  return near.length >= 5 ? 'apse' : 'poly';
}
