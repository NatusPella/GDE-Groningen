import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, column, pilaster, cornice, band, hip, farBlock, lantern, windowPane, disc } from './herokit.js';

// Stadhuis (Grote Markt, 1810): a neoclassical town hall in red-brown brick with pale stone: a rusticated stone ground floor, two
// floors of tall windows, pale pilasters between the bays, a central portico of four columns with a tympanum (clock) and a flight of
// steps, a hipped slate roof with two chimneys. Checked against street views and photos (docs/KERKEN-VERGELIJK.md, docs/HERO-VERGELIJK-19-12.md):
// the earlier version was pale stucco with six columns and a copper cupola; the real building has brick, four columns and no cupola.
export const STADHUIS = { id: 'stadhuis', realH: 24 };

export function* buildStadhuis(B, P) {
  const hx = P.len / 2, hz = P.wid / 2, k = P.h / 24;
  const eave = 14 * k;
  const win = { w: 1.3, h: 2.6 * k, sillH: 1.0, kind: 'flat', floors: 2, pitch: 3.0, margin: 1.2, h: 3.1 * k, sillH: 1.1, stone: HC.whiteStone, color: HC.brickRed, group: G_BRICK };
  const sides = rectBox(B, -hx, hx, -hz, hz, 0, eave, { N: win, S: win, W: { ...win, cols: 3 }, E: { ...win, cols: 3 } }, { plinth: 1.6, stone: HC.sandstone, color: HC.brickRed, group: G_BRICK });
  yield;
  // rustication on the ground floor (horizontal grooves as relief), cornice, balustrade along the whole roofline
  for (const key of ['N', 'S', 'W', 'E']) {
    yield;
    const f = sides[key].F;
    band(B, f, 0, f.len, eave / 3 - 0.15, eave / 3 + 0.15, 0.18, HC.sandstone);
    band(B, f, 0, f.len, (eave / 3) * 2 - 0.1, (eave / 3) * 2 + 0.1, 0.12, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 1.0, d: 0.9, color: HC.whiteStone, dentil: 0.34 });
    // pale pilasters: both corners and between the bays (every second window on the long faces)
    const nb = Math.max(2, Math.round(f.len / 6));
    for (let i = 0; i <= nb; i++) { const a = i === 0 ? 0.55 : i === nb ? f.len - 0.55 : (f.len * i) / nb; if (Math.abs(a - f.len / 2) < (key === 'S' ? 8 : 0) || ((key === 'W' || key === 'E') && (i === 0 || i === nb))) continue; pilaster(B, f, a, 0.8, 1.6, eave - 0.1, 0.3, HC.whiteStone); }
  }
  yield;
  // portico on the south face: six columns, entablature, tympanum, steps
  const f = sides.S.F, cx = f.len / 2, ph = eave - 1.2;
  const nC = 4, span = Math.min(10.5, f.len * 0.3);
  yield;
  for (let i = 0; i < nC; i++) { const a = cx - span / 2 + (i / (nC - 1)) * span; const px = f.o[0] + f.u[0] * a + f.n[0] * 1.5, pz = f.o[2] + f.u[2] * a + f.n[2] * 1.5; column(B, px, pz, 0.5, 1.6, ph, HC.whiteStone); }
  B.fbox(f, cx - span / 2 - 0.9, cx + span / 2 + 0.9, ph, ph + 1.1, 0.95, 2.2, HC.whiteStone, G_PLAIN, 0.03);
  B.ext([[cx - span / 2 - 1.2, ph + 1.1], [cx + span / 2 + 1.2, ph + 1.1], [cx, ph + 1.1 + 2.8]], f, 0.95, 2.1, HC.whiteStone, G_PLAIN, 0.03);
  B.ext([[cx - span / 2 + 0.3, ph + 1.4], [cx + span / 2 - 0.3, ph + 1.4], [cx, ph + 1.1 + 2.3]], f, 2.1, 2.2, HC.sandstone, G_PLAIN);
  disc(B, f, cx, ph + 2.45, 0.7, 2.2, 2.32, HC.white, G_PLAIN, B.sides(20));
  for (let s = 0; s < 6; s++) B.fbox(f, cx - span / 2 - 1 - s * 0.15, cx + span / 2 + 1 + s * 0.15, s * 0.27, (s + 1) * 0.27, 0, 2.9 - s * 0.3, HC.sandstone, G_PLAIN, 0.03);
  yield;
  hip(B, -hx - 0.5, hx + 0.5, -hz - 0.5, hz + 0.5, eave + 0.65, 4.5 * k, HC.slateDark, { group: G_PLAIN });
  yield;
  // two chimneys on the roof, a small vane; no cupola (the real roof has none)
  for (const dx of [-1, 1]) B.blk(dx * hx * 0.62, eave + 1.2, 0, 1.4, 4.2 * k, 1.8, 0, HC.brickDark, G_BRICK, 0.04);
  B.frus(0, eave + 4.4 * k, 0, 0.12, 0, P.h - eave - 4.4 * k, 6, HC.gold, G_METAL);
  yield;
  for (const dx of [-1, 1]) lantern(B, dx * (span / 2 + 3), f.o[2] * 0 + (hz + 1.2), 3.4);
  yield;
}
export function* farStadhuis(B, P) { yield* farBlock(B, P, { frac: 0.58, roof: 0.2 }); }
