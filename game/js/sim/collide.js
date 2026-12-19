// Sim-kern (#1460, v077-b): botsingsqueries op platte typed arrays. De kern van resolveBuildingCollisions (collision.js): een cirkel uit
// gebouwvoetafdrukken duwen, 5 doorgangen, ook als het midden al binnen ligt. Zonder de bijzondere gevallen (passages, museumkamers,
// open binnenplaatsen, levende interieurs, platteland-vaste dingen): die blijven in collision.js; de kern is voor het gewone
// straatgebouw en voor de bulk (honderden voetgangers en dieren per frame) zonder object per gebouw.
//
// PolyStore (alleen lezen na build()):
//   polyStart  Int32Array(np+1)   polyStart[p]..polyStart[p+1] = punten van polygoon p (gesloten ring: laatste punt = eerste, zoals b.pts)
//   px, py     Float64Array(npts) hoekpunten
//   bbox       Float64Array(4*np) minx, miny, maxx, maxy
//   cellStart  Int32Array(ncell+1), cellItems Int32Array: raster over de bbox's (een polygoon staat in elke cel die zijn bbox raakt)
export class PolyStore {
  constructor(cell = 32) { this.cell = cell; this.np = 0; this.polyStart = new Int32Array(1); this.px = new Float64Array(0); this.py = new Float64Array(0); this.bbox = new Float64Array(0); this.stamp = new Int32Array(0); this.q = 0; this.nx = 0; this.ny = 0; this.ox = 0; this.oy = 0; this.cellStart = new Int32Array(1); this.cellItems = new Int32Array(0); }
  /** @param {Array<Array<[number, number]>>} rings gesloten ringen (eerste punt = laatste) */
  build(rings) {
    const np = rings.length;
    let total = 0;
    for (const r of rings) total += r.length;
    this.np = np; this.polyStart = new Int32Array(np + 1);
    this.px = new Float64Array(total); this.py = new Float64Array(total); this.bbox = new Float64Array(4 * np); this.stamp = new Int32Array(np); this.q = 0;
    let k = 0, gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
    for (let p = 0; p < np; p++) {
      this.polyStart[p] = k;
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [x, y] of rings[p]) {
        this.px[k] = x; this.py[k] = y; k++;
        if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y;
      }
      this.bbox[4 * p] = a; this.bbox[4 * p + 1] = b; this.bbox[4 * p + 2] = c; this.bbox[4 * p + 3] = d;
      if (a < gx0) gx0 = a; if (b < gy0) gy0 = b; if (c > gx1) gx1 = c; if (d > gy1) gy1 = d;
    }
    this.polyStart[np] = k;
    if (!np) { this.nx = this.ny = 0; this.cellStart = new Int32Array(1); this.cellItems = new Int32Array(0); return this; }
    this.ox = gx0; this.oy = gy0;
    this.nx = Math.max(1, Math.floor((gx1 - gx0) / this.cell) + 1); this.ny = Math.max(1, Math.floor((gy1 - gy0) / this.cell) + 1);
    const cs = this.cellStart = new Int32Array(this.nx * this.ny + 1);
    const range = (p, f) => {
      const cx0 = Math.floor((this.bbox[4 * p] - this.ox) / this.cell), cy0 = Math.floor((this.bbox[4 * p + 1] - this.oy) / this.cell);
      const cx1 = Math.floor((this.bbox[4 * p + 2] - this.ox) / this.cell), cy1 = Math.floor((this.bbox[4 * p + 3] - this.oy) / this.cell);
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) f(cy * this.nx + cx);
    };
    for (let p = 0; p < np; p++) range(p, (c) => { cs[c + 1]++; });
    for (let c = 0; c < this.nx * this.ny; c++) cs[c + 1] += cs[c];
    this.cellItems = new Int32Array(cs[cs.length - 1]);
    const cur = cs.slice(0, this.nx * this.ny);
    for (let p = 0; p < np; p++) range(p, (c) => { this.cellItems[cur[c]++] = p; });
    return this;
  }
  /** Polygonen waarvan de bbox het vierkant (x +- r, y +- r) raakt, ontdubbeld, in `out`. @returns {number} aantal */
  near(out, x, y, r) {
    if (!this.np) return 0;
    const c = this.cell, cap = out.length;
    let cx0 = Math.floor((x - r - this.ox) / c), cx1 = Math.floor((x + r - this.ox) / c);
    let cy0 = Math.floor((y - r - this.oy) / c), cy1 = Math.floor((y + r - this.oy) / c);
    if (cx1 < 0 || cy1 < 0 || cx0 >= this.nx || cy0 >= this.ny) return 0;
    if (cx0 < 0) cx0 = 0; if (cy0 < 0) cy0 = 0; if (cx1 >= this.nx) cx1 = this.nx - 1; if (cy1 >= this.ny) cy1 = this.ny - 1;
    const q = ++this.q, st = this.stamp, cs = this.cellStart, it = this.cellItems;
    let k = 0;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const cell = cy * this.nx + cx;
      for (let j = cs[cell]; j < cs[cell + 1]; j++) {
        const p = it[j];
        if (st[p] === q) continue;
        st[p] = q;
        if (k >= cap) return k;
        out[k++] = p;
      }
    }
    return k;
  }
  /** Punt in polygoon p (even-odd, zoals util.pointInPolygon). */
  contains(p, x, y) {
    const a = this.polyStart[p], b = this.polyStart[p + 1];
    let inside = false;
    for (let i = a, j = b - 1; i < b; j = i++) {
      const xi = this.px[i], yi = this.py[i], xj = this.px[j], yj = this.py[j];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
}

const _res = { x: 0, y: 0 };
/**
 * Duwt een cirkel (x, y, radius) uit de polygonen in `cand[0..nc-1]` (indexen uit store.near). Zelfde regels als
 * resolveBuildingCollisions: tot 5 rondes, bij een midden binnen het gebouw wijst de duw naar buiten via het dichtstbijzijnde randpunt.
 * @returns {{x:number,y:number}} gedeeld resultaatobject (kopieer het direct)
 */
export function pushOutOfPolys(store, cand, nc, x, y, radius) {
  const px = store.px, py = store.py, ps = store.polyStart, bb = store.bbox;
  for (let iter = 0; iter < 5; iter++) {
    for (let ci = 0; ci < nc; ci++) {
      const p = cand[ci];
      if (x < bb[4 * p] - radius || x > bb[4 * p + 2] + radius || y < bb[4 * p + 1] - radius || y > bb[4 * p + 3] + radius) continue;
      const a = ps[p], b = ps[p + 1];
      let bestD2 = Infinity, bx = 0, by = 0, bi = a;
      for (let i = a; i < b - 1; i++) {
        const ax = px[i], ay = py[i], abx = px[i + 1] - ax, aby = py[i + 1] - ay;
        const l2 = abx * abx + aby * aby;
        let t = l2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / l2 : 0;
        t = t <= 0 ? 0 : t >= 1 ? 1 : t;
        const cx = ax + abx * t, cy = ay + aby * t;
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 < bestD2) { bestD2 = d2; bx = cx; by = cy; bi = i; }
      }
      const d = Math.sqrt(bestD2);
      const inside = store.contains(p, x, y);
      if (!inside && d >= radius) continue;
      let ox, oy;
      if (d > 1e-6) {
        ox = (x - bx) / d; oy = (y - by) / d;
        if (inside) { ox = -ox; oy = -oy; }
      } else {
        const ex = px[bi + 1] - px[bi], ey = py[bi + 1] - py[bi];
        const el = Math.hypot(ex, ey) || 1;
        ox = -ey / el; oy = ex / el;
        if (store.contains(p, bx + ox * radius, by + oy * radius)) { ox = -ox; oy = -oy; }
      }
      x = bx + ox * radius; y = by + oy * radius;
    }
  }
  _res.x = x; _res.y = y;
  return _res;
}

/**
 * Bulk: duwt n cirkels (xs, ys in/uit, radius per stuk) uit de gebouwen. Vlag `moved[i]` = 1 als de positie veranderde.
 * @param {Int32Array} scratch werkruimte voor de kandidaten (bv. 256)
 */
export function resolveCircles(store, xs, ys, radii, n, moved, scratch) {
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const r = radii[i];
    const nc = store.near(scratch, xs[i], ys[i], r + 2);
    if (!nc) { if (moved) moved[i] = 0; continue; }
    const o = pushOutOfPolys(store, scratch, nc, xs[i], ys[i], r);
    const ch = o.x !== xs[i] || o.y !== ys[i];
    if (ch) { xs[i] = o.x; ys[i] = o.y; hits++; }
    if (moved) moved[i] = ch ? 1 : 0;
  }
  return hits;
}

/** Snijdt het lijnstuk (ax,ay)-(bx,by) een polygoonrand? Voor zichtlijnen en routecontroles. */
export function segmentHitsPolys(store, cand, nc, ax, ay, bx, by) {
  for (let ci = 0; ci < nc; ci++) {
    const p = cand[ci], a = store.polyStart[p], b = store.polyStart[p + 1];
    if (store.contains(p, ax, ay) || store.contains(p, bx, by)) return true;
    for (let i = a; i < b - 1; i++) {
      if (segInter(ax, ay, bx, by, store.px[i], store.py[i], store.px[i + 1], store.py[i + 1])) return true;
    }
  }
  return false;
}
function segInter(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-12) return false;
  const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

// --- losse ring (zonder PolyStore): voor de bestaande gebouwobjecten van collision.js, die hun eigen pts-lijst houden ---------------------
/** Plat de gesloten ring pts ([[x, y], ...]) tot twee Float64Arrays; `src`/`n` laten de beller controleren of hij nog klopt. */
export function flatRing(pts) {
  const n = pts.length, px = new Float64Array(n), py = new Float64Array(n);
  for (let i = 0; i < n; i++) { px[i] = pts[i][0]; py[i] = pts[i][1]; }
  return { src: pts, n, px, py };
}
/**
 * Dichtstbijzijnde punt van de ring bij (x, y): dezelfde keuze als de lus in resolveBuildingCollisions (eerste kleinste d2, rand i..i+1).
 * Schrijft out.d2, out.x, out.y, out.i. Geen allocatie.
 */
export function ringNearest(R, x, y, out) {
  const px = R.px, py = R.py, n = R.n;
  let bestD2 = Infinity, bx = 0, by = 0, bi = 0;
  for (let i = 0; i < n - 1; i++) {
    const ax = px[i], ay = py[i], abx = px[i + 1] - ax, aby = py[i + 1] - ay;
    const l2 = abx * abx + aby * aby;
    let t = l2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / l2 : 0;
    t = t <= 0 ? 0 : t >= 1 ? 1 : t;
    const cx = ax + abx * t, cy = ay + aby * t;
    const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; bx = cx; by = cy; bi = i; }
  }
  out.d2 = bestD2; out.x = bx; out.y = by; out.i = bi;
  return out;
}
/** Even-odd, gelijk aan polygon.js pointInPolygon. */
export function ringContains(R, x, y) {
  const px = R.px, py = R.py, n = R.n;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = px[i], yi = py[i], xj = px[j], yj = py[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
