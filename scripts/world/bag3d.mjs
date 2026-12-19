// 3D BAG for the province (docs/PROVINCIE-PLAN.md 0.1, issue #2): reads
// data/world/3dbag_province.json.gz (scripts/world/fetch_3dbag.py --province;
// 3D BAG, TU Delft and 3DGI, CC BY 4.0) and finds the record of an OSM
// building: the BAG id of its ref:bag tag, else the record whose centre lies
// inside the footprint with an area within 25 % (as pack_tiles.mjs joinAttrs
// does for the city).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { bagKey } from '../../game/js/buildingheights.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PROVINCE_BAG = path.join(ROOT, 'data/world/3dbag_province.json.gz');
const CELL = 16;

export const BAG_PAND_FILE = path.join(ROOT, 'data/world/bag_pand.json.gz');
export const MONUMENTS_FILE = path.join(ROOT, 'data/world/rijksmonumenten.json.gz');
// the real roofs (3D BAG LoD 2.2 roof planes, fetch_3dbag_dak.py, #1504): shape, eaves, ridge and the ridge's direction per pand
export const ROOFS_FILE = path.join(ROOT, 'data/world/3dbag_dak.json.gz');

// the file's rows as records: { id, c: [x, y], a, hmax, h50?, hg, roof?, lv?, year? } (older files have 8 columns: no lv, year)
export function loadProvinceBag(file = PROVINCE_BAG, pandFile = BAG_PAND_FILE) {
  if (!fs.existsSync(file)) return [];
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const recs = d.rows.map((r) => {
    const o = { id: String(r[0]), c: [r[1], r[2]], a: r[3], hmax: r[4], hg: r[6] };
    if (r[5] !== null) o.h50 = r[5];
    if (r[7] !== null) o.roof = d.roofs[r[7]];
    if (r[8]) o.lv = r[8];
    if (r[9]) o.year = r[9];
    return o;
  });
  const out = pandFile ? withPand(recs, pandFile) : recs;
  return withRoofs(out);
}

// The roof of each pand from the 3D BAG roof planes (fetch_3dbag_dak.py; rows [id, rs, eave dm, ridge dm, rd, slope, nok, flat %]) on the
// records that have heights: rs (0 flat, 1 gable, 2 hip, 3 mansard, 4 shed), eave and ridge (m above the ground), rd (the ridge's
// direction in the world frame, degrees) and pt (the pitch). Without the file the records stay as they were (the old fallback chain).
// recs: [{ id: string, ... }] (also the city's 3dbag.json.gz records) -> the same array
export function withRoofs(recs, file = ROOFS_FILE) {
  if (!file || !fs.existsSync(file) || !recs.length) return recs;
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const byId = new Map(recs.map((r) => [String(r.id).replace(/^0+/, ''), r]));
  let n = 0;
  for (const r of d.rows) {
    const o = byId.get(String(r[0]));
    if (!o || o.hmax === undefined) continue;
    o.rs = r[1]; o.eave = r[2] / 10; o.ridge = r[3] / 10;
    if (r[4] !== null && r[4] !== undefined) o.rd = r[4];
    if (r[5]) o.pt = r[5];
    n++;
  }
  recs.roofsJoined = n;
  return recs;
}

// BAG per pand (#1504, fetch_bag_pand.mjs): the use (ug, a mask of buildingtype.js USE), the count of objects (vo) and the
// year (year, BAG before 3D BAG) join the 3D BAG record of the same pand; a pand 3D BAG lacks becomes a record without heights
export function withPand(recs, file = BAG_PAND_FILE) {
  if (!fs.existsSync(file)) return recs;
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const byId = new Map(recs.map((r) => [r.id, r]));
  for (const r of d.rows) {
    const id = String(r[0]);
    let o = byId.get(id);
    if (!o) { o = { id, c: [r[1], r[2]], a: r[3] }; recs.push(o); byId.set(id, o); }
    o.ug = r[6]; o.vo = r[5];
    if (r[4]) o.year = r[4];
  }
  return recs;
}

// the register's monuments (RCE, fetch_rijksmonumenten.mjs): (pts) => monument number | 0 for a building outline that holds one
export function monumentMatcher(file = MONUMENTS_FILE) {
  if (!fs.existsSync(file)) return () => 0;
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const grid = new Map();
  for (const r of d.rows) { const k = `${Math.floor(r[0] / CELL)},${Math.floor(r[1] / CELL)}`; (grid.get(k) || grid.set(k, []).get(k)).push(r); }
  return (pts) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    for (let i = Math.floor((x0 - 2) / CELL); i <= Math.floor((x1 + 2) / CELL); i++) for (let j = Math.floor((y0 - 2) / CELL); j <= Math.floor((y1 + 2) / CELL); j++) {
      for (const r of grid.get(`${i},${j}`) || []) if (inPoly(r[0], r[1], pts) || minEdgeDist(r[0], r[1], pts) < 2) return r[2];
    }
    return 0;
  };
}
function minEdgeDist(x, y, P) {
  let m = Infinity;
  for (let i = 0; i < P.length; i++) {
    const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return m;
}

const polyArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a / 2); };
function inPoly(x, y, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// (pts, tags) => record | null, with the match counts in `.stats`
export function bagMatcher(records) {
  const byId = new Map();
  const grid = new Map();
  for (const r of records) {
    byId.set(r.id, r);
    const k = `${Math.floor(r.c[0] / CELL)},${Math.floor(r.c[1] / CELL)}`;
    (grid.get(k) || grid.set(k, []).get(k)).push(r);
  }
  const stats = { id: 0, centre: 0, none: 0 };
  const match = (pts, tags = {}) => {
    for (const ref of String(tags['ref:bag'] || '').split(';')) {
      const r = ref.trim() && byId.get(bagKey(ref.trim()));
      if (r) { stats.id++; return r; }
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const area = polyArea(pts) || 1;
    let best = null, bd = Infinity;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) {
        for (const r of grid.get(`${i},${j}`) || []) {
          if (!inPoly(r.c[0], r.c[1], pts)) continue;
          const ratio = r.a / area;
          if (ratio < 0.75 || ratio > 1.34) continue;
          const d = Math.abs(Math.log(ratio));
          if (d < bd) { bd = d; best = r; }
        }
      }
    }
    if (best) stats.centre++; else stats.none++;
    return best;
  };
  match.stats = stats;
  return match;
}

// The roof colour of the aerial photo (fetch_dakkleur.mjs, #1504): (pts) => dk (the class of buildingprofile.js ROOF_COLOURS) | 0 for a
// building outline whose centre lies within 1.5 m of a measured one with an area within 25 %. Without the file: always 0.
export const DAKKLEUR_FILE = path.join(ROOT, 'data/world/dakkleur.json.gz');
export function dakkleurMatcher(file = DAKKLEUR_FILE) {
  if (!file || !fs.existsSync(file)) return () => 0;
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const grid = new Map(), C = 4;
  for (const r of d.rows) { const x = r[0] / 10, y = r[1] / 10, k = `${Math.floor(x / C)},${Math.floor(y / C)}`; (grid.get(k) || grid.set(k, []).get(k)).push([x, y, r[2], r[3]]); }
  return (pts) => {
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p[0] / pts.length; cy += p[1] / pts.length; }
    const a = polyArea(pts) || 1;
    let best = 0, bd = 1.5;
    for (let i = Math.floor((cx - 2) / C); i <= Math.floor((cx + 2) / C); i++) for (let j = Math.floor((cy - 2) / C); j <= Math.floor((cy + 2) / C); j++) {
      for (const r of grid.get(`${i},${j}`) || []) {
        const dd = Math.hypot(r[0] - cx, r[1] - cy), ratio = r[2] / a;
        if (dd <= bd && ratio >= 0.75 && ratio <= 1.34) { bd = dd; best = r[3]; }
      }
    }
    return best;
  };
}
