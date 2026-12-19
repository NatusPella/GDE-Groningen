import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, stepGable, cornice, band, hip, pinnacle, farBlock, courses, balustrade } from './herokit.js';

// Goudkantoor (Grote Markt, 1635): a Dutch Renaissance house in red brick with sandstone bands, tall windows with stone surrounds,
// quoins, a crowned stepped gable with volutes, a hipped slate roof with dormers and a small octagonal lantern. Compact.
export const GOUDKANTOOR = { id: 'goudkantoor', realH: 20 };

export function* buildGoudkantoor(B, P) {
  const hx = P.len / 2, hz = P.wid / 2, k = P.h / 20;
  const eave = 12.5 * k;
  const win = { w: 1.15, h: 2.1 * k, sillH: 1.0, kind: 'flat', floors: 3, pitch: 2.2, margin: 0.8, stone: HC.sandstone, pediment: true };
  const sides = rectBox(B, -hx, hx, -hz, hz, 0, eave, { N: win, S: { ...win, firstY: 1.0 }, W: { ...win, cols: 2 }, E: { ...win, cols: 2 } }, { plinth: 1.1, stone: HC.sandstone });
  yield;
  // quoins on the four corners, string courses between the floors, a heavy cornice
  for (const key of ['N', 'S', 'W', 'E']) {
    const f = sides[key].F;
    for (const a of [0.4, f.len - 0.4]) for (let y = 1.4; y < eave - 0.6; y += 0.9) B.fbox(f, a - 0.4, a + 0.4, y, y + 0.42, 0, 0.1 + (Math.round(y / 0.9) % 2) * 0.05, HC.sandstone, G_PLAIN, 0.05);
    for (const fy of [eave / 3, (eave / 3) * 2]) band(B, f, 0, f.len, fy - 0.12, fy + 0.12, 0.14, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 0.9, d: 0.8, color: HC.sandstone, dentil: 0.3 });
  }
  yield;
  // stepped gable (trapgevel) on the south face with a pediment, volutes and pinnacles
  const f = sides.S.F;
  stepGable(B, f, f.len / 2, f.len * 0.82, eave, 6, 0.9 * k, HC.brick, 0.5, HC.sandstone);
  for (const dx of [-1, 1]) pinnacle(B, ...[f.o[0] + f.u[0] * (f.len / 2 + dx * f.len * 0.4), f.o[2] + f.u[2] * (f.len / 2 + dx * f.len * 0.4)], eave + 0.1, 2.4, 0.3, HC.sandstone);
  hip(B, -hx - 0.4, hx + 0.4, -hz - 0.4, hz + 0.4, eave + 0.5, 4.2 * k, HC.slateDark, { group: G_PLAIN });
  if (B.hero) for (let i = 0; i < 14; i++) { const t = (i + 0.5) / 14; B.blk(-hx + 2 + t * (P.len - 4), eave + 0.5 + 3.2 * k * (1 - Math.abs(t - 0.5) * 0.2), 0, 0.12, 0.12, P.wid - 1.5, 0, HC.slate, G_PLAIN); }
  // dormers on the roof (two a side), lantern on top
  for (const s of [-1, 1]) for (const dx of [-0.28, 0.28]) {
    B.blk(dx * P.len, eave + 0.8, s * (hz - 1.9), 1.5, 1.8 * k, 1.1, 0, HC.sandstone, G_PLAIN, 0.04);
    B.gable(dx * P.len - 0.75, dx * P.len + 0.75, s * (hz - 1.9) - 0.55, s * (hz - 1.9) + 0.55, eave + 0.8 + 1.8 * k, 0.9, HC.slateDark, { alongZ: true, over: 0.1, ribs: false });
  }
  yield;
  const ly = eave + 0.5 + 4.2 * k;
  B.frus(0, ly - 0.2, 0, 1.5, 1.5, 1.5, B.sides(8), HC.sandstone, G_PLAIN, Math.PI / 8);
  B.frus(0, ly + 1.3, 0, 1.0, 1.0, 1.6 * k + 0.4, B.sides(8), HC.glassLight, 5);
  B.frus(0, ly + 2.9 * k + 0.4, 0, 1.45, 0.2, P.h - (ly + 2.9 * k + 0.4) - 0.8, B.sides(8), HC.copper, G_METAL, Math.PI / 8);
  B.frus(0, P.h - 0.8, 0, 0.25, 0.25, 0.4, 8, HC.gold, G_METAL);
  B.frus(0, P.h - 0.4, 0, 0.08, 0, 0.4, 6, HC.gold, G_METAL);
  yield;
}
export function* farGoudkantoor(B, P) { yield* farBlock(B, P, { frac: 0.62, roof: 0.22 }); }
