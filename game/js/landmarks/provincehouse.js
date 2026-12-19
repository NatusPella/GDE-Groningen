import { rectBoxSteps, HC, G_PLAIN, G_BRICK, G_METAL, rectBox, wallFrame, stepGable, cornice, band, hip, pinnacle, farBlock, courses, turret, disc, louvre, windowPane, balustrade } from './herokit.js';

// Provinciehuis (Martinikerkhof, 1915): a brick administrative palace with sandstone dressings: a front range with a central
// gabled bay and a tall square tower with a clock, a belfry and a copper lantern, two wings round a courtyard, three storeys of
// windows with stone surrounds, hipped slate roofs with dormers.
export const PROVINCIEHUIS = { id: 'provinciehuis', realH: 42 };

export function* buildProvinciehuis(B, P) {
  const L = P.len, W = P.wid, hx = L / 2, hz = W / 2, k = P.h / 42;
  const rd = Math.min(18, W * 0.34), wd = Math.min(17, L * 0.28), eave = 14 * k;
  const win = { w: 1.4, h: 2.4 * k, sillH: 1.1, kind: 'flat', floors: 3, pitch: 3.8, margin: 1.5, stone: HC.sandstone, pediment: true };
  const front = (yield* rectBoxSteps(B, -hx, hx, hz - rd, hz, 0, eave, { N: win, S: win, W: null, E: null }, { plinth: 1.3, stone: HC.sandstone }));
  yield;
  const wl = (yield* rectBoxSteps(B, -hx, -hx + wd, -hz, hz - rd, 0, eave, { N: { ...win, cols: 3 }, S: null, W: win, E: win }, { plinth: 1.3, stone: HC.sandstone }));
  yield;
  const wr = (yield* rectBoxSteps(B, hx - wd, hx, -hz, hz - rd, 0, eave, { N: { ...win, cols: 3 }, S: null, W: win, E: win }, { plinth: 1.3, stone: HC.sandstone }));
  for (const set of [front, wl, wr]) for (const key of Object.keys(set)) {
    yield;
    const f = set[key].F;
    band(B, f, 0, f.len, eave / 3 - 0.12, eave / 3 + 0.12, 0.14, HC.sandstone);
    band(B, f, 0, f.len, (eave / 3) * 2 - 0.12, (eave / 3) * 2 + 0.12, 0.14, HC.sandstone);
    cornice(B, f, 0, f.len, eave, { h: 0.9, d: 0.8, color: HC.sandstone });
    if (B.hero) for (const a of [0.5, f.len - 0.5]) for (let y = 1.5; y < eave - 1; y += 1.0) B.fbox(f, a - 0.4, a + 0.4, y, y + 0.45, 0, 0.1 + (Math.round(y) % 2) * 0.05, HC.sandstone, G_PLAIN, 0.05);
  }
  B.gable(-hx, hx, hz - rd, hz, eave, 5.5 * k, HC.slateDark, { over: 0.5, ribStep: 0.5 });
  B.gable(-hx, -hx + wd, -hz, hz - rd - 0.9, eave, 5.5 * k, HC.slateDark, { alongZ: true, over: 0.5, ribStep: 0.5 });
  B.gable(hx - wd, hx, -hz, hz - rd - 0.9, eave, 5.5 * k, HC.slateDark, { alongZ: true, over: 0.5, ribStep: 0.5 });
  yield;
  // central gabled bay on the street face (south) with a stepped gable and a balustrade, dormers on the long roofs
  const f = front.S.F;
  stepGable(B, f, f.len / 2, f.len * 0.28, eave, 6, 1.0, HC.brick, 0.5, HC.sandstone);
  if (B.hero) for (let a = 8; a < f.len - 6; a += 9) { if (Math.abs(a - f.len / 2) < 9) continue; const x = f.o[0] + f.u[0] * a, z = f.o[2] + f.u[2] * a; B.blk(x, eave + 0.5, z - f.n[2] * 3, 1.3, 1.4, 1.0, Math.atan2(f.u[2], f.u[0]), HC.brick, G_BRICK); B.blk(x, eave + 1.9, z - f.n[2] * 3, 1.5, 0.3, 1.2, Math.atan2(f.u[2], f.u[0]), HC.slateDark, G_PLAIN); }
  yield;
  // the tower: over the middle of the front range
  const tw = Math.min(11, rd * 0.62), tz = hz - rd / 2, h = tw / 2;
  const ty1 = 30 * k;
  B.blk(0, eave - 0.3, tz, tw, ty1 - eave + 0.3, tw, 0, HC.brick, G_BRICK, 0.05);
  const fs = [wallFrame(-h, tz - h, h, tz - h, [0, tz]), wallFrame(h, tz - h, h, tz + h, [0, tz]), wallFrame(-h, tz + h, h, tz + h, [0, tz]), wallFrame(-h, tz - h, -h, tz + h, [0, tz])];
  for (const F of fs) {
    yield;
    courses(B, F, 0.1, F.len - 0.1, eave + 0.4, ty1 - 6.5, { step: 0.9 });
    windowPane(B, F, F.len / 2 - 0.8, eave + 1.0, 1.6, 3.2 * k, { kind: 'round', depth: -0.09 });
    disc(B, F, F.len / 2, eave + (ty1 - eave) * 0.5, 1.6, 0, 0.14, HC.white, G_PLAIN, B.sides(24));
    disc(B, F, F.len / 2, eave + (ty1 - eave) * 0.5, 1.9, -0.02, 0.08, HC.gold, G_METAL, B.sides(24));
    louvre(B, F, F.len / 2, ty1 - 5.8, 2.0, 4.6, { depth: -0.09, kind: 'round' });
    cornice(B, F, 0, F.len, ty1, { h: 0.8, d: 0.7, color: HC.sandstone });
    balustrade(B, { ...F, o: [F.o[0], 0, F.o[2]] }, 0.4, F.len - 0.4, ty1 + 0.5, { h: 0.9, depth: 0.3, d: 0.5 });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pinnacle(B, sx * (h + 0.1), tz + sz * (h + 0.1), ty1 + 0.4, 3.2, 0.4);
  // lantern and a copper dome-spire
  B.frus(0, ty1 + 0.6, tz, h * 0.78, h * 0.78, 2.4, B.sides(8), HC.sandstone, G_PLAIN, Math.PI / 8);
  B.frus(0, ty1 + 3.0, tz, h * 0.68, h * 0.68, 3.0 * k, B.sides(8), HC.glassLight, 5, Math.PI / 8);
  B.frus(0, ty1 + 3.0 + 3.0 * k, tz, h * 0.8, 0.2, P.h - (ty1 + 3.0 + 3.0 * k) - 1.0, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(0, P.h - 1.0, tz, 0.18, 0, 1.0, 6, HC.gold, G_METAL);
  yield;
}
export function* farProvinciehuis(B, P) { yield* farBlock(B, P, { frac: 0.33, roof: 0.14, tower: { x: 0, z: P.wid / 2 - 9, w: 8 } }); }
