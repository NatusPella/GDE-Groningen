// Where the six generic rides of sidejob_bijbaan.js happen in the real world (kwaliteitsronde 0.70, #1481): farmsteads as milk
// stops and bale yards, a school as the end of the school run, and the trailer maths for the bale wagon and the towed wreck.
// Pure: only the map queries it is handed (buildingsNear, nearestRoadPoint), no three.js, so scripts/ridespots_test.mjs runs it
// in node with a fake map. Every finder returns null or [] when the tiles there are not loaded; the ride then falls back to a
// street point.

// OSM building types that read as a farm: the farmhouse, the barn and the sheds of a Groningen farmstead.
export const FARM_TYPES = new Set(['farm', 'farmhouse', 'barn', 'cowshed', 'stable', 'farm_auxiliary', 'livestock']);
export const SCHOOL_TYPES = new Set(['school', 'kindergarten']);
export const FACTORY_TYPES = new Set(['industrial', 'factory', 'warehouse', 'manufacture']);
const ROAD_REACH = 60; // m: a stop needs a drivable road this close to the building

// The mean of the corners; a closed ring repeats its first corner, that one counts once.
export function centroid(pts) {
  let m = pts.length;
  if (m > 1 && pts[0][0] === pts[m - 1][0] && pts[0][1] === pts[m - 1][1]) m--;
  let x = 0, y = 0;
  for (let i = 0; i < m; i++) { x += pts[i][0]; y += pts[i][1]; }
  return { x: x / m, y: y / m };
}

// The buildings of these types between rMin and rMax from `from`, not within `apart` m of a point in `taken`, nearest first
// (deterministic, so a test and a replay pick the same). Each with the drivable road point in front of it.
export function buildingStops(map, types, from, rMin, rMax, { taken = [], apart = 80, max = 12 } = {}) {
  if (!map || typeof map.buildingsNear !== 'function' || typeof map.nearestRoadPoint !== 'function') return [];
  const seen = new Set();
  const out = [];
  for (const b of map.buildingsNear(from.x, from.y, rMax) || []) {
    if (!b || seen.has(b) || !types.has(b.type) || !b.pts || b.pts.length < 3) continue;
    seen.add(b);
    const c = centroid(b.pts);
    const d = Math.hypot(c.x - from.x, c.y - from.y);
    if (!(d >= rMin && d <= rMax)) continue;
    if (taken.some((q) => Math.hypot(q.x - c.x, q.y - c.y) < apart)) continue;
    out.push({ c, d });
  }
  out.sort((a, b) => a.d - b.d);
  const stops = [];
  for (const { c, d } of out) {
    if (stops.length >= max) break;
    const rp = map.nearestRoadPoint(c.x, c.y, ROAD_REACH, true);
    if (!rp || !Number.isFinite(rp.x) || Math.hypot(rp.x - c.x, rp.y - c.y) > ROAD_REACH) continue;
    if (stops.some((q) => Math.hypot(q.x - rp.x, q.y - rp.y) < apart)) continue;
    stops.push({ x: rp.x, y: rp.y, road: rp.road || null, gebouw: c, d });
  }
  return stops;
}

// A chain of n farm stops, each 220-600 m from the one before (the same leg length as the street points of the ride).
// pick(count) chooses among the candidates (default: the nearest, so the order is stable). Shorter than n when the
// countryside around is not loaded or has too few farms.
export function farmChain(map, from, n, pick = null) {
  const out = [];
  let at = from;
  for (let k = 0; k < n; k++) {
    const c = buildingStops(map, FARM_TYPES, at, 220, 600, { taken: [from, ...out], apart: 120, max: 6 });
    if (!c.length) break;
    const s = pick ? c[Math.min(c.length - 1, Math.max(0, pick(c.length) | 0))] : c[0];
    out.push(s);
    at = s;
  }
  return out;
}

// The nearest building of these types between rMin and r from `from` (the school at the end of the school run, the dairy), or null.
export function nearestOfType(map, types, from, r, rMin = 150) {
  const s = buildingStops(map, types, from, rMin, r, { max: 1 });
  return s.length ? s[0] : null;
}

// --- trailers --------------------------------------------------------------------------------------
// A trailer hangs on the hitch behind the towing vehicle and is pulled, not pushed: its heading turns towards the hitch
// (the classic tractor-trailer relation, the same idea as vehicle/trailer.js for the articulated bus). Angles in the
// world frame of vehicle.js (angle = atan2(dy, dx) of the heading).
export function hitchOf(v, gap = 0.3) {
  const back = (v.model ? v.model.len : 4) / 2 + gap;
  return { x: v.x - Math.cos(v.angle) * back, y: v.y - Math.sin(v.angle) * back };
}
// t = { x, y, angle }: the trailer centre; bar = m from the trailer centre to its eye on the hitch.
export function pullTrailer(t, hitch, bar) {
  const dx = hitch.x - t.x, dy = hitch.y - t.y;
  if (Math.hypot(dx, dy) > 1e-6) t.angle = Math.atan2(dy, dx);
  t.x = hitch.x - Math.cos(t.angle) * bar;
  t.y = hitch.y - Math.sin(t.angle) * bar;
  return t;
}
// A fresh trailer straight behind the vehicle.
export function trailerBehind(v, bar, gap = 0.3) {
  const h = hitchOf(v, gap);
  return { x: h.x - Math.cos(v.angle) * bar, y: h.y - Math.sin(v.angle) * bar, angle: v.angle };
}
// Where a bale that slides off lands: beside the wagon on the outside of the bend (side +1 = left of the heading).
export function baleDrop(t, side = 1, k = 0) {
  const nx = -Math.sin(t.angle), ny = Math.cos(t.angle);
  const along = -1.5 + (k % 4) * 1.1;
  return { x: t.x + nx * side * 2.2 + Math.cos(t.angle) * along, y: t.y + ny * side * 2.2 + Math.sin(t.angle) * along };
}
// A point `back` m behind a parked car along its heading, and the spot where a tow truck stops in front of it.
export function towStop(w, truckLen = 5.4, gap = 1) {
  const off = (w.model ? w.model.len : 4.3) / 2 + gap + truckLen / 2;
  return { x: w.x + Math.cos(w.angle) * off, y: w.y + Math.sin(w.angle) * off };
}
