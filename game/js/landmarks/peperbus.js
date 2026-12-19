import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, windowPane, pinnacle, cornice, courses, farBlock, louvre, band, shaft } from './herokit.js';

// Sint-Jozefkathedraal, "de Peperbus": a neo-Gothic brick cathedral: a high nave with a clerestory of round-arched windows,
// lower aisles, a transept, a round apse and, at the west end, the slender tower that gave it its nickname: a square brick
// shaft with pointed lancets, a belfry, a stone gallery with pinnacles and a thin dark spire. Long axis along x, the tower to the west (-x).
export const PEPERBUS = { id: 'peperbus', realH: 66 };

export function* buildPeperbus(B, P) {
  const L = P.len, W = P.wid, k = P.h / 66;
  const R = Math.min(8.6, W * 0.26) / 2, tx = -L / 2 + R + 0.35;
  const nx0 = -L / 2 + 2 * R + 0.8, nx1 = L / 2 - W * 0.22;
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
  // the tower: a SQUARE brick shaft (street views and photos, docs/HERO-VERGELIJK-19-12.md: the earlier round sixteen-sided shaft was wrong),
  // three stages with pale bands and paired pointed lancets, a belfry with louvred lancets, a stone gallery with four corner pinnacles and a
  // slender dark octagonal spire (the pepper-pot's thin lid) with a cross and orb.
  const tw = Math.min(8.6, W * 0.26), th = tw / 2, tz = 0;
  const base = 41 * k, belfry = 51 * k;
  B.blk(tx, 0, tz, tw + 0.5, 1.2, tw + 0.5, 0, HC.sandstone, G_PLAIN, 0.04);
  const Fs = shaft(B, tx, tz, th, th, 1.2, base, HC.brick, G_BRICK);
  for (const [y0, y1] of [[1.2, 14 * k], [14 * k, 27 * k], [27 * k, base]]) {
    B.blk(tx, y1 - 0.2, tz, tw + 0.4, 0.5, tw + 0.4, 0, HC.sandstone, G_PLAIN, 0.03);
    for (const F of Fs) {
      yield;
      courses(B, F, 0.1, F.len - 0.1, y0 + 0.5, y1 - 0.7, { step: 1.1 });
      for (const c of [0.3, 0.68]) windowPane(B, F, F.len * c - 0.45, y0 + (y1 - y0) * 0.28, 0.9, (y1 - y0) * 0.5, { kind: 'pointed', depth: -0.09, sill: false });
    }
  }
  yield;
  const Bs = shaft(B, tx, tz, th * 0.96, th * 0.96, base, belfry, HC.brick, G_BRICK);
  for (const F of Bs) { yield; for (const c of [0.3, 0.7]) louvre(B, F, F.len * c, base + 1.4 * k, 1.1, (belfry - base) - 3.2 * k, { depth: -0.09, kind: 'pointed' }); }
  B.blk(tx, belfry, tz, tw + 1.0, 0.8, tw + 1.0, 0, HC.sandstone, G_PLAIN, 0.03);
  if (B.hero) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pinnacle(B, tx + sx * (th + 0.35), tz + sz * (th + 0.35), belfry + 0.8, 3.4, 0.32);
  // the spire: an octagonal pyramid in dark slate, a gablet on each face at its foot, an orb and a cross
  const sr = th * 0.85;
  B.frus(tx, belfry + 0.8, tz, sr, 0.25, P.h - (belfry + 0.8) - 1.6, 8, HC.slateDark, G_PLAIN, Math.PI / 8, 0.04);
  if (B.hero) for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; B.blk(tx + Math.cos(a) * sr * 0.8, belfry + 1.6, tz + Math.sin(a) * sr * 0.8, 0.9, 2.2, 0.9, a, HC.stone, G_PLAIN); B.frus(tx + Math.cos(a) * sr * 0.8, belfry + 3.8, tz + Math.sin(a) * sr * 0.8, 0.7, 0, 1.2, 4, HC.slateDark, G_PLAIN, a + Math.PI / 4); }
  B.frus(tx, P.h - 1.6, tz, 0.28, 0.28, 0.6, 8, HC.gold, G_METAL);
  B.frus(tx, P.h - 1.0, tz, 0.09, 0, 1.0, 6, HC.gold, G_METAL);
  yield;
}
export function* farPeperbus(B, P) { yield* farBlock(B, P, { frac: 0.26, roof: 0.12, tower: { x: -P.len / 2 + 7, z: 0, w: 9 } }); }
