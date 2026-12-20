import { HC, G_PLAIN, G_BRICK, G_METAL, G_GLASS, G_LIT, wallFrame, stepGable, courses, disc, louvre, windowPane, balustrade, pinnacle } from './herokit.js';
import { ccwRing, scaleRing, simplifyRing, prism, slab, roofOn, windowsOn, edgeFrame, deepestPoint, edgeDistance } from './herooutline.js';
import { HERO_OUTLINES } from './herooutlines.js';
import { HERO_FOOTPRINTS } from './herofootprints.js';

// Provinciehuis (Martinikerkhof): two buildings with one name, each on its own BAG outline (docs/MODELGATEN-19-12.md).
// - The old house (pand 0014100010909149, the Aa-Paleis side): brick with sandstone dressings, three storeys of cross windows,
//   a slate roof, step gables and a square tower with a clock, a belfry and a copper lantern. 3D BAG: roofs at a median 15 m,
//   the tower top at 38,6 m.
// - The new building behind it (pand 0014100010927623, 1995): a light stone-and-glass office block with ribbon windows, a flat
//   roof with a coping and a glass stair tower, so the two read as two eras. 3D BAG: roofs at a median 18 m, top 28,6 m.
// The outline is the BAG outline in the footprint's frame, scaled to the live footprint.
export const PROVINCIEHUIS = { id: 'provinciehuis', realH: 38.6 };
export const PROVINCIEHUIS_NIEUWBOUW = { id: 'provinciehuis-nieuwbouw', realH: 28.6 };

const fpOf = (id) => HERO_FOOTPRINTS.find((f) => f.entry === id);
// the outline of a model, scaled from its table footprint to the one it stands on
export function outlineFor(id) {
  const fp = fpOf(id), o = HERO_OUTLINES[id];
  return (P) => ccwRing(scaleRing(o.pts, P.len / fp.len, P.wid / fp.wid));
}
export const provinciehuisOutline = outlineFor('provinciehuis');
export const nieuwbouwOutline = outlineFor('provinciehuis-nieuwbouw');

// the longest edges of a ring, with their frames (for gables, an entrance, a clock)
function longest(R, n) {
  return R.map((_, i) => ({ i, F: edgeFrame(R, i, 0) })).sort((a, b) => b.F.len - a.F.len).slice(0, n);
}

export function* buildProvinciehuis(B, P) {
  const k = P.h / PROVINCIEHUIS.realH;
  const R = simplifyRing(provinciehuisOutline(P), 0.4);
  const eave = 12.4 * k;
  slab(B, R, 0.14, 0, 1.3, HC.sandstone);
  prism(B, R, 0.6, eave - 0.3, HC.brick, G_BRICK);
  yield;
  slab(B, R, 0.08, (eave / 3) * 1 - 0.12, (eave / 3) * 1 + 0.12, HC.sandstone);
  slab(B, R, 0.08, (eave / 3) * 2 - 0.12, (eave / 3) * 2 + 0.12, HC.sandstone);
  slab(B, R, 0.55, eave - 0.7, eave + 0.1, HC.sandstone);
  yield;
  const roof = yield* roofOn(B, simplifyRing(R, 1.2), eave + 0.05, { over: 0.45, inset: 5, pitch: 1.15, color: HC.slateDark });
  yield;
  yield* windowsOn(B, R, 1.3, eave - 0.8, { floors: 3, w: 1.4, h: 2.3 * k, pitch: 3.6, surround: HC.sandstone });
  // step gables on the three longest walls, the entrance under the middle one
  const L3 = longest(R, 3);
  for (const { F } of L3) stepGable(B, F, F.len / 2, Math.min(9, F.len * 0.35), eave, 5, 1.0, HC.brick, 0.5, HC.sandstone);
  if (B.hero) {
    const F = L3[0].F;
    windowPane(B, F, F.len / 2 - 1.3, 0.2, 2.6, 3.4, { kind: 'round', depth: -0.09, sill: false });
    B.fbox(F, F.len / 2 - 2.2, F.len / 2 + 2.2, 0, 4.4, 0, 0.35, HC.sandstone, G_PLAIN, 0.03);
    B.fbox(F, F.len / 2 - 1.3, F.len / 2 + 1.3, 0, 3.6, 0.35, 0.4, HC.door, G_PLAIN);
  }
  yield;
  // the tower over the thickest part of the house: a square brick shaft, a clock on each face, a belfry, a balustrade, a lantern
  // and a copper dome-spire up to the 3D BAG top
  const c = deepestPoint(R);
  const tw = Math.max(6, Math.min(9, c.d * 2 - 1)), h = tw / 2, tx = c.x, tz = c.z;
  const ty1 = 27 * k;
  B.blk(tx, eave - 0.3, tz, tw, ty1 - eave + 0.3, tw, 0, HC.brick, G_BRICK, 0.05);
  const fs = [wallFrame(tx - h, tz - h, tx + h, tz - h, [tx, tz]), wallFrame(tx + h, tz - h, tx + h, tz + h, [tx, tz]), wallFrame(tx - h, tz + h, tx + h, tz + h, [tx, tz]), wallFrame(tx - h, tz - h, tx - h, tz + h, [tx, tz])];
  for (const F of fs) {
    yield;
    if (B.hero) courses(B, F, 0.1, F.len - 0.1, roof.top + 0.4, ty1 - 6.5, { step: 0.9 });
    disc(B, F, F.len / 2, ty1 - 8.5, 1.5, 0, 0.14, HC.white, G_PLAIN, B.sides(24));
    disc(B, F, F.len / 2, ty1 - 8.5, 1.8, -0.02, 0.08, HC.gold, G_METAL, B.sides(24));
    louvre(B, F, F.len / 2, ty1 - 5.6, 2.0, 4.4, { depth: -0.09, kind: 'round' });
    balustrade(B, { ...F, o: [F.o[0], 0, F.o[2]] }, 0.4, F.len - 0.4, ty1 + 0.4, { h: 0.9, depth: 0.3, d: 0.4 });
  }
  slab(B, [[tx - h, tz - h], [tx + h, tz - h], [tx + h, tz + h], [tx - h, tz + h]], 0.45, ty1 - 0.3, ty1 + 0.4, HC.sandstone);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pinnacle(B, tx + sx * (h + 0.1), tz + sz * (h + 0.1), ty1 + 0.4, 2.8, 0.35);
  const lr = h * 0.72;
  B.frus(tx, ty1 + 0.3, tz, lr, lr, 2.6, B.sides(8), HC.sandstone, G_PLAIN, Math.PI / 8);
  B.frus(tx, ty1 + 2.9, tz, lr * 0.9, lr * 0.9, 2.4, B.sides(8), HC.glassLight, G_LIT, Math.PI / 8);
  B.frus(tx, ty1 + 5.3, tz, lr * 1.05, 0.2, P.h - (ty1 + 5.3) - 0.9, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(tx, P.h - 0.9, tz, 0.16, 0, 0.9, 6, HC.gold, G_METAL);
  // dormers on the roof slopes of the long walls
  if (B.hero) for (const { F } of longest(R, 6)) {
    for (let a = 4; a < F.len - 4; a += 7) {
      if (Math.abs(a - F.len / 2) < 6) continue;
      const p = [F.o[0] + F.u[0] * a - F.n[0] * 1.6, F.o[2] + F.u[2] * a - F.n[2] * 1.6];
      if (edgeDistance(R, p[0], p[1]) < 1.2 || Math.hypot(p[0] - tx, p[1] - tz) < h + 2) continue;
      B.blk(p[0], eave + 0.3, p[1], 1.3, 1.6, 1.3, Math.atan2(F.u[2], F.u[0]), HC.brick, G_BRICK);
      B.blk(p[0], eave + 1.9, p[1], 1.6, 0.3, 1.6, Math.atan2(F.u[2], F.u[0]), HC.slateDark, G_PLAIN);
    }
  }
  yield;
}
export function* farProvinciehuis(B, P) {
  const R = simplifyRing(provinciehuisOutline(P), 3);
  prism(B, R, 0, 15 * (P.h / PROVINCIEHUIS.realH), HC.brick, G_BRICK);
  const c = deepestPoint(R), tw = Math.max(6, Math.min(9, c.d * 2 - 1));
  B.blk(c.x, 0, c.z, tw, P.h * 0.72, tw, 0, HC.brick, G_BRICK);
  B.frus(c.x, P.h * 0.72, c.z, tw * 0.5, 0, P.h * 0.28, 4, HC.copper, G_METAL, Math.PI / 4);
  yield;
}

// The 1995 building: light stone panels between ribbon windows on five floors, a glass ground floor on the street sides, a flat
// roof with a coping and plant on the roof, a glass stair tower up to the 3D BAG top.
export function* buildNieuwbouw(B, P) {
  const k = P.h / PROVINCIEHUIS_NIEUWBOUW.realH;
  const R = simplifyRing(nieuwbouwOutline(P), 0.4);
  const top = 18.1 * k;
  prism(B, R, 0, top - 0.3, 0xd8d2c4, G_PLAIN, 0.02);
  slab(B, R, 0.06, 0, 0.5, 0x6d6a64);
  yield;
  for (let f = 1; f < 5; f++, yield) slab(B, R, 0.12, f * 3.5 * k - 0.25, f * 3.5 * k, 0xc9c2b2);
  yield* roofOn(B, R, top, { flat: true, coping: 0xb8b2a6 });
  yield;
  // ribbon windows: wide panes close together with thin dark mullions, five floors
  yield* windowsOn(B, R, 0.3, top - 0.6, { floors: 5, w: 2.6, h: 1.8 * k, pitch: 2.9, sillH: 0.9, surround: 0x5a5f63, d: 0.08, cross: false, litShare: 0.4 });
  yield;
  // a glass stair tower where the plan is deepest, and roof plant
  const c = deepestPoint(R), s = Math.min(10, c.d * 1.4);
  B.blk(c.x, top - 0.3, c.z, s, P.h - top + 0.3 - 0.6, s, 0, HC.glassLight, G_GLASS);
  B.blk(c.x, P.h - 0.6, c.z, s + 0.4, 0.6, s + 0.4, 0, 0xb8b2a6, G_PLAIN);
  if (B.hero) {
    const F = wallFrame(c.x - s / 2, c.z + s / 2, c.x + s / 2, c.z + s / 2, [c.x, c.z]);
    for (let a = 1; a < s; a += 1.5) B.fbox(F, a - 0.06, a + 0.06, top, P.h - 0.6, 0, 0.12, 0x5a5f63, G_METAL);
  }
  const box = (dx, dz, w, d, hh) => { const p = [c.x + dx, c.z + dz]; if (edgeDistance(R, p[0], p[1]) > Math.max(w, d)) B.blk(p[0], top + 0.2, p[1], w, hh, d, 0, 0x9a9e9f, G_METAL); };
  box(s + 6, 0, 5, 3, 1.8); box(-s - 6, 2, 4, 4, 2.2); box(0, s + 4, 6, 2.5, 1.5);
  yield;
}
export function* farNieuwbouw(B, P) {
  const R = simplifyRing(nieuwbouwOutline(P), 3);
  prism(B, R, 0, 18.1 * (P.h / PROVINCIEHUIS_NIEUWBOUW.realH), 0xd8d2c4, G_PLAIN);
  const c = deepestPoint(R), s = Math.min(10, c.d * 1.4);
  B.blk(c.x, 0, c.z, s, P.h, s, 0, HC.glassLight, G_GLASS);
  yield;
}
export { G_BRICK };
