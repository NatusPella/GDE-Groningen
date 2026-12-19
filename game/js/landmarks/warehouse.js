import { HC, G_PLAIN, G_BRICK, G_METAL, rectBoxSteps, wallFrame, stepGable, cornice, band, farBlock, courses, pinnacle } from './herokit.js';

// Pakhuis (Pakhuis Overijssel, Pakhuis Friesland): a quay warehouse in brown brick: tall narrow bays with shuttered loading doors on
// every floor, a stepped gable on the street face with a hoist beam (takelbalk) and a pulley, a steep tile roof with a ridge, a
// crane arm on the water side. Long axis along x, the street face to the south (+z), the quay to the north.
export const WAREHOUSE = { id: 'pakhuis', realH: 16.9 };
export const WAREHOUSE_FRIESLAND = { id: 'pakhuis-friesland', realH: 19.2 };

export function* buildWarehouse(B, P) {
  const L = P.len, W = P.wid, hx = L / 2, hz = W / 2, k = P.h / 16;
  const eave = 10.5 * k;
  const win = { w: 1.1, h: 1.7 * k, sillH: 0.9, kind: 'flat', floors: 3, pitch: 3.3, margin: 1.0, stone: HC.stone, color: 0x8e4f3a };
  const sides = yield* rectBoxSteps(B, -hx, hx, -hz, hz, 0, eave, { N: win, S: win, W: { ...win, cols: 2 }, E: { ...win, cols: 2 } }, { plinth: 0.8, stone: HC.stone, color: 0x8e4f3a });
  for (const key of ['N', 'S']) {
    const f = sides[key].F;
    // loading doors (shuttered, dark) in the middle bay of every floor, string courses between floors
    for (let fl = 1; fl < 3; fl++) band(B, f, 0, f.len, (eave / 3) * fl - 0.08, (eave / 3) * fl + 0.08, 0.1, HC.stone);
    if (B.hero) for (let fl = 0; fl < 3; fl++) B.fbox(f, f.len / 2 - 0.9, f.len / 2 + 0.9, 0.8 + fl * (eave / 3) + 0.1, 0.8 + fl * (eave / 3) + 2.4, 0.02, 0.1, HC.wood, G_PLAIN, 0.1);
    cornice(B, f, 0, f.len, eave, { h: 0.6, d: 0.5, color: HC.stone });
  }
  yield;
  B.gable(-hx, hx, -hz, hz, eave, 4.8 * k, HC.tileDark, { over: 0.35, ribStep: 0.4 });
  // stepped gable on the street face, the hoist beam and pulley above the top door
  const f = sides.S.F;
  stepGable(B, f, f.len / 2, Math.min(f.len * 0.8, 7), eave, 5, 0.9 * k, 0x8e4f3a, 0.5, HC.stone);
  const bx = f.o[0] + f.u[0] * f.len / 2 + f.n[0] * 0.2, bz = f.o[2] + f.u[2] * f.len / 2 + f.n[2] * 0.2;
  B.blk(bx + f.n[0] * 0.8, eave + 1.2 * k, bz + f.n[2] * 0.8, 0.22, 0.22, 1.9, Math.atan2(f.n[2], f.n[0]) + Math.PI / 2, HC.wood, G_PLAIN);
  B.frus(bx + f.n[0] * 1.6, eave + 1.2 * k - 0.12, bz + f.n[2] * 1.6, 0.28, 0.28, 0.12, B.sides(12), HC.black, G_METAL);
  // crane arm on the water side: a post, a jib, a hanging chain
  const fn = sides.N.F;
  const cx = fn.o[0] + fn.u[0] * fn.len * 0.8, cz = fn.o[2] + fn.u[2] * fn.len * 0.8;
  B.frus(cx + fn.n[0] * 0.3, eave * 0.2, cz + fn.n[2] * 0.3, 0.18, 0.15, eave * 0.8 + 1.2, B.sides(8), HC.black, G_METAL);
  B.blk(cx + fn.n[0] * 1.2, eave + 1.0, cz + fn.n[2] * 1.2, 0.14, 0.14, 2.2, Math.atan2(fn.n[2], fn.n[0]) + Math.PI / 2, HC.black, G_METAL);
  if (B.hero) B.frus(cx + fn.n[0] * 2.1, eave - 2.2, cz + fn.n[2] * 2.1, 0.02, 0.02, 3.2, 4, HC.black, G_METAL);
  yield;
}
export function* farWarehouse(B, P) { yield* farBlock(B, P, { frac: 0.62, roof: 0.3 }); }
