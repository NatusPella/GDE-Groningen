import { HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, windowPane, stepGable, cornice, band, hip, farBlock, turret, disc, balustrade, courses, pinnacle } from './herokit.js';

// Groningen Hoofdstation (1896): a long red brick station with a high central hall, round-arched windows, stepped gables, two
// corner towers with slate spires, a clock in the gable and a glass-and-steel canopy over the forecourt. No operator logo: the
// sign carries an invented operator name (Noordrail; as a plain board, text is not drawn). Long axis along x.
export const HOOFDSTATION = { id: 'hoofdstation', realH: 32, sign: 'Noordrail' };

export function* buildHoofdstation(B, P) {
  const hx = P.len / 2, hz = P.wid / 2, k = P.h / 26;
  const wing = 11 * k, hall = 17 * k;
  const win = { w: 1.5, h: 3.4 * k, sillH: 1.2, kind: 'round', floors: 2, pitch: 4.2, margin: 1.5, stone: HC.sandstone };
  // two wings (west, east) and the central hall
  const cw = Math.min(30, P.len * 0.26);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -hx : cw / 2, x1 = s < 0 ? -cw / 2 : hx;
    const faces = { N: win, S: win, W: s < 0 ? { ...win, cols: 1 } : null, E: s < 0 ? null : { ...win, cols: 1 } };
    const sides = rectBox(B, x0, x1, -hz, hz, 0, wing, faces, { plinth: 1.0, stone: HC.sandstone });
    for (const key of ['N', 'S']) {
      yield;
      const f = sides[key].F;
      band(B, f, 0, f.len, wing / 2 - 0.12, wing / 2 + 0.12, 0.14, HC.sandstone);
      cornice(B, f, 0, f.len, wing, { h: 0.8, d: 0.8, color: HC.sandstone });
      for (let a = 4; a < f.len - 3; a += 4.2 * 2) stepGable(B, f, a, 3.6, wing, 3, 0.9, HC.brick, 0.5, HC.sandstone);
    }
    B.gable(x0, x1, -hz, hz, wing, 4 * k, HC.tile, { over: 0.4, ribStep: 0.4 });
    // end tower with a spire
    const tx = s * (hx - 3.0);
    B.blk(tx, wing, 0, 6, 5 * k, 6.4, 0, HC.brick, G_BRICK, 0.05);
    B.frus(tx, wing + 5 * k, 0, 4.7, 0.3, 10 * k, B.sides(4), HC.slateDark, G_PLAIN, Math.PI / 4);
    if (B.hero) for (const dx of [-1, 1]) for (const dz of [-1, 1]) turret(B, tx + dx * 2.9, dz * 3.0, wing, wing + 5 * k, 0.5, { roofH: 2.6 });
    yield;
  }
  // central hall: tall brick block with a great round-arched window, stepped gable, clock, spirelet
  const faces = { N: { w: 2.6, h: 9 * k, sillH: 2.5, kind: 'round', cols: 3, floors: 1, margin: 1 }, S: { w: 2.6, h: 9 * k, sillH: 2.5, kind: 'round', cols: 3, floors: 1, margin: 1 }, W: null, E: null };
  const hs = rectBox(B, -cw / 2, cw / 2, -hz, hz, 0, hall, faces, { plinth: 1.0, stone: HC.sandstone });
  B.gable(-cw / 2, cw / 2, -hz, hz, hall, 5 * k, HC.tile, { alongZ: false, over: 0.4, ribStep: 0.4 });
  for (const key of ['N', 'S']) {
    yield;
    const f = hs[key].F;
    stepGable(B, f, f.len / 2, f.len * 0.78, hall, 6, 0.9, HC.brick, 0.5, HC.sandstone);
    disc(B, f, f.len / 2, hall + 2.7, 1.5, 0, 0.15, HC.white, G_PLAIN, B.sides(24));
    disc(B, f, f.len / 2, hall + 2.7, 1.8, -0.02, 0.08, HC.sandstone, G_PLAIN, B.sides(24));
    cornice(B, f, 0, f.len, hall, { h: 0.9, d: 0.9, color: HC.sandstone });
    courses(B, f, 0.2, f.len - 0.2, 1.1, 2.4, { step: 0.8 });
    // the entrance: three round-arched doors under a projecting porch roof with the sign board
    if (key === 'S') {
      B.fbox(f, f.len / 2 - 6, f.len / 2 + 6, 4.2, 4.5, 0, 2.6, HC.steel, G_METAL);
      B.fbox(f, f.len / 2 - 3.2, f.len / 2 + 3.2, 4.6, 5.6, 0.1, 0.35, HC.charcoal, G_PLAIN);
      B.fbox(f, f.len / 2 - 3.0, f.len / 2 + 3.0, 4.7, 5.5, 0.35, 0.4, HC.frame, G_PLAIN);
      if (B.hero) for (let a = -5.8; a <= 5.8; a += 1.45) B.fbox(f, f.len / 2 + a - 0.06, f.len / 2 + a + 0.06, 0, 4.2, 2.4, 2.6, HC.steel, G_METAL);
    }
  }
  const sy = hall + 5 * k;
  B.frus(0, sy, 0, 0.9, 0.9, 1.0, 8, HC.brick, G_BRICK);
  B.frus(0, sy + 1.0, 0, 1.3, 0.1, P.h - sy - 1.4, B.sides(8), HC.copper, G_METAL, Math.PI / 8);
  B.frus(0, P.h - 0.4, 0, 0.1, 0, 0.4, 6, HC.gold, G_METAL);
  yield;
  // forecourt canopy on steel columns along the south face (within the footprint)
  for (let a = -hx + 6; a < hx - 5; a += 4.2) { B.frus(a, 0, hz - 1.2, 0.13, 0.13, 4.6, B.sides(8), HC.steel, G_METAL); if (B.hero) B.blk(a, 4.6, hz - 1.2, 0.5, 0.15, 0.5, 0, HC.charcoal, G_METAL); }
  B.blk(0, 4.6, hz - 1.2, P.len - 8, 0.2, 1.8, 0, HC.charcoal, G_METAL);
  B.blk(0, 4.8, hz - 1.2, P.len - 8, 0.08, 1.6, 0, HC.glassLight, 2);
  yield;
}
export function* farHoofdstation(B, P) { yield* farBlock(B, P, { frac: 0.45, roof: 0.2, tower: { x: -P.len / 2 + 4, z: 0, w: 5 } }); }
