// Tile preparation off the main thread (v0.77 B2): the pure part of TileWorld.addTileSteps that needs only the rows of one tile.
// Runs in tileworker.js right after the decode, and the answer travels with the tile as typed arrays (cheap to clone):
//  - `bnd`  : Float64Array(4 * rows), [minx, miny, maxx, maxy] per row of a section that gets obj.bounds (buildings, roads, water,
//             green, rails, parcels); NaN when the main thread must work it out itself (a row without points, a ditch whose ribbon the
//             main thread repairs before it takes the box).
//  - `twins`: Uint32Array of the water rows that another row of the same tile covers (waterdupes.js dropWaterDuplicates, O(n^2)
//             over the rows of a tile; the name merge it does on the kept row happens here, on the row that travels back).
// Boundary: this file is pure data in, data out: no THREE, no DOM, no map state. What needs the map (markDryRoad, propfilter, the
// grids, greenery trimming, the signal flag of junctions) stays on the main thread in tileworld.js.
// The main thread uses the arrays only when they are there; a tile without them (the fallback decoder, an overlay, ?perfoff=werkerbouw)
// is handled by the old code. Samen spelen: every player streams his own tiles the same way; nothing goes over the net.
import { SECTION } from '../gdt.js';
import { dropWaterDuplicates } from '../waterdupes.js';

const BOUNDS_TYPES = new Set([SECTION.BUILDINGS, SECTION.ROADS, SECTION.WATER, SECTION.GREEN, SECTION.RAILS, SECTION.PARCELS]);

// the same arithmetic as util.js polygonBounds
function boxOf(pts, out, o) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0], y = pts[i][1];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  out[o] = x0; out[o + 1] = y0; out[o + 2] = x1; out[o + 3] = y1;
}

// Adds `bnd` and `twins` to the sections of the tile (in place) and returns it; `ms` is the time spent (for the worker counters).
export function prepareTile(tile, now = () => performance.now()) {
  const t0 = now();
  for (const s of tile.sections) {
    if (!BOUNDS_TYPES.has(s.type) || !Array.isArray(s.rows)) continue;
    const rows = s.rows;
    if (s.type === SECTION.WATER && rows.length > 1) {
      const dropped = dropWaterDuplicates(rows);
      if (dropped.size) { const idx = []; for (let k = 0; k < rows.length; k++) if (dropped.has(rows[k])) idx.push(k); s.twins = Uint32Array.from(idx); }
    }
    const bnd = new Float64Array(rows.length * 4);
    for (let k = 0; k < rows.length; k++) {
      const r = rows[k];
      // a ditch's ribbon is repaired by the main thread before it takes the box (tileworld.js repairRibbonRing)
      if (!r || !r.pts || (s.type === SECTION.WATER && r.kind === 'sloot')) { bnd[4 * k] = NaN; continue; }
      boxOf(r.pts, bnd, 4 * k);
    }
    s.bnd = bnd;
  }
  return { tile, ms: now() - t0 };
}

// The main thread's side: the box of row k of a section, or null when it has to work it out (no prepared array, or NaN).
export function preparedBounds(section, k) {
  const b = section.bnd;
  if (!b) return null;
  const o = 4 * k;
  return b[o] === b[o] ? [b[o], b[o + 1], b[o + 2], b[o + 3]] : null;
}

// The water rows of a section the worker found covered by another (a Set of the row objects), or null when it did not look.
export function preparedTwins(section) {
  if (!section.bnd) return null; // a tile the worker prepared always carries bnd; without it the main thread asks waterdupes itself
  const t = section.twins;
  return new Set(t ? Array.from(t, (i) => section.rows[i]) : []);
}
