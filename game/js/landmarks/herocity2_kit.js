import { HC, G_PLAIN, G_BRICK, G_GLASS, G_METAL, G_LIT, G_TILE, triangulate2 } from './herokit.js';
import { offsetPoly, simplifyRing, roofSpots, pointInPoly, area, edgeFrames } from './herocity2_geom.js';

const edgeFramesOf = (poly) => edgeFrames(poly);
import { hash2 } from '../rng.js';
import { PRESETS } from './herocity2_presets.js';
import { roofPlan, planCarries, wingFaces, wingHeights, planToWorld } from './herocity2_wings.js';

// Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): one generic builder for the large recognisable buildings of the city
// (campus buildings, hospitals, schools, halls, towers, flats) on the REAL outline (BAG polygon, simplified), driven by a style
// record per building (the group files herocity2_*.js). Every part is a closed solid (herokit.js `_solid`): the walls are ONE
// closed prism of the real outline, and everything on the facade (bands, piers, lintels, sills, balconies, glass panes, frames)
// is a closed box or ring that touches the wall but never overlaps another part, so the shell has no seams and no coplanar overlap.
// Local frame as in herokit.js: x along the long axis of the footprint box, z across, y up, origin at the box centre on the ground.
// Detail D (stored per building in herocity2_data.js, chosen so the hero level stays under 60 000 triangles): 1 panes and piers,
// 2 adds frames, sills and lintels, 3 adds jambs and cornices. The mass level (B.lod 1) has panes as one strip per floor.
//
// Samen spelen: static and deterministic, nothing over the net (same as the other hero models).

const REL = 0.22; // how far piers, bands and lintels stand proud of the wall (m)

export const STYLE_DEFAULTS = {
  wall: HC.brick, wallGroup: G_BRICK, trim: HC.stone, glass: HC.glass, frame: HC.frame,
  floorH: 3.6, mode: 'punched', win: { w: 1.3, h: 1.7, pitch: 2.7, sill: 0.95 },
  base: null, roof: { kind: 'auto', color: HC.slateDark, tile: HC.tile, parapet: 0.7 }, balcony: null, tier: null, entrance: { canopy: true, w: 3.2 },
  plant: 3, mast: false, relief: REL,
};

const merge = (a, b) => ({ ...a, ...b, win: { ...a.win, ...(b.win || {}) }, roof: { ...a.roof, ...(b.roof || {}) } });
export const styleOf = (s) => merge(STYLE_DEFAULTS, s || {});
// a spec: its preset (herocity2_presets.js) with its own style on top
export const resolveStyle = (sp) => { const p = (sp.preset && PRESETS[sp.preset]) || {}, o = sp.style || {}; return merge(merge(STYLE_DEFAULTS, p), { ...o, win: { ...(p.win || {}), ...(o.win || {}) }, roof: { ...(p.roof || {}), ...(o.roof || {}) } }); };

// --- parts -----------------------------------------------------------------------------------------------------------------

// the closed prism of a clockwise (x, z) polygon from y0 to y1; the ear clipping of a many-cornered outline is the slowest single
// step of a model, so the triangulation of a polygon is kept (WeakMap on the polygon array)
const TRI = new WeakMap();
function prism(B, poly, y0, y1, color, g, vary = 0.05) {
  if (y1 - y0 < 1e-3) return;
  let t = TRI.get(poly);
  if (!t) { t = triangulate2(poly); TRI.set(poly, t); } // (site.tri hands the stored triangulation in, see buildSite)
  const T = [], P = (q, y) => [q[0], y, q[1]];
  // triangulate2 gives counter-clockwise (x, z) triples, which face down in 3D: the top cap is reversed
  for (const [i, j, k] of t.tris) { T.push([P(poly[i], y1), P(poly[k], y1), P(poly[j], y1)], [P(poly[i], y0), P(poly[j], y0), P(poly[k], y0)]); }
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue;
    T.push([P(a, y0), P(b, y0), P(b, y1)], [P(a, y0), P(b, y1), P(a, y1)]);
  }
  B._solid(T, B._rgb(color, poly[0][0] * 3.1 + poly[0][1] * 1.7 + y0 * 5, vary), g);
}

// a closed ring solid between two vertex-aligned clockwise polygons (outer, inner), from y0 to y1
function ring(B, outer, inner, y0, y1, color, g, vary = 0.04) {
  if (y1 - y0 < 1e-3 || !outer || !inner) return;
  const n = outer.length, T = [];
  const P = (q, y) => [q[0], y, q[1]];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const O0 = P(outer[i], y0), O1 = P(outer[j], y0), O2 = P(outer[j], y1), O3 = P(outer[i], y1);
    const I0 = P(inner[i], y0), I1 = P(inner[j], y0), I2 = P(inner[j], y1), I3 = P(inner[i], y1);
    T.push([O0, O1, O2], [O0, O2, O3]); // outer wall (faces out)
    T.push([I0, I2, I1], [I0, I3, I2]); // inner wall (faces in)
    T.push([O3, O2, I2], [O3, I2, I3]); // top
    T.push([O0, I1, O1], [O0, I0, I1]); // bottom
  }
  B._solid(T, B._rgb(color, outer[0][0] * 3.7 + outer[0][1] * 1.3 + y0 * 2.1, vary), g);
}

const eb = (B, F, a0, a1, y0, y1, d0, d1, color, g = G_PLAIN) => { if (a1 - a0 > 0.02 && y1 - y0 > 0.02) B.fbox(F, a0, a1, y0, y1, d0, d1, color, g, 0.03); };
const litGroup = (F, a, y) => (hash2(a * 0.71 + y * 1.37, F.o[0] * 0.53 + F.o[2] * 0.29 - y * 0.29) < 0.36 ? G_LIT : G_GLASS);

// a ring band outside the wall, relief r, for the zone y0..y1 (null when the outline cannot be offset)
function band(B, poly, y0, y1, r, color, g = G_PLAIN) {
  const out = offsetPoly(poly, r);
  if (out) ring(B, out, poly, y0, y1, color, g);
  return !!out;
}

const ty0 = (sy, wh) => sy + wh;

// --- facade ----------------------------------------------------------------------------------------------------------------

// Windows of one edge, one floor zone [fy0, fy1] (the band rings are the caller's): returns the number of panes
function* bays(B, F, S, fy0, fy1, D, firstFloor) {
  const L = F.len, m = 0.55, r = S.relief, w = S.win;
  const avail = L - 2 * m;
  if (avail < 1.6) return 0;
  const mode = S.mode;
  const fh = fy1 - fy0;
  if (mode === 'ribbon') {
    const wh = Math.min(w.h, fh - 0.9), sy = fy0 + (fh - wh) / 2 + 0.1;
    // the head band and the sill band are rings; here the strip of glass with its mullions
    eb(B, F, 0.3, L - 0.3, sy, sy + wh, 0, 0.05, S.glass, litGroup(F, 0.3, sy));
    if (D >= 2) {
      const nm = Math.max(1, Math.round(avail / w.pitch));
      for (let k = 0; k <= nm; k++) { const a = m + (avail * k) / nm; eb(B, F, a - 0.04, a + 0.04, sy, sy + wh, 0.05, 0.13, S.frame, G_PLAIN); }
    }
    return 1;
  }
  if (mode === 'curtain') {
    const pitch = w.pitch, nc = Math.max(1, Math.round(avail / pitch)), cw = avail / nc;
    let mark = B.triangleCount;
    for (let c = 0; c < nc; c++) {
      if (B.triangleCount - mark > 400) { mark = B.triangleCount; yield; }
      const a0 = m + c * cw;
      const g = litGroup(F, a0, fy0);
      if (g === G_LIT) eb(B, F, a0 + 0.06, a0 + cw - 0.06, fy0 + 0.1, fy1 - 0.1, 0, 0.04, S.glass, G_LIT);
      if (c > 0) eb(B, F, a0 - 0.04, a0 + 0.04, fy0, fy1, 0, r * 0.6, S.trim, G_METAL);
      if (D >= 2 && cw > 1.2) eb(B, F, a0 + 0.06, a0 + cw - 0.06, fy0 + fh * 0.55, fy0 + fh * 0.55 + 0.05, 0.04, 0.1, S.frame, G_METAL);
    }
    return nc;
  }
  if (mode === 'blind') {
    const nr = Math.max(1, Math.round(avail / 3));
    for (let k = 0; k <= nr; k++) { const a = m + (avail * k) / nr; eb(B, F, a - 0.09, a + 0.09, fy0, fy1, 0, r * 0.7, S.trim, G_PLAIN); }
    return nr;
  }
  // punched
  const nb = Math.max(1, Math.floor(avail / w.pitch)), span = avail / nb;
  const ww = Math.min(w.w, span - 0.7), wh = Math.min(w.h, fh - w.sill - 0.45), sy = fy0 + w.sill;
  if (ww < 0.5 || wh < 0.6) return 0;
  let prev = m, mark = B.triangleCount;
  for (let c = 0; c < nb; c++) {
    if (B.triangleCount - mark > 400) { mark = B.triangleCount; yield; }
    const wa = m + span * c + (span - ww) / 2;
    eb(B, F, prev, wa, sy, fy1, 0, r, S.wall, S.wallGroup); // pier
    eb(B, F, wa, wa + ww, sy + wh, fy1, 0, r, S.wall, S.wallGroup); // lintel zone
    eb(B, F, wa - 0.08, wa + ww + 0.08, sy - 0.1, sy, 0, r + 0.08, S.trim, G_PLAIN); // sill
    eb(B, F, wa, wa + ww, sy, sy + wh, 0, 0.05, S.glass, litGroup(F, wa, sy)); // pane
    if (D >= 2) {
      const mid = wa + ww / 2, ty = sy + wh * 0.62;
      eb(B, F, mid - 0.03, mid + 0.03, sy, ty - 0.025, 0.05, 0.1, S.frame, G_PLAIN);
      eb(B, F, mid - 0.03, mid + 0.03, ty + 0.025, sy + wh, 0.05, 0.1, S.frame, G_PLAIN);
      eb(B, F, wa, mid - 0.03, ty - 0.025, ty + 0.025, 0.05, 0.1, S.frame, G_PLAIN);
      eb(B, F, mid + 0.03, wa + ww, ty - 0.025, ty + 0.025, 0.05, 0.1, S.frame, G_PLAIN);
    }
    if (D >= 4) { // glazing bars (sash windows) and a keystone: the richest setting, for the smaller buildings
      for (const f of [1 / 3, 2 / 3]) eb(B, F, wa + ww * f - 0.02, wa + ww * f + 0.02, sy, ty0(sy, wh), 0.05, 0.1, S.frame, G_PLAIN);
      for (const f of [0.3, 0.8]) eb(B, F, wa, wa + ww, sy + wh * f - 0.02, sy + wh * f + 0.02, 0.05, 0.1, S.frame, G_PLAIN);
      eb(B, F, wa + ww / 2 - 0.12, wa + ww / 2 + 0.12, sy + wh + 0.02, sy + wh + 0.4, r, r + 0.06, S.trim, G_PLAIN);
      for (const q of [0.12, 0.88]) eb(B, F, wa + ww * q - 0.07, wa + ww * q + 0.07, sy - 0.1 - 0.25, sy - 0.1, 0.04, r + 0.04, S.trim, G_PLAIN);
    }
    if (D >= 3) { // jambs: thin reveals either side and a head cap over the lintel
      eb(B, F, wa, wa + 0.1, sy, sy + wh, 0.05, 0.11, S.trim, G_PLAIN);
      eb(B, F, wa + ww - 0.1, wa + ww, sy, sy + wh, 0.05, 0.11, S.trim, G_PLAIN);
    }
    prev = wa + ww;
  }
  eb(B, F, prev, L - m, sy, fy1, 0, r, S.wall, S.wallGroup);
  return nb;
}

// the facade of a polygon between y0 and y1: floor rings and the bays of every edge. A generator: it yields between floors and
// edges so the slice planner (herobuild.js) never waits long. Returns the pane count.
function* facade(B, poly, y0, y1, S, D, opts = {}) {
  const frames = edgeFramesOf(poly);
  const nf = Math.max(1, Math.round((y1 - y0) / S.floorH)), fh = (y1 - y0) / nf, r = S.relief;
  const mn = opts.minY ?? -1; // the plinth ring owns the first 0.55 m
  const bnd = (ya, yb, rr, c, g) => { if (yb > Math.max(ya, mn) + 0.02) band(B, poly, Math.max(ya, mn), yb, rr, c, g); };
  let panes = 0, last = B.triangleCount;
  const w = S.win;
  for (let f = 0; f < nf; f++) {
    const fy0 = y0 + f * fh, fy1 = fy0 + fh;
    if (S.mode === 'punched') {
      const sy = fy0 + w.sill;
      if (f > 0 || !opts.noFirstBand) bnd(fy0, sy - 0.1, r, S.trim, G_PLAIN);
    } else if (S.mode === 'ribbon') {
      const wh = Math.min(w.h, fh - 0.9), sy = fy0 + (fh - wh) / 2 + 0.1;
      bnd(fy0, sy, r, S.trim, G_PLAIN);
      bnd(sy + wh, fy1, r, S.trim, G_PLAIN);
    } else if (S.mode === 'curtain') {
      bnd(fy0, fy0 + 0.45, r * 0.8, S.trim, G_METAL);
    } else if (S.mode === 'blind') {
      if (f === 0) bnd(fy0, fy0 + 1.0, r * 0.6, S.trim, G_PLAIN);
    }
    const zy0 = S.mode === 'curtain' ? fy0 + 0.45 : fy0, zy1 = fy1;
    for (const F of frames) {
      if (F.len < 3.2) continue;
      panes += yield* bays(B, F, S, Math.max(zy0, mn), zy1, D, f === 0);
      if (B.triangleCount - last > 450) { last = B.triangleCount; yield; }
    }
    yield;
  }
  return panes;
}

// the entrance: where OSM has an entrance node on the outline (liefst entrance=main) or on the street side (the facade nearest the road;
// herocity2_data.js `ent`); without that, the middle of the longest facade. A door, steps and a canopy on two posts.
function entrance(B, poly, site, S, yBase, D) {
  const E = S.entrance;
  if (!E) return;
  const frames = edgeFramesOf(poly);
  const w = E.w ?? 3.2, need = w + 2.2;
  let F = null, c = 0;
  const e = site.ent && frames.find((f) => f.i === site.ent.e);
  if (e && e.len >= need) { F = e; c = Math.max(need / 2, Math.min(e.len - need / 2, site.ent.a)); }
  else {
    const long = frames.filter((f) => f.len >= 8);
    if (!long.length) return;
    F = E.edge === undefined || E.edge === 'longest' ? long.reduce((a, b2) => (b2.len > a.len ? b2 : a)) : long[Math.min(E.edge, long.length - 1)];
    c = F.len * (E.at ?? 0.5);
  }
  const dh = Math.min(3.0, yBase > 0 ? yBase - 0.8 : 2.8);
  eb(B, F, c - w / 2, c + w / 2, 0, dh, 0, 0.1, HC.door, G_PLAIN);
  if (D >= 2) eb(B, F, c - 0.03, c + 0.03, 0.1, dh - 0.1, 0.1, 0.16, S.frame, G_PLAIN);
  eb(B, F, c - w / 2 - 0.6, c + w / 2 + 0.6, 0, 0.16, 0.1, 1.3, S.trim, G_PLAIN);
  if (E.canopy !== false) {
    const cy = dh + 0.35;
    eb(B, F, c - w / 2 - 0.5, c + w / 2 + 0.5, cy, cy + 0.2, 0.1, 2.4, HC.steel, G_METAL);
    for (const s2 of [-1, 1]) {
      const a = c + s2 * (w / 2 + 0.2), x = F.o[0] + F.u[0] * a + F.n[0] * 2.1, z = F.o[2] + F.u[2] * a + F.n[2] * 2.1;
      B.frus(x, 0.16, z, 0.1, 0.1, cy - 0.16, B.sides(10), HC.steel, G_METAL);
    }
  }
}

// balconies on the long edges: a slab per bay on every `step` floors and a rail
function* balconies(B, poly, y0, y1, S, D) {
  const bc = S.balcony;
  if (!bc) return;
  const nf = Math.max(1, Math.round((y1 - y0) / S.floorH)), fh = (y1 - y0) / nf, r = S.relief;
  for (const F of edgeFramesOf(poly)) {
    if (F.len < (bc.minEdge ?? 9)) continue;
    const nb = Math.max(1, Math.floor((F.len - 2) / ((bc.w + (bc.gap ?? 2.4)) * (S.pm || 1))));
    const span = (F.len - 2) / nb;
    for (let f = bc.fromFloor ?? 1; f < nf; f += bc.step ?? 1) {
      const fy = y0 + f * fh;
      for (let c = 0; c < nb; c++) {
        if (bc.skip && hash2(c * 3.1 + f, F.o[0] + F.o[2]) < bc.skip) continue;
        const a = 1 + span * c + (span - bc.w) / 2;
        eb(B, F, a, a + bc.w, fy, fy + 0.18, r, bc.depth, S.trim, G_PLAIN);
        if (D >= 2) eb(B, F, a, a + bc.w, fy + 0.18, fy + 1.1, bc.depth - 0.06, bc.depth, S.glass, G_GLASS);
      }
    }
    yield;
  }
}

// roof: parapet ring, plant boxes, the lift overrun up to the real height, a mast
function roofTop(B, poly, roofY, h, S, D, seed) {
  const R = S.roof;
  const inner = offsetPoly(poly, -0.28);
  if (inner) {
    ring(B, poly, inner, roofY, roofY + (R.parapet ?? 0.7), S.trim, G_PLAIN);
  }
  const top = roofY + (inner ? (R.parapet ?? 0.7) : 0);
  const hasHouse = h - roofY > 0.8;
  const hh = hasHouse ? h - roofY : 0;
  const spots = roofSpots(poly, 3.6, 3.6, 1.6, 1 + Math.round(S.plant / 2), seed);
  let k = 0;
  if (hasHouse && spots.length) {
    const [x, z] = spots[0];
    const mastH = S.mast ? Math.max(0, hh - 3.4) : 0;
    B.blk(x, roofY, z, 3.6, hh - mastH, 3.6, 0, HC.stone, G_PLAIN, 0.05);
    if (mastH > 1) B.frus(x, h - mastH, z, 0.22, 0.04, mastH, B.sides(8), HC.steel, G_METAL);
    k = 1;
  } else if (hasHouse) {
    // no spot for a house: a slim lift head at the middle of the roof, still up to the real height
    const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]);
    if (pointInPoly(c[0], c[1], poly)) B.blk(c[0], roofY, c[1], 2.4, hh, 2.4, 0, HC.stone, G_PLAIN, 0.05);
  }
  // plant: air-handling boxes (hero level only) and round vents
  if (B.hero) {
    const units = roofSpots(poly, 2.6, 1.6, 0.9, S.plant + 2, seed + 7).filter((u) => !spots.slice(0, 1).some((q) => Math.abs(q[0] - u[0]) < 5.5 && Math.abs(q[1] - u[1]) < 5.5));
    const room = h - roofY - 0.3; // plant boxes never poke above the real height
    if (room >= 0.7) units.slice(0, S.plant).forEach(([x, z], i) => {
      const uh = Math.min(room - (D >= 2 ? 0.2 : 0), 1.0 + hash2(x, z) * 1.1);
      B.blk(x, roofY, z, 2.6, uh, 1.6, 0, HC.steel, G_METAL, 0.06);
      if (D >= 2) B.frus(x, roofY + uh, z, 0.5, 0.5, 0.18, B.sides(12), HC.charcoal, G_METAL);
      void i;
    });
  }
  void k; void top;
}

// The roof of a site, from the 3D BAG roof planes (data/world/3dbag_dak.json.gz via scripts/data/hero_stad2_sites.mjs: site.rd =
// [shape 0 flat / 1 gable / 2 hip / 3 mansard / 4 shed, eave m, ridge m, ridge direction (local degrees) or null, pitch, flat %]).
// A pitched roof stands on the eaves of the data with the ridge at the real height; its plan is cut into wings (herocity2_wings.js:
// L, T and U plans, the main ridge in the measured direction, hipped ends where a wing is free for a hip or mansard). Without roof
// data the BAG class and h50 decide (older rule). roof.kind 'flat' forces a flat roof. Cached per site.
export const roofPlanOf = (site) => {
  const rd = site.rd && Number.isFinite(site.rd[3]) ? site.rd[3] : null;
  const opts = { maxLines: 40, maxWings: 8 };
  // a many-cornered plan that is too intricate for the grid: the same plan on a coarser outline (the roof is pulled back into the walls)
  for (const tol of [0, 1.0, 2.0]) {
    const pts = (tol ? simplifyRing(site.poly, tol, 3) : site.poly).map((q) => [q[0], q[1]]);
    if (pts.length < 4) continue;
    const p = roofPlan(pts, rd, 250, opts);
    if (planCarries(p)) return p;
  }
  return null;
};
const RS = new WeakMap();
export function roofSpec(site, S) {
  if (RS.has(site)) return RS.get(site);
  const h = site.h, R = S.roof;
  let out = null;
  const rd = site.rd; // [shape, eave, ridge, ridge direction, pitch, flat %]
  const shape = rd ? rd[0] : (site.rc === 'slanted' && h <= 24 && (!site.h50 || h - site.h50 >= 1.2) ? 1 : 0);
  const eave = rd && rd[1] > 0 ? rd[1] : (site.h50 ? 2 * site.h50 - h : 0);
  if (R.kind !== 'flat' && shape >= 1 && h - eave >= 0.8) {
    const plan = site.rp !== undefined ? site.rp : roofPlanOf(site);
    if (planCarries(plan)) {
      const half = plan.mainShort / 2;
      const ridge = rd && rd[2] >= eave + 0.8 && rd[2] <= h * 1.02 ? rd[2] : h; // the ridge of the data; a bigger real height is a tower or a lift on top
      let H = Math.max(0.8, Math.min(ridge - eave, half * 1.1));
      let house = null;
      if (h - (eave + H) > Math.max(1, h * 0.04)) {
        const spot = roofSpots(site.poly, 3.0, 3.0, 1.0, 1, seedOf(site))[0];
        if (spot) house = { x: spot[0], z: spot[1], top: h }; else H = Math.min(h - eave, half * 1.1 + 1000);
      }
      out = { plan, H, roofY: eave, house, shape, heights: wingHeights(plan, H), hip: R.kind === 'hip' || shape === 2 || shape === 3 };
    }
  }
  RS.set(site, out);
  return out;
}

// the wings of a pitched roof as closed shells (one solid per wing): faces from wingFaces in shell mode, wound to face outward
function wingSolids(B, site, spec, color, onlyMain = false) {
  const { plan } = spec;
  plan.wings.forEach((w, i) => {
    if (onlyMain && i > 0) return;
    const faces = wingFaces(w, spec.roofY + i * 0.03, spec.heights[i] * (i ? 0.94 : 1), { shell: true, hip: spec.hip }); // a side wing a hair lower and flatter: it never shares a plane with the main roof (no z-fight)
    const T = [];
    for (const f of faces) {
      const P = f.p.map((q) => planToWorld(plan, q));
      const o = f.kind === 'base' ? [0, -1, 0] : planToWorld(plan, f.out);
      const o0 = f.kind === 'base' ? [0, 0, 0] : planToWorld(plan, [0, 0, 0]);
      const out = [o[0] - o0[0], o[1] - o0[1], o[2] - o0[2]];
      const tris = P.length === 4 ? [[P[0], P[1], P[2]], [P[0], P[2], P[3]]] : [[P[0], P[1], P[2]]];
      for (const t of tris) {
        const u = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], v = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        T.push(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [t[0], t[2], t[1]] : t);
      }
    }
    B._solid(T, B._rgb(color, spec.roofY * 3.1 + i, 0.05), G_TILE);
  });
}

// --- the models ------------------------------------------------------------------------------------------------------------

const seedOf = (site) => Math.round(Math.abs(site.c[0] * 3 + site.c[1])) % 997 + 1;
// roof level: the roof edge below the real top (a lift head or mast reaches the real height h); without a head (or a spot to put one)
// the parapet tops out at h; a pitched roof stands on the eaves measured from the BAG
export function roofLevel(site, S) {
  const h = site.h, sp = roofSpec(site, S);
  if (sp) return sp.roofY;
  const par = offsetPoly(site.poly, -0.28) ? (S.roof.parapet ?? 0.7) : 0; // an outline that cannot be inset gets no parapet
  const eaveD = site.rd && site.rd[0] === 0 && site.rd[1] >= h * 0.6 && site.rd[1] <= h ? site.rd[1] : null; // the flat roof level of the 3D BAG roof planes
  const base = S.roofY ?? eaveD ?? (site.h50 && site.h50 >= h * 0.75 ? site.h50 : h * 0.93);
  if (h - base < 0.8 || !roofSpots(site.poly, 3.6, 3.6, 1.6, 1, seedOf(site)).length) return h - par;
  return Math.min(base, h - 0.8);
}

// the hero and mass build of one site; yields between the parts (herobuild.js slices the work)
export function* buildSite(B, site, S0, D = site.D || 2) {
  const S = styleOf(S0), poly = site.poly, h = site.h;
  if (site.tri && !TRI.has(poly)) TRI.set(poly, { tris: site.tri });
  if (site.pm && site.pm !== 1) { S.win = { ...S.win, pitch: S.win.pitch * site.pm }; S.pm = site.pm; }
  const roofY = roofLevel(site, S);
  const hero = B.hero, Dn = hero ? D : 0;
  const seed = seedOf(site);
  const bh = S.base ? S.base.h : 0;
  const tier = S.tier && S.tier.inset ? { from: Math.min(roofY - S.floorH, S.tier.from ?? roofY * 0.8), poly: null } : null;
  if (tier) tier.poly = offsetPoly(poly, -S.tier.inset);
  const bodyTop = tier && tier.poly ? tier.from : roofY;
  // the wall core; a flat roof gets its own thin covering slab on top (so the roof is not wall coloured), stacked not overlapped
  const rs = roofSpec(site, S), flat = !rs, cap = 0.05;
  const wallCol = S.mode === 'curtain' ? S.glass : S.wall, wallGrp = S.mode === 'curtain' ? G_GLASS : S.wallGroup;
  prism(B, poly, 0, bodyTop - (tier && tier.poly ? 0 : cap), wallCol, wallGrp);
  if (tier && tier.poly) prism(B, tier.poly, bodyTop, roofY - cap, wallCol, wallGrp);
  prism(B, tier && tier.poly ? tier.poly : poly, roofY - cap, roofY, flat ? (S.roof.color ?? HC.slateDark) : (S.roof.flatColor ?? HC.slateDark), G_PLAIN, 0.03);
  yield;
  // plinth and ground floor
  if (hero) {
    band(B, poly, 0, 0.55, S.relief, S.trim, G_PLAIN);
    yield;
  }
  if (bh > 0) yield* groundFloor(B, poly, S, bh, Dn, hero);
  yield;
  // the floors
  if (hero) {
    yield* facade(B, poly, bh || 0, bodyTop, S, Dn, { noFirstBand: bh > 0, minY: bh > 0 ? -1 : 0.55 });
    yield;
    yield* balconies(B, poly, bh || 0, bodyTop, S, Dn);
    if (tier && tier.poly) yield* facade(B, tier.poly, bodyTop, roofY, S, Dn);
    yield;
  } else {
    massFacade(B, poly, bh || 0, bodyTop, S);
    if (tier && tier.poly) massFacade(B, tier.poly, bodyTop, roofY, S);
    yield;
  }
  // the top band, the roof
  if (!flat) { wingSolids(B, site, rs, S.roof.tile ?? HC.tile); if (rs.house) B.blk(rs.house.x, roofY, rs.house.z, 3.0, rs.house.top - roofY, 3.0, 0, HC.stone, G_PLAIN, 0.05); }
  else roofTop(B, poly, roofY, h, S, Dn, seed);
  yield;
  if (hero) entrance(B, poly, site, S, bh || 0, Dn);
  yield;
}

function* groundFloor(B, poly, S, bh, D, hero) {
  const r = S.relief;
  const mode = S.base.mode || 'glass';
  if (mode === 'plain') { if (hero) band(B, poly, 0.55, bh, r * 0.7, S.trim, G_PLAIN); yield; return; }
  // glass ground floor: a plinth ring is the caller's; a fascia ring at the top, glass between, piers every ~2.6 m
  if (hero) band(B, poly, bh - 0.55, bh, r, S.trim, G_PLAIN);
  for (const F of edgeFramesOf(poly)) {
    if (F.len < 3.2) continue;
    eb(B, F, 0.3, F.len - 0.3, 0.55, bh - 0.55, 0, 0.05, S.glass, litGroup(F, 0.3, 0.6));
    if (hero && D >= 1) {
      const n = Math.max(1, Math.round((F.len - 1.2) / 2.6));
      for (let k = 0; k <= n; k++) { const a = 0.6 + ((F.len - 1.2) * k) / n; eb(B, F, a - 0.07, a + 0.07, 0.55, bh - 0.55, 0.05, 0.16, S.trim, G_METAL); }
    }
    yield;
  }
}

// the mass level: a pane strip per floor and edge, the floor lines as rings
function massFacade(B, poly, y0, y1, S) {
  const nf = Math.max(1, Math.round((y1 - y0) / S.floorH)), fh = (y1 - y0) / nf;
  const fr = edgeFramesOf(poly).filter((F) => F.len >= 4);
  const stride = Math.max(1, Math.ceil((nf * fr.length * 12) / 4200)); // the mass level stays small: one strip per `stride` floors
  for (let f = 0; f < nf; f += stride) {
    const fy0 = y0 + f * fh;
    for (const F of fr) eb(B, F, 0.5, F.len - 0.5, fy0 + fh * 0.3, fy0 + fh * (0.78 + 0.9 * (stride - 1)), 0, 0.05, S.glass, litGroup(F, 0.5, fy0));
  }
}

// the far level: the outline in a handful of corners, a block and a roof cap (under 200 triangles)
export function* farSite(B, site, S0) {
  const S = styleOf(S0);
  let p = simplifyRing(site.poly, 1.6, 3);
  if (p.length > 12) p = simplifyRing(site.poly, 3.2, 4);
  if (p.length > 12) p = site.poly.filter((_, i) => i % Math.ceil(site.poly.length / 12) === 0);
  if (p.length < 3 || area(p) < 1) p = site.poly;
  prism(B, p, 0, roofLevel(site, S), S.mode === 'curtain' ? S.glass : S.wall, S.mode === 'curtain' ? G_GLASS : S.wallGroup);
  const rsF = roofSpec(site, S);
  if (rsF) wingSolids(B, site, rsF, S.roof.tile ?? HC.tile, true);
  else if (site.h - roofLevel(site, S) > 1) { const c = site.poly.reduce((q, v) => [q[0] + v[0] / site.poly.length, q[1] + v[1] / site.poly.length], [0, 0]); B.blk(c[0], roofLevel(site, S), c[1], 3, site.h - roofLevel(site, S), 3, 0, HC.stone, G_PLAIN); }
  yield;
}
export { G_PLAIN, G_BRICK, G_GLASS, G_METAL, G_LIT, HC };
