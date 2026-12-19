import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, windowPane, pinnacle, cornice, courses, farBlock, louvre, disc, turret } from './herokit.js';
import { buttresses, tracery, sideWall } from './martinichurch.js';

// Der Aa-kerk: a Gothic hall church with a big west tower: a square brick tower in stages with a belfry, a clock, corner turrets
// and a slender spire; the nave is a hall with tall pointed windows between buttresses; a lower choir to the east.
export const DERAAKERK = { id: 'deraakerk', realH: 72.8 };

export function* buildDerAaKerk(B, P) {
  const L = P.len, W = P.wid, k = P.h / DERAAKERK.realH; // the nave and tower stages as before, the spire up to the 3D BAG top
  const tw = Math.min(W * 0.34, 13), tx = -L / 2 + tw / 2;
  const Wn = W * 0.88, eave = 14 * k;
  const nx0 = -L / 2 + tw, nx1 = L / 2 - W * 0.12;
  // nave
  B.blk((nx0 + nx1) / 2, 0, 0, nx1 - nx0, 0.9, Wn, 0, HC.stone, G_PLAIN);
  for (const s of [-1, 1]) yield* sideWall(B, wallFrame(nx0, s * Wn / 2, nx1, s * Wn / 2, [0, 0]), 0.9, eave, 8 * k, 6.0);
  // both ends of the nave: a gable-shaped end wall up to the roof (a box stuck out through the slopes; the west end beside the
  // tower was open)
  for (const ex of [nx0, nx1]) {
    const Fe = wallFrame(ex, -Wn / 2 + 0.3, ex, Wn / 2 - 0.3, [0, 0]), w = Fe.len;
    Fe.ridge = eave + 8.5 * k * ((Wn / 2 - 0.3) / (Wn / 2)) - 0.25;
    B.ext([[0, 0.9], [w, 0.9], [w, eave], [w / 2, Fe.ridge], [0, eave]], Fe, -0.65, -0.05, HC.brick, G_BRICK, 0.05);
  }
  B.gable(nx0, nx1, -Wn / 2, Wn / 2, eave, 8.5 * k, HC.slate, { over: 0.35, ribStep: 0.4 });
  // choir roof: lower, narrower gable at the east
  B.gable(nx1 - 0.2, L / 2, -Wn * 0.33, Wn * 0.33, eave - 2.5, 6 * k, HC.slate, { over: 0.2, ribStep: 0.4 });
  B.blk((nx1 + 0.05 + L / 2) / 2, 0, 0, L / 2 - nx1 - 0.05, eave - 2.5, Wn * 0.62, 0, HC.brick, G_BRICK, 0.05);
  yield;
  // the tower: three brick stages with blind windows, a belfry with louvres, a clock on each side, a slender spire
  const stages = [[0.9, 18], [18, 31], [31, 41]];
  let h = tw / 2 - 0.3;
  for (const [a, b] of stages) {
    B.blk(tx, a * k, 0, tw - 0.6, (b - a) * k, tw - 0.6, 0, HC.brick, G_BRICK, 0.05);
    const fs = [wallFrame(tx - h, -h, tx + h, -h, [tx, 0]), wallFrame(tx + h, -h, tx + h, h, [tx, 0]), wallFrame(tx - h, h, tx + h, h, [tx, 0]), wallFrame(tx - h, -h, tx - h, h, [tx, 0])];
    for (const F of fs) {
      yield;
      courses(B, F, 0.1, F.len - 0.1, a * k + 0.2, b * k - 1, { step: 1.0 });
      windowPane(B, F, F.len / 2 - 0.9, a * k + (b - a) * k * 0.28, 1.8, (b - a) * k * 0.5, { kind: 'pointed', depth: -0.09, sill: true });
      cornice(B, F, 0, F.len, b * k - 0.6, { h: 0.6, d: 0.5 });
    }
    yield;
  }
  const bf = [wallFrame(tx - h, -h, tx + h, -h, [tx, 0]), wallFrame(tx + h, -h, tx + h, h, [tx, 0]), wallFrame(tx - h, h, tx + h, h, [tx, 0]), wallFrame(tx - h, -h, tx - h, h, [tx, 0])];
  B.blk(tx, 41 * k, 0, tw - 0.6, 7 * k, tw - 0.6, 0, HC.sandstone, G_PLAIN, 0.04);
  for (const F of bf) { louvre(B, F, F.len / 2, 42 * k, 2.2, 5 * k, { depth: -0.09 }); disc(B, F, F.len / 2, 36 * k, 1.8, 0, 0.14, HC.white, G_PLAIN, B.sides(24)); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) turret(B, tx + sx * (h + 0.1), sz * (h + 0.1), 41 * k, 48 * k, 0.55, { wall: HC.sandstone, group: G_PLAIN, roofH: 3.2 });
  B.frus(tx, 48 * k, 0, h * 1.02, h * 0.7, 0.6, 8, HC.stone, G_PLAIN, Math.PI / 8);
  B.frus(tx, 48.6 * k, 0, h * 0.75, 0.3, P.h - 48.6 * k - 1.2, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(tx, P.h - 1.2, 0, 0.3, 0.3, 0.5, 8, HC.gold, G_METAL);
  B.frus(tx, P.h - 0.7, 0, 0.09, 0, 0.7, 6, HC.gold, G_METAL);
  if (B.hero) for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i / 8) * Math.PI * 2; for (let j = 0; j < 9; j++) { const t = (j + 0.5) / 9; B.blk(tx + Math.cos(a) * h * 0.75 * (1 - t), (48.6 + t * (P.h / k - 48.6 - 1.5)) * k, Math.sin(a) * h * 0.75 * (1 - t), 0.3, 0.36, 0.3, a + Math.PI / 4, HC.stone, G_PLAIN); } }
  yield;
}
export function* farDerAaKerk(B, P) { yield* farBlock(B, P, { frac: 0.28, roof: 0.15, tower: { x: -P.len / 2 + Math.min(P.wid * 0.34, 13) / 2, z: 0, w: 8 } }); }
