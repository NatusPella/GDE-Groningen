import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, windowPane, pinnacle, cornice, courses, farBlock, louvre, disc, turret } from './herokit.js';
import { buttresses, tracery, sideWall } from './martinichurch.js';

// Der Aa-kerk: a Gothic hall church with a big west tower: a square brick tower in stages, a clock stage, corner turrets and an
// ochre baroque top of two open octagonal stages under a dark cupola; the nave is a hall with tall pointed windows between buttresses;
// the choir ends in a six-sided apse with a steep conical slate roof.
const OCHRE = 0xd6b35e; // the tower top is painted ochre-yellow (photos)
export const DERAAKERK = { id: 'deraakerk', realH: 58 };

export function* buildDerAaKerk(B, P) {
  const L = P.len, W = P.wid, k = P.h / 58;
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
  // the choir ends in a polygonal apse (photos: six-sided, tall pointed windows, a steep conical slate roof with dormers); the earlier box with a gable was wrong
  const aR = Wn * 0.34, ax = L / 2 - aR - 0.1;
  B.frus(ax, 0, 0, aR, aR, eave - 1.5, 6, HC.brick, G_BRICK, Math.PI / 6, 0.05);
  B.frus(ax, eave - 1.5, 0, aR + 0.5, 0.3, 9 * k, 6, HC.slate, G_PLAIN, Math.PI / 6, 0.04);
  const av = [];
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i / 6) * Math.PI * 2; av.push([ax + Math.cos(a) * aR, Math.sin(a) * aR]); }
  for (let i = 0; i < 6; i++) {
    const a = av[i], b = av[(i + 1) % 6], mid = (i + 0.5) / 6 * Math.PI * 2 + Math.PI / 6;
    if (Math.cos(mid) < -0.1) continue;
    const F = wallFrame(a[0], a[1], b[0], b[1], [ax, 0]);
    windowPane(B, F, F.len / 2 - 0.8, 3 * k, 1.6, 8 * k, { kind: 'pointed', depth: -0.09, sill: true });
    courses(B, F, 0.1, F.len - 0.1, 0.5, 2.6 * k, { step: 1.0 });
    // a dormer on the cone above each face
    B.blk(ax + Math.cos(mid) * aR * 0.8, eave + 0.6, Math.sin(mid) * aR * 0.8, 0.9, 1.5, 0.9, -mid, HC.slate, G_PLAIN);
  }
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
  // the top: baroque stages painted ochre with dark accents (photos): a square clock stage, then two octagonal open stages with balustrades,
  // a dark ogee cupola and a gilded finial
  B.blk(tx, 41 * k, 0, tw - 0.6, 5 * k, tw - 0.6, 0, OCHRE, G_PLAIN, 0.04);
  for (const F of bf) { louvre(B, F, F.len / 2, 42.0 * k, 2.2, 3.4 * k, { depth: -0.09, color: HC.dark, frame: OCHRE }); disc(B, F, F.len / 2, 36 * k, 1.8, 0, 0.14, HC.white, G_PLAIN, B.sides(24)); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) turret(B, tx + sx * (h + 0.1), sz * (h + 0.1), 41 * k, 46 * k, 0.55, { wall: OCHRE, group: G_PLAIN, roofH: 2.4 });
  B.frus(tx, 46 * k, 0, h * 1.02, h * 0.9, 0.5, 8, HC.stone, G_PLAIN, Math.PI / 8);
  B.frus(tx, 46.5 * k, 0, h * 0.85, h * 0.8, 4.0 * k, 8, OCHRE, G_PLAIN, Math.PI / 8, 0.03);
  B.frus(tx, 50.5 * k, 0, h * 0.95, h * 0.95, 0.4, 8, HC.stone, G_PLAIN, Math.PI / 8);
  B.frus(tx, 50.9 * k, 0, h * 0.55, h * 0.5, 3.1 * k, 8, OCHRE, G_PLAIN, Math.PI / 8, 0.03);
  B.frus(tx, 54.0 * k, 0, h * 0.62, h * 0.62, 0.4, 8, HC.stone, G_PLAIN, Math.PI / 8);
  B.frus(tx, 54.4 * k, 0, h * 0.5, 0.22, P.h - 54.4 * k - 1.2, B.sides(8), HC.slateDark, G_METAL, Math.PI / 8, 0.04);
  B.frus(tx, P.h - 1.2, 0, 0.3, 0.3, 0.5, 8, HC.gold, G_METAL);
  B.frus(tx, P.h - 0.7, 0, 0.09, 0, 0.7, 6, HC.gold, G_METAL);
  yield;
}
export function* farDerAaKerk(B, P) { yield* farBlock(B, P, { frac: 0.28, roof: 0.15, tower: { x: -P.len / 2 + Math.min(P.wid * 0.34, 13) / 2, z: 0, w: 8 } }); }
