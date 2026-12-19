// Leest het straatmeubilair van de gebouwde wereld (.gdp-tegels) in een RD-vak, alleen-lezen, in node:
//   - de gemapte rijen (FURNITURE: bank, afvalbak, fietsrek, lantaarn, oversteek, voorrang, stoplicht, halte, brievenbus, ...);
//   - de regels die het spel per tegel bij het laden toepast (streetfurniture.js furnitureForTile met dezelfde opties als het spel,
//     streetdetail.js detailForTile: kabelkast, afvalzuil, brievenbus, laadpaal, parkeerautomaat, 30- en voorrangsborden).
// Niet meegerekend: de plaatsing uit streetclutter (per cel, vraagt de hele kaart) en borden uit roadsignrules.
// -> { objs: [{ kind, x, y (RD m), gid }], tegels }
import './../../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { SECTION, decodeBlob, GRID_X0, GRID_Y0, TILE_M, tileIndexX, tileIndexY } from '../../../game/js/gdt.js';
import { RD_ORIGIN_X, RD_ORIGIN_Y, worldToRd } from '../../../game/js/rdnew.js';
import { rijenNaarObjecten } from './mapillary_objecten_lib.mjs';

const NORM = { guardrail: 'guard_rail' };
const GAME_OPTS = { lamps: false, bollards: false, livingBumps: false, towns: [] }; // zoals streetfurniture3d.js GAME_OPTS

class Tegels {
  constructor(dir, lagen) {
    this.dir = dir; this.cache = new Map(); this.idx = [];
    for (const naam of lagen) { const f = path.join(dir, naam); if (fs.existsSync(f)) this.idx.push({ naam, index: JSON.parse(fs.readFileSync(f, 'utf8')), fds: new Map() }); }
  }
  // alle secties van tegel (i, j) uit alle lagen: { type: rows[] }
  tegel(i, j) {
    const key = i + ',' + j;
    if (this.cache.has(key)) return this.cache.get(key);
    const out = {};
    for (const L of this.idx) for (const t of Object.values(L.index.tiles)) {
      if (t.i !== i || t.j !== j || !t.len) continue;
      const file = L.index.packs[t.pack].file;
      if (!L.fds.has(file)) L.fds.set(file, fs.openSync(path.join(this.dir, file), 'r'));
      const buf = Buffer.alloc(t.len);
      fs.readSync(L.fds.get(file), buf, 0, t.len, t.off);
      const blob = decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
      for (const s of blob.sections) if (s.rows) (out[s.type] || (out[s.type] = [])).push(...s.rows);
    }
    this.cache.set(key, out);
    return out;
  }
  sluit() { for (const L of this.idx) for (const fd of L.fds.values()) fs.closeSync(fd); }
}

// bbox in RD [x0, y0, x1, y1]; opties: regels (standaard waar)
export async function laadSpelobjecten(dir, bbox, { lagen = ['index.json', 'index-provincie.json'], regels = true } = {}) {
  const F = regels ? await import('../../../game/js/streetfurniture.js') : null;
  const D = regels ? await import('../../../game/js/streetdetail.js') : null;
  const wx0 = bbox[0] - RD_ORIGIN_X, wx1 = bbox[2] - RD_ORIGIN_X, wy0 = RD_ORIGIN_Y - bbox[3], wy1 = RD_ORIGIN_Y - bbox[1];
  const T = new Tegels(dir, lagen);
  const i0 = tileIndexX(wx0), i1 = tileIndexX(wx1), j0 = tileIndexY(wy0), j1 = tileIndexY(wy1);
  const gezien = new Set(), rows = [], extra = [];
  let tegels = 0;
  const bij = (rowsAll, x0, y0, r) => rowsAll.filter((o) => (o.pts || (o.p ? o.p : [[o.x, o.y]])).some((q) => q[0] > x0 - r && q[0] < x0 + TILE_M + r && q[1] > y0 - r && q[1] < y0 + TILE_M + r));
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const own = T.tegel(i, j);
    if (!Object.keys(own).length) continue;
    tegels++;
    for (const r of own[SECTION.FURNITURE] || []) {
      const k = r.gid !== undefined ? r.gid : i + ':' + j + ':' + (r.pts && r.pts[0] ? r.pts[0].join(',') : '');
      if (gezien.has(k)) continue;
      gezien.add(k); rows.push(r);
    }
    if (!regels) continue;
    // de buurtegels erbij, zoals het spel de wegen en het water uit de omgeving vraagt
    const buren = {};
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const t = T.tegel(i + a, j + b); for (const [ty, rr] of Object.entries(t)) (buren[ty] || (buren[ty] = [])).push(...rr); }
    const x0 = GRID_X0 + i * TILE_M, y0 = GRID_Y0 + j * TILE_M;
    const roads = bij(buren[SECTION.ROADS] || [], x0, y0, 300), buildings = bij(buren[SECTION.BUILDINGS] || [], x0, y0, 100), water = bij(buren[SECTION.WATER] || [], x0, y0, 100);
    const rails = bij(buren[SECTION.RAILS] || [], x0, y0, 100), mapped = bij(buren[SECTION.FURNITURE] || [], x0, y0, 50);
    const trees = (buren[SECTION.TREES] || []).map((t) => t.p && t.p[0]).filter(Boolean);
    try {
      const f = F.furnitureForTile({ x0, y0, size: TILE_M, roads, mapped, water, rails, buildings, opts: GAME_OPTS });
      for (const it of f.items) extra.push({ k: NORM[it.k] || it.k, pts: [[it.x, it.y]], gid: 'f' + it.key });
      const d = D.detailForTile({ x0, y0, size: TILE_M, roads, buildings, water, rails, trees });
      for (const it of Array.isArray(d) ? d : d.items || []) extra.push({ k: it.k, pts: [[it.x, it.y]], gid: 'd' + it.key });
    } catch (e) { console.error('regels voor tegel ' + i + ',' + j + ': ' + e.message); }
  }
  T.sluit();
  const objs = rijenNaarObjecten(rows.map((r) => ({ ...r, k: NORM[r.k] || r.k })), worldToRd)
    .concat(rijenNaarObjecten(extra, worldToRd));
  // een gemapt object dat de regel ook teruggeeft telt eenmaal (zelfde soort binnen 1 m)
  const uniek = [], seen = new Map();
  for (const o of objs.sort((a, b) => a.x - b.x || a.y - b.y)) {
    const k = o.kind + '|' + Math.round(o.x) + '|' + Math.round(o.y);
    let dubbel = false;
    for (let dx = -1; dx <= 1 && !dubbel; dx++) for (let dy = -1; dy <= 1 && !dubbel; dy++) for (const p of seen.get(o.kind + '|' + (Math.round(o.x) + dx) + '|' + (Math.round(o.y) + dy)) || []) if (Math.hypot(p.x - o.x, p.y - o.y) < 1) { dubbel = true; break; }
    if (dubbel) continue;
    (seen.get(k) || seen.set(k, []).get(k)).push(o); uniek.push(o);
  }
  const marge = 30;
  return { objs: uniek.filter((o) => o.x >= bbox[0] - marge && o.x <= bbox[2] + marge && o.y >= bbox[1] - marge && o.y <= bbox[3] + marge), tegels };
}

// De bruggen en viaducten van de wereld (ROADS-rijen met bridge): het midden van elk stuk in RD, ontdubbeld op ~60 m. Voor de beeldsteekproef.
export function bruggenUitWereld(dir, bbox, { lagen = ['index.json', 'index-provincie.json'] } = {}) {
  const wx0 = bbox[0] - RD_ORIGIN_X, wx1 = bbox[2] - RD_ORIGIN_X, wy0 = RD_ORIGIN_Y - bbox[3], wy1 = RD_ORIGIN_Y - bbox[1];
  const T = new Tegels(dir, lagen), out = [];
  for (let i = tileIndexX(wx0); i <= tileIndexX(wx1); i++) for (let j = tileIndexY(wy0); j <= tileIndexY(wy1); j++) {
    for (const r of T.tegel(i, j)[SECTION.ROADS] || []) {
      if (!r.bridge || !r.pts || r.pts.length < 2 || r.cat === 'foot') continue;
      const m = r.pts[r.pts.length >> 1];
      const [x, y] = worldToRd(m[0], m[1]);
      if (x < bbox[0] || x > bbox[2] || y < bbox[1] || y > bbox[3]) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 60)) continue;
      out.push({ x, y, naam: r.name || '' });
    }
  }
  T.sluit();
  return out.sort((a, b) => a.x - b.x || a.y - b.y);
}
