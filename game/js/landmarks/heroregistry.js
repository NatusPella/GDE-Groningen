import { farBlock, HC, G_BRICK, G_PLAIN, G_METAL } from './herokit.js';
import { MARTINITOREN, buildMartinitoren } from './martinitoren.js';
import { MARTINIKERK, buildMartinikerk, farMartinikerk } from './martinichurch.js';
import { GOUDKANTOOR, buildGoudkantoor, farGoudkantoor } from './goudkantoor.js';
import { STADHUIS, buildStadhuis, farStadhuis } from './townhall.js';
import { HERO_FOOTPRINTS } from './herofootprints.js';
import { HOOFDSTATION, buildHoofdstation, farHoofdstation } from './railterminal.js';
import { EUROBORG, buildEuroborg, farEuroborg } from './euroborg.js';
import { MUSEUM, buildMuseum, farMuseum } from './museum.js';
import { FORUM, buildForum, farForum } from './forum.js';
import { ACADEMIEGEBOUW, buildAcademiegebouw, farAcademiegebouw } from './academiegebouw.js';
import { DERAAKERK, buildDerAaKerk, farDerAaKerk } from './deraachurch.js';
import { PRINSENHOF, buildPrinsenhof, farPrinsenhof } from './prinsenhof.js';
import { PROVINCIEHUIS, buildProvinciehuis, farProvinciehuis } from './provincehouse.js';
import { PEPERBUS, buildPeperbus, farPeperbus } from './peperbus.js';
import { WAREHOUSE, buildWarehouse, farWarehouse } from './warehouse.js';
import { KORENBEURS, STADSSCHOUWBURG, buildKorenbeurs, buildStadsschouwburg, farTheatre } from './theatre.js';
import { STAD3_ENTRIES } from './stad3registry.js';

// Hero-landmarks: the registry (docs/LANDMARKS-HERO.md). One entry per model: the building key it replaces (b.landmark or b.name,
// as landmarks3d.js keys its models), the real height (m, public sources, docs/LANDMARKS-HERO.md), the module's builder
// (a generator, see herokit.js) and its far silhouette, the triangle bounds the test enforces per level, and `reach`: a factor on
// the hero radius for landmarks so big that 160 m is still close (the Martinitoren, the station).
// Samen spelen: static and deterministic. The same footprint gives the same triangles for every player.

function* farTower(B, P) {
  const T = Math.min(P.len, P.wid) * 0.8;
  B.blk(0, 0, 0, T, P.h * 0.5, T, 0, HC.brick, G_BRICK);
  B.frus(0, P.h * 0.5, 0, T * 0.45, T * 0.45, P.h * 0.17, 8, HC.sandstone, G_PLAIN, Math.PI / 8);
  B.frus(0, P.h * 0.67, 0, T * 0.4, 0.5, P.h * 0.33, 8, HC.lead, G_METAL, Math.PI / 8);
  yield;
}

const E = (m, key, build, far, extra = {}) => ({ id: m.id, keys: [].concat(key), realH: m.realH, build, far, tri0: [15000, 60000], tri1: [2000, 6500], reach: 1, ...extra });

export const HERO_ENTRIES = [
  E(MARTINITOREN, 'Martinitoren', buildMartinitoren, farTower, { reach: 1.6 }),
  E(MARTINIKERK, 'Martinikerk', buildMartinikerk, farMartinikerk, { reach: 1.4, tri1: [1200, 6500] }),
  E(GOUDKANTOOR, 'Goudkantoor', buildGoudkantoor, farGoudkantoor, { tri0: [6000, 60000], tri1: [1200, 6500] }),
  E(STADHUIS, 'Stadhuis', buildStadhuis, farStadhuis, { tri0: [6000, 60000], tri1: [1200, 6500] }),
  E(HOOFDSTATION, 'Hoofdstation Groningen', buildHoofdstation, farHoofdstation, { reach: 1.4 }),
  E(EUROBORG, 'Euroborg', buildEuroborg, farEuroborg, { reach: 1.3, tri1: [800, 6500] }),
  E(MUSEUM, 'Groninger Museum', buildMuseum, farMuseum, { reach: 1.3, tri1: [1200, 6500] }),
  E(FORUM, 'Forum Groningen', buildForum, farForum, { reach: 1.2 }),
  E(ACADEMIEGEBOUW, 'Academiegebouw', buildAcademiegebouw, farAcademiegebouw, { reach: 1.4 }),
  E(DERAAKERK, 'Der Aa-kerk', buildDerAaKerk, farDerAaKerk, { reach: 1.2 }),
  E(PRINSENHOF, 'Prinsenhof', buildPrinsenhof, farPrinsenhof, { reach: 1.1 }),
  E(PROVINCIEHUIS, 'Provinciehuis', buildProvinciehuis, farProvinciehuis, { reach: 1.2 }),
  E(WAREHOUSE, ['Pakhuis Overijssel', 'Pakhuis Friesland'], buildWarehouse, farWarehouse, { tri0: [4000, 60000], tri1: [600, 6500], reach: 1 }),
  E(KORENBEURS, 'Korenbeurs', buildKorenbeurs, farTheatre, { tri0: [6000, 60000], tri1: [800, 6500] }),
  E(STADSSCHOUWBURG, 'Stadsschouwburg', buildStadsschouwburg, farTheatre, { tri0: [6000, 60000], tri1: [800, 6500] }),
  E(PEPERBUS, 'Sint-Jozefkathedraal', buildPeperbus, farPeperbus, { reach: 1.4, tri1: [1000, 6500] }),
  ...STAD3_ENTRIES, // docs/LANDMARKS-STAD-3.md
];

const BY_KEY = new Map();
for (const e of HERO_ENTRIES) for (const k of e.keys) BY_KEY.set(k, e);
export const heroKeys = () => [...BY_KEY.keys()];
export const heroEntry = (id) => HERO_ENTRIES.find((e) => e.id === id) || null;
// the entry for a building: its landmark name, else its own name (the same keys landmarks3d.js uses), and only on the spot the
// footprint table gives (a "Stadhuis" in another town is not the one on the Grote Markt): the building's centre within 60 m.
const PLACE_R = 60;
const centreOf = (b) => {
  if (!b || !b.pts || b.pts.length < 3) return null;
  let x = 0, y = 0;
  for (const p of b.pts) { x += p[0]; y += p[1]; }
  return [x / b.pts.length, y / b.pts.length];
};
// a building without a name in the map data that is one of the place-matched models (stad3registry.js `place`): the centre within
// place.r of the table's spot and a footprint as long as the model's (so a small neighbour is not taken for the office block)
const PLACED = HERO_ENTRIES.filter((e) => e.place);
const PLACED_MINH = Math.min(25, ...PLACED.map((e) => e.place.minH ?? 25));
function heroEntryByPlace(b) {
  if (!PLACED.length || !b || !b.pts || b.pts.length < 4 || !(b.h > (PLACED_MINH))) return null;
  const c = centreOf(b);
  if (!c) return null;
  for (const e of PLACED) {
    if (Math.hypot(e.place.x - c[0], e.place.y - c[1]) >= e.place.r) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of b.pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    if (b.h > (e.place.minH ?? 25) && Math.hypot(x1 - x0, y1 - y0) > (e.place.minSpan ?? 90)) return e;
  }
  return null;
}
export function heroEntryFor(b) {
  const key = b && ((b.landmark && BY_KEY.has(b.landmark) && b.landmark) || (b.name && BY_KEY.has(b.name) && b.name));
  if (!key) return heroEntryByPlace(b);
  const c = centreOf(b);
  if (!c) return null;
  for (const f of HERO_FOOTPRINTS) if ((f.key === key || (f.alt && f.alt.includes(key))) && Math.hypot(f.x - c[0], f.y - c[1]) < PLACE_R) return BY_KEY.get(key);
  return null;
}
