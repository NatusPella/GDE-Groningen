import { STEDEN } from './herosteden_data.js';
import { isPitched } from './herosteden_roof.js';
import { lookOf } from './herosteden_look.js';
import { buildFlat, farFlat } from './herosteden_flats.js';
import { buildTheater, buildOffice, buildHospital, buildSchool, farPubliek } from './herosteden_publiek.js';
import { buildKeuken, farKeuken } from './herosteden_historisch.js';
import { buildShop, buildFactory, buildHotel, buildSport, farHallen } from './herosteden_hallen.js';

// Hero-steden: registry (docs/LANDMARKS-HERO-STEDEN.md). One entry per building: id 'steden-<slug>', its real height, the builder of its group
// (a generator on the real outline, herosteden_core.js) and the far silhouette. The game recognises a building by its POSITION (the mean of its
// outline vertices within 3 m of the data's, and a footprint of the same size), because most of these buildings have no name in the map data.
// Samen spelen: static data and deterministic; every player builds the same triangles locally, nothing goes over the net.

const GROUPS = {
  toren: { build: buildFlat, far: farFlat, reach: 1.3 },
  strook: { build: buildFlat, far: farFlat, reach: 1.3 },
  theater: { build: buildTheater, far: farPubliek, reach: 1.3 },
  kantoor: { build: buildOffice, far: farPubliek, reach: 1.2 },
  ziekenhuis: { build: buildHospital, far: farPubliek, reach: 1.4 },
  school: { build: buildSchool, far: farPubliek, reach: 1.3 },
  winkelcentrum: { build: buildShop, far: farHallen, reach: 1.3 },
  fabriek: { build: buildFactory, far: farHallen, reach: 1.4 },
  keuken: { build: buildKeuken, far: farKeuken, reach: 1.0 },
  hotel: { build: buildHotel, far: farHallen, reach: 1.1 },
  sporthal: { build: buildSport, far: farHallen, reach: 1.3 },
};

export const STEDEN_ENTRIES = STEDEN.filter((d) => GROUPS[d.arch]).map((d) => {
  const g = GROUPS[d.arch], look = lookOf(d);
  return { id: 'steden-' + d.slug, keys: ['steden:' + d.slug], realH: isPitched(d.roof) && d.roofPlan ? d.roof.ridge : look.roofAt === 'hmax' ? d.hmax : d.h, build: g.build(d, look), far: g.far(d, look), tri0: look.tri0 || [6000, 60000], tri1: look.tri1 || [600, 6500], reach: g.reach, steden: d, look };
});

const BY_POS = STEDEN_ENTRIES;
const BY_OSM = new Map(STEDEN_ENTRIES.map((e) => [String(e.steden.osm), e]));
const MATCH_R = 3; // metres, the fallback by position (measured on the built tiles: the tile building keeps its OSM id `osm` and its outline to within 0,01 m)
// the middle of the bounds and the area of a building's outline (a closed ring or not)
function boundsOf(b) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, a = 0;
  const P = b.pts, n = P.length;
  for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; a += p[0] * q[1] - q[0] * p[1]; }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, area: Math.abs(a) / 2 };
}
// the steden entry for a building: its OSM way id (`b.osm`, as the tile build keeps it), else the middle of its bounds within 3 m of the data's and an area within 20% (most of these buildings have no
// name in the map data); cached on the building
export function stedenEntryFor(b) {
  if (!b || !b.pts || b.pts.length < 3) return null;
  if (b._stedenEntry !== undefined) return b._stedenEntry;
  let hit = b.osm != null ? BY_OSM.get(String(b.osm)) || null : null; // the tile building carries the OSM way id of its outline
  if (hit) { b._stedenEntry = hit; return hit; }
  const q = boundsOf(b);
  for (const e of BY_POS) if (Math.abs(e.steden.cx - q.cx) < MATCH_R && Math.abs(e.steden.cy - q.cy) < MATCH_R && Math.abs(q.area - e.steden.area) < 0.2 * e.steden.area) { hit = e; break; }
  b._stedenEntry = hit;
  return hit;
}

// a landmark kit item of landmarkkits.json (flat, school, factory ...) that stands on a hero-steden building: the hero model is that building,
// so the kit is left out (no second model on the same spot; ommelandlandmarks.js prepareLandmarks)
export function stedenCoversKit(it) {
  if (!it || !Number.isFinite(it.x)) return false;
  for (const e of STEDEN_ENTRIES) if (Math.abs(e.steden.x - it.x) < e.steden.len / 2 + 6 && Math.abs(e.steden.y - it.y) < e.steden.len / 2 + 6 && Math.hypot(e.steden.x - it.x, e.steden.y - it.y) < Math.max(e.steden.len, e.steden.wid) * 0.5 + 6) return true;
  return false;
}

// a tile building that stands inside a hero-steden footprint (a garage, a duplicate, a part of the same pand): it is not drawn, the hero model is that spot
const COVERED = new Set(); for (const e of STEDEN_ENTRIES) for (const id of e.steden.covers || []) COVERED.add(String(id));
export const stedenCovers = (b) => !!b && b.osm != null && COVERED.has(String(b.osm));
