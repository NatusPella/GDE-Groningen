import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, wallFrame, farBlock } from './herokit.js';

// Forum Groningen: our own design in the same class as the real one (not a copy): a big glass cube on a low plinth with a curtain
// wall of mullions and transoms, an upper volume that tilts and overhangs a corner, a terrace with a parapet on top of the low
// part and a tall flat roof edge. 45 m, the footprint box is the base.
export const FORUM = { id: 'forum', realH: 45 };

function* curtain(B, F, a0, a1, y0, y1, pitchA, pitchY, seed) {
  B.fbox(F, a0, a1, y0, y1, -0.3, -0.25, HC.glass, G_GLASS);
  const na = Math.max(1, Math.round((a1 - a0) / pitchA)), ny = Math.max(1, Math.round((y1 - y0) / pitchY));
  if (B.hero) {
    for (let i = 0; i < na; i++) for (let j = 0; j < ny; j++) {
      if (j === 0 && i % 10 === 9) yield;
      const a = a0 + (i * (a1 - a0)) / na, b = y0 + (j * (y1 - y0)) / ny, aw = (a1 - a0) / na, bh = (y1 - y0) / ny;
      const lit = ((i * 7 + j * 13 + seed) % 5) === 0;
      B.fbox(F, a + 0.06, a + aw - 0.06, b + 0.06, b + bh - 0.06, -0.25, -0.2, lit ? 0xfff0c0 : HC.glassLight, lit ? G_LIT : G_GLASS);
    }
  }
  for (let i = 0; i <= na; i++) { const a = a0 + (i * (a1 - a0)) / na; B.fbox(F, Math.max(a0, a - 0.06), Math.min(a1, a + 0.06), y0, y1, -0.25, 0.16, HC.steel, G_METAL); }
  for (let j = 0; j <= ny; j++) { const b = y0 + (j * (y1 - y0)) / ny; B.fbox(F, a0, a1, Math.max(y0, b - 0.05), Math.min(y1, b + 0.05), -0.25, 0.1, HC.steel, G_METAL); }
}

export function* buildForum(B, P) {
  const L = P.len, W = P.wid, hx = L / 2, hz = W / 2, k = P.h / 45;
  const lowH = 14 * k, upY = lowH + 0.6;
  B.blk(0, 0, 0, L - 1, 1.0, W - 1, 0, HC.stone, G_PLAIN, 0.04);
  const bx = hx - 0.5, bz = hz - 0.5;
  const fs = [wallFrame(-bx, -bz, bx, -bz, [0, 0]), wallFrame(bx, -bz, bx, bz, [0, 0]), wallFrame(-bx, bz, bx, bz, [0, 0]), wallFrame(-bx, -bz, -bx, bz, [0, 0])];
  for (const [i, F] of fs.entries()) { yield* curtain(B, F, 0.4, F.len - 0.4, 1.0, lowH, 1.5, 1.75 * k, i); if (i === 1 || i === 3) { B.fbox(F, 0, 0.4, 1.0, lowH, -0.5, 0.2, HC.steel, G_METAL); B.fbox(F, F.len - 0.4, F.len, 1.0, lowH, -0.5, 0.2, HC.steel, G_METAL); } }
  B.blk(0, lowH, 0, L - 0.4, 0.6, W - 0.4, 0, HC.charcoal, G_METAL);
  yield;
  // the tilting upper volume: it overhangs the north-east corner and its roof climbs to the full height
  const uh = P.h - upY;
  const Fx = { o: [hx - 4, upY, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] };
  const uw = W * 0.86, ul = L * 0.62;
  B.ext([[-uw / 2, 0], [uw / 2 + 2, 0], [uw / 2 + 1, uh * 0.78], [uw / 2 - 2, uh], [-uw / 2, uh * 0.9]], Fx, 0, ul, HC.steel, G_METAL, 0.03);
  const Fv = [wallFrame(hx - 4 - ul, -uw / 2, hx - 4, -uw / 2, [hx - 4 - ul / 2, 0]), wallFrame(hx - 4 - ul, uw / 2 + 2, hx - 4, uw / 2 + 2, [hx - 4 - ul / 2, 0])];
  // glazed fronts of the upper volume: fins and glass panes on its two long sides
  for (const F of Fv) { const sx = F.len; yield* curtain(B, { ...F, o: [F.o[0], upY, F.o[2]] }, 0.3, sx - 0.3, 0.2, uh * 0.8, 1.5, 1.9, 3); }
  yield;
  yield;
  // roof terrace on the low part: a parapet and planter boxes, a canopy on slim columns
  for (const s of [-1, 1]) B.blk(-hx * 0.45, lowH + 0.6, s * (hz - 0.4), L * 0.5, 1.1, 0.2, 0, HC.steel, G_METAL);
  if (B.hero) for (let a = -hx * 0.7; a < -hx * 0.2; a += 4) B.blk(a, lowH + 0.6, 0, 1.6, 0.5, 1.6, 0, HC.green, G_PLAIN, 0.1);
  B.blk(-hx * 0.45, lowH + 5.2, 0, L * 0.45, 0.25, W * 0.5, 0, HC.charcoal, G_METAL);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.frus(-hx * 0.45 + sx * L * 0.2, lowH + 0.6, sz * W * 0.22, 0.14, 0.14, 4.6, B.sides(8), HC.steel, G_METAL);
  yield;
}
export function* farForum(B, P) { yield* farBlock(B, P, { frac: 0.8, roof: 0.1 }); }
