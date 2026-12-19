import { HC, G_PLAIN, G_BRICK, G_GLASS, G_METAL, G_TILE, G_LIT, frame, windowWall, courses, band, cornice, column } from './herokit.js';
import { hash2 } from '../rng.js';
import { simplifyRing } from './herosteden_ortho.js';

// Hero-steden (docs/LANDMARKS-HERO-STEDEN.md): the shared parts for the large buildings outside the city of Groningen. All of
// them work on a RECTILINEAR RING (the real outline made orthogonal, herosteden_data.js `local`: x along the long axis of the
// footprint, z across, metres, origin at the centre of the footprint rectangle) instead of a rectangle:
//   edgesOf      the ring wound so that every wall frame faces outward, with the wall trimming at convex corners
//   wallShell    window walls along every edge of the ring (a generator: it yields every ~30 m of wall)
//   deck / parapet / insetRing   the flat roof of the building
//   balconies, entrance, plant, canopy   the parts that make a flat, a school or a hall recognisable
// Every primitive is a closed solid (herokit.js), the walls are the same piers/sills/heads as the 17 hero landmarks.

const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];

// -> { pts, edges: [{ F, len, a0, i }] }: pts wound so that n = u x v = (-uz, 0, ux) points out of the building; a0: how much of the
// start of the wall belongs to the previous wall (a convex corner: edge i owns its end vertex, edge i + 1 starts t further on)
export function edgesOf(ring, t = 0.5) {
  let pts = [];
  for (const p of ring) if (!pts.length || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 0.05) pts.push([p[0], p[1]]);
  if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) <= 0.05) pts.pop();
  let a2 = 0;
  for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; a2 += pts[i][0] * q[1] - q[0] * pts[i][1]; }
  if (a2 > 0) pts = pts.reverse(); // positive area in (x, z): n would point inward, so wind the other way
  const n = pts.length, edges = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const u = [(q[0] - p[0]) / len, 0, (q[1] - p[1]) / len];
    edges.push({ F: { o: [p[0], 0, p[1]], u, v: [0, 1, 0], n: [-u[2], 0, u[0]], len }, len, a0: 0, i });
  }
  for (let i = 0; i < n; i++) {
    const prev = edges[(i + n - 1) % n], e = edges[i];
    // at a convex corner the previous wall runs toward the side this wall faces: positive dot of its direction with this wall's outward normal
    const convex = prev.F.u[0] * e.F.n[0] + prev.F.u[2] * e.F.n[2] > 0.5;
    e.a0 = convex ? t : 0;
  }
  return { pts, edges };
}

// the ring moved inward by d (orthogonal rings: each corner by d along both inward normals)
export function insetRing(E, d) {
  const n = E.pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const pe = E.edges[(i + n - 1) % n].F.n, e = E.edges[i].F.n;
    const k = d / Math.max(0.3, 1 + pe[0] * e[0] + pe[2] * e[2]); // the miter of the two inward normals (a right angle: d along both)
    out.push([E.pts[i][0] - k * (pe[0] + e[0]), E.pts[i][1] - k * (pe[2] + e[2])]);
  }
  return out;
}

const HFR = frame([0, 0, 0], [1, 0, 0], [0, 0, -1]); // a horizontal plane: (u, v) = (x, -z), n up
// a slab over the ring (or any simple polygon in (x, z)) from y0 up by th
export function slab(B, pts, y0, th, color, g = G_PLAIN, vary = 0.03) {
  B.ext(pts.map((p) => [p[0], -p[1]]), { ...HFR, o: [0, y0, 0] }, 0, th, color, g, vary);
}

// Walls along every edge in one or more height levels: levels = [{ y0, y1, spec }] (spec: a windowWall spec, `plain: true` for a closed
// wall with courses, or null for nothing). `plinth` is a stone base under the lowest level. Short edges (< 2.4 m) are plain wall.
export function* wallShell(B, E, levels, { t = 0.5, color = HC.brick, group = G_BRICK, plinth = 0.6, stone = HC.stone, ledge = null, minWin = 2.4 } = {}) {
  for (const e of E.edges) {
    const F = e.F, a0 = e.a0, a1 = F.len;
    if (a1 - a0 < 0.3) continue;
    if (plinth > 0) B.fbox(F, a0, a1, 0, plinth, -t, 0.1, stone, G_PLAIN, 0.04);
    let first = true;
    for (const L of levels) {
      const base = first ? plinth : 0;
      const y0 = L.y0 + base;
      first = false;
      if (!L.spec || L.spec.plain || a1 - a0 < minWin) {
        B.fbox(F, a0, a1, y0, L.y1, -t, 0, (L.spec && L.spec.color) ?? color, group, 0.05);
        if (L.spec && L.spec.ribs && B.hero) { for (let a = a0 + L.spec.ribs; a < a1 - 0.3; a += L.spec.ribs) B.fbox(F, a, a + 0.07, y0, L.y1, 0, 0.05, HC.steel, G_METAL, 0.05); }
        else if (!L.spec || a1 - a0 >= minWin) courses(B, F, a0 + 0.2, a1 - 0.2, y0, L.y1, { step: 1.0, color: HC.brickDark });
      } else {
        const wl = L.spec.maxLen ? Math.max(1, Math.round((a1 - a0) / L.spec.maxLen)) : Math.max(1, Math.round((a1 - a0) / 30));
        for (let k = 0; k < wl; k++) {
          const s0 = a0 + ((a1 - a0) * k) / wl, s1 = a0 + ((a1 - a0) * (k + 1)) / wl;
          const sp = { t, color, group, stone, ...L.spec, w: Math.min(L.spec.w ?? 1.2, s1 - s0 - 0.9) }; // a window never wider than its wall
          const fl = sp.floors ?? 1, parts = fl > 6 ? Math.ceil(fl / 4) : 1; // a tall tower wall in a few vertical pieces, a yield between them
          for (let q = 0; q < parts; q++) {
            const f0 = Math.round((fl * q) / parts), f1 = Math.round((fl * (q + 1)) / parts), fh = (L.y1 - y0) / fl;
            windowWall(B, F, s0, s1, y0 + f0 * fh, y0 + f1 * fh, { ...sp, floors: f1 - f0 });
            if (parts > 1 || wl > 1) yield;
          }
        }
      }
      if (ledge && B.hero && L.y1 - L.y0 > 1) band(B, F, a0, a1, L.y1 - 0.06, L.y1 + 0.06, 0.07, ledge);
    }
    yield;
  }
}

// parapet and coping on top of the walls: a plain wall from yTop up to yTop + h, with a coping
export function parapet(B, E, yTop, h, { t = 0.4, color = HC.brick, group = G_BRICK, coping = HC.stone } = {}) {
  for (const e of E.edges) {
    const F = e.F, a0 = e.a0, a1 = F.len;
    if (a1 - a0 < 0.3) continue;
    B.fbox(F, a0, a1, yTop, yTop + h - 0.12, -t, 0, color, group, 0.04);
    B.fbox(F, a0 - (e.a0 ? 0 : 0.0), a1, yTop + h - 0.12, yTop + h, -t - 0.02, 0.08, coping, G_PLAIN, 0.03);
  }
}

// balconies on an edge: for each floor line `ys` and each bay centre `as`: a slab with a railing in front of a glazed door
export function balconies(B, F, as, ys, { w = 2.6, d = 1.3, rail = 1.0, color = HC.white, railColor = HC.steel, glassH = 2.0 } = {}) {
  for (const y of ys) for (const a of as) {
    B.fbox(F, a - w / 2, a + w / 2, y, y + 0.16, 0, d, color, G_PLAIN, 0.04);
    if (B.hero) {
      B.fbox(F, a - w / 2, a + w / 2, y + rail - 0.05, y + rail + 0.04, d - 0.06, d, railColor, G_METAL);
      B.fbox(F, a - w / 2, a - w / 2 + 0.05, y + 0.16, y + rail, d - 0.06, d, railColor, G_METAL);
      B.fbox(F, a + w / 2 - 0.05, a + w / 2, y + 0.16, y + rail, d - 0.06, d, railColor, G_METAL);
      for (let b = a - w / 2 + 0.3; b < a + w / 2 - 0.1; b += 0.3) B.fbox(F, b, b + 0.025, y + 0.16, y + rail - 0.05, d - 0.05, d - 0.02, railColor, G_METAL);
    } else B.fbox(F, a - w / 2, a + w / 2, y + 0.16, y + rail, d - 0.05, d, railColor, G_PLAIN);
  }
  void glassH;
}

// a canopy (luifel) over an entrance on wall frame F: centre a, width w, at height y, projecting d, on two thin columns (hero)
export function canopy(B, F, a, w, y, d, { color = HC.steel, th = 0.22 } = {}) {
  B.fbox(F, a - w / 2, a + w / 2, y, y + th, 0, d, color, G_METAL, 0.03);
  if (B.hero) for (const s of [-1, 1]) {
    const px = F.o[0] + F.u[0] * (a + s * (w / 2 - 0.2)) + F.n[0] * (d - 0.2), pz = F.o[2] + F.u[2] * (a + s * (w / 2 - 0.2)) + F.n[2] * (d - 0.2);
    B.frus(px, 0, pz, 0.09, 0.09, y, B.sides(8), color, G_METAL);
  }
}

// an entrance: a glazed double door (pane + frame), a stone step and optionally the canopy
export function entrance(B, F, a, { w = 2.6, h = 2.7, step = true, canopyDepth = 2.2, color = HC.steel } = {}) {
  B.fbox(F, a - w / 2, a + w / 2, 0.1, 0.1 + h, -0.28, -0.2, HC.glass, G_LIT);
  if (B.hero) {
    for (const m of [-w / 2, -w / 4, 0, w / 4, w / 2 - 0.05]) B.fbox(F, a + m, a + m + 0.05, 0.1, 0.1 + h, -0.2, -0.12, color, G_METAL);
    B.fbox(F, a - w / 2, a + w / 2, 0.1 + h - 0.05, 0.1 + h + 0.05, -0.2, -0.12, color, G_METAL);
  }
  if (step) B.fbox(F, a - w / 2 - 0.3, a + w / 2 + 0.3, 0, 0.14, 0, 1.0, HC.stone, G_PLAIN, 0.04);
  if (canopyDepth > 0) canopy(B, F, a, w + 1.2, h + 0.5, canopyDepth, { color });
}

// roof furniture: a plant room (box with louvres), a lift overrun, a mast; all small closed solids on the deck at (x, z)
export function plant(B, x, z, y, sx, sz, h, { color = HC.stone, yaw = 0, vents = true } = {}) {
  B.blk(x, y, z, sx, h, sz, yaw, color, G_PLAIN, 0.05);
  if (B.hero && vents) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let k = -1; k <= 1; k++) B.blk(x + c * k * sx * 0.28 + s * (sz / 2 + 0.03), y + h * 0.35, z + s * k * sx * 0.28 - c * (sz / 2 + 0.03), sx * 0.2, h * 0.3, 0.06, yaw, HC.charcoal, G_METAL);
  }
}
export function mast(B, x, z, y, h, color = HC.steel) {
  B.frus(x, y, z, 0.08, 0.05, h, B.sides(6), color, G_METAL);
  if (B.hero) B.frus(x, y + h, z, 0.1, 0.1, 0.12, 6, 0xd04030, G_LIT);
}
// a regular roof light row (skylights): n boxes of glass along x at z, on the deck at y
export function skylights(B, x0, x1, z, y, n, { w = 1.6, d = 2.4, h = 0.5 } = {}) {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0);
    B.blk(x, y, z, w, h * 0.5, d, 0, HC.steel, G_METAL);
    B.blk(x, y + h * 0.5, z, w * 0.85, h * 0.5, d * 0.85, 0, HC.glassLight, G_GLASS);
  }
}

// the far silhouette of a ring building: the extruded ring in one colour and a flat roof (a few dozen triangles)
export function* farRing(B, ring, H, { color = HC.brick, group = G_BRICK, roof = HC.slateDark } = {}) {
  let r = ring;
  for (let m = 1; r.length > 10 && m < 30; m += 1.5) r = simplifyRing(ring, m, m * 2); // a coarser outline: a few dozen triangles
  const E = edgesOf(r);
  B.ext(E.pts.map((p) => [p[0], -p[1]]), { ...HFR, o: [0, 0, 0] }, 0, H - 0.4, color, group, 0.05);
  slab(B, E.pts, H - 0.4, 0.4, roof, G_PLAIN);
  yield;
}

// the point of the ring nearest the middle of the longest wall facing +z (the street side by default): [a, edgeIndex]
export function longestEdge(E, dirZ = 1) {
  let best = -1, bl = 0;
  for (const e of E.edges) if (e.F.n[2] * dirZ > 0.7 && e.len > bl) { bl = e.len; best = e.i; }
  return best >= 0 ? best : E.edges.reduce((b, e) => (e.len > E.edges[b].len ? e.i : b), 0);
}

export { sub2, hash2, HC, G_PLAIN, G_BRICK, G_GLASS, G_METAL, G_TILE, G_LIT, cornice, column, courses };

// window centres along a wall range exactly as windowWall (herokit.js) places them, so balconies and signs line up with the bays
export function bayCentres(a0, a1, { pitch = 3, margin = 1.2, maxLen = 30 } = {}) {
  const out = [], wl = Math.max(1, Math.round((a1 - a0) / maxLen));
  for (let k = 0; k < wl; k++) {
    const s0 = a0 + ((a1 - a0) * k) / wl, s1 = a0 + ((a1 - a0) * (k + 1)) / wl;
    const cols = Math.max(1, Math.floor((s1 - s0 - margin) / pitch)), span = (s1 - s0) / cols;
    for (let c = 0; c < cols; c++) out.push(s0 + span * (c + 0.5));
  }
  return out;
}

// a row of round white columns in front of a wall (a colonnade under a cantilevered upper floor): along a0..a1 every `spacing`, `out` m from the wall,
// from the ground to height h, plus the cantilevered floor edge (a slab) over them
export function colonnade(B, F, a0, a1, { spacing = 6, r = 0.4, out = 2.2, h = 4.6, color = HC.whiteStone, slabColor = HC.whiteStone } = {}) {
  const n = Math.max(1, Math.round((a1 - a0) / spacing));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    column(B, F.o[0] + F.u[0] * a + F.n[0] * out, F.o[2] + F.u[2] * a + F.n[2] * out, r, 0, h, color);
  }
  B.fbox(F, a0 - 0.2, a1 + 0.2, h - 0.1, h + 0.5, 0, out + r + 0.3, slabColor, G_PLAIN, 0.03);
}
// a tensile tent (a pyramid on four poles) at (x, z) on the ground: the white canopy of an entrance
export function tent(B, x, z, r, h, color = HC.white) {
  B.pyr(x, 3.0, z, r, r, h, 4, color, G_PLAIN, Math.PI / 4, 0.02);
  if (B.hero) for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) B.frus(x + dx * r * 0.68, 0, z + dz * r * 0.68, 0.07, 0.07, 3.1, B.sides(6), HC.steel, G_METAL);
}
// an awning (a shallow slab) over each bay of the ground floor on wall frame F
export function awnings(B, F, a0, a1, y, { pitch = 4, w = 3.4, d = 1.3, color = 0xc65a2a } = {}) {
  const n = Math.max(1, Math.floor((a1 - a0) / pitch));
  for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n; B.fbox(F, a - w / 2, a + w / 2, y, y + 0.14, 0, d, color, G_PLAIN, 0.06); }
}

// is the polygon [[x, z], ...] simple (no two edges cross)? O(n^2), for the rings of a building (a few dozen to ~150 points)
export function isSimple(P) {
  const n = P.length, ccw = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-3) return false;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = P[j], d = P[(j + 1) % n];
      if (ccw(a, b, c) * ccw(a, b, d) < 0 && ccw(c, d, a) * ccw(c, d, b) < 0) return false;
    }
  }
  return true;
}
// the roof deck: the ring moved inward by the first distance that gives a simple polygon (a narrow wing can fold the inset over itself)
export function roofDeck(B, E, y0, th, color) {
  for (const d of [0.4, 0.25, 0.12]) {
    const r = insetRing(E, d);
    if (isSimple(r)) { slab(B, r, y0, th, color, G_PLAIN, 0.04); return true; }
  }
  return false;
}

// the wall of the entrance: an explicit look.frontEdge, else the wall nearest to d.front (the point of the footprint facing the nearest street, from the
// tile roads: scripts/hero_steden/plaatsing.mjs), else the longest wall facing +z. The edge gets `aFront`, the place of the door along it.
export function pickFront(E, d, look = {}) {
  if (Number.isInteger(look.frontEdge)) return E.edges[look.frontEdge];
  if (d && d.front && d.front.l) {
    const [px, pz] = d.front.l;
    let best = null;
    for (const e of E.edges) {
      if (e.len < 5) continue;
      const F = e.F, vx = F.u[0], vz = F.u[2], t = (px - F.o[0]) * vx + (pz - F.o[2]) * vz, c = Math.max(0, Math.min(e.len, t));
      const dist = Math.hypot(F.o[0] + vx * c - px, F.o[2] + vz * c - pz);
      if (!best || dist < best.dist) best = { dist, e, t: c };
    }
    if (best) { best.e.aFront = Math.max(best.e.a0 + 3, Math.min(best.e.len - 3, best.t)); return best.e; }
  }
  return E.edges[longestEdge(E, 1)];
}
