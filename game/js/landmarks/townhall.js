import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, column, balustrade, cornice, band, hip, farBlock, lantern, windowPane } from './herokit.js';

// Stadhuis (Grote Markt, 1810): a neoclassical town hall in pale stucco: a rusticated ground floor, two floors of tall windows
// with pediments, a central portico of six columns with a tympanum and a flight of steps, a balustrade along the roofline, a
// hipped slate roof and a central cupola.
export const STADHUIS = { id: 'stadhuis', realH: 24 };

export function* buildStadhuis(B, P) {
  const hx = P.len / 2, hz = P.wid / 2, k = P.h / 24;
  const eave = 14 * k;
  const win = { w: 1.3, h: 2.6 * k, sillH: 1.0, kind: 'flat', floors: 3, pitch: 3.0, margin: 1.2, stone: HC.whiteStone, color: HC.whiteStone, group: G_PLAIN };
  const sides = rectBox(B, -hx, hx, -hz, hz, 0, eave, { N: win, S: win, W: { ...win, cols: 3 }, E: { ...win, cols: 3 } }, { plinth: 1.6, stone: HC.sandstone, color: HC.whiteStone, group: G_PLAIN });
  yield;
  // rustication on the ground floor (horizontal grooves as relief), cornice, balustrade along the whole roofline
  for (const key of ['N', 'S', 'W', 'E']) {
    yield;
    const f = sides[key].F;
    if (B.hero) for (let y = 1.7; y < eave / 3; y += 0.7) band(B, f, 0, f.len, y, y + 0.1, 0.05, HC.sandstone);
    band(B, f, 0, f.len, eave / 3 - 0.15, eave / 3 + 0.15, 0.18, HC.sandstone);
    band(B, f, 0, f.len, (eave / 3) * 2 - 0.1, (eave / 3) * 2 + 0.1, 0.12, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 1.0, d: 0.9, color: HC.whiteStone, dentil: 0.34 });
    balustrade(B, { ...f, o: [f.o[0], f.o[1] + 1.0, f.o[2]] }, 0.5, f.len - 0.5, eave + 0.3, { h: 1.0, depth: 0.3, d: 0.5, color: HC.whiteStone });
  }
  yield;
  // portico on the south face: six columns, entablature, tympanum, steps
  const f = sides.S.F, cx = f.len / 2, ph = 10.5 * k;
  const nC = 6, span = Math.min(14, f.len * 0.5);
  yield;
  for (let i = 0; i < nC; i++) { const a = cx - span / 2 + (i / (nC - 1)) * span; const px = f.o[0] + f.u[0] * a + f.n[0] * 1.5, pz = f.o[2] + f.u[2] * a + f.n[2] * 1.5; column(B, px, pz, 0.5, 1.6, ph, HC.whiteStone); }
  B.fbox(f, cx - span / 2 - 0.9, cx + span / 2 + 0.9, ph, ph + 1.1, 0, 2.2, HC.whiteStone, G_PLAIN, 0.03);
  B.ext([[cx - span / 2 - 1.2, ph + 1.1], [cx + span / 2 + 1.2, ph + 1.1], [cx, ph + 1.1 + 2.8]], f, 0, 2.1, HC.whiteStone, G_PLAIN, 0.03);
  B.ext([[cx - span / 2 + 0.3, ph + 1.4], [cx + span / 2 - 0.3, ph + 1.4], [cx, ph + 1.1 + 2.3]], f, 2.1, 2.2, HC.sandstone, G_PLAIN);
  for (let s = 0; s < 6; s++) B.fbox(f, cx - span / 2 - 1 - s * 0.15, cx + span / 2 + 1 + s * 0.15, s * 0.27, (s + 1) * 0.27, 0, 2.9 - s * 0.3, HC.sandstone, G_PLAIN, 0.03);
  yield;
  hip(B, -hx - 0.5, hx + 0.5, -hz - 0.5, hz + 0.5, eave + 1.3, 4.5 * k, HC.slateDark, { group: G_PLAIN });
  yield;
  // cupola: a drum with a ring of windows, a dome (a stack of rings) and a small lantern
  const dy = eave + 1.3 + 3.2 * k;
  B.frus(0, dy, 0, 2.4, 2.4, 2.4, B.sides(16), HC.whiteStone, G_PLAIN);
  if (B.hero) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; B.blk(Math.cos(a) * 2.42, dy + 0.5, Math.sin(a) * 2.42, 0.1, 1.3, 0.8, a, HC.glass, i % 3 === 0 ? 5 : 2); }
  for (let i = 0; i < 6; i++) { const t = i / 6; B.frus(0, dy + 2.4 + i * 0.5, 0, 2.5 * Math.cos(t * 1.2), 2.5 * Math.cos((i + 1) / 6 * 1.2), 0.5, B.sides(16), HC.copper, G_METAL); }
  B.frus(0, dy + 5.4, 0, 0.8, 0.7, 1.3, 8, HC.whiteStone, G_PLAIN);
  B.frus(0, dy + 6.7, 0, 0.9, 0, P.h - (dy + 6.7) - 0.7, 8, HC.copper, G_METAL);
  B.frus(0, P.h - 0.7, 0, 0.12, 0, 0.7, 6, HC.gold, G_METAL);
  yield;
  for (const dx of [-1, 1]) lantern(B, dx * (span / 2 + 3), f.o[2] * 0 + (hz + 1.2), 3.4);
  yield;
}
export function* farStadhuis(B, P) { yield* farBlock(B, P, { frac: 0.58, roof: 0.2 }); }
