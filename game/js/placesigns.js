// Place name boards and junction signposts on province scale
// (docs/PROVINCIE-PLAN.md 2.14, issue #73). Pure data and geometry, no scene:
// streetfurniture.js furnitureForTile calls placeSignItems per tile and the
// game draws the items (streetfurniture3d.js).
//
//   placeSignItems({ roads, towns, inTile, blocked }) -> [{ k, x, y, a, text, ... }]
//
// towns: [{ n, x, y, kind }] (worldplaces.js worldTownSigns). Items:
//   placesign: the board where a road enters a place's built-up area, on the
//     right of the traffic coming in; text: [name]; a: the travel direction;
//     `end: true` is the board for the traffic leaving (name struck through)
//   wegwijzer: een bord van de bewegwijzering (roadsigns/wayfinding.js: gerouteerd, met de echte pijlhoeken), board voor
//     roadsigns/draw.js, text de plaatsnamen; a: de rijrichting. Alleen met `tile` ({ x0, y0, size }).
// Both are deterministic: the same roads and places give the same items, in
// whichever tile or worker.

// where a place's built-up area starts, from its node (m), and the weight of a
// kind (a bigger place hides a smaller one inside its own circle)
import { wayfindingItemsIn } from './roadsigns/wayfinding.js';

export const ENTRY = { city: 2600, town: 900, village: 420, hamlet: 190 };
// a place with its own measured built-up radius (`r`, m, from the data) uses that instead of its kind's guess
export const entryOf = (t) => (t.r > 50 && t.r < 6000 ? t.r : ENTRY[t.kind]);
const RANK = { city: 0, town: 1, village: 2, hamlet: 3 };

// the roads a board stands along: not motorways (their gantries sign them)
const LOCAL = new Set(['major', 'normal', 'minor']);
const FAST = new Set(['motorway', 'trunk', 'motorway_link', 'trunk_link']);

const zAt = (r, i, t) => (r.z ? r.z[i] + (r.z[i + 1] - r.z[i]) * t : 0);

// Where the road r crosses the circle of radius R round (cx, cy) going in:
// [{ x, y, ux, uy, i, t }], travelling the way the road runs or against it.
function entries(r, cx, cy, R) {
  const P = r.pts, out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], ay = P[i][1], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, L2 = dx * dx + dy * dy;
    if (L2 < 1e-9) continue;
    // |a + t d - c|^2 = R^2
    const fx = ax - cx, fy = ay - cy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - R * R;
    const disc = b * b - 4 * L2 * c;
    if (disc < 0) continue;
    const sq = Math.sqrt(disc);
    for (const t of [(-b - sq) / (2 * L2), (-b + sq) / (2 * L2)]) {
      if (t < 0 || t >= 1) continue;
      const L = Math.sqrt(L2), x = ax + dx * t, y = ay + dy * t;
      // inward when the way along the segment gets nearer the centre
      const along = (dx * (cx - x) + dy * (cy - y)) / L;
      if (Math.abs(along) < 0.05 * L) continue;
      const fwd = along > 0;
      out.push({ x, y, ux: (fwd ? dx : -dx) / L, uy: (fwd ? dy : -dy) / L, fwd, i, t });
    }
  }
  return out;
}

const placeName = (t) => t.n || t.name || '';

// Als generator (perf, 20-12): een yield per PB_SLICE wegen, zodat de tegelbouw (streetfurniture3d.js pumpTileJobs) een tegel over beelden spreidt.
const PB_SLICE = 24;
function* placeBoardsSteps(roads, towns, add, blocked) {
  const circles = towns.filter((t) => ENTRY[t.kind] && placeName(t));
  for (const t of circles) {
    const R = entryOf(t), rank = RANK[t.kind];
    const seen = [];
    let sl = 0;
    for (const r of roads) {
      if (++sl % PB_SLICE === 0) yield;
      if (!r.pts || r.pts.length < 2 || !LOCAL.has(r.cat) || FAST.has(r.type) || r.bridge || r.tunnel) continue;
      // (a quick reject: the road's box clear of the circle)
      let near = false;
      for (const p of r.pts) if (Math.abs(p[0] - t.x) < R + 400 && Math.abs(p[1] - t.y) < R + 400) { near = true; break; }
      if (!near) continue;
      for (const e0 of entries(r, t.x, t.y, R)) {
        if (Math.abs(zAt(r, e0.i, e0.t)) > 1.5) continue;
        // inside a bigger place's own circle the board would be a second one
        if (circles.some((o) => RANK[o.kind] < rank && Math.hypot(o.x - e0.x, o.y - e0.y) < entryOf(o))) continue;
        // in: the way into the place; out: the same spot the other way, the
        // "einde bebouwde kom" board (the name struck through)
        for (const out of [false, true]) {
          // the entry's direction runs inward; a one-way road only serves its own direction
          if (r.oneway && (out ? e0.fwd : !e0.fwd)) continue;
          const e = out ? { ...e0, ux: -e0.ux, uy: -e0.uy } : e0;
          if (seen.some((s) => Math.hypot(s.x - e.x, s.y - e.y) < 30 && s.ux * e.ux + s.uy * e.uy > 0.5)) continue;
          seen.push(e);
          const off = r.width / 2 + 2.2;
          const x = e.x - e.uy * off, y = e.y + e.ux * off;
          if (blocked && blocked(r, x, y)) continue;
          add({ k: 'placesign', x, y, a: Math.atan2(e.uy, e.ux), text: [placeName(t)], v: t.kind, end: out, src: 'rule' });
        }
      }
    }
  }
}

export function placeSignItems(args) {
  const g = placeSignItemsSteps(args);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
export function* placeSignItemsSteps({ roads = [], towns = [], boardTowns = towns, inTile = () => true, blocked = null, tile = null }) {
  const out = [];
  if (!towns.length) return out;
  const add = (it) => { if (inTile(it.x, it.y)) out.push(it); };
  yield* placeBoardsSteps(roads, boardTowns, add, blocked);
  yield;
  // de wegwijzers: gerouteerd over het echte wegennet (roadsigns/wayfinding.js, de bouwstap build_wegwijzers.mjs); zonder dat bestand
  // geen wegwijzers, nooit meer een richting op kompas (docs/BEWEGWIJZERING.md)
  for (const it of tile ? wayfindingItemsIn(tile.x0, tile.y0, tile.size) : []) if (!blocked || !blocked(null, it.x, it.y)) add(it);
  return out;
}
