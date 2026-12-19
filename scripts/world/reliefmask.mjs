// Het reliëf zoals het standaard in de tegels komt (#269, docs/TERREIN-STANDAARD.md): het AHN-reliëf (relief.mjs) overal, behalve
// onder en rond de kunstwerken en langs het water. Daar zakt het zacht naar 0, de vlakke wereld waarop de hoogteprofielen (z) van
// bruggen, viaducten, tunnels, opritten en spoorbruggen zijn opgelost. Zo hoeft geen profiel over het terrein opnieuw te worden
// opgelost (het tweede profiel zt bleef bij knopen van dekken met een andere basis haperen), en ligt het water op zijn vaste peil met
// een oever die van het water weg omhoog loopt (geen badkuip, geen kier tussen water en grond).
//   - een kunstwerk: elk stuk weg of spoor met een profiel dat ergens van 0 afwijkt, en elke brug of tunnel: tot STRUCT_IN m buiten
//     de halve breedte vlak, daarna stijgt het reliëf met hooguit GRADE (5 %, de eerste RAMP m zacht ingezet, zacht afgerond waar het
//     het volle reliëf raakt): een dijk van 5 m staat zo pas 110 m van een viaduct op hoogte, en een weg die daar langs de rand van
//     het masker loopt, krijgt geen helling waar een auto op 30 m/s van loskomt (de A28 bij -23,2283 en de Europaweg sprongen bij
//     een smoothstep over 48 m); voorbij STRUCT_OUT m geldt geen grens meer;
//   - de rand naar een tegel zonder AHN-raster (een gat in de data, zoals de stadstegel 234_584): naar de rand toe zakt het reliëf met
//     hooguit GRADE naar 0, de hoogte die het veld buiten een raster geeft (anders een klif op de tegelgrens);
//   - perrons en overwegen: vlak tot FLAT_IN m, vol reliëf op FLAT_OUT m (een perron en een overweg liggen vlak, zoals in het echt);
//   - water: in het water vlak (anders stond je midden in een meer op een onzichtbare grond), vanaf de randen van de waterveelhoeken
//     vlak tot WATER_IN m, vol reliëf op WATER_OUT m; behalve onder een weg of pad op het reliëf (tot KEEP_PAD m naast de rand): een
//     dijkweg langs een kanaal zakt niet naar het water.
// Zuiver en deterministisch (alleen de tegeldata): iedere speler, ook bij Samen spelen, ziet hetzelfde reliëf.
import { decodeTerrainRaster, encodeTerrainRaster } from '../../game/js/terrainraster.js';

export const MASK = Object.freeze({ STRUCT_IN: 12, STRUCT_OUT: 252, GRADE: 0.05, RAMP: 30, SOFT: 1.5, WATER_IN: 1, WATER_OUT: 12, FLAT_IN: 8, FLAT_OUT: 40, KEEP_PAD: 3, PROFILE_MIN: 0.02 });
const BUCKET = 64;

const profiled = (z, i) => Math.abs(z[i] || 0) >= MASK.PROFILE_MIN;

// The pieces the relief keeps away from: [{ ax, ay, bx, by, hw, in, out }]
export function maskSegments({ roads = [], rails = [], water = [], perrons = [], levelCrossings = [] } = {}) {
  const out = [];
  for (const r of [...roads, ...rails]) {
    if (!r || !r.pts || r.pts.length < 2) continue;
    const deck = !!(r.bridge || r.tunnel);
    const z = r.z && r.z.length === r.pts.length ? r.z : null;
    const hw = (Number(r.width) || (r.cat === 'rail' || rails.includes(r) ? 4 : 6)) / 2;
    const any = deck || (z && z.some((v) => Math.abs(v) >= MASK.PROFILE_MIN));
    for (let i = 0; i + 1 < r.pts.length; i++) {
      if (any && (deck || profiled(z, i) || profiled(z, i + 1))) out.push({ ax: r.pts[i][0], ay: r.pts[i][1], bx: r.pts[i + 1][0], by: r.pts[i + 1][1], hw, in: MASK.STRUCT_IN, out: MASK.STRUCT_OUT, cap: true });
      // a road or track on the relief keeps it under itself, also beside the water (a dyke road along a canal does not dip to the water)
      else out.push({ ax: r.pts[i][0], ay: r.pts[i][1], bx: r.pts[i + 1][0], by: r.pts[i + 1][1], hw: hw + MASK.KEEP_PAD, in: 0, out: 0, keep: true });
    }
  }
  for (const row of perrons || []) {
    const P = row && row.p;
    if (!P) continue;
    for (let i = 0; i + 1 < P.length; i++) out.push({ ax: P[i][0], ay: P[i][1], bx: P[i + 1][0], by: P[i + 1][1], hw: Math.max(P[i][2] || 2, P[i + 1][2] || 2), in: MASK.FLAT_IN, out: MASK.FLAT_OUT });
  }
  for (const c of levelCrossings || []) if (c && Number.isFinite(c.x)) out.push({ ax: c.x, ay: c.y, bx: c.x, by: c.y, hw: 6, in: MASK.FLAT_IN, out: MASK.FLAT_OUT });
  for (const w of water) {
    const P = w && w.pts;
    if (!P || P.length < 3) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    out.push({ poly: P, box: [x0, y0, x1, y1] });
    for (let i = 0; i + 1 < P.length; i++) out.push({ ax: P[i][0], ay: P[i][1], bx: P[i + 1][0], by: P[i + 1][1], hw: 0, in: MASK.WATER_IN, out: MASK.WATER_OUT, water: true });
  }
  return out;
}

// A bucket index over the pieces, by their reach (half width + out)
export function maskIndex(segs) {
  const cells = new Map();
  for (const s of segs) {
    if (s.poly) continue; // (the water itself: a scanline per raster, wetCells)
    const r = s.hw + (s.keep ? 0 : s.out);
    const i0 = Math.floor((Math.min(s.ax, s.bx) - r) / BUCKET), i1 = Math.floor((Math.max(s.ax, s.bx) + r) / BUCKET);
    const j0 = Math.floor((Math.min(s.ay, s.by) - r) / BUCKET), j1 = Math.floor((Math.max(s.ay, s.by) + r) / BUCKET);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = i * 100003 + j;
      let l = cells.get(k);
      if (!l) cells.set(k, (l = []));
      l.push(s);
    }
  }
  return cells;
}

// Which cells of raster R lie in the water: a scanline per row over the edges of the polygons whose box meets the raster
// (even-odd, like pointInPolygon), so a sea of 50 000 vertices costs its edges in reach, not its edges per cell. A cell is tested at
// its centre, an edge cell at the tile's edge (where maskReliefRasters evaluates it: the cells either side of a tile edge test the
// same point, so a canal on the edge is water on both sides or on neither).
export function wetCells(R, polys) {
  const wet = new Uint8Array(R.w * R.h);
  const X0 = R.x0, Y0 = R.y0, X1 = R.x0 + R.w * R.cell, Y1 = R.y0 + R.h * R.cell;
  const xs = [], tmp = new Uint8Array(R.w * R.h);
  for (const p of polys) {
    if (p.box[2] < X0 || p.box[0] > X1 || p.box[3] < Y0 || p.box[1] > Y1) continue;
    const P = p.poly, E = [];
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const ya = P[j][1], yb = P[i][1];
      if (Math.max(ya, yb) < Y0 || Math.min(ya, yb) > Y1 || ya === yb) continue;
      E.push(P[j][0], ya, P[i][0], yb);
    }
    if (!E.length) {
      // the raster lies wholly inside or outside: one even-odd test of its middle
      const mx = (X0 + X1) / 2, my = (Y0 + Y1) / 2;
      let c = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > my) !== (P[j][1] > my) && mx < ((P[j][0] - P[i][0]) * (my - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
      if (c) wet.fill(1);
      continue;
    }
    tmp.fill(0);
    for (let r = 0; r < R.h; r++) {
      const y = r === 0 ? Y0 : r === R.h - 1 ? Y1 : Y0 + (r + 0.5) * R.cell;
      xs.length = 0;
      for (let e = 0; e < E.length; e += 4) {
        const ax = E[e], ay = E[e + 1], bx = E[e + 2], by = E[e + 3];
        if ((ay > y) !== (by > y)) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) {
        const xa = xs[q], xb = xs[q + 1];
        const c0 = Math.max(1, Math.ceil((xa - X0) / R.cell - 0.5)), c1 = Math.min(R.w - 2, Math.floor((xb - X0) / R.cell - 0.5));
        for (let c = c0; c <= c1; c++) tmp[r * R.w + c] ^= 1;
        if (xa <= X0 && xb >= X0) tmp[r * R.w] ^= 1;
        if (R.w > 1 && xa <= X1 && xb >= X1) tmp[r * R.w + R.w - 1] ^= 1;
      }
    }
    for (let k = 0; k < tmp.length; k++) wet[k] |= tmp[k];
  }
  return wet;
}

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// the highest relief at d m beyond the flat part: GRADE per m, the first RAMP m eased in (no kink at the foot)
export const capAt = (d) => (d <= 0 ? 0 : d < MASK.RAMP ? (MASK.GRADE * d * d) / (2 * MASK.RAMP) : MASK.GRADE * (d - MASK.RAMP / 2));
// a smooth min (no kink where the cap meets the relief)
const smin = (a, b, k = MASK.SOFT) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4; };

// The weight of the relief at (x, y): 0 on and next to a structure or the water, 1 away from them
export function maskWeight(index, x, y) {
  const l = index.get(Math.floor(x / BUCKET) * 100003 + Math.floor(y / BUCKET));
  if (!l) return 1;
  return maskAt(index, x, y).w;
}

// { w, cap } at (x, y): the weight of the relief (perrons, crossings, water edges) and the highest relief the structures allow there
export function maskAt(index, x, y) {
  const l = index.get(Math.floor(x / BUCKET) * 100003 + Math.floor(y / BUCKET));
  if (!l) return { w: 1, cap: Infinity };
  let w = 1, ww = 1, keep = false, cap = Infinity;
  for (const s of l) {
    const dx = s.bx - s.ax, dy = s.by - s.ay, l2 = dx * dx + dy * dy;
    const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / l2)) : 0;
    const d = Math.hypot(x - s.ax - dx * t, y - s.ay - dy * t) - s.hw;
    if (s.keep) { if (d <= 0) keep = true; continue; }
    if (d >= s.out) continue;
    if (s.cap) { const c = capAt(d - s.in); if (c < cap) cap = c; continue; }
    const v = smooth((d - s.in) / (s.out - s.in));
    if (s.water) { if (v < ww) ww = v; } else if (v < w) w = v;
  }
  return { w: keep ? w : Math.min(w, ww), cap };
}

// Relief rasters (tile key -> encoded raster) with the mask applied: the same cells, a new Map. `stats` counts the cells that were lowered.
// The highest relief at (x, y) in the raster with key 'i_j' (RD km of its corner, gdt.js: i grows east, j north = world y down) towards
// the tiles round it that have no raster in `all` (a Set of keys): 0 on such an edge, rising with GRADE away from it
function edgeCap(key, R, all, x, y) {
  const [i, j] = key.split('_').map(Number);
  if (!Number.isFinite(i) || !Number.isFinite(j)) return 1;
  const size = R.w * R.cell, x0 = R.x0, y0 = R.y0;
  const dW = x - x0, dE = x0 + size - x, dN = y - y0, dS = y0 + size - y;
  const missing = (di, dj) => !all.has(`${i + di}_${j + dj}`);
  let d = Infinity;
  if (missing(-1, 0)) d = Math.min(d, dW);
  if (missing(1, 0)) d = Math.min(d, dE);
  if (missing(0, 1)) d = Math.min(d, dN);
  if (missing(0, -1)) d = Math.min(d, dS);
  if (missing(-1, 1)) d = Math.min(d, Math.hypot(dW, dN));
  if (missing(1, 1)) d = Math.min(d, Math.hypot(dE, dN));
  if (missing(-1, -1)) d = Math.min(d, Math.hypot(dW, dS));
  if (missing(1, -1)) d = Math.min(d, Math.hypot(dE, dS));
  return capAt(d);
}

// `all`: the keys of every raster of the world (the neighbours a raster can lean on); without it no edge is faded
export function maskReliefRasters(rasters, segs, stats = null, all = null) {
  const index = maskIndex(segs);
  const polys = segs.filter((s) => s.poly);
  const out = new Map();
  let lowered = 0, cells = 0;
  for (const [k, raw] of rasters) {
    const R = decodeTerrainRaster(raw);
    const values = new Array(R.w * R.h);
    const wet = polys.length ? wetCells(R, polys) : null;
    for (let j = 0; j < R.h; j++) for (let i = 0; i < R.w; i++) {
      const v = R.z[j * R.w + i];
      cells++;
      if (!Number.isFinite(v) || v === 0) { values[j * R.w + i] = v; continue; }
      if (wet && wet[j * R.w + i]) { values[j * R.w + i] = 0; lowered++; continue; }
      // (an edge cell takes the weight at the tile's edge: the field samples each raster on its own, clamped at its edge cells, so the
      // two rasters either side of a tile edge meet there at the same weight and the mask leaves no step on the edge)
      const cx = i === 0 ? R.x0 : i === R.w - 1 ? R.x0 + R.w * R.cell : R.x0 + (i + 0.5) * R.cell;
      const cy = j === 0 ? R.y0 : j === R.h - 1 ? R.y0 + R.h * R.cell : R.y0 + (j + 0.5) * R.cell;
      const m = maskAt(index, cx, cy);
      const cap = Math.min(m.cap, all ? edgeCap(k, R, all, cx, cy) : Infinity);
      let z = v * m.w;
      if (cap < z + MASK.SOFT) z = Math.max(0, smin(z, cap));
      if (z < v) lowered++;
      values[j * R.w + i] = z;
    }
    out.set(k, encodeTerrainRaster({ x0: R.x0, y0: R.y0, cell: R.cell, w: R.w, h: R.h, values }));
  }
  if (stats) { stats.cells = (stats.cells || 0) + cells; stats.lowered = (stats.lowered || 0) + lowered; }
  return out;
}
