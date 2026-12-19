// Trees at their real place (#1460, docs/BOMEN-REALISME.md): the placement rules the world builder's greenery hook
// (builderhooks.js) uses for the areas OSM maps without single trees, and the merge of the AHN crown model
// (scripts/world/canopy_trees.mjs) with the mapped trees. Build-only (scripts/lib/buildonly.mjs): the game reads the
// result from the tiles. Pure: no THREE, no DOM, no map; deterministic (a hash of the position, never Math.random), so
// every build and every player gets the same trees.
//
// The order of trust: a mapped tree (OSM natural=tree, tree_row) > a crown of the AHN canopy model (DSM minus DTM) >
// a rule for the area it stands in (wood, scrub, orchard, park, garden, a farmyard's belt, a back garden). Where the
// tile has the canopy model the area rules are not used: the model has the real trees.
import { fillPolygon, hash2 } from './greenery.js';
import { pointInPolygon as inPoly, segDist } from './util.js';

// The area rules. spacing: m between two trees of the jittered grid (greenery.js fillPolygon), open: the share left open
// as glades, h: the height range in dm where the species' own range is wrong for the place (a scrub is low, a fruit tree in
// an orchard is pruned low). orchard: rows `row` m apart, a tree every `step` m. belt: a tree every `step` m, `inset` m
// inside the farmyard's edge. yard: a back garden tree on the grid where the spot is at least `back` m from a road (behind
// the house) and the hash is below `share`.
export const GROVE_RULES = Object.freeze({
  forest: { spacing: 9 },
  cemetery: { spacing: 18, open: 0.3, salt: 7 },
  scrub: { spacing: 11, open: 0.35, salt: 5, h: [35, 75] },
  park: { spacing: 22, open: 0.45, salt: 11 },
  garden: { spacing: 16, open: 0.4, salt: 13 },
  orchard: { row: 9, step: 6, h: [35, 55] },
  belt: { step: 7, inset: 3 },
  yard: { spacing: 18, share: 0.35, back: 9 },
});

// The densities (trees per hectare) the rules can give at most, and the band a filled area of a class must fall in
// (scripts/world/boomrealisme_audit.mjs): the grid density minus what roads, houses, water and glades take. Only the trees
// the rules put down count (a park full of mapped trees gets few more).
export const DENSITY_BANDS = Object.freeze({
  forest: [35, 135],
  cemetery: [6, 40],
  scrub: [12, 90],
  orchard: [60, 200],
  park: [1, 30],
  garden: [1, 45],
  yard: [0.5, 12],
});

// One tile holds at most this many trees of its own (builderhooks.js FILL_GID0: 4096 ids per tile); the budget test
// (scripts/treeplacement_test.mjs) holds every rule under it and under the densest class (a wood, 9 m).
export const TILE_TREE_CAP = 4095;
export const MAX_DENSITY_HA = 200;

// --------------------------------------------------------------- spatial lookups

// A grid of the segments of lines or rings, for the distances the placement asks thousands of times per tile.
// items: [{ pts }]; closed: the rings close (water, buildings: also point-in-polygon).
export function segmentIndex(items, { cell = 24, closed = false } = {}) {
  const grid = new Map();
  const put = (k, v) => { const a = grid.get(k); if (a) a.push(v); else grid.set(k, [v]); };
  items.forEach((it, n) => {
    const P = it.pts || [];
    const m = closed ? P.length : P.length - 1;
    for (let q = 0; q < m; q++) {
      const a = P[q], b = P[(q + 1) % P.length];
      const i0 = Math.floor(Math.min(a[0], b[0]) / cell), i1 = Math.floor(Math.max(a[0], b[0]) / cell);
      const j0 = Math.floor(Math.min(a[1], b[1]) / cell), j1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) put(i * 100003 + j, [a[0], a[1], b[0], b[1], n]);
    }
  });
  // the polygons by their box, for inside()
  const boxes = closed ? items.map((it) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of it.pts || []) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    return [x0, y0, x1, y1];
  }) : null;
  const boxGrid = new Map();
  if (closed) boxes.forEach((b, n) => {
    for (let i = Math.floor(b[0] / cell); i <= Math.floor(b[2] / cell); i++) for (let j = Math.floor(b[1] / cell); j <= Math.floor(b[3] / cell); j++) {
      const a = boxGrid.get(i * 100003 + j); if (a) a.push(n); else boxGrid.set(i * 100003 + j, [n]);
    }
  });
  return {
    // the distance from (x, y) to the nearest segment within r (Infinity past r); pad(n): a width per item (a road's half width)
    dist(x, y, r, pad = null) {
      let best = Infinity;
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) for (let j = Math.floor((y - r) / cell); j <= Math.floor((y + r) / cell); j++) {
        for (const s of grid.get(i * 100003 + j) || []) {
          const d = segDist(x, y, s[0], s[1], s[2], s[3]) - (pad ? pad(s[4]) : 0);
          if (d < best) best = d;
        }
      }
      return best <= r ? best : Infinity;
    },
    // the item of the nearest segment within r (pad as for dist), or -1
    nearest(x, y, r, pad = null) {
      let best = r, k = -1;
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) for (let j = Math.floor((y - r) / cell); j <= Math.floor((y + r) / cell); j++) {
        for (const s of grid.get(i * 100003 + j) || []) {
          const d = segDist(x, y, s[0], s[1], s[2], s[3]) - (pad ? pad(s[4]) : 0);
          if (d < best) { best = d; k = s[4]; }
        }
      }
      return k;
    },
    inside(x, y) {
      if (!closed) return false;
      for (const n of boxGrid.get(Math.floor(x / cell) * 100003 + Math.floor(y / cell)) || []) {
        const b = boxes[n];
        if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inPoly(x, y, items[n].pts)) return true;
      }
      return false;
    },
    // the item whose polygon holds (x, y), or null
    which(x, y) {
      if (!closed) return null;
      for (const n of boxGrid.get(Math.floor(x / cell) * 100003 + Math.floor(y / cell)) || []) {
        const b = boxes[n];
        if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inPoly(x, y, items[n].pts)) return items[n];
      }
      return null;
    },
  };
}

// --------------------------------------------------------------- the area rules

const ringArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const polygonArea = (P) => Math.abs(ringArea(P));

// The direction of an orchard's rows: its longest edge, as [x, y, angle] (a point of the edge and the angle in radians).
// worldbuilder.js takes it from the whole outline, before the tile edge cuts it, so both halves of a cut orchard keep
// the same rows.
export function orchardAxis(P) {
  let best = -1, axis = null;
  for (let i = 0; i < P.length - 1; i++) {
    const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
    if (L > best) { best = L; axis = [P[i][0], P[i][1], Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0])]; }
  }
  return best >= 1 ? axis.map((v, k) => (k < 2 ? Math.round(v * 100) / 100 : Math.round(v * 1e4) / 1e4)) : null;
}

// An orchard: straight rows along its axis (orchardAxis, from the whole outline), `row` m apart, a tree every `step` m;
// the grid's origin is a hash of the axis, the same on both sides of a tile edge.
export function orchardRows(P, { row = GROVE_RULES.orchard.row, step = GROVE_RULES.orchard.step, keep = () => true, axis = null } = {}) {
  const ax = axis || orchardAxis(P);
  if (!ax) return [];
  const a = [ax[0], ax[1]];
  const ux = Math.cos(ax[2]), uy = Math.sin(ax[2]), vx = -uy, vy = ux;
  const o = hash2(Math.round(ax[2] * 1000), a[0] * 0.01 + a[1] * 0.007);
  let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (const p of P) {
    const s = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy, t = (p[0] - a[0]) * vx + (p[1] - a[1]) * vy;
    s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t);
  }
  const out = [];
  for (let r = Math.floor(t0 / row); r <= Math.ceil(t1 / row); r++) {
    const t = (r + 0.5) * row;
    for (let c = Math.floor(s0 / step); c <= Math.ceil(s1 / step); c++) {
      const s = (c + o) * step;
      const x = a[0] + ux * s + vx * t, y = a[1] + uy * s + vy * t;
      if (!inPoly(x, y, P) || !keep(x, y)) continue;
      out.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    }
  }
  return out;
}

// A farmyard's tree belt (an erfsingel): trees every `step` m, `inset` m inside the yard's edge; skip(x, y) leaves a
// stretch open (the yard's side on the road, where the drive and the front of the farm are); cut(a, b): an edge the tile
// edge made (no belt there: the yard goes on in the next tile).
export function beltAlong(P, { step = GROVE_RULES.belt.step, inset = GROVE_RULES.belt.inset, keep = () => true, skip = () => false, cut = () => false } = {}) {
  const ccw = ringArea(P) > 0;
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1];
    const L = Math.hypot(bx - ax, by - ay);
    if (L < step || cut(P[i], P[i + 1])) continue;
    const ux = (bx - ax) / L, uy = (by - ay) / L;
    // the inward normal: left of the edge for a counter-clockwise ring
    const nx = ccw ? -uy : uy, ny = ccw ? ux : -ux;
    const n = Math.floor(L / step);
    const off = (L - (n - 1) * step) / 2;
    for (let k = 0; k < n; k++) {
      const s = off + k * step;
      const x = ax + ux * s + nx * inset, y = ay + uy * s + ny * inset;
      if (!inPoly(x, y, P) || skip(x, y) || !keep(x, y)) continue;
      out.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    }
  }
  return out;
}

// Back gardens: on an 18 m jittered grid in a residential area, where the spot is clear (keep), at least `back` m from
// a road (behind the house, not in the front garden or on the pavement) and the hash of the spot is below `share`.
export function yardTrees(P, { spacing = GROVE_RULES.yard.spacing, share = GROVE_RULES.yard.share, back = GROVE_RULES.yard.back, keep = () => true, roadDist = () => Infinity, salt = 17 } = {}) {
  return fillPolygon(P, {
    spacing, salt,
    keep: (x, y) => hash2(x * 0.31 + 5.3, y * 0.29 - 2.1) < share && roadDist(x, y) >= back && keep(x, y),
  });
}

// A height (dm) in a rule's range `h` from a hash, or null (the species' own range, greenery.js heightFor)
export const ruleHeight = (rule, h) => (rule && rule.h ? Math.round(rule.h[0] + (rule.h[1] - rule.h[0]) * h) : null);

// --------------------------------------------------------------- the AHN crowns

// The crowns of the canopy model against the mapped trees: a crown within max(2.5 m, 0.6 x its radius) of a mapped tree is
// that tree (it gives it its measured height when OSM has none); the rest are trees OSM does not have. mapped: [[x, y]];
// crowns: [{ x, y, h (m), r (m) }]. -> { heightOf: Map(mapped index -> dm), extra: [crown] }
export function mergeCrowns(mapped, crowns, cell = 8) {
  const grid = new Map();
  mapped.forEach((t, i) => { const k = Math.floor(t[0] / cell) * 100003 + Math.floor(t[1] / cell); const a = grid.get(k); if (a) a.push(i); else grid.set(k, [i]); });
  const heightOf = new Map(), extra = [];
  for (const c of crowns) {
    const R = Math.max(2.5, 0.6 * (c.r || 0));
    let hit = -1, hd = R;
    for (let i = Math.floor((c.x - R) / cell); i <= Math.floor((c.x + R) / cell); i++) for (let j = Math.floor((c.y - R) / cell); j <= Math.floor((c.y + R) / cell); j++) {
      for (const n of grid.get(i * 100003 + j) || []) { const d = Math.hypot(mapped[n][0] - c.x, mapped[n][1] - c.y); if (d < hd) { hd = d; hit = n; } }
    }
    if (hit >= 0) { if (!heightOf.has(hit)) heightOf.set(hit, Math.round(c.h * 10)); } else extra.push(c);
  }
  return { heightOf, extra };
}

// A crown that is tall and narrow (radius under 0.18 x the height, over 14 m: a poplar of 25 m is ~3 m wide each way, a
// lime of 18 m ~5 m) is a poplar; else null (the place decides).
export const speciesHintFromCrown = (h, r) => (h > 14 && r > 0 && r < 0.18 * h ? 'populier' : null);

// The height (dm) the tile row keeps for a measured height (m): within what the game draws (3 to 45 m)
export const crownHeightDm = (h) => Math.max(30, Math.min(450, Math.round(h * 10)));
