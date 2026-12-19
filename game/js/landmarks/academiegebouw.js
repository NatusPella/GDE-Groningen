import { rectBoxSteps, HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, stepGable, cornice, band, hip, pinnacle, farBlock, courses, turret, disc, louvre, windowPane } from './herokit.js';

// Academiegebouw (University of Groningen, 1909): a Dutch neo-Renaissance main building in red brick and sandstone: a long
// front range with a central tower and spire, two wings round a courtyard, cross-mullioned windows in stone surrounds, step and
// bell gables, corner turrets and steep slate roofs with dormers. The footprint box is the outline of the whole complex.
export const ACADEMIEGEBOUW = { id: 'academiegebouw', realH: 45 };

export function* buildAcademiegebouw(B, P) {
  const L = P.len, W = P.wid, hx = L / 2, hz = W / 2, k = P.h / 45;
  const rd = Math.min(22, W * 0.3), wd = Math.min(20, L * 0.14);
  const eave = 13 * k;
  const win = { w: 1.5, h: 2.6 * k, sillH: 1.2, kind: 'flat', floors: 3, pitch: 5.4, margin: 1.5, stone: HC.sandstone, pediment: true };
  // front range along the south side (z from hz - rd to hz), the two wings run north from its ends
  const front = (yield* rectBoxSteps(B, -hx, hx, hz - rd, hz, 0, eave, { N: win, S: { ...win, firstY: 1.2 }, W: { plain: true }, E: { plain: true } }, { plinth: 1.2, stone: HC.sandstone }));
  yield;
  const wl = (yield* rectBoxSteps(B, -hx, -hx + wd, -hz, hz - rd, 0, eave, { N: { ...win, cols: 3 }, S: null, W: win, E: { ...win } }, { plinth: 1.2, stone: HC.sandstone }));
  yield;
  const wr = (yield* rectBoxSteps(B, hx - wd, hx, -hz, hz - rd, 0, eave, { N: { ...win, cols: 3 }, S: null, W: win, E: win }, { plinth: 1.2, stone: HC.sandstone }));
  yield;
  for (const set of [front, wl, wr]) for (const key of Object.keys(set)) {
    yield;
    const f = set[key].F;
    band(B, f, 0, f.len, eave / 3 - 0.12, eave / 3 + 0.12, 0.14, HC.sandstone);
    band(B, f, 0, f.len, (eave / 3) * 2 - 0.12, (eave / 3) * 2 + 0.12, 0.14, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 0.9, d: 0.8, color: HC.sandstone });
    yield;
    if (B.hero) for (const a of [0.5, f.len - 0.5]) for (let y = 1.5; y < eave - 1; y += 1.9) B.fbox(f, a - 0.3, a + 0.3, y, y + 0.55, 0, 0.12, HC.sandstone, G_PLAIN, 0.05);
  }
  yield;
  // roofs: steep slate over the front range and the wings
  B.gable(-hx, hx, hz - rd, hz, eave, 6.5 * k, HC.slateDark, { over: 0.5, ribStep: 0.5 });
  B.gable(-hx, -hx + wd, -hz, hz - rd - 0.9, eave, 6.5 * k, HC.slateDark, { alongZ: true, over: 0.5, ribStep: 0.5 });
  B.gable(hx - wd, hx, -hz, hz - rd - 0.9, eave, 6.5 * k, HC.slateDark, { alongZ: true, over: 0.5, ribStep: 0.5 });
  yield;
  // dormers and step gables on the front range
  const f = front.S.F;
  for (let a = 12; a < f.len - 10; a += 18) stepGable(B, f, a, 5.4, eave, 5, 1.0, HC.brick, 0.5, HC.sandstone);
  const fn = front.N.F;
  for (let a = 14; a < fn.len - 10; a += 22) stepGable(B, fn, a, 5.0, eave, 4, 1.0, HC.brick, 0.5, HC.sandstone);
  yield;
  // the central tower on the front range: a square shaft with a clock, a belfry and a spire, four corner turrets
  const tw = Math.min(12, rd * 0.7), tz = hz - rd / 2;
  const ty0 = eave, ty1 = 31 * k;
  B.blk(0, ty0 - 0.2, tz, tw, ty1 - ty0 + 0.2, tw, 0, HC.brick, G_BRICK, 0.05);
  const h = tw / 2;
  const fs = [wallFrame(-h, tz - h, h, tz - h, [0, tz]), wallFrame(h, tz - h, h, tz + h, [0, tz]), wallFrame(-h, tz + h, h, tz + h, [0, tz]), wallFrame(-h, tz - h, -h, tz + h, [0, tz])];
  for (const F of fs) {
    courses(B, F, 0.1, F.len - 0.1, ty0 + 0.5, ty1 - 6, { step: 0.9 });
    disc(B, F, F.len / 2, ty0 + (ty1 - ty0) * 0.45, 1.7, 0, 0.14, HC.white, G_PLAIN, B.sides(24));
    disc(B, F, F.len / 2, ty0 + (ty1 - ty0) * 0.45, 2.0, -0.02, 0.08, HC.gold, G_METAL, B.sides(24));
    windowPane(B, F, F.len / 2 - 0.8, ty0 + 1.0, 1.6, 3.4 * k, { kind: 'round', depth: -0.09 });
    louvre(B, F, F.len / 2, ty1 - 5.2, 2.2, 4.4, { depth: -0.09, kind: 'round' });
    cornice(B, F, 0, F.len, ty1, { h: 0.8, d: 0.7, color: HC.sandstone });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) turret(B, sx * (h + 0.1), tz + sz * (h + 0.1), ty1 - 4, ty1 + 1, 0.8, { roofH: 4.2 });
  B.frus(0, ty1, tz, h * 0.8, h * 0.75, 2.5, 8, HC.sandstone, G_PLAIN, Math.PI / 8);
  B.frus(0, ty1 + 2.5, tz, h * 0.72, 0.25, P.h - ty1 - 2.5 - 1.4, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(0, P.h - 1.4, tz, 0.3, 0.3, 0.6, 8, HC.gold, G_METAL);
  B.frus(0, P.h - 0.8, tz, 0.09, 0, 0.8, 6, HC.gold, G_METAL);
  yield;
  // courtyard: a low arcade wall along the open north side and a gate
  B.fbox(wallFrame(-hx + wd, -hz + 0.5, hx - wd, -hz + 0.5, [0, 0]), 0, L - 2 * wd, 0, 3.2, -0.5, 0, HC.brick, G_BRICK, 0.05);
  if (B.hero) for (let a = -hx + wd + 2; a < hx - wd - 2; a += 3) B.blk(a, 3.2, -hz + 0.25, 0.8, 1.2, 0.5, 0, HC.sandstone, G_PLAIN);
  yield;
}
export function* farAcademiegebouw(B, P) { yield* farBlock(B, P, { frac: 0.28, roof: 0.12, tower: { x: 0, z: P.wid / 2 - 11, w: 8 } }); }
