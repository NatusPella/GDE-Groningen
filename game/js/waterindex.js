// Spatial index over every water-polygon edge: fast any-polygon point tests
// (row-bucketed ray cast with per-polygon parity), nearest shore edge and
// ray distance queries. Shared by the terrain hole cutter, the water surface
// builder and the quay walls.

import { GRID_X0, GRID_Y0, TILE_M } from './gdt.js';
import { SpatialGrid, gridItems } from './spatialgrid.js';

const ROW = 8;
const CELL = 16;

// A province polygon is cut at the 1 km tile border: the edge on the border
// is where the water carries on into the next tile, not a shore.
const onGrid = (v, g) => { const m = (((v - g) % TILE_M) + TILE_M) % TILE_M; return Math.min(m, TILE_M - m) < 0.02; };
export function onTileCut(ax, ay, bx, by) {
  if (Math.abs(ax - bx) < 0.02 && onGrid(ax, GRID_X0)) return true;
  return Math.abs(ay - by) < 0.02 && onGrid(ay, GRID_Y0);
}

// An edge longer than this is cut into pieces: whether an edge is shore is judged at its
// middle, so a long edge (a 175 m patch rectangle, #236) that runs across other water for
// part of its length would count as shore along all of it, a wall across a lock chamber.
const MAX_EDGE = 20;
const SEAM_MAX = 4, SEAM_STEP = 0.4;
export function createWaterIndex(polys) {
  let n = 0;
  for (const p of polys) for (let i = 0; i < p.pts.length; i++) {
    const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length];
    n += Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / MAX_EDGE));
  }
  const ax = new Float64Array(n), ay = new Float64Array(n), bx = new Float64Array(n), by = new Float64Array(n);
  const poly = new Int32Array(n);
  const shore = new Uint8Array(n);
  let e = 0;
  polys.forEach((p, pi) => {
    const pts = p.pts;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / MAX_EDGE));
      for (let j = 0; j < k; j++) {
        ax[e] = a[0] + (b[0] - a[0]) * j / k; ay[e] = a[1] + (b[1] - a[1]) * j / k;
        bx[e] = a[0] + (b[0] - a[0]) * (j + 1) / k; by[e] = a[1] + (b[1] - a[1]) * (j + 1) / k;
        poly[e] = pi; e++;
      }
    }
  });

  const rows = new Map();
  const cells = new Map();
  const ckey = (cx, cy) => cx * 100003 + cy;
  for (let i = 0; i < n; i++) {
    const y0 = Math.floor(Math.min(ay[i], by[i]) / ROW), y1 = Math.floor(Math.max(ay[i], by[i]) / ROW);
    for (let r = y0; r <= y1; r++) {
      let arr = rows.get(r);
      if (!arr) rows.set(r, arr = []);
      arr.push(i);
    }
    const cx0 = Math.floor(Math.min(ax[i], bx[i]) / CELL), cx1 = Math.floor(Math.max(ax[i], bx[i]) / CELL);
    const cy0 = Math.floor(Math.min(ay[i], by[i]) / CELL), cy1 = Math.floor(Math.max(ay[i], by[i]) / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const k = ckey(cx, cy);
        let arr = cells.get(k);
        if (!arr) cells.set(k, arr = []);
        arr.push(i);
      }
    }
  }

  const parity = new Uint8Array(polys.length);
  const touched = [];
  function inWater(x, y) {
    const arr = rows.get(Math.floor(y / ROW));
    if (!arr) return false;
    for (let k = 0; k < arr.length; k++) {
      const i = arr[k];
      const y0 = ay[i], y1 = by[i];
      if ((y0 > y) === (y1 > y)) continue;
      const xi = ax[i] + (bx[i] - ax[i]) * (y - y0) / (y1 - y0);
      if (xi > x) {
        const p = poly[i];
        if (!parity[p]) touched.push(p);
        parity[p] ^= 1;
      }
    }
    let hit = false;
    for (let k = 0; k < touched.length; k++) { if (parity[touched[k]]) hit = true; parity[touched[k]] = 0; }
    touched.length = 0;
    return hit;
  }

  let stamp = 1;
  const seen = new Uint32Array(n);
  function edgesIn(x0, y0, x1, y1, cb) {
    stamp++;
    const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL);
    const cy0 = Math.floor(y0 / CELL), cy1 = Math.floor(y1 / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const arr = cells.get(ckey(cx, cy));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const i = arr[k];
          if (seen[i] === stamp) continue;
          seen[i] = stamp;
          cb(i);
        }
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const dx = bx[i] - ax[i], dy = by[i] - ay[i];
    const len = Math.hypot(dx, dy);
    if (len < 1e-3 || onTileCut(ax[i], ay[i], bx[i], by[i])) continue;
    const mx = (ax[i] + bx[i]) / 2, my = (ay[i] + by[i]) / 2;
    const nx = -dy / len * 0.6, ny = dx / len * 0.6;
    shore[i] = inWater(mx + nx, my + ny) !== inWater(mx - nx, my - ny) ? 1 : 0;
  }

  // a patch edge with water past a strip of land of SEAM_MAX m or less is welded: no shore, nor the edge facing it
  const weld = new Float32Array(n), wnx = new Float32Array(n), wny = new Float32Array(n);
  let welds = 0;
  for (let i = 0; i < n; i++) {
    if (!shore[i] || !polys[poly[i]].seam) continue;
    const dx = bx[i] - ax[i], dy = by[i] - ay[i], len = Math.hypot(dx, dy);
    const mx = (ax[i] + bx[i]) / 2, my = (ay[i] + by[i]) / 2;
    let nx = -dy / len, ny = dx / len;
    if (inWater(mx + nx * 0.6, my + ny * 0.6)) { nx = -nx; ny = -ny; }          // out of the patch, towards the land
    for (let d = SEAM_STEP; d <= SEAM_MAX; d += SEAM_STEP) {
      if (!inWater(mx + nx * d, my + ny * d)) continue;
      weld[i] = d; wnx[i] = nx; wny[i] = ny; shore[i] = 0; welds++;
      // the edge on the far side of the strip, about parallel to this one, runs next to the point where the water starts
      const hx = mx + nx * d, hy = my + ny * d;
      edgesIn(hx - 0.8, hy - 0.8, hx + 0.8, hy + 0.8, (j) => {
        if (!shore[j] || polys[poly[j]].seam) return;
        const ex = bx[j] - ax[j], ey = by[j] - ay[j], l2 = ex * ex + ey * ey || 1e-9;
        if (Math.abs(ex * dx + ey * dy) / Math.sqrt(l2) / len < 0.7) return;
        const t = Math.max(0, Math.min(1, ((hx - ax[j]) * ex + (hy - ay[j]) * ey) / l2));
        if (Math.hypot(ax[j] + ex * t - hx, ay[j] + ey * t - hy) < 0.8) shore[j] = 0;
      });
      break;
    }
  }

  const out = { d: 0, i: -1, tx: 1, ty: 0 };
  function nearestShore(x, y, maxR) {
    let best = maxR * maxR, bi = -1;
    edgesIn(x - maxR, y - maxR, x + maxR, y + maxR, (i) => {
      if (!shore[i]) return;
      const ex = bx[i] - ax[i], ey = by[i] - ay[i];
      const l2 = ex * ex + ey * ey;
      let t = l2 > 1e-9 ? ((x - ax[i]) * ex + (y - ay[i]) * ey) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax[i] + ex * t - x, qy = ay[i] + ey * t - y;
      const d2 = qx * qx + qy * qy;
      if (d2 < best) { best = d2; bi = i; }
    });
    out.i = bi;
    out.d = Math.sqrt(best);
    if (bi >= 0) {
      const ex = bx[bi] - ax[bi], ey = by[bi] - ay[bi];
      const l = Math.hypot(ex, ey) || 1;
      out.tx = ex / l; out.ty = ey / l;
    }
    return out;
  }

  function rayDist(x, y, dx, dy, maxD) {
    let best = maxD;
    edgesIn(Math.min(x, x + dx * maxD), Math.min(y, y + dy * maxD), Math.max(x, x + dx * maxD), Math.max(y, y + dy * maxD), (i) => {
      const ex = bx[i] - ax[i], ey = by[i] - ay[i];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) return;
      const wx = ax[i] - x, wy = ay[i] - y;
      const t = (wx * ey - wy * ex) / den;
      const u = (wx * dy - wy * dx) / den;
      if (t > 0.05 && t < best && u >= 0 && u <= 1) best = t;
    });
    return best;
  }

  function segHitsAny(x0, y0, x1, y1, list) {
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (segSeg(x0, y0, x1, y1, ax[i], ay[i], bx[i], by[i])) return true;
    }
    return false;
  }

  return { ax, ay, bx, by, poly, shore, count: n, inWater, edgesIn, nearestShore, rayDist, segHitsAny, weld, wnx, wny, welds };
}

function segSeg(p0x, p0y, p1x, p1y, q0x, q0y, q1x, q1y) {
  const d1x = p1x - p0x, d1y = p1y - p0y, d2x = q1x - q0x, d2y = q1y - q0y;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-12) return false;
  const wx = q0x - p0x, wy = q0y - p0y;
  const t = (wx * d2y - wy * d2x) / den;
  const u = (wx * d1y - wy * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

// The city's polygons are the map's own array (indexed once); a streamed
// province tile's water (TileWorld, waterNear) lives outside it. A polygon of
// the tiles gets an index over itself and its neighbours (cached on it, for
// its shore and surface); a point query uses the index of the tile it is in.
function staticWater(map) {
  // (#314 C2b) het statische (gepinde) water uit het waterraster; de rijen van een
  // gestroomde tegel en de vaarnet-patches dragen `tile` en horen er niet bij.
  // (#754) De cache hangt aan map._staticWaterVer, niet aan geoVer: een gestroomde
  // tegelwaterrij valt er juist buiten, dus zo'n tegel hoeft de set en de dure index
  // erover niet te herdraaien. tileworld.js verhoogt de teller alleen als er vast
  // water in of uit het raster gaat (waterindex.js zelf nooit).
  const ver = map._staticWaterVer || 0;
  if (map._staticWater && map._staticWaterSeen === ver) return map._staticWater;
  map._staticWaterSeen = ver;
  // een platte testkaart zonder rasters valt terug op zijn eigen rijen; de spellogica heeft
  // altijd een waterraster (#314 C2).
  const rows = map.waterGrid ? gridItems(map.waterGrid) : map['water'] || [];
  return (map._staticWater = new Set(rows.filter((w) => !w.tile)));
}
// Een index is bruikbaar als hij zijn vragen kan beantwoorden. Een kaart zonder waterraster, een mislukte opbouw of een
// kaartkopie zonder functies (een werker) mag nooit 'idx.inWater is not a function' per beeld geven: dan bouwen we opnieuw.
const heelIndex = (ix) => !!ix && typeof ix.inWater === 'function';
export function getWaterIndex(map, poly = null) {
  if (!map) return (LEGE_INDEX || (LEGE_INDEX = createWaterIndex([])));
  if (poly && map.waterNear && !staticWater(map).has(poly)) return polyWaterIndex(map, poly);
  // perf-r3 (24-11, profiel start benchmark: createWaterIndex/inWater 30 tot 55% van de hoofdthread, ~2 s lang): elke tegel die vast
  // water liet gaan of bracht, bouwde bij de volgende watermesh de index over AL het vaste water opnieuw. Voor de mesh van één vlak telt
  // alleen het water eromheen (de oever wordt binnen 4 m beslist): een eigen index over het vaste water binnen 40 m, zoals bij de tegels
  if (poly && map.waterNear) return staticPolyWaterIndex(map, poly);
  const st = staticWater(map);
  const ver = map._staticWaterVer || 0;
  if (heelIndex(map._waterIndex) && map._waterIndexSeen === ver) return map._waterIndex;
  map._waterIndexSeen = ver;
  return (map._waterIndex = createWaterIndex([...st]));
}

// the index that has (x, y) in its water: the tile polygons' where they hold it, else the city's
export function waterIndexAt(map, x, y) {
  const t = tileWaterIndex(map, x, y);
  return heelIndex(t) && t.inWater(x, y) ? t : getWaterIndex(map);
}

// Raakt een rand van de watervlakken (de tegel of de stad) de doos [x0, y0, x1, y1]? Een doos zonder rand is overal even nat of even
// droog (#1534): de zwaarste groenvlakken bewijzen er dat een groot stuk meer onder water ligt. Een doos over twee tegels telt niet
// als leeg, want daar kiest waterIndexAt per punt een andere index.
function segTouchesBox(ax, ay, bx, by, x0, y0, x1, y1) {
  if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) return false;
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  const P = [-dx, dx, -dy, dy], Q = [ax - x0, x1 - ax, ay - y0, y1 - ay];
  for (let k = 0; k < 4; k++) {
    const p = P[k], q = Q[k];
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}
function indexTouchesBox(idx, x0, y0, x1, y1) {
  let hit = false;
  idx.edgesIn(x0, y0, x1, y1, (i) => { if (!hit && segTouchesBox(idx.ax[i], idx.ay[i], idx.bx[i], idx.by[i], x0, y0, x1, y1)) hit = true; });
  return hit;
}
export function waterBoxClear(map, x0, y0, x1, y1) {
  const ti0 = Math.floor((x0 - GRID_X0) / TILE_M), tj0 = Math.floor((y0 - GRID_Y0) / TILE_M);
  if (ti0 !== Math.floor((x1 - GRID_X0) / TILE_M) || tj0 !== Math.floor((y1 - GRID_Y0) / TILE_M)) return false;
  const t = tileWaterIndex(map, x0, y0);
  if (t && heelIndex(t) && indexTouchesBox(t, x0, y0, x1, y1)) return false;
  const c = getWaterIndex(map);
  return !(heelIndex(c) && indexTouchesBox(c, x0, y0, x1, y1));
}

let LEGE_INDEX = null;
function staticPolyWaterIndex(map, poly) {
  const b = poly.bounds || [Infinity, Infinity, -Infinity, -Infinity];
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, r = Math.max(b[2] - b[0], b[3] - b[1]) / 2 + 40;
  const st = staticWater(map);
  const near = new Set(map.waterNear(cx, cy, r).filter((w) => st.has(w)));
  near.add(poly);
  // dezelfde volgorde als de grote index (de volgorde van het vaste water), zodat gelijke oevers gelijk uitvallen
  return createWaterIndex([...st].filter((w) => near.has(w)));
}
function polyWaterIndex(map, poly) {
  // (#1089) niet `_wi`: dat is de bouw-id (een getal) van de waterrij (mapdata.js); een rij met id > 0 gaf dat getal terug als index
  if (poly._polyIndex && typeof poly._polyIndex.inWater === 'function') return poly._polyIndex;
  const b = poly.bounds || [Infinity, Infinity, -Infinity, -Infinity];
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, r = Math.max(b[2] - b[0], b[3] - b[1]) / 2 + 40;
  const near = new Set(map.waterNear(cx, cy, r));
  near.add(poly);
  const st = staticWater(map);
  return (poly._polyIndex = createWaterIndex([...near].filter((w) => !st.has(w))));
}

// the index over the streamed polygons around a tile (null: none there),
// rebuilt when tiles came or went (map._waterVer, tileworld.js)
function tileWaterIndex(map, x, y) {
  if (!map.waterNear || !map.waterGrid) return null;
  const ti = Math.floor((x - GRID_X0) / TILE_M), tj = Math.floor((y - GRID_Y0) / TILE_M);
  const cache = map._tileWater || (map._tileWater = new Map());
  const key = ti * 100003 + tj, ver = map._waterVer || 0;
  const e = cache.get(key);
  if (e && e.ver === ver) return e.idx;
  const ox = GRID_X0 + ti * TILE_M, oy = GRID_Y0 + tj * TILE_M, st = staticWater(map);
  const list = [...new Set(map.waterNear(ox + TILE_M / 2, oy + TILE_M / 2, TILE_M / 2 + 60))].filter((w) => !st.has(w));
  const idx = list.length ? createWaterIndex(list) : null;
  if (cache.size > 64) cache.clear();
  cache.set(key, { ver, idx });
  return idx;
}

// Free water at (x, y) from the streamed polygons, unioned with the city's
// index: a shore edge that the other source has water behind (a province
// polygon next to a city polygon) is no shore.
function tileClearance(map, x, y, maxR, st) {
  const ti = tileWaterIndex(map, x, y);
  const sIn = st.inWater(x, y), tIn = !!ti && ti.inWater(x, y);
  if (!sIn && !tIn) return null;
  let d = maxR;
  const near = (idx, other) => {
    const s = idx.nearestShore(x, y, maxR);
    if (s.i < 0) return;
    const ex = idx.bx[s.i] - idx.ax[s.i], ey = idx.by[s.i] - idx.ay[s.i], l2 = ex * ex + ey * ey || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - idx.ax[s.i]) * ex + (y - idx.ay[s.i]) * ey) / l2));
    const qx = idx.ax[s.i] + ex * t, qy = idx.ay[s.i] + ey * t;
    const dx = qx - x, dy = qy - y, k = Math.hypot(dx, dy) || 1;
    const bx = qx + (dx / k) * 0.7, by = qy + (dy / k) * 0.7;
    if ((other && other.inWater(bx, by)) || (seaFn && seaFn(bx, by, 0.5) !== null)) return;
    d = Math.min(d, s.d);
  };
  if (sIn) near(st, ti);
  if (ti) near(ti, st);
  return d;
}

// Two water rows that stop short of each other leave a strip of land across the canal, and the hull probes that
// land in it count as dry: a wall that a route through the gap cannot pass (#343). A hairline (water within
// SEAM m on both sides, the cut of a polygon, the corner of two) is water as free as the narrower side. A gap
// patch of the waterway fixes (row.seam) with water past a strip of SEAM_MAX m or less is welded by
// createWaterIndex: the edges on both sides are no shore, and a point in the strip is as free as the water next to it.
const SEAM = 0.8, SEAM_DIAG = SEAM * Math.SQRT1_2;
const SEAM_DIRS = [[SEAM, 0], [0, SEAM], [SEAM_DIAG, SEAM_DIAG], [SEAM_DIAG, -SEAM_DIAG]];
function seamClearance(map, x, y, maxR, st) {
  let best = null;
  for (const [dx, dy] of SEAM_DIRS) {
    const a = tileClearance(map, x + dx, y + dy, maxR, st);
    if (a === null) continue;
    const b = tileClearance(map, x - dx, y - dy, maxR, st);
    if (b !== null) return Math.min(a, b);
  }
  const ti = tileWaterIndex(map, x, y);
  if (!ti || !ti.welds) return null;
  ti.edgesIn(x - SEAM_MAX, y - SEAM_MAX, x + SEAM_MAX, y + SEAM_MAX, (i) => {
    const w = ti.weld[i];
    if (!w) return;
    const ex = ti.bx[i] - ti.ax[i], ey = ti.by[i] - ti.ay[i], l = Math.hypot(ex, ey) || 1e-9;
    const wx = x - ti.ax[i], wy = y - ti.ay[i];
    const u = (wx * ex + wy * ey) / l;
    if (u < -0.3 || u > l + 0.3) return;
    const t = wx * ti.wnx[i] + wy * ti.wny[i];         // how far out of the patch
    if (t < -0.05 || t > w + 0.05) return;
    // the water a metre into the patch and a metre past the strip: free as the narrower of the two
    const a = tileClearance(map, x - ti.wnx[i] * (t + 1), y - ti.wny[i] * (t + 1), maxR, st);
    const c = tileClearance(map, x + ti.wnx[i] * (w - t + 1), y + ti.wny[i] * (w - t + 1), maxR, st);
    if (a === null || c === null) return;
    const v = Math.min(a, c);
    if (best === null || v < best) best = v;
  });
  return best;
}

// The open sea (seawater.js createSeaClearance, set by regions.js): (x, y, maxR) -> free
// sea round the point, null on land. The sea carries on from a water row's edge.
let seaFn = null;
export function setSeaClearance(fn) { seaFn = fn || null; }
export const getSeaClearance = () => seaFn; // de afstand tot de kust voor de wadplaten (wadplaten3d.js)

// --- clearance from the shore ----------------------------------------------
// Boats and swimmers keep off the quay walls, banks and moored houseboats: the
// drawn walls stand on the polygon edge and the banks slope out into it, so
// "inside the polygon" alone lets a hull clip through the stonework.

const OB_CELL = 16;

function obstacleGrid(map) {
  // Obstakels komen niet uit een raster maar worden er expliciet bijgezet en afgehaald
  // (addWaterObstacle/dropMooredBuilding, ook bij addTile/dropTile); een geoVer-verversing
  // zou de zojuist toegevoegde woonboot weer weggooien.
  if (map._waterObstacles) return map._waterObstacles;
  const g = map._waterObstacles = new SpatialGrid(OB_CELL);
  // (#314 C2b) de woonboten uit het bouwraster, ook die van de gestroomde tegels
  const buildings = map.buildingGrid ? gridItems(map.buildingGrid) : map['buildings'] || [];
  for (const b of buildings) if (b.type === 'houseboat' && !b._moor) addMooredBuilding(map, b);
  return g;
}

// A houseboat of a streamed tile (tileworld.js addTile / dropTile) is a moored obstacle like the city's, for as
// long as its tile is there: the boat keeps off it and slides along it, instead of running into the building wall (#343).
export function addMooredBuilding(map, b) {
  if (b._moor || !b.pts) return;
  b._moor = addWaterObstacle(map, b.pts);
}
export function dropMooredBuilding(map, b) {
  if (!b._moor) return;
  obstacleGrid(map).remove(b._moor, b._moor.box);
  b._moor = null;
}

// A closed ring [[x, y], ...] in the water that boats and swimmers stay clear of.
export function addWaterObstacle(map, ring) {
  const g = obstacleGrid(map);
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const [x, y] of ring) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
  const ob = { ring, minx, miny, maxx, maxy, box: [minx - 4, miny - 4, maxx + 4, maxy + 4] };
  g.insert(ob, ob.box);
  return ob;
}

function ringDist(ring, x, y) {
  let best = Infinity, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0], ay = ring[j][1], bx = ring[i][0], by = ring[i][1];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
    const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
    let t = l2 > 1e-9 ? ((x - ax) * ex + (y - ay) * ey) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + ex * t - x, qy = ay + ey * t - y;
    best = Math.min(best, qx * qx + qy * qy);
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

// Pushes a circle of radius r out of every moored obstacle (houseboat hull)
// it overlaps, for walkers and swimmers. Returns [x, y] or null if untouched.
export function pushOutOfWaterObstacles(map, x, y, r) {
  const list = obstacleGrid(map).query(x, y, x, y);
  if (!list.length) return null;
  let moved = false;
  for (const ob of list) {
    if (x < ob.minx - r || x > ob.maxx + r || y < ob.miny - r || y > ob.maxy + r) continue;
    const ring = ob.ring;
    let best = Infinity, qx = 0, qy = 0, inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const ax = ring[j][0], ay = ring[j][1], bx = ring[i][0], by = ring[i][1];
      if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
      const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
      let t = l2 > 1e-9 ? ((x - ax) * ex + (y - ay) * ey) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + ex * t, py = ay + ey * t;
      const d2 = (px - x) ** 2 + (py - y) ** 2;
      if (d2 < best) { best = d2; qx = px; qy = py; }
    }
    const d = Math.sqrt(best);
    if (!inside && d >= r) continue;
    let nx = x - qx, ny = y - qy;
    const nl = Math.hypot(nx, ny);
    if (nl < 1e-6) {
      const cx = (ob.minx + ob.maxx) / 2, cy = (ob.miny + ob.maxy) / 2;
      nx = qx - cx; ny = qy - cy;
    } else if (inside) { nx = -nx; ny = -ny; }
    const k = Math.hypot(nx, ny) || 1;
    x = qx + (nx / k) * (r + 0.02);
    y = qy + (ny / k) * (r + 0.02);
    moved = true;
  }
  return moved ? [x, y] : null;
}

export function insideWaterObstacle(map, x, y) {
  const list = obstacleGrid(map).query(x, y, x, y);
  if (!list.length) return false;
  for (const ob of list) {
    if (x < ob.minx || x > ob.maxx || y < ob.miny || y > ob.maxy) continue;
    if (ringDist(ob.ring, x, y) < 0) return true;
  }
  return false;
}

// Free water around (x, y), capped at maxR: distance to the nearest real
// shore (edges shared by two water polygons don't count) or moored
// obstacle; negative on land or inside an obstacle.
export function waterClearance(map, x, y, maxR = 4) {
  const idx = getWaterIndex(map);
  let d = tileClearance(map, x, y, maxR, idx);
  // no water row: the open sea, which OSM has no polygon for (seawater.js), else land
  if (d === null && seaFn) d = seaFn(x, y, maxR);
  // ...or a strip of land between two rows that stop short of each other: water too (seamClearance)
  if (d === null) d = seamClearance(map, x, y, maxR, idx);
  if (d === null) return -1;
  const list = obstacleGrid(map).query(x, y, x, y);
  if (list) {
    for (const ob of list) {
      if (x < ob.minx - d || x > ob.maxx + d || y < ob.miny - d || y > ob.maxy + d) continue;
      d = Math.min(d, ringDist(ob.ring, x, y));
    }
  }
  return d;
}

// --- channel points -----------------------------------------------------------
// Spots in a water polygon with room for a boat (clearance >= CHANNEL_MIN),
// each with the local channel heading (along the nearest shore). Built lazily
// on a grid scaled to the polygon's size, a few ms per frame at most, and
// cached on the polygon: boat spawns and wander targets draw from it.

const CHANNEL_MIN = 2.2;
const FRAME_BUDGET = 3;
let budgetFrame = -1, budgetSpent = 0;

function ringContains(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ay = ring[j][1], by = ring[i][1];
    if ((ay > y) !== (by > y) && x < ring[j][0] + (ring[i][0] - ring[j][0]) * (y - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

// budgetMs: Infinity finishes the scan now; otherwise the time shared by all
// polygons within the current frame.
export function waterChannelPoints(map, poly, budgetMs = Infinity) {
  let ch = poly._channel;
  if (!ch) {
    const [minx, miny, maxx, maxy] = poly.bounds;
    const step = Math.min(12, Math.max(2.5, Math.sqrt(((maxx - minx) * (maxy - miny)) / 6000)));
    ch = poly._channel = { pts: [], done: false, step, x: minx + step / 2, y: miny + step / 2 };
  }
  if (ch.done) return ch;
  const frame = Math.floor(performance.now() / 16);
  if (frame !== budgetFrame) { budgetFrame = frame; budgetSpent = 0; }
  const limit = budgetMs === Infinity ? Infinity : Math.min(budgetMs, FRAME_BUDGET - budgetSpent);
  if (limit <= 0) return ch;
  const t0 = performance.now();
  const idx = getWaterIndex(map, poly);
  const [minx, , maxx, maxy] = poly.bounds;
  let n = 0;
  while (ch.y < maxy) {
    const x = ch.x, y = ch.y;
    ch.x += ch.step;
    if (ch.x > maxx) { ch.x = minx + ch.step / 2; ch.y += ch.step; }
    if (idx.inWater(x, y) && ringContains(poly.pts, x, y)) {
      const d = waterClearance(map, x, y, 6);
      if (d >= CHANNEL_MIN) {
        const s = idx.nearestShore(x, y, 40);
        ch.pts.push({ x, y, d, a: s.i >= 0 ? Math.atan2(s.ty, s.tx) : 0 });
      }
    }
    if (++n % 32 === 0 && performance.now() - t0 > limit) break;
  }
  if (ch.y >= maxy) ch.done = true;
  if (budgetMs !== Infinity) budgetSpent += performance.now() - t0;
  return ch;
}

// Whether some heading lets a swimmer in the quay band move at all (see updateWater).
export function swimmerCanLeave(free, x, y, step) {
  const r = Math.max(step, 0.05);
  for (let a = 0; a < 8; a++) if (free(x + Math.cos(a * Math.PI / 4) * r, y + Math.sin(a * Math.PI / 4) * r)) return true;
  return false;
}
