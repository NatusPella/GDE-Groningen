// When is a place goal reached (S7, #1479, reizen-audit K2)? Within REACH_M of the pin, as before. A pin in a building (a landmark,
// a market hall, a station) can never be reached that way: the route stops at the facade (routing.js trimPathEnd) and nobody can
// stand in the hall. Then the facade counts: within REACH_M of the outline of the building that holds the pin. Pure, no DOM; goal.js
// asks it every frame with the building it looked up once per goal. scripts/goalreach_test.mjs.
import { pointInPolygon, closestPointOnSegment } from './util.js';

export const REACH_M = 8;

// The footprint that holds (x, y), or null. map: GameMap (buildingsNear).
export function goalBuilding(map, x, y) {
  if (!map || typeof map.buildingsNear !== 'function' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const list = map.buildingsNear(x, y, 1) || [];
  return list.find((b) => {
    if (!b || !Array.isArray(b.pts) || b.pts.length < 3) return false;
    const bb = b.bounds;
    if (bb && !(x >= bb[0] && x <= bb[2] && y >= bb[1] && y <= bb[3])) return false;
    return pointInPolygon(x, y, b.pts);
  }) || null;
}

// The distance from (x, y) to the outline of a footprint (0 on the wall, also inside).
export function outlineDistance(b, x, y) {
  const pts = b && b.pts;
  if (!Array.isArray(pts) || pts.length < 2) return Infinity;
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length];
    const cp = closestPointOnSegment(x, y, a[0], a[1], c[0], c[1]);
    if (cp.dist2 < best) best = cp.dist2;
  }
  return Math.sqrt(best);
}

// goal { x, y }, p { x, y }, building: goalBuilding() of the pin (or null).
export function placeReached(goal, p, building = null, reach = REACH_M) {
  if (!goal || !p) return false;
  if (Math.hypot(goal.x - p.x, goal.y - p.y) < reach) return true;
  return !!building && outlineDistance(building, p.x, p.y) < reach;
}
