// Inside or outside, per place and per level (bug 28-11 "delen van het Groninger Museum zijn binnen die eigenlijk buiten zijn").
// A footprint (b.pts) is one outline, but a complex such as the museum holds open air inside it: courts with a pond, bridge decks,
// roof terraces. Pure (util.js only): no THREE, no scene, no map, so tests and the consumers of the footprint share one answer.
//
// Data a building can carry (museumplan.js attaches it for the museum):
//   b.openAreas  [{ pts, bounds }]  open ground inside the outline (a court): not a building, no roof, nothing solid
//   b.zones      { levels: { part: [{ y0, y1, zone, why }] } }  per pavilion (building:part) and level (floor, bottom up): the zone and the
//                heights it covers above the ground
//   room.zone    on a walkable room (b.rooms): 'overdekt' when the room has a roof but open sides (the bridge decks); default 'binnen'
//
// Zones: 'binnen' (closed room: indoor sound, lamps, ceiling), 'overdekt' (a roof over open sides: outdoor sound and light, shelter),
// 'buiten' (open sky: court, roof terrace, the air above a pavilion). Levels are the floors of a pavilion: 0 = begane grond
// (names: interiorfloors.js floorLabel). The interior chain (interiorfloors.js) knows two floors; a table here may list more for the
// museum's tall pavilions, but only as a flag per part and level (no rooms, no stairs): see `beyondChain`.
//
// Samen spelen: the data is fixed in the map, so every client gives the same answer; nothing goes over the net.
import { pointInPolygon, closestPointOnSegment } from './util.js';

export const ZONE = { BINNEN: 'binnen', OVERDEKT: 'overdekt', BUITEN: 'buiten' };
const ZONES = new Set(Object.values(ZONE));
export const isZone = (z) => ZONES.has(z);
// the interior chain (interiorfloors.js levelsOf) builds at most this many floors; a level above it is a flag only
export const CHAIN_LEVELS = 2;

const bbox = (pts) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
};

// open areas as { pts, bounds } (a ring that closes itself or not: both are fine)
export const makeOpenAreas = (rings) => rings.map((pts) => ({ pts, bounds: bbox(pts) }));

// The open area that holds (x, y) with at least `margin` m of open ground to its edge, or null.
export function openAreaAt(b, x, y, margin = 0) {
  const list = b && b.openAreas;
  if (!list) return null;
  for (const a of list) {
    const q = a.bounds;
    if (x < q[0] || x > q[2] || y < q[1] || y > q[3] || !pointInPolygon(x, y, a.pts)) continue;
    if (margin > 0 && edgeDistance(a.pts, x, y) < margin) continue;
    return a;
  }
  return null;
}

function edgeDistance(pts, x, y) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const d = closestPointOnSegment(x, y, pts[j][0], pts[j][1], pts[i][0], pts[i][1]).dist2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// The nearest edge point of an open area within `reach` m of (x, y): { x, y, d, inside, area } or null. For the collision:
// inside an area the walker is held off its walls, inside the solid part of the footprint the edge of the area is a way out.
export function nearestOpenEdge(b, x, y, reach = 4) {
  const list = b && b.openAreas;
  if (!list) return null;
  let best = null;
  for (const a of list) {
    const q = a.bounds;
    if (x < q[0] - reach || x > q[2] + reach || y < q[1] - reach || y > q[3] + reach) continue;
    const P = a.pts;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const cp = closestPointOnSegment(x, y, P[j][0], P[j][1], P[i][0], P[i][1]);
      if (!best || cp.dist2 < best.dist2) best = { dist2: cp.dist2, x: cp.x, y: cp.y, area: a };
    }
  }
  if (!best || best.dist2 > reach * reach) return null;
  return { x: best.x, y: best.y, d: Math.sqrt(best.dist2), inside: pointInPolygon(x, y, best.area.pts), area: best.area };
}

// the footprint of `b` without its open areas: (x, y) is under the building
export const inFootprint = (b, x, y) => pointInPolygon(x, y, b.pts) && !openAreaAt(b, x, y);

// The entry of a part's table (bottom up, { y0, y1, zone }) that holds the height `rel` (m above the building's ground), or null when
// the pavilion is not there at that height (it starts higher up, e.g. the Starck disc on the Lucchi cube).
export function levelAtHeight(levels, rel) {
  if (!levels) return null;
  for (let i = 0; i < levels.length; i++) if (rel >= levels[i].y0 && rel < levels[i].y1) return i;
  return null;
}

// the weakest shelter wins when the zones of two overlapping pavilions meet: a closed room beats a roofed deck beats open sky
const RANK = { [ZONE.BINNEN]: 2, [ZONE.OVERDEKT]: 1, [ZONE.BUITEN]: 0 };

// The zone of (x, y) at height `rel` (m above the ground; 0.5 = standing on the ground floor, 8.5 = on a deck at 8 m) of building `b`: null
// when the point is not in the footprint at all.
//   1. an open area (court)                         -> 'buiten'
//   2. a walkable room, on the ground floor (rel < 3) -> its own zone (default 'binnen')
//   3. the pavilions (parts) over the point         -> the best zone of their table at that height
//   4. no pavilion there (a gap between the parts, or above all of them): open air -> 'buiten'
// A building without parts or zones is 'binnen' everywhere in its footprint (the old rule).
export function zoneAt(b, x, y, rel = 0.5) {
  if (!b || !b.pts || !pointInPolygon(x, y, b.pts)) return null;
  if (openAreaAt(b, x, y)) return ZONE.BUITEN;
  if (rel < 3 && b.rooms) {
    for (const r of b.rooms) {
      if (r.shut) continue;
      const a = x - r.cx, c = y - r.cy;
      if (Math.abs(a * r.ux + c * r.uy) < r.hl && Math.abs(-a * r.uy + c * r.ux) < r.hw) return r.zone || ZONE.BINNEN;
    }
  }
  if (!b.parts || !b.zones) return ZONE.BINNEN;
  let best = null;
  for (const p of b.parts) {
    if (!pointInPolygon(x, y, p.pts)) continue;
    const lv = b.zones.levels[p.part];
    const i = levelAtHeight(lv, rel);
    if (i === null) continue;
    const z = lv[i].zone;
    if (best === null || RANK[z] > RANK[best]) best = z;
  }
  return best === null ? ZONE.BUITEN : best;
}

// For the player: the zone under (x, y) over the buildings the map holds there ('binnen' only counts inside a footprint).
export function zoneOnMap(map, x, y, rel = 0.5) {
  if (!map || !map.buildingsNear) return null;
  for (const b of map.buildingsNear(x, y, 0.5)) {
    const z = zoneAt(b, x, y, rel);
    if (z) return z;
  }
  return null;
}

// How many floors a building's table lists for a part, and whether any is above what the interior chain builds (a flag only).
export function levelsOfPart(b, part) {
  const lv = b && b.zones && b.zones.levels[part];
  return lv ? lv.length : 0;
}
export const beyondChain = (b, part) => !!(b && b.zones && (b.zones.levels[part] || []).some((l) => l.beyondChain));
