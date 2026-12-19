import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, windowPane, pinnacle, cornice, courses, farBlock, louvre, band } from './herokit.js';

// Sint-Jozefkathedraal, "de Peperbus": a neo-Romanesque brick cathedral: a high nave with a clerestory of round-arched windows,
// lower aisles, a transept, a round apse and, at the west end, the round tower that gave it its nickname: a sixteen-sided brick
// shaft with a ring of arched openings, a stone gallery and a big conical roof. Long axis along x, the tower to the west (-x).
export const PEPERBUS = { id: 'peperbus', realH: 66 };

export function* buildPeperbus(B, P) {
  const L = P.len, W = P.wid, k = P.h / 66;
  const R = Math.min(W * 0.34, 6.2), tx = -L / 2 + R + 0.3;
  const nx0 = -L / 2 + 2 * R + 0.4, nx1 = L / 2 - W * 0.22;
  const Wn = W * 0.52, Wa = W * 0.86, eaveN = 17 * k, eaveA = 9 * k;
  // aisles (lower) either side, nave in the middle
  const aisle = { w: 1.5, h: 4.2 * k, sillH: 2.2, kind: 'round', floors: 1, pitch: 4.4, margin: 1.2, stone: HC.sandstone };
  rectBox(B, nx0, nx1, -Wa / 2, Wa / 2, 0, eaveA, { N: aisle, S: aisle, W: { plain: true }, E: null }, { plinth: 0.9, stone: HC.sandstone });
  B.gable(nx0, nx1, -Wa / 2, -Wn / 2 + 0.3, eaveA, 3.4 * k, HC.slateDark, { over: 0.3, ribStep: 0.45 });
  B.gable(nx0, nx1, Wn / 2 - 0.3, Wa / 2, eaveA, 3.4 * k, HC.slateDark, { over: 0.3, ribStep: 0.45 });
  yield;
  const clere = { w: 1.3, h: 4.4 * k, sillH: 1.2, kind: 'round', floors: 1, pitch: 4.4, margin: 1.2, stone: HC.sandstone };
  const nave = rectBox(B, nx0, nx1, -Wn / 2, Wn / 2, eaveA, eaveN, { N: clere, S: clere, W: { plain: true }, E: null }, { plinth: 0, stone: HC.sandstone });
  for (const key of ['N', 'S']) { const f = nave[key].F; cornice(B, f, 0, f.len, eaveN, { h: 0.8, d: 0.7, color: HC.sandstone }); band(B, f, 0, f.len, 0.0 + 1.0, 1.0, 0, HC.sandstone); }
  B.gable(nx0, nx1, -Wn / 2, Wn / 2, eaveN, 7.5 * k, HC.slateDark, { over: 0.35, ribStep: 0.4 });
  yield;
  // transept across the east third, with a gable window; the apse closes the east end
  const ex0 = nx1 - 12, ex1 = nx1 + 0.06; // the transept end wall a hair proud of the aisle ends (no coplanar faces)
  rectBox(B, ex0, ex1, -W / 2, W / 2, 0, eaveN - 3, { W: { plain: true }, E: { plain: true }, N: { ...aisle, h: 7 * k, cols: 2, sillH: 3, floors: 1 }, S: { ...aisle, h: 7 * k, cols: 2, sillH: 3, floors: 1 } }, { plinth: 0.9, stone: HC.sandstone });
  B.gable(ex0, ex1, -W / 2, W / 2, eaveN - 3, 6.5 * k, HC.slateDark, { alongZ: true, over: 0.35, ribStep: 0.4 });
  const ar = Wn / 2, ax = ex1 + 0.05;
  B.frus(ax, 0, 0, ar, ar, eaveN - 1, B.sides(14), HC.brick, G_BRICK, 0, 0.05);
  B.frus(ax, eaveN - 1, 0, ar + 0.5, 0.2, 7 * k, B.sides(14), HC.slateDark, G_PLAIN, 0, 0.05);
  if (B.hero) for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + ((i + 0.5) / 7) * Math.PI; B.blk(ax + Math.cos(a) * ar, 3, Math.sin(a) * ar, 0.1, 6, 1.2, a + Math.PI / 2, HC.glass, i % 3 ? 2 : 5); }
  yield;
  // the tower: a sixteen-sided shaft, three bands of brick courses, a ring of round-arched belfry openings, stone gallery, cone
  const sides = B.sides(16), rr = R / Math.cos(Math.PI / 16);
  B.frus(tx, 0, 0, rr * 1.04, rr * 1.04, 1.2, sides, HC.sandstone, G_PLAIN, Math.PI / 16);
  B.frus(tx, 1.2, 0, rr, rr, 40 * k, sides, HC.brick, G_BRICK, Math.PI / 16, 0.05);
  const verts = [];
  for (let i = 0; i < sides; i++) { const a = Math.PI / 16 + (i / sides) * Math.PI * 2; verts.push([tx + Math.cos(a) * rr, Math.sin(a) * rr]); }
  for (let i = 0; i < sides; i++) {
    if (i % 2 === 0) yield;
    const a = verts[i], b = verts[(i + 1) % sides];
    const F = wallFrame(a[0], a[1], b[0], b[1], [tx, 0]);
    courses(B, F, 0.05, F.len - 0.05, 1.4, 40 * k, { step: 1.1 });
    windowPane(B, F, F.len / 2 - 0.6, 4 * k, 1.2, 4.6 * k, { kind: 'round', depth: -0.09, sill: false });
  }
  B.frus(tx, 41 * k, 0, rr + 0.5, rr + 0.5, 0.7, sides, HC.sandstone, G_PLAIN, Math.PI / 16);
  B.frus(tx, 41.7 * k, 0, rr * 0.96, rr * 0.96, 10 * k, sides, HC.brick, G_BRICK, Math.PI / 16, 0.05);
  for (let i = 0; i < sides; i++) {
    if (i % 2 === 0) yield;
    const a = verts[i], b = verts[(i + 1) % sides];
    const F = wallFrame(a[0] * 0.96 + tx * 0.04, a[1] * 0.96, b[0] * 0.96 + tx * 0.04, b[1] * 0.96, [tx, 0]);
    louvre(B, F, F.len / 2, 43.2 * k, 1.5, 6 * k, { depth: -0.09, kind: 'round' });
  }
  B.frus(tx, 51.7 * k, 0, rr + 0.7, rr + 0.7, 0.8, sides, HC.sandstone, G_PLAIN, Math.PI / 16);
  if (B.hero) for (let i = 0; i < sides; i++) { const a = verts[i]; pinnacle(B, tx + (a[0] - tx) * 1.08, a[1] * 1.08, 52.5 * k, 2.2, 0.28); }
  B.frus(tx, 52.5 * k, 0, rr * 0.9, 0.3, P.h - 52.5 * k - 2.0, B.sides(16), HC.slateDark, G_PLAIN, Math.PI / 16, 0.04);
  B.frus(tx, P.h - 2.0, 0, 0.3, 0.3, 0.8, 8, HC.gold, G_METAL);
  B.frus(tx, P.h - 1.2, 0, 0.09, 0, 1.2, 6, HC.gold, G_METAL);
  yield;
}
export function* farPeperbus(B, P) { yield* farBlock(B, P, { frac: 0.26, roof: 0.12, tower: { x: -P.len / 2 + 7, z: 0, w: 9 } }); }
