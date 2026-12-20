import { HC, G_PLAIN, G_BRICK, G_METAL, wallFrame, windowPane, pinnacle, courses, louvre } from './herokit.js';
import { outlineFor, simplifyRing, prism, churchOn } from './herooutline.js';

// Sint-Jozefkathedraal, "de Peperbus": a neo-Gothic brick cathedral: a high nave with a clerestory of round-arched windows,
// lower aisles, a transept, a round apse and, at the west end, the slender tower that gave it its nickname: a square brick
// shaft with pointed lancets, a belfry, a stone gallery with pinnacles and a thin dark spire. Long axis along x, the tower to the west (-x).
export const PEPERBUS = { id: 'peperbus', realH: 66 };

// On the BAG outline of pand 0014100010941689 (docs/MODELGATEN-19-12.md): the cruciform body with its aisles, transept and apse
// under steep slate roofs (the distance roof follows every arm), round-arched windows, and the round tower where the outline
// bulges out round at the west end (-x): its centre and radius below are read off that bulge, in the footprint's frame.
const peperbusOutline = outlineFor('peperbus');
const TOWER = { x: -20.6, z: 4.4, r: 5.3, len: 55.6, wid: 32.7 }; // the bulge of the BAG outline; len/wid: the table footprint
export function* buildPeperbus(B, P) {
  const k = P.h / PEPERBUS.realH;
  const R0 = simplifyRing(peperbusOutline(P), 0.35);
  const tx = TOWER.x * (P.len / TOWER.len), tz = TOWER.z * (P.wid / TOWER.wid), R = Math.min(TOWER.r, 6.2);
  const eave = 12 * (P.h / 66);
  yield* churchOn(B, R0, { eave, inset: 9, pitch: 1.1, winH: 6 * k, winW: 1.6, kind: 'round', skip: (F, a) => Math.hypot(F.o[0] + F.u[0] * a - tx, F.o[2] + F.u[2] * a - tz) < R + 1.5 });
  // the tower: a sixteen-sided shaft, three bands of brick courses, a ring of round-arched belfry openings, stone gallery, cone
  const sides = B.sides(16), rr = R / Math.cos(Math.PI / 16);
  B.frus(tx, 0, tz, rr * 1.04, rr * 1.04, 1.2, sides, HC.sandstone, G_PLAIN, Math.PI / 16);
  B.frus(tx, 1.2, tz, rr, rr, 40 * k, sides, HC.brick, G_BRICK, Math.PI / 16, 0.05);
  const verts = [];
  for (let i = 0; i < sides; i++) { const a = Math.PI / 16 + (i / sides) * Math.PI * 2; verts.push([tx + Math.cos(a) * rr, tz + Math.sin(a) * rr]); }
  for (let i = 0; i < sides; i++) {
    if (i % 2 === 0) yield;
    const a = verts[i], b = verts[(i + 1) % sides];
    const F = wallFrame(a[0], a[1], b[0], b[1], [tx, tz]);
    courses(B, F, 0.05, F.len - 0.05, 1.4, 40 * k, { step: 1.1 });
    windowPane(B, F, F.len / 2 - 0.6, 4 * k, 1.2, 4.6 * k, { kind: 'round', depth: -0.09, sill: false });
  }
  B.frus(tx, 41 * k, tz, rr + 0.5, rr + 0.5, 0.7, sides, HC.sandstone, G_PLAIN, Math.PI / 16);
  B.frus(tx, 41.7 * k, tz, rr * 0.96, rr * 0.96, 10 * k, sides, HC.brick, G_BRICK, Math.PI / 16, 0.05);
  for (let i = 0; i < sides; i++) {
    if (i % 2 === 0) yield;
    const a = verts[i], b = verts[(i + 1) % sides];
    const F = wallFrame(a[0] * 0.96 + tx * 0.04, a[1] * 0.96 + tz * 0.04, b[0] * 0.96 + tx * 0.04, b[1] * 0.96 + tz * 0.04, [tx, tz]);
    louvre(B, F, F.len / 2, 43.2 * k, 1.5, 6 * k, { depth: -0.09, kind: 'round' });
  }
  B.frus(tx, 51.7 * k, tz, rr + 0.7, rr + 0.7, 0.8, sides, HC.sandstone, G_PLAIN, Math.PI / 16);
  if (B.hero) for (let i = 0; i < sides; i++) { const a = verts[i]; pinnacle(B, tx + (a[0] - tx) * 1.08, tz + (a[1] - tz) * 1.08, 52.5 * k, 2.2, 0.28); }
  B.frus(tx, 52.5 * k, tz, rr * 0.9, 0.3, P.h - 52.5 * k - 2.0, B.sides(16), HC.slateDark, G_PLAIN, Math.PI / 16, 0.04);
  B.frus(tx, P.h - 2.0, tz, 0.3, 0.3, 0.8, 8, HC.gold, G_METAL);
  B.frus(tx, P.h - 1.2, tz, 0.09, 0, 1.2, 6, HC.gold, G_METAL);
  yield;
}
export function* farPeperbus(B, P) {
  const R0 = simplifyRing(peperbusOutline(P), 2.5);
  prism(B, R0, 0, 15 * (P.h / 66), HC.brick, G_BRICK);
  const tx = TOWER.x * (P.len / TOWER.len), tz = TOWER.z * (P.wid / TOWER.wid);
  B.frus(tx, 0, tz, TOWER.r, TOWER.r, P.h * 0.78, 8, HC.brick, G_BRICK);
  B.frus(tx, P.h * 0.78, tz, TOWER.r, 0, P.h * 0.22, 8, HC.slateDark, G_PLAIN);
  yield;
}
