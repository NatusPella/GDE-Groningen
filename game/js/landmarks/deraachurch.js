import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, windowPane, pinnacle, cornice, courses, farBlock, louvre, disc, turret } from './herokit.js';
import { outlineFor, simplifyRing, prism, churchOn } from './herooutline.js';

// Der Aa-kerk: a Gothic hall church with a big west tower: a square brick tower in stages with a belfry, a clock, corner turrets
// and a slender spire; the nave is a hall with tall pointed windows between buttresses; a lower choir to the east.
export const DERAAKERK = { id: 'deraakerk', realH: 72.8 };
const OCHRE = 0xd6b35e; // the tower top is painted ochre-yellow (photos, docs/HERO-VERGELIJK-19-12.md)

// On the BAG outline of pand 0014100010932088 (docs/MODELGATEN-19-12.md): the hall church with its buttresses and the polygonal
// choir to the east (+x) under steep slate roofs, tall pointed windows, and the west tower inside the west front (-x) with its
// stages, belfry and spire up to the 3D BAG top (72,8 m; roofs at a median 20,3 m).
const derAaOutline = outlineFor('deraakerk');
export function* buildDerAaKerk(B, P) {
  const L = P.len, W = P.wid, k = P.h / DERAAKERK.realH; // the nave and tower stages as before, the spire up to the 3D BAG top
  const R = simplifyRing(derAaOutline(P), 0.35);
  const tw = Math.min(W * 0.34, 13), tx = -L / 2 + tw / 2;
  const west = R.filter(([x]) => x < -L / 2 + 4).map((p) => p[1]);
  const tz = west.length ? (Math.min(...west) + Math.max(...west)) / 2 : 0;
  const eave = 14 * k;
  yield* churchOn(B, R, { eave, inset: 14, pitch: 0.95, winH: 9 * k, skip: (F, a) => Math.hypot(F.o[0] + F.u[0] * a - tx, F.o[2] + F.u[2] * a - tz) < tw * 0.75 });
  // the tower: three brick stages with blind windows, a belfry with louvres, a clock on each side, a slender spire
  const stages = [[0.9, 18], [18, 31], [31, 41]];
  let h = tw / 2 - 0.3;
  for (const [a, b] of stages) {
    B.blk(tx, a * k, tz, tw - 0.6, (b - a) * k, tw - 0.6, 0, HC.brick, G_BRICK, 0.05);
    const fs = [wallFrame(tx - h, tz - h, tx + h, tz - h, [tx, tz]), wallFrame(tx + h, tz - h, tx + h, tz + h, [tx, tz]), wallFrame(tx - h, tz + h, tx + h, tz + h, [tx, tz]), wallFrame(tx - h, tz - h, tx - h, tz + h, [tx, tz])];
    for (const F of fs) {
      yield;
      courses(B, F, 0.1, F.len - 0.1, a * k + 0.2, b * k - 1, { step: 1.0 });
      windowPane(B, F, F.len / 2 - 0.9, a * k + (b - a) * k * 0.28, 1.8, (b - a) * k * 0.5, { kind: 'pointed', depth: -0.09, sill: true });
      cornice(B, F, 0, F.len, b * k - 0.6, { h: 0.6, d: 0.5 });
    }
    yield;
  }
  const bf = [wallFrame(tx - h, tz - h, tx + h, tz - h, [tx, tz]), wallFrame(tx + h, tz - h, tx + h, tz + h, [tx, tz]), wallFrame(tx - h, tz + h, tx + h, tz + h, [tx, tz]), wallFrame(tx - h, tz - h, tx - h, tz + h, [tx, tz])];
  B.blk(tx, 41 * k, tz, tw - 0.6, 7 * k, tw - 0.6, 0, OCHRE, G_PLAIN, 0.04);
  for (const F of bf) { louvre(B, F, F.len / 2, 42 * k, 2.2, 5 * k, { depth: -0.09 }); disc(B, F, F.len / 2, 36 * k, 1.8, 0, 0.14, HC.white, G_PLAIN, B.sides(24)); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) turret(B, tx + sx * (h + 0.1), tz + sz * (h + 0.1), 41 * k, 48 * k, 0.55, { wall: OCHRE, group: G_PLAIN, roofH: 3.2 });
  B.frus(tx, 48 * k, tz, h * 1.02, h * 0.7, 0.6, 8, HC.stone, G_PLAIN, Math.PI / 8);
  B.frus(tx, 48.6 * k, tz, h * 0.75, 0.3, P.h - 48.6 * k - 1.2, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(tx, P.h - 1.2, tz, 0.3, 0.3, 0.5, 8, HC.gold, G_METAL);
  B.frus(tx, P.h - 0.7, tz, 0.09, 0, 0.7, 6, HC.gold, G_METAL);
  if (B.hero) for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i / 8) * Math.PI * 2; for (let j = 0; j < 9; j++) { const t = (j + 0.5) / 9; B.blk(tx + Math.cos(a) * h * 0.75 * (1 - t), (48.6 + t * (P.h / k - 48.6 - 1.5)) * k, tz + Math.sin(a) * h * 0.75 * (1 - t), 0.3, 0.36, 0.3, a + Math.PI / 4, HC.stone, G_PLAIN); } }
  yield;
}
export function* farDerAaKerk(B, P) {
  const R = simplifyRing(derAaOutline(P), 2.5), k = P.h / DERAAKERK.realH;
  prism(B, R, 0, 19 * k, HC.brick, G_BRICK);
  const tw = Math.min(P.wid * 0.34, 13), tx = -P.len / 2 + tw / 2;
  B.blk(tx, 0, 0, tw * 0.8, 48 * k, tw * 0.8, 0, HC.brick, G_BRICK);
  B.frus(tx, 48 * k, 0, tw * 0.4, 0, P.h - 48 * k, 6, HC.copper, G_METAL);
  yield;
}
