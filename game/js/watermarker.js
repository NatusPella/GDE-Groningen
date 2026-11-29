// Waypoints on the water (29-11, "soms gaan waypoints op het water niet goed"): the pure rules a ring, beacon or goal over water follows,
// shared by the scenes and by scripts/water_waypoints_audit.mjs. Pure: no scene, no DOM.
//   markerBaseY(map, x, y, z)  the height a beacon stands on: its own z, else the water surface where it is over open water (not on a
//                              bridge deck), else street level 0. A beacon on 0 over the boezem (-2.3 m) hung 2.3 m above the water.
//   minReachRadius(model)      the least reach radius a boat can still hit: about 3/4 of its turning circle at 60% of its top speed
//   reachProblem(spec)         what is wrong with a goal's radius for a boat, or null
import { waterPolyAt, waterSurfaceAt, BRIDGE_DRY } from './waterlevels.js';
import { BOAT_KINDS } from './boattypes.js';

let memo = { map: null, x: NaN, y: NaN, v: 0 };

export function markerBaseY(map, x, y, z) {
  if (Number.isFinite(z)) return z;
  if (!map || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
  if (memo.map === map && memo.x === x && memo.y === y) return memo.v;
  let v = 0;
  try { if (waterPolyAt(map, x, y, undefined, BRIDGE_DRY)) v = waterSurfaceAt(map, x, y); } catch (e) { v = 0; }
  memo = { map, x, y, v };
  return v;
}

export function minReachRadius(model) {
  const m = typeof model === 'string' ? BOAT_KINDS[model] : model;
  if (!m) return 3;
  const v = 0.6 * (m.playerTop || m.maxSpeed || 4), turn = m.turnRate || 1;
  return Math.max(3, 0.75 * v / turn);
}

export function reachProblem({ radius, model, dock = false }) {
  if (!Number.isFinite(radius) || radius <= 0) return 'geen straal';
  const least = minReachRadius(model);
  if (radius < least) return `straal ${radius} m kleiner dan de draaicirkel (${least.toFixed(1)} m)`;
  if (dock && radius > 60) return `aanlegstraal ${radius} m is te ruim voor een kade`;
  return null;
}
