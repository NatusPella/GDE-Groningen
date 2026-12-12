// De voetafdruk van de House of Groningen, op één plek (#1554, aanvulling eigenaar 12-12: op bepaalde LOD's clipt de flat door de garage).
// De OSM-rij (way 749915414) is toren plus parkeerplint in één polygoon; het spel tekent de plint zelf (de garage, home3d.js) en de toren
// alleen als HOME_TOWER. Alle LOD's (de detailstreamer, de verre laag farlod.js, een opnieuw gestroomde tegel) lezen dezelfde rij: elke rij
// die hier door reshapeHomeTowerRow gaat, wordt HOME_TOWER. Puur: geen scene, geen kaart. scripts/home_lod_audit.mjs controleert het per LOD.
import { pointInPolygon } from './polygon.js';

export const HOME_TOWER = [[-1303.66, -1090.58], [-1291.84, -1097.21], [-1285.79, -1100.63], [-1272.27, -1076.59], [-1290.35, -1066.43]];
export const HOME_PLINTH = [[-1319.65, -1081.66], [-1303.66, -1090.58], [-1290.35, -1066.43], [-1292.23, -1065.4], [-1293.33, -1064.77], [-1291.22, -1058.16], [-1290.79, -1056.76], [-1309.84, -1051.02]];
export const HOME_PROBE = [-1289.19, -1082.05]; // een punt in de toren
export const GARAGE_HEIGHT = 3.4;               // m: de plint (home.js GARAGE_H)

export const boundsOfRing = (pts) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of pts) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
  return [a, b, c, d];
};

// is this building row the House of Groningen (as OSM has it: tower and plinth in one footprint, or already the tower alone)
export const isHomeTowerRow = (b) => !!b && Array.isArray(b.pts) && (b.h || 0) >= 12 && pointInPolygon(HOME_PROBE[0], HOME_PROBE[1], b.pts);

// Makes the row the tower alone. Idempotent; true when it changed the row. The caller keeps its own grids: the new ring lies inside the old one.
export function reshapeHomeTowerRow(b) {
  if (!isHomeTowerRow(b) || b._homeTower) return false;
  b.pts = HOME_TOWER.map((p) => [...p]);
  b.bounds = boundsOfRing(b.pts);
  b._geo3dParts = null;
  b._ring = null;
  b._homeTower = true;
  return true;
}

// Area (m2) where two rings overlap, by a 0.25 m sampling grid inside the bounds of both (exact enough for the 3 cm tolerance of a shared edge).
export function overlapArea(A, B, step = 0.25) {
  const a = boundsOfRing(A), c = boundsOfRing(B);
  const x0 = Math.max(a[0], c[0]), y0 = Math.max(a[1], c[1]), x1 = Math.min(a[2], c[2]), y1 = Math.min(a[3], c[3]);
  if (x0 >= x1 || y0 >= y1) return 0;
  let n = 0;
  for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) if (pointInPolygon(x, y, A) && pointInPolygon(x, y, B)) n++;
  return n * step * step;
}
