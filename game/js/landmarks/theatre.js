import { HC, G_PLAIN, G_METAL, rectBoxSteps, column, balustrade, cornice, band, hip, farBlock, lantern } from './herokit.js';

// Korenbeurs and Stadsschouwburg: two neoclassical public halls from one builder: a pale stucco block with a central portico of
// columns, a tympanum and steps, tall round-headed windows, a balustrade along the roofline and a hipped roof; the theatre adds a
// tall stage house behind the auditorium. Long axis along x, the front to the south (+z).
export const KORENBEURS = { id: 'korenbeurs', realH: 16.6 };
export const STADSSCHOUWBURG = { id: 'stadsschouwburg', realH: 28.8 };

function* hall(B, P, { floors, stage, cols }) {
  const hx = P.len / 2, hz = P.wid / 2, k = P.h / (stage ? 22 : 16);
  const eave = (stage ? 12.5 : 11.5) * k;
  const win = { w: 1.4, h: 3.0 * k, sillH: 1.0, kind: 'round', floors, pitch: 3.6, margin: 1.5, stone: HC.whiteStone, color: HC.whiteStone, group: G_PLAIN };
  const bodyZ0 = stage ? -hz + P.wid * 0.42 : -hz;
  const sides = yield* rectBoxSteps(B, -hx, hx, bodyZ0, hz, 0, eave, { N: win, S: win, W: { ...win, cols }, E: { ...win, cols } }, { plinth: 1.2, stone: HC.sandstone, color: HC.whiteStone, group: G_PLAIN });
  // cornice on all four faces (the roof rests on it: no slit between wall and roof), the balustrade stands on the cornice
  for (const key of ['N', 'S', 'W', 'E']) {
    yield;
    const f = sides[key].F;
    band(B, f, 0, f.len, eave / 2 - 0.1, eave / 2 + 0.1, 0.12, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 0.9, d: 0.8, color: HC.whiteStone });
    if (key === 'N' || key === 'S') balustrade(B, f, 0.5, f.len - 0.5, eave + 0.63, { h: 0.9, depth: 0.3, d: 0.5, color: HC.whiteStone });
  }
  yield;
  const f = sides.S.F, cx = f.len / 2, ph = 8.6 * k, span = Math.min(10, f.len * 0.4);
  for (let i = 0; i < 6; i++) { const a = cx - span / 2 + (i / 5) * span; column(B, f.o[0] + f.u[0] * a + f.n[0] * 1.4, f.o[2] + f.u[2] * a + f.n[2] * 1.4, 0.42, 1.2, ph, HC.whiteStone); }
  B.fbox(f, cx - span / 2 - 0.8, cx + span / 2 + 0.8, ph, ph + 0.9, 0, 2.0, HC.whiteStone, G_PLAIN, 0.03);
  B.ext([[cx - span / 2 - 1.0, ph + 0.9], [cx + span / 2 + 1.0, ph + 0.9], [cx, ph + 0.9 + 2.2]], f, 0, 1.95, HC.whiteStone, G_PLAIN, 0.03);
  for (let s = 0; s < 5; s++) B.fbox(f, cx - span / 2 - 0.8 - s * 0.12, cx + span / 2 + 0.8 + s * 0.12, s * 0.24, (s + 1) * 0.24, 0, 2.9 - s * 0.3, HC.sandstone, G_PLAIN, 0.03);
  yield;
  hip(B, -hx - 0.4, hx + 0.4, bodyZ0 - 0.4, hz + 0.4, eave + 0.6, 3.4 * k, HC.slateDark, { group: G_PLAIN });
  if (stage) {
    // the stage house: a tall brick-and-stucco box behind with a shallow pitched roof
    const sz0 = -hz, sz1 = bodyZ0 - 0.6;
    const st = yield* rectBoxSteps(B, -hx * 0.7, hx * 0.7, sz0, sz1, 0, P.h - 2.6, { N: { w: 1.4, h: 2.4, floors: 3, pitch: 5, margin: 2, sillH: 1.2, group: G_PLAIN, color: HC.whiteStone, stone: HC.sandstone }, S: { plain: true }, W: { plain: true }, E: { plain: true } }, { plinth: 1.0, stone: HC.sandstone, color: HC.whiteStone, group: G_PLAIN });
    void st;
    B.blk(0, P.h - 2.6, (sz0 + sz1) / 2 - 0.2, hx * 1.4 + 0.6, 2.6, sz1 - sz0 + 0.8, 0, HC.slateDark, G_PLAIN);
  }
  for (const dx of [-1, 1]) lantern(B, dx * (span / 2 + 2.5), hz + 1.0, 3.2);
  yield;
}
export function* buildKorenbeurs(B, P) { yield* hall(B, P, { floors: 2, stage: false, cols: 3 }); }
export function* buildStadsschouwburg(B, P) { yield* hall(B, P, { floors: 2, stage: true, cols: 3 }); }
export function* farTheatre(B, P) { yield* farBlock(B, P, { frac: 0.62, roof: 0.2 }); }
