import { STAD2_SITES } from './herostad2_data.js';
import { ALL_SPECS } from './herostad2_specs.js';
import { buildSite, farSite, resolveStyle } from './herostad2_kit.js';

// Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): the registry of the buildings of the city outside the first seventeen
// (education, care, culture, sport, towers and flats, shops, hotels). One entry per building with the same shape as the entries of
// heroregistry.js, plus `fp` (the fixed footprint box the model is built on: the polygon of the model is in that frame) and a
// match by place and size instead of by name: most of these buildings carry no name the game knows.
// Samen spelen: static and deterministic, nothing over the net; the same site gives the same triangles for every player.

export const STAD2_ENTRIES = [];
const CELL = 128;
const GRID = new Map();
const cellKey = (cx, cy) => cx * 100003 + cy;

for (const sp of ALL_SPECS) {
  const site = STAD2_SITES[sp.id];
  if (!site) continue;
  const style = resolveStyle(sp);
  const entry = {
    id: 's2_' + sp.id, keys: [], group: sp.group, key: sp.key, site, style,
    realH: site.h,
    build: (B) => buildSite(B, site, style), far: (B) => farSite(B, site, style),
    tri0: [Math.round(site.tris * 0.9), 60000], tri1: [200, 6500],
    reach: 1 + Math.min(0.5, site.h / 150),
    fp: { x: site.c[0], y: site.c[1], len: site.len, wid: site.wid, angle: site.angle },
  };
  STAD2_ENTRIES.push(entry);
  const k = cellKey(Math.floor(site.cen[0] / CELL), Math.floor(site.cen[1] / CELL));
  if (!GRID.has(k)) GRID.set(k, []);
  GRID.get(k).push(entry);
}

export const stad2Entry = (id) => STAD2_ENTRIES.find((e) => e.id === id) || null;

// the ring of a building: its area-weighted centre and area (the same measure as scripts/data/hero_stad2_sites.mjs)
function ringInfo(pts) {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1];
    a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c;
  }
  return a ? { x: cx / (3 * a), y: cy / (3 * a), area: Math.abs(a) / 2 } : { x: pts[0][0], y: pts[0][1], area: 0 };
}

// the entry for a building, or null: the centre of its outline within 9 m of the site and the area within 30%
export function stad2EntryFor(b) {
  if (!b || !b.pts || b.pts.length < 3 || !STAD2_ENTRIES.length) return null;
  if (b._s2 !== undefined) return b._s2;
  const p0 = b.pts[0];
  const cx = Math.floor(p0[0] / CELL), cy = Math.floor(p0[1] / CELL);
  let near = false;
  for (let dx = -1; dx <= 1 && !near; dx++) for (let dy = -1; dy <= 1; dy++) if (GRID.has(cellKey(cx + dx, cy + dy))) { near = true; break; }
  if (!near) return null; // the first point is not near any site: the common case costs nothing more
  const r = ringInfo(b.pts);
  let hit = null;
  const tx = Math.floor(r.x / CELL), ty = Math.floor(r.y / CELL);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const e of GRID.get(cellKey(tx + dx, ty + dy)) || []) {
    if (Math.hypot(e.site.cen[0] - r.x, e.site.cen[1] - r.y) < 9 && Math.abs(r.area / e.site.area - 1) < 0.3) hit = e;
  }
  b._s2 = hit;
  return hit;
}
