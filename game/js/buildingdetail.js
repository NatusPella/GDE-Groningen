import { GeoBuilder } from './pixelart3d.js';
import { perfOff } from './devflags.js';

// Building detail package (v077-x, "meer polygonen" for houses and shops): what sits on top of the facade detail of
// models3d_buildings.js buildDetailGeometry. A data-driven package per era x archetype says which parts a building gets
// (gutters, downpipes, ridge cap, bargeboards, casings with depth, shutters, floor bands, water table, steps and a door
// surround, bay windows, balconies with railings, garage doors, chimney pots); buildGebouwdetail() draws them from the
// facts the generator recorded while it placed windows, doors and the roof (a "rec"). Everything is procedural at build
// time (no tile bytes), deterministic per building (same seed, same package: every player in Samen spelen sees the same
// street) and bounded: a triangle cap per building and per quality level.
//
// LOD: the geometry is its own mesh (models3d_buildings.js wraps it in a THREE.LOD): drawn inside the level's distance
// (hoog 80 m, middel 60 m), nothing at all beyond it and on 'laag'. ?perfoff=gebouwdetail switches the whole package off.
// era: 0 unknown, 1 before 1900, 2 1900-44, 3 1945-69, 4 1970-89, 5 from 1990 (eraOf in buildingtype.js).

// Two material groups only: vertex colours (everything, also the bay's walls and roof) and glass. One draw call per building in range
// (the LOD mesh is not part of the static batcher of staticbatch3d.js, which only merges plain mesh children).
const G_DETAIL = 0, G_GLASS = 1, G_WALL = 0, G_ROOF = 0;

// Per quality level (settings.js QUALITY_PRESETS): the LOD0 distance, the triangle cap per building and which tier of parts.
export const DETAIL_LEVELS = {
  laag: { dist: 0, cap: 0, tier: 0 },
  middel: { dist: 60, cap: 900, tier: 1 },
  hoog: { dist: 80, cap: 1800, tier: 2 },
};
// The bound for everything in view at once (the owner's norm: <= 150.000 extra triangles); the budget test measures a street against it.
export const SCENE_TRI_BUDGET = 150000;
export const BUILD_MS_BUDGET = 4; // per building, in slices (the streaming budget slices the builds)

let levelName = 'hoog';
export function setBuildingDetailLevel(name) { levelName = DETAIL_LEVELS[name] ? name : 'hoog'; }
export const buildingDetailLevel = () => DETAIL_LEVELS[levelName];
export const buildingDetailOn = () => DETAIL_LEVELS[levelName].dist > 0 && !perfOff('gebouwdetail');

// --- the package: era x archetype -> [part, probability, tier] ---------------------------------------------------------
// tier 1: in middel and hoog; tier 2: hoog only. Order is priority: the cap cuts from the end.
const P = (part, p = 1, tier = 1) => [part, p, tier];
const OLD_HOUSE = [P('goot'), P('pijp'), P('nokpan'), P('kozijn'), P('stoep'), P('deurlijst', 0.85), P('plint'), P('gevelband', 0.8), P('windveer', 1, 2), P('luiken', 0.4, 2), P('erker', 0.45, 2), P('potten', 0.8, 2)];
export const PACKAGES = {
  house: {
    0: [P('goot'), P('pijp'), P('nokpan'), P('kozijn'), P('stoep'), P('plint'), P('windveer', 1, 2), P('potten', 0.5, 2)],
    1: OLD_HOUSE,
    2: OLD_HOUSE.map(([n, p, t]) => (n === 'luiken' ? [n, 0.2, t] : n === 'erker' ? [n, 0.35, t] : [n, p, t])),
    3: [P('goot'), P('pijp'), P('nokpan'), P('kozijn'), P('stoep'), P('plint', 0.7), P('luifel', 0.5), P('windveer', 1, 2), P('potten', 0.5, 2)],
    4: [P('goot'), P('pijp'), P('nokpan'), P('kozijn'), P('stoep'), P('luifel', 0.5), P('garage', 0.55, 2), P('windveer', 1, 2)],
    5: [P('goot'), P('pijp'), P('nokpan'), P('kozijn'), P('stoep'), P('luifel', 0.6), P('garage', 0.6, 2), P('windveer', 1, 2)],
  },
  apartments: {
    0: [P('goot'), P('kozijn'), P('plint'), P('stoep'), P('balkon', 0.4, 2)],
    1: [P('goot'), P('kozijn'), P('plint'), P('stoep'), P('deurlijst', 0.8), P('nokpan')],
    2: [P('goot'), P('kozijn'), P('plint'), P('stoep'), P('deurlijst', 0.6), P('balkon', 0.3, 2)],
    3: [P('goot'), P('kozijn'), P('plint', 0.6), P('stoep'), P('balkon', 0.7, 2)],
    4: [P('goot'), P('kozijn'), P('stoep'), P('balkon', 0.8, 2)],
    5: [P('goot'), P('kozijn'), P('stoep'), P('balkon', 0.9, 2)],
  },
  retail: {
    0: [P('goot'), P('kozijn'), P('plint'), P('nokpan')],
    1: [P('goot'), P('pijp'), P('kozijn'), P('plint'), P('gevelband', 0.7), P('nokpan'), P('windveer', 1, 2)],
    2: [P('goot'), P('pijp'), P('kozijn'), P('plint'), P('gevelband', 0.6), P('nokpan')],
    3: [P('goot'), P('kozijn'), P('plint', 0.5)],
    4: [P('goot'), P('kozijn')],
    5: [P('goot'), P('kozijn')],
  },
  generic: { 0: [P('goot'), P('kozijn', 0.7), P('plint', 0.6), P('nokpan')] },
  industrial: {}, church: {}, houseboat: {},
};
export function packageFor(archetype, era = 0) {
  const t = PACKAGES[archetype];
  if (!t) return [];
  return t[era] || t[0] || [];
}

// A deterministic 0..1 per (seed, k): the same building always gets the same package.
function unit(seed, k) {
  let h = Math.imul((Math.floor(seed * 1000) ^ 0x9e3779b9) >>> 0, 2654435761) ^ Math.imul(k + 1, 40503);
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16;
  return ((h >>> 0) % 100000) / 100000;
}

// Which parts this building gets: the package filtered by tier and by its probabilities. Pure, no geometry.
export function choosePartsFor({ archetype = 'house', era = 0, hist = false, seed = 0, tier = 2 } = {}) {
  const e = hist && (era === 0 || era > 2) ? 1 : era;
  const out = [];
  packageFor(archetype, e).forEach(([part, p, t], i) => {
    if (t > tier) return;
    if (unit(seed, i + 1) <= p) out.push(part);
  });
  return out;
}

// --- little geometry helpers on a footprint edge (same frame as models3d_buildings.js wallBox) -----------------------------
const FRONT = 1, TOP = 2, BOTTOM = 4, SIDES = 8, ALL = 15;
const wp = (e, s, y, d) => [e.ax + e.tx * s + e.nx * d, y, e.ay + e.ty * s + e.ny * d];
function wbox(X, e, s0, s1, y0, y1, d0, d1, color, group = G_DETAIL, faces = FRONT | TOP | SIDES) {
  const n = [e.nx, 0, e.ny], t = [e.tx, 0, e.ty];
  if (faces & FRONT) X.quadOut(wp(e, s0, y0, d1), wp(e, s1, y0, d1), wp(e, s1, y1, d1), wp(e, s0, y1, d1), n, color, group);
  if (faces & TOP) X.quadOut(wp(e, s0, y1, d0), wp(e, s1, y1, d0), wp(e, s1, y1, d1), wp(e, s0, y1, d1), [0, 1, 0], color, group);
  if (faces & BOTTOM) X.quadOut(wp(e, s0, y0, d0), wp(e, s1, y0, d0), wp(e, s1, y0, d1), wp(e, s0, y0, d1), [0, -1, 0], color, group);
  if (faces & SIDES) {
    X.quadOut(wp(e, s0, y0, d0), wp(e, s0, y0, d1), wp(e, s0, y1, d1), wp(e, s0, y1, d0), [-t[0], 0, -t[2]], color, group);
    X.quadOut(wp(e, s1, y0, d0), wp(e, s1, y0, d1), wp(e, s1, y1, d1), wp(e, s1, y1, d0), t, color, group);
  }
}
function wquad(X, e, s0, s1, y0, y1, d, color, group = G_DETAIL) {
  X.quadOut(wp(e, s0, y0, d), wp(e, s1, y0, d), wp(e, s1, y1, d), wp(e, s0, y1, d), [e.nx, 0, e.ny], color, group);
}
// a closed box in the roof frame R (a along the ridge, c across it)
function rbox(X, R, a0, a1, c0, c1, y0, y1, color, group = G_DETAIL) {
  const P0 = (a, c, y) => R.P(a, c, y);
  const Ax = [R.A[0], 0, R.A[2]], Cx = [R.C[0], 0, R.C[2]];
  X.quadOut(P0(a0, c1, y0), P0(a1, c1, y0), P0(a1, c1, y1), P0(a0, c1, y1), Cx, color, group);
  X.quadOut(P0(a0, c0, y0), P0(a1, c0, y0), P0(a1, c0, y1), P0(a0, c0, y1), [-Cx[0], 0, -Cx[2]], color, group);
  X.quadOut(P0(a0, c0, y1), P0(a1, c0, y1), P0(a1, c1, y1), P0(a0, c1, y1), [0, 1, 0], color, group);
  X.quadOut(P0(a0, c0, y0), P0(a1, c0, y0), P0(a1, c1, y0), P0(a0, c1, y0), [0, -1, 0], color, group);
  X.quadOut(P0(a1, c0, y0), P0(a1, c1, y0), P0(a1, c1, y1), P0(a1, c0, y1), Ax, color, group);
  X.quadOut(P0(a0, c0, y0), P0(a0, c1, y0), P0(a0, c1, y1), P0(a0, c0, y1), [-Ax[0], 0, -Ax[2]], color, group);
}
// a vertical box on the ground plane (x, z world), for pots and posts
function pbox(X, x, z, y0, y1, hw, color, group = G_DETAIL) {
  const q = (a, b, c, d, o) => X.quadOut(a, b, c, d, o, color, group);
  q([x - hw, y0, z + hw], [x + hw, y0, z + hw], [x + hw, y1, z + hw], [x - hw, y1, z + hw], [0, 0, 1]);
  q([x - hw, y0, z - hw], [x + hw, y0, z - hw], [x + hw, y1, z - hw], [x - hw, y1, z - hw], [0, 0, -1]);
  q([x + hw, y0, z - hw], [x + hw, y0, z + hw], [x + hw, y1, z + hw], [x + hw, y1, z - hw], [1, 0, 0]);
  q([x - hw, y0, z - hw], [x - hw, y0, z + hw], [x - hw, y1, z + hw], [x - hw, y1, z - hw], [-1, 0, 0]);
  q([x - hw, y1, z - hw], [x + hw, y1, z - hw], [x + hw, y1, z + hw], [x - hw, y1, z + hw], [0, 1, 0]);
}

const ZINC = 0x6f767b, ALU = 0xb8bcbf, ANTHRACITE = 0x4a4e52, STONE = 0xcdc8bd, SLATE = 0x3e4449;
const SHUTTER = [0x2f4a3a, 0x6b2a24, 0xece8de, 0x1f2a3a];
const shade = (hex, f) => {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f)), g = Math.min(255, Math.round(((hex >> 8) & 255) * f)), b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
};
const gutterColor = (era, hist) => (hist || era === 1 || era === 2 ? ZINC : era === 3 || era === 4 ? ALU : ANTHRACITE);

// --- the parts ---------------------------------------------------------------------------------------------------------------
// ctx: { rec, era, hist, seed, X, wallHex, frame }. Each part reads what the generator recorded in rec and adds triangles to X.
const PART = {
  // gutters on both eaves of a pitched roof, one downpipe on the end of the lower eave
  goot(c) {
    const rf = c.rec.roof;
    if (!rf) return;
    const { R, baseY, ov, slope } = rf, col = gutterColor(c.era, c.hist), yE = baseY - ov * slope;
    for (const side of [-1, 1]) {
      const cE = side < 0 ? R.c0 - ov : R.c1 + ov;
      const c0 = Math.min(cE, cE + side * 0.13), c1 = Math.max(cE, cE + side * 0.13);
      rbox(c.X, R, rf.a0, rf.a1, c0 + side * 0.01, c1 + side * 0.01, yE - 0.17, yE - 0.03, col);
    }
  },
  pijp(c) {
    const rf = c.rec.roof;
    if (!rf) return;
    const { R, baseY, ov, slope } = rf, col = gutterColor(c.era, c.hist), yE = baseY - ov * slope;
    const side = unit(c.seed, 31) < 0.5 ? -1 : 1, end = unit(c.seed, 32) < 0.5 ? rf.a0 + 0.15 : rf.a1 - 0.15;
    const cE = (side < 0 ? R.c0 - ov : R.c1 + ov) + side * 0.17;
    const p = R.P(end, cE, 0);
    pbox(c.X, p[0], p[2], 0.15, yE - 0.17, 0.045, col);
    // two clips
    for (const y of [yE * 0.35, yE * 0.7]) pbox(c.X, p[0], p[2], y, y + 0.05, 0.065, shade(col, 0.8));
  },
  // ridge cap
  nokpan(c) {
    const rf = c.rec.roof;
    if (!rf || rf.flat) return;
    const { R, topY } = rf;
    rbox(c.X, R, rf.r0 - 0.05, rf.r1 + 0.05, R.cMid - 0.13, R.cMid + 0.13, topY, topY + 0.13, shade(c.roofHex, 0.8), G_ROOF);
  },
  // bargeboards along the rake of a gable roof
  windveer(c) {
    const rf = c.rec.roof;
    if (!rf || rf.hip) return;
    const { R, baseY, topY, ov, slope } = rf, yE = baseY - ov * slope, col = c.hist || c.era < 3 ? 0xece8de : 0x3a3c3e;
    for (const [a, sg] of [[rf.a0, -1], [rf.a1, 1]]) {
      const out = [R.A[0] * sg, 0, R.A[2] * sg];
      for (const side of [-1, 1]) {
        const cE = side < 0 ? R.c0 - ov : R.c1 + ov;
        const E = R.P(a + sg * 0.02, cE, yE), T = R.P(a + sg * 0.02, R.cMid, topY);
        const E2 = [E[0], E[1] + 0.17, E[2]], T2 = [T[0], T[1] + 0.17, T[2]];
        c.X.quadOut(E, E2, T2, T, out, col, G_DETAIL);
        // the board's edge
        const Eo = R.P(a + sg * 0.05, cE, yE), To = R.P(a + sg * 0.05, R.cMid, topY);
        c.X.quadOut(E, Eo, To, T, [0, 1, 0], shade(col, 0.8), G_DETAIL);
      }
    }
  },
  // a second stack pot pair on the chimney (and a second chimney on a long old roof)
  potten(c) {
    const rf = c.rec.roof;
    if (!rf || !rf.chimney || rf.flat) return;
    const { R, topY } = rf;
    const ca = R.a0 + R.len * (0.2 + 0.6 * rf.chimney.t);
    const cc = R.cMid + rf.chimney.side * Math.min(0.7, R.half * 0.35);
    const top = topY + 0.9 + 0.08;
    for (const d of [-0.15, 0.15]) {
      const p = R.P(ca + d, cc, 0);
      pbox(c.X, p[0], p[2], top, top + 0.32, 0.07, 0x8a4a33);
      pbox(c.X, p[0], p[2], top + 0.32, top + 0.37, 0.095, 0x5a5d60);
    }
  },
  // casing with depth: jambs and head stand proud so the glass sits back, a rowlock course over the head on old brick
  kozijn(c) {
    const { X, rec } = c, f = 0.07, depth = c.era >= 4 ? 0.14 : 0.1, col = c.frame;
    const old = c.hist || c.era === 1 || c.era === 2;
    for (const w of rec.windows) {
      const { e, c: cc, w: ww, y0, y1 } = w;
      const j = c.era >= 4 ? 0.1 : 0.08;
      wbox(X, e, cc - ww / 2 - f - j, cc - ww / 2 - f, y0 - f, y1 + f, 0, depth, col);
      wbox(X, e, cc + ww / 2 + f, cc + ww / 2 + f + j, y0 - f, y1 + f, 0, depth, col);
      wbox(X, e, cc - ww / 2 - f - j, cc + ww / 2 + f + j, y1 + f, y1 + f + j, 0, depth, col);
      if (old) wbox(X, e, cc - ww / 2 - f - j - 0.07, cc + ww / 2 + f + j + 0.07, y1 + f + j, y1 + f + j + 0.14, 0, 0.05, shade(c.wallHex, 0.78), G_DETAIL, FRONT | TOP);
    }
  },
  luiken(c) {
    const tone = SHUTTER[Math.floor(unit(c.seed, 40) * SHUTTER.length)];
    for (const w of c.rec.windows) {
      if (w.w < 0.9) continue;
      const ww = w.w, sw = Math.min(0.5, ww * 0.5);
      for (const s of [-1, 1]) {
        const s0 = s < 0 ? w.c - ww / 2 - 0.1 - sw : w.c + ww / 2 + 0.1;
        wbox(c.X, w.e, s0, s0 + sw, w.y0 - 0.05, w.y1 + 0.05, 0, 0.045, tone, G_DETAIL, FRONT | TOP);
        // two slats on each shutter
        for (const k of [0.33, 0.66]) wquad(c.X, w.e, s0 + 0.03, s0 + sw - 0.03, w.y0 + (w.y1 - w.y0) * k, w.y0 + (w.y1 - w.y0) * k + 0.03, 0.07, shade(tone, 0.7)); // 2,5 cm voor het luik (#917)
      }
    }
  },
  // bands in the brick at every floor line (not on a shopfront edge's first floor)
  gevelband(c) {
    const { rec, X } = c;
    for (const e of rec.open) {
      if (e.len < 2.4) continue;
      for (let f = 1; f < rec.floorCount; f++) {
        if (f === 1 && e === rec.shopEdge) continue;
        wbox(X, e, 0, e.len, f * rec.floorH - 0.05, f * rec.floorH + 0.09, 0, 0.055, shade(c.wallHex, c.era === 1 ? 1.3 : 0.78), G_DETAIL, FRONT | TOP | BOTTOM);
      }
    }
  },
  // the water table (a ledge on the plinth) with a stone coping
  plint(c) {
    for (const e of c.rec.open) {
      if (e.len < 1.2) continue;
      // de lijst stopt bij een deur en een erker: hij liep 1 cm voor het deurblad langs en in het vlak van de erkerdorpel (#917)
      const gaps = [...c.rec.doors, ...(c.rec.erkers || [])].filter((d) => d.e === e).map((d) => [d.c - d.w / 2 - 0.08, d.c + d.w / 2 + 0.08]).sort((p, q) => p[0] - q[0]);
      let s = 0;
      for (const [a, b] of [...gaps, [e.len, e.len]]) {
        if (a - s > 0.05) wbox(c.X, e, s, a, 0.4, 0.47, 0, 0.075, 0x8c8a82, G_DETAIL, FRONT | TOP);
        s = Math.max(s, b);
      }
    }
  },
  // the doorstep: two steps, side cheeks, and an iron railing on old houses
  stoep(c) {
    for (const d of c.rec.doors) {
      const { e, c: cc, w } = d, hw = w / 2 + 0.3;
      wbox(c.X, e, cc - hw, cc + hw, 0, 0.09, 0, 0.85, STONE, G_DETAIL, FRONT | TOP | SIDES);
      wbox(c.X, e, cc - hw + 0.12, cc + hw - 0.12, 0.09, 0.19, 0, 0.5, shade(STONE, 0.94), G_DETAIL, FRONT | TOP | SIDES);
      if (c.hist || c.era === 1 || c.era === 2) {
        for (const s of [-1, 1]) {
          const s0 = cc + s * (hw - 0.05);
          wbox(c.X, e, s0 - 0.02, s0 + 0.02, 0.19, 1.0, 0.05, 0.09, 0x2a2d30, G_DETAIL, FRONT | TOP | SIDES);
          wbox(c.X, e, s0 - 0.02, s0 + 0.02, 0.1, 0.14, 0.09, 0.85, 0x2a2d30, G_DETAIL, FRONT | TOP);
          wbox(c.X, e, s0 - 0.02, s0 + 0.02, 0.19, 0.23, 0.09, 0.85, 0x2a2d30, G_DETAIL, FRONT | TOP);
        }
      }
    }
  },
  // pilasters and a cornice round the front door
  deurlijst(c) {
    for (const d of c.rec.doors) {
      const { e, c: cc, w, h } = d, tone = shade(c.wallHex, 1.25);
      for (const s of [-1, 1]) wbox(c.X, e, cc + s * (w / 2 + 0.2), cc + s * (w / 2 + 0.34), 0.15, h + 0.55, 0, 0.12, tone, G_DETAIL, FRONT | TOP | SIDES);
      wbox(c.X, e, cc - w / 2 - 0.38, cc + w / 2 + 0.38, h + 0.58, h + 0.72, 0, 0.2, tone, G_DETAIL, FRONT | TOP | BOTTOM | SIDES);
    }
  },
  // a flat canopy on posts over the door (not where the generator already made one)
  luifel(c) {
    for (const d of c.rec.doors) {
      if (d.canopy) continue;
      const { e, c: cc, w, h } = d, y = h + 0.66;
      wbox(c.X, e, cc - w / 2 - 0.4, cc + w / 2 + 0.4, y, y + 0.1, 0.05, 1.1, c.era >= 4 ? 0x3a3c3e : 0x6e6a60, G_DETAIL, ALL);
      for (const s of [-1, 1]) wbox(c.X, e, cc + s * (w / 2 + 0.32) - 0.03, cc + s * (w / 2 + 0.32) + 0.03, 0, y, 1.0, 1.06, 0x3a3c3e, G_DETAIL, FRONT | SIDES);
    }
  },
  // a bay window in front of a ground floor window of an old house
  erker(c) {
    const cand = c.rec.windows.filter((w) => w.y0 < c.rec.floorH && w.e === c.rec.mainEdge && w.w >= 0.9);
    if (cand.length < 2) return;
    // the window furthest from the front door
    const dc = c.rec.doors.length ? c.rec.doors[0].c : 0;
    const w = cand.slice().sort((p, q) => Math.abs(q.c - dc) - Math.abs(p.c - dc))[0];
    const { e, c: cc, w: ww, y0, y1 } = w, hw = Math.min(ww / 2 + 0.28, 1.3), out = 0.6;
    const wall = c.wallHex, base = 0.35, top = y1 + 0.2;
    // body
    wbox(c.X, e, cc - hw, cc + hw, base, top, 0.02, out, wall, G_WALL, FRONT | SIDES);
    wbox(c.X, e, cc - hw - 0.04, cc + hw + 0.04, top, top + 0.1, 0, out + 0.1, shade(wall, 1.2), G_DETAIL, ALL);
    wbox(c.X, e, cc - hw - 0.04, cc + hw + 0.04, base - 0.1, base, 0, out + 0.04, shade(wall, 0.8), G_DETAIL, ALL);
    // a roof on it
    c.X.quadOut(wp(e, cc - hw - 0.06, top + 0.1, 0), wp(e, cc + hw + 0.06, top + 0.1, 0), wp(e, cc + hw + 0.06, top + 0.28, out * 0.55), wp(e, cc - hw - 0.06, top + 0.28, out * 0.55), [e.nx, 1, e.ny], c.roofHex, G_ROOF);
    // glazing: three panes
    const gw = (2 * hw - 0.3) / 3;
    for (let i = 0; i < 3; i++) {
      const s0 = cc - hw + 0.1 + i * (gw + 0.05);
      wbox(c.X, e, s0 - 0.03, s0 + gw + 0.03, y0 - 0.04, y1 + 0.04, out, out + 0.05, c.frame, G_DETAIL, FRONT | TOP);
      wquad(c.X, e, s0, s0 + gw, y0, y1, out + 0.055, 0x7f8f99, G_GLASS);
    }
  },
  // balconies with railings on the street wall of a block of flats
  balkon(c) {
    const { rec, X } = c, e = rec.mainEdge;
    if (!e || e.len < 4 || rec.floorCount < 2 || rec.wo) return; // een wederopbouwflat heeft al balustrades (#1504)
    const n = Math.max(1, Math.floor((e.len - 0.4) / rec.bay)), bw = e.len / n;
    const step = n >= 4 ? 2 : 1;
    let made = 0;
    for (let f = 1; f < rec.floorCount && made < 8; f++) {
      for (let i = (f % 2); i < n && made < 8; i += step) {
        const cc = (i + 0.5) * bw;
        if (rec.doors.some((d) => d.e === e && Math.abs(d.c - cc) < 0.8 && f === 0)) continue;
        const hw = Math.min(1.1, bw / 2 - 0.1), y = f * rec.floorH, out = 1.2;
        wbox(X, e, cc - hw, cc + hw, y - 0.02, y + 0.14, 0, out, 0xb9b4a8, G_DETAIL, ALL);
        const rail = 0x2a2d30;
        const posts = Math.max(3, Math.round(hw * 2 / 0.38));
        for (let k = 0; k <= posts; k++) {
          const s = cc - hw + (2 * hw * k) / posts;
          wbox(X, e, s - 0.015, s + 0.015, y + 0.14, y + 1.05, out - 0.04, out - 0.01, rail, G_DETAIL, FRONT | SIDES);
        }
        wbox(X, e, cc - hw, cc + hw, y + 1.02, y + 1.07, out - 0.06, out + 0.01, rail, G_DETAIL, FRONT | TOP | SIDES);
        for (const s of [-1, 1]) wbox(X, e, cc + s * (hw - 0.02) - 0.015, cc + s * (hw - 0.02) + 0.015, y + 0.14, y + 1.05, 0.05, out, rail, G_DETAIL, SIDES | TOP);
        made++;
      }
    }
  },
  // a sectional garage door on a side wall (1970 and later)
  garage(c) {
    const { rec, X } = c;
    const e = rec.open.filter((q) => q !== rec.mainEdge && q.len >= 3.4).sort((p, q) => q.len - p.len)[0];
    if (!e || rec.depth < 2.6) return;
    const cc = e.len * 0.5, w = 2.45, h = 2.1, tone = [0xece8de, 0x8c8a82, 0x4a4e52][Math.floor(unit(c.seed, 50) * 3)];
    // voor de ramen, hun dorpels (13 cm) en kozijnen (14 cm) op die gevel langs, niet 5 mm ernaast (#917)
    wbox(X, e, cc - w / 2 - 0.1, cc + w / 2 + 0.1, 0, h + 0.1, 0, 0.16, shade(tone, 0.8), G_DETAIL, FRONT | SIDES | TOP);
    wquad(X, e, cc - w / 2, cc + w / 2, 0.02, h, 0.18, tone);
    for (let k = 1; k < 5; k++) wquad(X, e, cc - w / 2, cc + w / 2, (h * k) / 5 - 0.015, (h * k) / 5 + 0.015, 0.2, shade(tone, 0.6));
  },
};
export const PART_NAMES = Object.keys(PART);

// What the roof code of models3d_buildings.js addPitchedRoof used: the frame R, the eave height, the ridge (a0..a1 along the ridge
// including the overhang, r0..r1 the ridge itself on a hip roof), the chimney it placed. Same formulas as addPitchedRoof.
export function roofRecord(R, baseY, H, opts) {
  const ov = opts.overhang ?? 0.3, ovG = opts.hip ? ov : (opts.gableOverhang ?? 0.12), st = opts.stepped || [false, false];
  const a0 = R.a0 - (st[0] ? -0.18 : ovG), a1 = R.a1 + (st[1] ? -0.18 : ovG), halfO = R.half + ov;
  let r0 = a0, r1 = a1;
  if (opts.hip) { r0 = a0 + halfO; r1 = a1 - halfO; if (r1 < r0) r0 = r1 = (a0 + a1) / 2; }
  return { R, baseY, H, ov, slope: H / R.half, a0, a1, r0, r1, topY: baseY + H, hip: !!opts.hip, flat: false, chimney: opts.chimney || null };
}

// --- the builder -------------------------------------------------------------------------------------------------------------
// rec (recorded by buildDetailGeometry while it placed things): { windows: [{e, c, w, y0, y1}], doors: [{e, c, w, h, canopy}], open,
// mainEdge, shopEdge, floorH, floorCount, depth, bay, roof: { R, baseY, H, ov, slope, a0, a1, r0, r1, topY, hip, flat, chimney } | null }
// opts: { era, hist, archetype, seed, wallHex, roofHex, frame, level }
// Returns { geo, tris, parts, cut } (geo null when there is nothing to draw).
export function buildGebouwdetail(rec, { era = 0, hist = false, archetype = 'house', seed = 0, wallHex = 0xa5523a, roofHex = 0x8a3a28, frame = 0xece8de, level = levelName } = {}) {
  const L = DETAIL_LEVELS[level] || DETAIL_LEVELS.hoog;
  if (!L.dist || !rec) return { geo: null, tris: 0, parts: [], cut: 0 };
  const names = choosePartsFor({ archetype, era, hist, seed, tier: L.tier });
  const X = new GeoBuilder(2);
  const c = { rec, X, era, hist, archetype, seed, wallHex, roofHex, frame };
  const done = [];
  let cut = 0;
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    const before = X.triangleCount;
    PART[n](c);
    if (X.triangleCount > L.cap) {
      // over the cap: the part is not kept (a fresh builder is cheaper than slicing one); the smaller parts after it still get a
      // chance (a tall flat whose frames do not fit still gets its stoop and plinth), so a building with detail never ends up bare
      cut++;
      const rest = names.slice(i + 1);
      return rebuild(rec, c, done, L, cut, rest);
    }
    if (X.triangleCount > before) done.push(n);
  }
  const tris = X.triangleCount;
  return { geo: tris ? X.build() : null, tris, parts: done, cut };
}
function rebuild(rec, c, done, L, cut, rest = []) {
  const X = new GeoBuilder(2);
  const c2 = { ...c, X };
  for (const n of done) PART[n](c2);
  const kept = done.slice();
  for (const n of rest) {
    // one part at a time on a scratch builder: only what still fits under the cap goes in
    const Y = new GeoBuilder(2);
    PART[n]({ ...c, X: Y });
    if (!Y.triangleCount) continue;
    if (X.triangleCount + Y.triangleCount > L.cap) { cut++; continue; }
    PART[n](c2);
    kept.push(n);
  }
  const tris = X.triangleCount;
  return { geo: tris ? X.build() : null, tris, parts: kept, cut };
}
