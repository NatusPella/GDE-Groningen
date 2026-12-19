import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, wallFrame, farBlock, windowPane } from './herokit.js';
import { hash2 } from '../rng.js';

// Groninger Museum: the colourful pavilions on their island: boxes clad in coloured panels (yellow, pink, red, blue, green,
// white) with deliberately uneven windows, a tall tower with a yellow-gold tiled skin, a silver drum, angular roofs. The cladding is a grid of
// 3 m panels, each its own colour, set 4 cm proud so every joint casts a line. Long axis along x.
export const MUSEUM = { id: 'museum', realH: 32 };
const PANEL = [0xe8c23a, 0xd9568a, 0xc2392f, 0x3a6fb0, 0x4c9a6a, 0xe9e5dc, 0xe8c23a, 0xf0a030];
// Photos (docs/HERO-VERGELIJK-19-12.md): the tower is yellow-gold, the centre drum is silver steel and the low east building is dark brick;
// only the west hall carries the mix of coloured panels. (The earlier version clad everything, drum included, in the full mix.)
const TOWER = [0xe8c23a, 0xe8c23a, 0xe8c23a, 0xdcb52f, 0xe8c23a, 0xf0a030, 0xe8c23a, 0xd9568a];
const BRICKS = [0x7d4a3c, 0x8a5240, 0x6e4034, 0x7a4638];

// cladded wall: panels cell x cell over a0..a1, y0..y1 on frame F, a window slit here and there
function clad(B, F, a0, a1, y0, y1, cell, seed, hue, pal = PANEL) {
  B.fbox(F, a0, a1, y0, y1, -0.5, 0, HC.white, G_PLAIN, 0.03);
  const nx = Math.max(1, Math.round((a1 - a0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell));
  const dx = (a1 - a0) / nx, dy = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const r = hash2(seed + i * 1.7, j * 2.3 + seed * 0.3);
    const slit = r > 0.9;
    const c = pal[Math.floor(hash2(i * 3.1 + seed, j * 1.3 + hue) * pal.length)];
    if (slit && B.hero) { B.fbox(F, a0 + i * dx + 0.2, a0 + (i + 1) * dx - 0.2, y0 + j * dy + 0.3, y0 + (j + 1) * dy - 0.3, -0.3, 0.02, HC.glass, hash2(i, j) < 0.4 ? G_LIT : G_GLASS); continue; }
    B.fbox(F, a0 + i * dx + 0.04, a0 + (i + 1) * dx - 0.04, y0 + j * dy + 0.04, y0 + (j + 1) * dy - 0.04, 0, 0.05 + (B.hero ? r * 0.04 : 0), c, G_PLAIN, 0.05);
  }
}

function* pavilion(B, cx, cz, sx, sz, y0, h, seed, cell, pal = PANEL) {
  const faces = [wallFrame(cx - sx / 2, cz - sz / 2, cx + sx / 2, cz - sz / 2, [cx, cz]), wallFrame(cx + sx / 2, cz - sz / 2, cx + sx / 2, cz + sz / 2, [cx, cz]), wallFrame(cx - sx / 2, cz + sz / 2, cx + sx / 2, cz + sz / 2, [cx, cz]), wallFrame(cx - sx / 2, cz - sz / 2, cx - sx / 2, cz + sz / 2, [cx, cz])];
  for (const [i, F] of faces.entries()) { clad(B, F, i % 2 ? 0.5 : 0, F.len - (i % 2 ? 0.5 : 0), y0, y0 + h, cell, seed + i * 7, seed, pal); yield; }
}

export function* buildMuseum(B, P) {
  const L = P.len, W = P.wid, hx = L / 2, hz = W / 2, k = P.h / 32;
  const cell = B.hero ? 1.8 : 6;
  // plinth and long low hall
  B.blk(0, 0, 0, L * 0.96, 1.2, W * 0.9, 0, HC.stone, G_PLAIN, 0.04);
  yield* pavilion(B, -hx * 0.45, 0, L * 0.4, W * 0.72, 1.2, 9 * k, 3, cell);
  yield;
  // angular roofs: wedges in blue, red, pink, over the hall
  const roofs = [[-hx * 0.45, 0, L * 0.4, W * 0.72, 10.2 * k, 6 * k, 0x3a6fb0, 0], [-hx * 0.55, 0, L * 0.22, W * 0.5, 16.2 * k, 5 * k, 0xc2392f, 0.25]];
  for (const [rx, rz, rl, rw, y, rh, col, tilt] of roofs) {
    B.ext([[-rw / 2, 0], [rw / 2, 0], [rw / 2 - rw * (0.2 + tilt), rh], [-rw / 2, rh * 0.55]], { o: [rx + rl / 2, y, rz], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0, rl, col, G_METAL, 0.04);
    if (B.hero) for (let a = 0.5; a < rl; a += 1.5) B.ext([[-rw / 2 - 0.02, 0.06], [rw / 2 + 0.02, 0.06], [rw / 2 - rw * (0.2 + tilt) + 0.02, rh + 0.06], [-rw / 2 - 0.02, rh * 0.55 + 0.06]], { o: [rx + rl / 2 - a, y, rz], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0, 0.05, 0xf1e9d3, G_PLAIN);
  }
  yield;
  // the tower pavilion: tall box clad in gold-yellow panels, with a pink cap
  yield* pavilion(B, hx * 0.1, 0, 14, 14, 1.2, 25 * k, 11, cell, TOWER);
  B.ext([[-7.4, 0], [7.4, 0], [4, 5 * k], [-7.4, 3 * k]], { o: [hx * 0.1 + 7.4, 25 * k + 1.2, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0, 14.8, 0xd9568a, G_METAL, 0.04);
  yield;
  // the central cylinder: a tiled drum with a spiral of windows and a flat gold roof
  const R = Math.min(14, W * 0.3);
  const cxx = hx * 0.5;
  B.frus(cxx, 1.2, 0, R, R, 10 * k, B.sides(24), 0xaab0b6, G_METAL, 0, 0.03);
  if (B.hero) for (let i = 0; i < 18; i++) { const a = i * 0.7, y = 2.5 + i * (7 * k) / 18; B.blk(cxx + Math.cos(a) * (R + 0.02), y, Math.sin(a) * (R + 0.02), 0.08, 1.1, 2.0, a + Math.PI / 2 * 0, HC.glass, i % 3 ? G_GLASS : G_LIT); }
  B.frus(cxx, 11.2 * k, 0, R + 0.4, R + 0.4, 0.5, B.sides(24), HC.steel, G_METAL);
  // a lower pavilion on the east, a bridge deck of glass (balustrade) towards the entrance
  yield* pavilion(B, hx * 0.78, 0, L * 0.18, W * 0.6, 1.2, 7 * k, 17, cell, BRICKS);
  B.blk(0, 0.4, hz - 3, L * 0.5, 0.25, 3.0, 0, HC.steel, G_METAL);
  if (B.hero) for (let a = -L * 0.25; a <= L * 0.25; a += 1.2) B.blk(a, 0.6, hz - 1.6, 0.06, 1.1, 0.06, 0, HC.steel, G_METAL);
  yield;
}
export function* farMuseum(B, P) { yield* farBlock(B, P, { frac: 0.45, roof: 0.2 }); }
