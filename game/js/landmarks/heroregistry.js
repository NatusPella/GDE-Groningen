import { fitPlan } from './herooutline.js';
import { farBlock, HC, G_BRICK, G_PLAIN, G_METAL } from './herokit.js';
import { MARTINITOREN, buildMartinitoren } from './martinitoren.js';
import { MARTINIKERK, buildMartinikerk, farMartinikerk } from './martinichurch.js';
import { GOUDKANTOOR, buildGoudkantoor, farGoudkantoor } from './goudkantoor.js';
import { STADHUIS, buildStadhuis, farStadhuis } from './townhall.js';
import { HERO_FOOTPRINTS } from './herofootprints.js';
import { STEDEN_ENTRIES, stedenEntryFor } from './herosteden_registry.js';
import { stad2EntryFor, stad2Entry } from './herocity2_registry.js';
import { stationEntryFor, stationEntry, stationRowFor } from './herostations_registry.js';
import { HOOFDSTATION, buildHoofdstation, farHoofdstation } from './railterminal.js';
import { EUROBORG, buildEuroborg, farEuroborg, euroborgOpen } from './euroborg.js';
import { MUSEUM, buildMuseum, farMuseum } from './museum.js';
import { FORUM, buildForum, farForum, forumOutline } from './forum.js';
import { ACADEMIEGEBOUW, buildAcademiegebouw, farAcademiegebouw, academiegebouwOutline } from './academiegebouw.js';
import { DERAAKERK, buildDerAaKerk, farDerAaKerk } from './deraachurch.js';
import { PRINSENHOF, buildPrinsenhof, farPrinsenhof, prinsenhofOutline } from './prinsenhof.js';
import { PROVINCIEHUIS, PROVINCIEHUIS_NIEUWBOUW, buildProvinciehuis, farProvinciehuis, buildNieuwbouw, farNieuwbouw, provinciehuisOutline, nieuwbouwOutline } from './provincehouse.js';
import { PEPERBUS, buildPeperbus, farPeperbus } from './peperbus.js';
import { WAREHOUSE, WAREHOUSE_FRIESLAND, buildWarehouse, farWarehouse } from './warehouse.js';
import { ERFGOED_ENTRIES, ERFGOED_FOOTPRINTS } from './heroerfgoed_index.js';
import { KORENBEURS, STADSSCHOUWBURG, buildKorenbeurs, buildStadsschouwburg, farKorenbeurs, farSchouwburg } from './theatre.js';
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
  E(MARTINIKERK, 'Martinikerk', buildMartinikerk, farMartinikerk, { reach: 1.4, tri0: [6000, 60000], tri1: [1200, 6500], ownSilhouette: true }),
  E(GOUDKANTOOR, 'Goudkantoor', fitPlan(buildGoudkantoor), farGoudkantoor, { tri0: [6000, 60000], tri1: [1200, 6500] }),
  E(STADHUIS, 'Stadhuis', fitPlan(buildStadhuis), farStadhuis, { tri0: [6000, 60000], tri1: [1200, 6500] }),
  E(HOOFDSTATION, 'Hoofdstation Groningen', buildHoofdstation, farHoofdstation, { reach: 1.4, tri0: [6000, 60000], ownSilhouette: true }),
  E(EUROBORG, 'Euroborg', buildEuroborg, farEuroborg, { reach: 1.3, tri1: [800, 6500], open: euroborgOpen }),
  E(MUSEUM, 'Groninger Museum', buildMuseum, farMuseum, { reach: 1.3, tri1: [1200, 6500], ownSilhouette: true }),
  E(FORUM, 'Forum Groningen', buildForum, farForum, { reach: 1.2, outline: forumOutline, ownSilhouette: true }),
  E(ACADEMIEGEBOUW, 'Academiegebouw', buildAcademiegebouw, farAcademiegebouw, { reach: 1.4, outline: academiegebouwOutline, ownSilhouette: true }),
  E(DERAAKERK, 'Der Aa-kerk', buildDerAaKerk, farDerAaKerk, { reach: 1.2, ownSilhouette: true }),
  E(PRINSENHOF, 'Prinsenhof', buildPrinsenhof, farPrinsenhof, { reach: 1.1, tri0: [6000, 60000], tri1: [800, 6500], outline: prinsenhofOutline, ownSilhouette: true }),
  E(PROVINCIEHUIS, 'Provinciehuis', buildProvinciehuis, farProvinciehuis, { reach: 1.2, outline: provinciehuisOutline, ownSilhouette: true }),
  // the 1995 building behind the old house carries the same name: no key of its own, its footprint row picks it (heroEntryFor)
  E(PROVINCIEHUIS_NIEUWBOUW, [], buildNieuwbouw, farNieuwbouw, { reach: 1.2, outline: nieuwbouwOutline, ownSilhouette: true }),
  E(WAREHOUSE, 'Pakhuis Overijssel', fitPlan(buildWarehouse), farWarehouse, { tri0: [4000, 60000], tri1: [600, 6500], reach: 1 }),
  // the same warehouse model, 2 m taller (3D BAG): its own entry, so each pakhuis has its real height
  E(WAREHOUSE_FRIESLAND, 'Pakhuis Friesland', fitPlan(buildWarehouse), farWarehouse, { tri0: [4000, 60000], tri1: [600, 6500], reach: 1 }),
  E(KORENBEURS, 'Korenbeurs', buildKorenbeurs, farKorenbeurs, { tri0: [6000, 60000], tri1: [800, 6500], ownSilhouette: true }),
  E(STADSSCHOUWBURG, 'Stadsschouwburg', buildStadsschouwburg, farSchouwburg, { tri0: [6000, 60000], tri1: [800, 6500], ownSilhouette: true }),
  E(PEPERBUS, 'Sint-Jozefkathedraal', buildPeperbus, farPeperbus, { reach: 1.4, tri1: [1000, 6500], ownSilhouette: true }),
  ...STEDEN_ENTRIES, // hero-steden: grote gebouwen buiten de stad Groningen (herosteden_*.js)
  ...STAD3_ENTRIES, // docs/LANDMARKS-STAD-3.md
];

const BY_KEY = new Map();
for (const e of [...HERO_ENTRIES, ...ERFGOED_ENTRIES]) for (const k of e.keys) if (!BY_KEY.has(k)) BY_KEY.set(k, e);
const BY_ID = new Map([...HERO_ENTRIES, ...ERFGOED_ENTRIES].map((e) => [e.id, e]));
const FOOTPRINTS = [...HERO_FOOTPRINTS, ...ERFGOED_FOOTPRINTS];
export const ALL_ENTRIES = [...HERO_ENTRIES, ...ERFGOED_ENTRIES]; // erfgoed: heroerfgoed_index.js (docs/LANDMARKS-HERO-ERFGOED.md)
export const heroKeys = () => [...BY_KEY.keys()];
export const heroEntry = (id) => BY_ID.get(id) || stad2Entry(id) || stationEntry(id);
// the station table row of a building (stations have no name in the map data: the place is the key; herostations_registry.js)
export { stationRowFor };
// the entry for a building: its landmark name, else its own name (the same keys landmarks3d.js uses), and only on the spot the
// footprint table gives (a "Stadhuis" in another town is not the one on the Grote Markt): the building's centre within 60 m.
const PLACE_R = 60;
const centreOf = (b) => {
  if (!b || !b.pts || b.pts.length < 3) return null;
  const pts = b.pts, n = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1] ? pts.length - 1 : pts.length; // a closing vertex is not a corner
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += pts[i][0]; y += pts[i][1]; }
  return [x / n, y / n];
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
// erfgoed footprints carry their area: a neighbour with the same name (a barn of the same farm) is another building (area within 35%)
function polygonArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a) / 2;
}
function sameSize(b, area) { return Math.abs(polygonArea(b.pts) - area) <= area * 0.35; }
// Erfgoed-hero's without a name in the map data (monumental farms, churches): found on the spot and by size (within 4 m of the mean of the outline's vertices, area within 10%: the game and the table use the same outline).
const UNNAMED = new Map();
for (const f of ERFGOED_FOOTPRINTS) if (!f.key) { const k = `${Math.floor(f.cx / 200)},${Math.floor(f.cy / 200)}`; (UNNAMED.get(k) || UNNAMED.set(k, []).get(k)).push(f); }
function unnamedEntryFor(b) {
  if (b._heroU !== undefined) return b._heroU; // the footprint of a building never changes: ask once
  const c = centreOf(b);
  if (!c) return (b._heroU = null);
  const cx = Math.floor(c[0] / 200), cy = Math.floor(c[1] / 200);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const f of UNNAMED.get(`${cx + i},${cy + j}`) || []) {
    if (Math.hypot(f.cx - c[0], f.cy - c[1]) < 4 && Math.abs(polygonArea(b.pts) - f.area) <= f.area * 0.1) return (b._heroU = BY_ID.get(f.entry) || null);
  }
  return (b._heroU = null);
}
export function heroEntryFor(b) {
  const st = stedenEntryFor(b);
  if (st) return st;
  const s2 = stad2EntryFor(b); // the buildings of herocity2_*.js: by place and size
  if (s2) return s2;
  const se = b && b.pts ? stationEntryFor(b) : null;
  if (se) return se;
  if (b && !b.landmark && !b.name) return (UNNAMED.size && b.pts && b.pts.length >= 3 ? unnamedEntryFor(b) : null) || heroEntryByPlace(b);
  const key = b && ((b.landmark && BY_KEY.has(b.landmark) && b.landmark) || (b.name && BY_KEY.has(b.name) && b.name));
  if (!key) return heroEntryByPlace(b);
  const c = centreOf(b);
  if (!c) return null;
  // the nearest footprint with this key decides the model: two buildings with one name (the old Provinciehuis and its 1995 new
  // building behind it) each get their own
  let best = null, bd = PLACE_R;
  for (const f of FOOTPRINTS) {
    if ((f.key !== key && !(f.alt && f.alt.includes(key))) || (f.area && !sameSize(b, f.area))) continue;
    const d = Math.hypot(f.x - c[0], f.y - c[1]);
    if (d < bd) { bd = d; best = f; }
  }
  return best ? heroEntry(best.entry) || BY_KEY.get(key) : null;
}
