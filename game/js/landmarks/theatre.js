import { HC, G_PLAIN, G_BRICK, G_METAL, rectBoxSteps, column, balustrade, cornice, band, hip, farBlock, lantern, pilaster, windowPane, at, pinnacle } from './herokit.js';

// Korenbeurs (1865) and Stadsschouwburg (1883): two public halls from one builder, long axis along x, the front to the south (+z).
// Checked against photos (docs/HERO-VERGELIJK-19-12.md): the Korenbeurs is red-brown brick with pale columns (a portico of four
// columns and a tympanum), square-headed windows in two rows and a plain hipped roof; the Stadsschouwburg is cream stone with
// pink brick panels, a projecting central pavilion with a tall arched window, a gable and pinnacles, lower wings with a balustrade,
// and a tall stage house behind. (The earlier shared version was pale stucco with round windows for both.)
export const KORENBEURS = { id: 'korenbeurs', realH: 16 };
export const STADSSCHOUWBURG = { id: 'stadsschouwburg', realH: 22 };
const PINK = 0xcf9a8e, CREAM = 0xe3d5b4;
const off = (F, d) => ({ ...F, o: at(F, 0, 0, d) });

function* hall(B, P, { floors, stage, cols, theatre }) {
  const hx = P.len / 2, hz = P.wid / 2, k = P.h / (stage ? 22 : 16);
  const eave = (stage ? 12.5 : 11.5) * k;
  const win = theatre
    ? { w: 1.4, h: 2.7 * k, sillH: 1.0, kind: 'round', floors, pitch: 3.6, margin: 1.5, stone: CREAM, color: PINK, group: G_BRICK }
    : { w: 1.5, h: 2.5 * k, sillH: 1.0, kind: 'flat', floors, pitch: 3.9, margin: 1.5, stone: HC.whiteStone, color: HC.brickRed, group: G_BRICK };
  const bodyZ0 = stage ? -hz + P.wid * 0.42 : -hz;
  const sides = yield* rectBoxSteps(B, -hx, hx, bodyZ0, hz, 0, eave, { N: win, S: win, W: { ...win, cols }, E: { ...win, cols } }, { plinth: 1.2, stone: HC.sandstone, color: win.color, group: G_BRICK });
  // cornice on all four faces (the roof rests on it: no slit between wall and roof)
  for (const key of ['N', 'S', 'W', 'E']) {
    yield;
    const f = sides[key].F;
    band(B, f, 0, f.len, eave / 2 - 0.1, eave / 2 + 0.1, 0.12, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 0.9, d: 0.8, color: theatre ? CREAM : HC.whiteStone });
    if (theatre && (key === 'N' || key === 'S')) balustrade(B, f, 0.5, f.len - 0.5, eave + 0.63, { h: 0.9, depth: 0.3, d: 0.5, color: CREAM });
    if (theatre) for (let a = (key === 'N' || key === 'S') ? 0.6 : f.len / 2; a < f.len - 0.3; a += f.len / Math.max(2, Math.round(f.len / 7))) pilaster(B, f, a, 0.7, 1.2, eave - 0.1, 0.25, CREAM);
  }
  yield;
  const f = sides.S.F, cx = f.len / 2;
  if (!theatre) {
    // portico of four columns on the south face, entablature, tympanum, steps (the Korenbeurs)
    const ph = eave - 0.9, span = Math.min(11, f.len * 0.3);
    for (let i = 0; i < 4; i++) { const a = cx - span / 2 + (i / 3) * span; column(B, f.o[0] + f.u[0] * a + f.n[0] * 1.6, f.o[2] + f.u[2] * a + f.n[2] * 1.6, 0.46, 1.2, ph, HC.whiteStone); }
    B.fbox(f, cx - span / 2 - 0.9, cx + span / 2 + 0.9, ph, ph + 0.9, 0.95, 2.2, HC.whiteStone, G_PLAIN, 0.03);
    B.ext([[cx - span / 2 - 1.1, ph + 0.9], [cx + span / 2 + 1.1, ph + 0.9], [cx, ph + 0.9 + 2.4]], f, 0.95, 2.15, HC.whiteStone, G_PLAIN, 0.03);
    for (let s = 0; s < 5; s++) B.fbox(f, cx - span / 2 - 0.8 - s * 0.12, cx + span / 2 + 0.8 + s * 0.12, s * 0.24, (s + 1) * 0.24, 0, 2.9 - s * 0.3, HC.sandstone, G_PLAIN, 0.03);
    // a little statue plinth on the ridge of the tympanum
    B.blk(f.o[0] + f.u[0] * cx + f.n[0] * 1.0, ph + 3.1, f.o[2] + f.u[2] * cx + f.n[2] * 1.0, 0.8, 1.6, 0.8, 0, HC.sandstone, G_PLAIN);
  } else {
    // the central pavilion (the Stadsschouwburg): projects 3 m, rises 3.8 m above the cornice, arched window group, gable, pinnacles
    const pw = Math.min(16, f.len * 0.3), top = eave + 3.8 * k, g = off(f, 2.2);
    B.fbox(f, cx - pw / 2, cx + pw / 2, 0, top, -0.2, 2.2, CREAM, G_PLAIN, 0.03);
    B.fbox(f, cx - pw / 2 - 0.3, cx + pw / 2 + 0.3, top, top + 0.7, 0, 2.6, CREAM, G_PLAIN, 0.03);
    B.ext([[cx - pw / 2 - 0.1, top + 0.7], [cx + pw / 2 + 0.1, top + 0.7], [cx, top + 0.7 + 3.4]], f, 0.2, 2.4, CREAM, G_PLAIN, 0.03);
    // tall arched window group on the first floor, three small windows above the entrance
    windowPane(B, g, cx - 1.9, 5.2 * k, 3.8, 5.4 * k, { kind: 'round', depth: -0.05, sill: false, mullion: true, glassGroup: 2 });
    for (const s of [-1, 1]) windowPane(B, g, cx + s * 4.6 - 0.8, 5.6 * k, 1.6, 4.4 * k, { kind: 'round', depth: -0.05, sill: false, glassGroup: 2 });
    for (const s of [-1, 1]) B.fbox(g, cx + s * 2.6 - 0.35, cx + s * 2.6 + 0.35, 0.3, 4.6 * k, 0, 0.4, CREAM, G_PLAIN, 0.03);
    B.fbox(g, cx - 2.6, cx + 2.6, 0.3, 3.2 * k, -0.05, 0.05, HC.door, G_PLAIN);
    B.fbox(g, cx - pw / 2 + 0.3, cx + pw / 2 - 0.3, 4.7 * k, 4.9 * k, 0, 0.5, CREAM, G_PLAIN, 0.03);
    for (const s of [-1, 1]) pinnacle(B, f.o[0] + f.u[0] * (cx + s * (pw / 2 + 0.1)) + f.n[0] * 1.2, f.o[2] + f.u[2] * (cx + s * (pw / 2 + 0.1)) + f.n[2] * 1.2, top + 0.7, 3.2 * k, 0.45, CREAM);
    for (let s = 0; s < 5; s++) B.fbox(f, cx - 2.9 - s * 0.12, cx + 2.9 + s * 0.12, s * 0.24, (s + 1) * 0.24, 2.0, 2.9 - s * 0.15, HC.sandstone, G_PLAIN, 0.03);
  }
  yield;
  hip(B, -hx - 0.4, hx + 0.4, bodyZ0 - 0.4, hz + 0.4, eave + 0.6, 3.4 * k, HC.slateDark, { group: G_PLAIN });
  if (stage) {
    // the stage house: a tall box behind with a shallow pitched roof
    const sz0 = -hz, sz1 = bodyZ0 - 0.6;
    const st = yield* rectBoxSteps(B, -hx * 0.7, hx * 0.7, sz0, sz1, 0, P.h - 2.6, { N: { w: 1.4, h: 2.4, floors: 3, pitch: 5, margin: 2, sillH: 1.2, group: G_BRICK, color: PINK, stone: CREAM }, S: { plain: true }, W: { plain: true }, E: { plain: true } }, { plinth: 1.2, stone: HC.sandstone, color: PINK, group: G_BRICK });
    void st;
    B.blk(0, P.h - 2.6, (sz0 + sz1) / 2 - 0.2, hx * 1.4 + 0.6, 2.6, sz1 - sz0 + 0.8, 0, HC.slateDark, G_PLAIN);
  }
  for (const dx of [-1, 1]) lantern(B, dx * (Math.min(11, f.len * 0.3) / 2 + 2.5), hz + 1.0, 3.2);
  yield;
}
export function* buildKorenbeurs(B, P) { yield* hall(B, P, { floors: 2, stage: false, cols: 3, theatre: false }); }
export function* buildStadsschouwburg(B, P) { yield* hall(B, P, { floors: 2, stage: true, cols: 3, theatre: true }); }
export function* farTheatre(B, P) { yield* farBlock(B, P, { frac: 0.62, roof: 0.2 }); }
