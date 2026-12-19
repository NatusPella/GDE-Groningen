import { rectBoxSteps, HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, stepGable, cornice, band, hip, pinnacle, farBlock, courses, turret, windowPane } from './herokit.js';

// Prinsenhof: the brick ensemble round a courtyard (former convent, now hotel), seen from the garden: two floors of cross-window
// bays under steep tile roofs with dormers and step gables, an octagonal stair turret and a low gate wing.
export const PRINSENHOF = { id: 'prinsenhof', realH: 20 };

export function* buildPrinsenhof(B, P) {
  const L = P.len, W = P.wid, hx = L / 2, hz = W / 2, k = P.h / 20;
  const d = Math.min(13, W * 0.4), eave = 9 * k;
  const win = { w: 1.3, h: 2.1 * k, sillH: 1.1, kind: 'flat', floors: 2, pitch: 3.0, margin: 1.2, stone: HC.sandstone };
  const main = yield* rectBoxSteps(B, -hx, hx, -hz, -hz + d, 0, eave, { N: win, S: win, W: null, E: null }, { plinth: 0.9, stone: HC.sandstone });
  const wl = yield* rectBoxSteps(B, -hx, -hx + d, -hz + d, hz, 0, eave, { N: null, S: { ...win, cols: 3 }, W: win, E: win }, { plinth: 0.9, stone: HC.sandstone });
  const wr = yield* rectBoxSteps(B, hx - d, hx, -hz + d, hz, 0, eave, { N: null, S: { ...win, cols: 3 }, W: win, E: win }, { plinth: 0.9, stone: HC.sandstone });
  yield;
  for (const set of [main, wl, wr]) for (const key of Object.keys(set)) {
    yield;
    const f = set[key].F;
    band(B, f, 0, f.len, eave / 2 - 0.1, eave / 2 + 0.1, 0.12, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 0.7, d: 0.6, color: HC.sandstone });
    courses(B, f, 0.2, f.len - 0.2, 1, eave / 2 - 0.2, { step: 1.0 });
  }
  B.gable(-hx, hx, -hz, -hz + d, eave, 5.5 * k, HC.tile, { over: 0.4, ribStep: 0.4 });
  B.gable(-hx, -hx + d, -hz + d - 0.4, hz, eave, 5.5 * k, HC.tile, { alongZ: true, over: 0.4, ribStep: 0.4 });
  B.gable(hx - d, hx, -hz + d - 0.4, hz, eave, 5.5 * k, HC.tile, { alongZ: true, over: 0.4, ribStep: 0.4 });
  yield;
  const f = main.N.F;
  for (let a = 8; a < f.len - 6; a += 14) stepGable(B, f, a, 4.4, eave, 4, 0.9, HC.brick, 0.5, HC.sandstone);
  const g = wl.S.F;
  stepGable(B, g, g.len / 2, 4.4, eave, 4, 0.9, HC.brick, 0.5, HC.sandstone);
  const g2 = wr.S.F;
  stepGable(B, g2, g2.len / 2, 4.4, eave, 4, 0.9, HC.brick, 0.5, HC.sandstone);
  // octagonal stair turret at the inner corner with a spire
  const tx = -hx + d + 1.4, tz = -hz + d + 1.4;
  B.frus(tx, 0, tz, 2.2, 2.2, eave + 4 * k, B.sides(8), HC.brick, G_BRICK, Math.PI / 8, 0.05);
  B.frus(tx, eave + 4 * k, tz, 2.5, 0.3, P.h - eave - 4 * k - 0.6, B.sides(8), HC.slateDark, G_PLAIN, Math.PI / 8, 0.04);
  B.frus(tx, P.h - 0.6, tz, 0.1, 0, 0.6, 6, HC.gold, G_METAL);
  if (B.hero) for (let y = 2; y < eave + 3; y += 2.2) B.frus(tx, y, tz, 2.3, 2.3, 0.14, B.sides(8), HC.sandstone, G_PLAIN, Math.PI / 8);
  // dormers on the long roofs
  if (B.hero) for (let a = -hx + 6; a < hx - 6; a += 9) { B.blk(a, eave + 0.4, -hz + 2.6, 1.3, 1.5, 1.0, 0, HC.brick, G_BRICK); B.gable(a - 0.65, a + 0.65, -hz + 2.1, -hz + 3.1, eave + 1.9, 0.8, HC.tile, { alongZ: true, over: 0.08, ribs: false }); }
  // gate: a low brick wall on the garden side with a round arch
  const fw = wallFrame(-hx + d, hz - 0.5, hx - d, hz - 0.5, [0, 0]);
  B.fbox(fw, 0, fw.len, 0, 3.0, -0.5, 0, HC.brick, G_BRICK, 0.05);
  windowPane(B, fw, fw.len / 2 - 1.2, 0.1, 2.4, 2.9, { kind: 'round', depth: -0.09, sill: false });
  yield;
}
export function* farPrinsenhof(B, P) { yield* farBlock(B, P, { frac: 0.45, roof: 0.28 }); }
