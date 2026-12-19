import { STEDEN } from './herosteden_data.js';
import { LOOKS } from './herosteden_look.js';
import { buildFlat, farFlat } from './herosteden_flats.js';
import { buildTheater, buildOffice, buildHospital, buildSchool, farPubliek } from './herosteden_publiek.js';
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
  hotel: { build: buildHotel, far: farHallen, reach: 1.1 },
  sporthal: { build: buildSport, far: farHallen, reach: 1.3 },
};

export const STEDEN_ENTRIES = STEDEN.filter((d) => GROUPS[d.arch]).map((d) => {
  const g = GROUPS[d.arch], look = LOOKS[d.slug] || {};
  return { id: 'steden-' + d.slug, keys: ['steden:' + d.slug], realH: look.roofAt === 'hmax' ? d.hmax : d.h, build: g.build(d, look), far: g.far(d, look), tri0: look.tri0 || [6000, 60000], tri1: look.tri1 || [600, 6500], reach: g.reach, steden: d };
});

const BY_POS = STEDEN_ENTRIES;
const MATCH_R = 3;
const vertexMean = (b) => { let x = 0, y = 0; for (const p of b.pts) { x += p[0]; y += p[1]; } return [x / b.pts.length, y / b.pts.length]; };
// the steden entry for a building (its outline's vertex mean within 3 m of the data's); cached on the building
export function stedenEntryFor(b) {
  if (!b || !b.pts || b.pts.length < 3) return null;
  if (b._stedenEntry !== undefined) return b._stedenEntry;
  let hit = null;
  const [mx, my] = vertexMean(b);
  for (const e of BY_POS) if (Math.abs(e.steden.cx - mx) < MATCH_R && Math.abs(e.steden.cy - my) < MATCH_R) { hit = e; break; }
  b._stedenEntry = hit;
  return hit;
}
