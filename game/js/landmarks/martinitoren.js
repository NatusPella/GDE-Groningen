import { HC, G_PLAIN, G_BRICK, G_METAL, G_GLASS, shaft, shaftFrames, wallFrame, windowPane, cornice, courses, disc, louvre, pinnacle, balustrade, crockets } from './herokit.js';

// Martinitoren (de Olle Grieze): 97 m, brick shaft in three stages with corner buttresses and blind pointed windows, clock faces,
// an octagonal sandstone stage with louvred openings (galmgaten), a balustrade, an open lantern and a spire with crockets and an
// orb. Footprint: the square of the shaft (min of the footprint box). Generator: yields between the sections (herobuild.js).
const STONE = 0xb7a98c; // weathered Bentheimer sandstone (the upper shaft is stone, not brick)
export const MARTINITOREN = { id: 'martinitoren', name: 'Martinitoren', realH: 97 };

export function* buildMartinitoren(B, P) {
  const T = Math.min(P.len, P.wid) * 0.9, hw = T / 2, k = P.h / 97;
  const Y = (m) => m * k;
  // plinth and the three brick stages
  B.blk(0, 0, 0, T, Y(3), T, 0, HC.stone, G_PLAIN, 0.04);
  const inset = 0.3;
  const stages = [[3, 27, 0, HC.brick, G_BRICK], [27, 44, 1, STONE, G_PLAIN], [44, 62, 2, STONE, G_PLAIN]];
  let top = 0;
  for (const [a, b, i, col, grp] of stages) {
    const h = hw - inset - i * 0.15;
    const Fs = shaft(B, 0, 0, h, h, Y(a), Y(b), col, grp);
    for (const F of Fs) {
      yield;
      courses(B, F, 0.5, F.len - 0.5, Y(a) + 0.2, Y(b) - 1.4, { step: 1.1, color: i ? HC.brickDark : HC.brickDark });
      // blind pointed windows, two per face
      const cols = 2, span = F.len / cols;
      for (let c = 0; c < cols; c++) for (let r = 0; r < 2; r++) {
        const wy = Y(a) + (Y(b - a) / 2) * r + Y(b - a) * 0.12, wh = Y(b - a) * 0.34;
        windowPane(B, F, span * (c + 0.5) - 0.9, wy, 1.8, wh, { kind: 'pointed', depth: -0.09, sill: true, mullion: true });
      }
      cornice(B, F, 0, F.len, Y(b) - 0.9, { h: 0.7, d: 0.55, dentil: 0.36 });
    }
    // corner buttresses: two steps on each corner
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      B.blk(sx * (h + 0.1), Y(a), sz * (h + 0.1), 1.1, Y(b - a) * 0.96, 1.1, 0, col, grp, 0.06);
      B.blk(sx * (h + 0.25), Y(a), sz * (h + 0.25), 0.7, Y(b - a) * 0.72, 0.7, 0, HC.stone, G_PLAIN, 0.04);
    }
    top = h;
    yield;
  }
  // clock faces at 56 m on the four faces (photos: the clocks sit high on the stone stage, under the gallery)
  const Fs = shaftFrames(0, 0, top, top);
  for (const F of Fs) { yield; disc(B, F, F.len / 2, Y(56), 2.6, 0, 0.14, HC.white, G_PLAIN, B.sides(28)); disc(B, F, F.len / 2, Y(56), 2.9, -0.02, 0.07, HC.gold, G_METAL, B.sides(28));
    if (B.hero) {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; B.fbox(F, F.len / 2 + Math.cos(a) * 2.2 - 0.06, F.len / 2 + Math.cos(a) * 2.2 + 0.06, Y(56) + Math.sin(a) * 2.2 - 0.06, Y(56) + Math.sin(a) * 2.2 + 0.06, 0.14, 0.2, HC.dark, G_PLAIN); }
      B.fbox(F, F.len / 2 - 0.05, F.len / 2 + 0.05, Y(56), Y(56) + 1.9, 0.2, 0.24, HC.dark, G_PLAIN);
      B.fbox(F, F.len / 2, F.len / 2 + 1.2, Y(56) - 0.05, Y(56) + 0.05, 0.26, 0.3, HC.dark, G_PLAIN);
    } }
  yield;
  // gallery with a balustrade at the top of the shaft, four pinnacles on the corners
  const gh = top + 0.55;
  B.blk(0, Y(62), 0, gh * 2, 0.5, gh * 2, 0, HC.stone, G_PLAIN, 0.03);
  const Gs = [wallFrame(-gh, -gh, gh, -gh), wallFrame(gh, -gh, gh, gh), wallFrame(-gh, gh, gh, gh), wallFrame(-gh, -gh, -gh, gh)].map((F) => ({ ...F }));
  for (const F of Gs) balustrade(B, F, 0.8, F.len - 0.8, Y(62) + 0.5, { h: 0.95, depth: 0.3 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pinnacle(B, sx * gh, sz * gh, Y(62) + 0.5, 4.2 * k + 0.6, 0.4);
  yield;
  // octagonal stage 48 to 66 m, sandstone, with galmgaten on the eight faces
  const ap = top * 0.78, R = ap / Math.cos(Math.PI / 8), n = 8;
  B.frus(0, Y(62.5), 0, R, R, Y(72 - 62.5), n, HC.sandstone, G_PLAIN, Math.PI / 8, 0.04);
  const verts = [];
  for (let i = 0; i < n; i++) { const a = Math.PI / 8 + (i / n) * Math.PI * 2; verts.push([Math.cos(a) * R, Math.sin(a) * R]); }
  for (let i = 0; i < n; i++) {
    yield;
    const a = verts[i], b = verts[(i + 1) % n];
    const F = wallFrame(a[0], a[1], b[0], b[1], [0, 0]);
    louvre(B, F, F.len / 2, Y(67), 1.9 * (R / 5), Y(6), { depth: -0.09 });
    courses(B, F, 0.3, F.len - 0.3, Y(62.7), Y(65), { step: 0.8, color: HC.sandstone });
    courses(B, F, 0.3, F.len - 0.3, Y(70.4), Y(71.8), { step: 0.8, color: HC.sandstone });
    cornice(B, F, 0, F.len, Y(72) - 0.7, { h: 0.7, d: 0.5, color: HC.stone });
  }
  yield;
  // balustrade ring at 66 m, then the open lantern: eight slim columns round a lit core, a roof ring
  B.frus(0, Y(72), 0, R + 0.35, R + 0.35, 0.45, n, HC.stone, G_PLAIN, Math.PI / 8);
  for (let i = 0; i < n; i++) {
    const a = verts[i], b = verts[(i + 1) % n];
    const F = wallFrame(a[0] * 1.07, a[1] * 1.07, b[0] * 1.07, b[1] * 1.07, [0, 0]);
    balustrade(B, F, 0.3, F.len - 0.3, Y(72) + 0.45, { h: 0.9, depth: 0.25 });
  }
  const r2 = R * 0.62;
  B.frus(0, Y(72.45), 0, r2 * 0.85, r2 * 0.85, Y(9), B.sides(12), HC.glassLight, 5, 0); // lit core of the lantern
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; B.frus(Math.cos(a) * r2, Y(72.45), Math.sin(a) * r2, 0.28, 0.24, Y(9.2), B.sides(10), HC.copperDark, G_METAL, 0, 0.04); if (B.hero) pinnacle(B, Math.cos(a) * r2, Math.sin(a) * r2, Y(81.6), 1.4, 0.26); }
  B.frus(0, Y(81.6), 0, r2 + 0.5, r2 + 0.5, 0.5, n, HC.copper, G_METAL, Math.PI / 8);
  yield;
  // spire: an eight-sided stone pyramid with a copper crown, crockets on the eight edges, dormers, orb and vane
  const sr = r2 + 0.3;
  B.frus(0, Y(82.1), 0, sr, 0.9, Y(12.5), n, HC.copper, G_METAL, Math.PI / 8, 0.05);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / 8 * 0 + 0;
    const ax = Math.cos(a) * sr / Math.cos(Math.PI / 8) * Math.cos(Math.PI / 8), az = Math.sin(a) * sr / Math.cos(Math.PI / 8) * Math.cos(Math.PI / 8);
    crockets(B, ax, Y(82.1), az, Math.cos(a) * 0.9, Y(94.6), Math.sin(a) * 0.9, 16, 0.38);
    // a little dormer on every face of the spire foot
    const b2 = a + Math.PI / 8;
    B.blk(Math.cos(b2) * sr * 0.86, Y(83.0), Math.sin(b2) * sr * 0.86, 0.9, Y(2.2), 0.9, b2, HC.sandstone, G_PLAIN);
    B.frus(Math.cos(b2) * sr * 0.86, Y(85.2), Math.sin(b2) * sr * 0.86, 0.75, 0, Y(1.3), 4, HC.copper, G_METAL, b2 + Math.PI / 4);
  }
  B.frus(0, Y(94.6), 0, 0.8, 0.8, Y(0.5), B.sides(12), HC.stone, G_PLAIN);
  B.frus(0, Y(95.1), 0, 0.55, 0.55, Y(1.0), B.sides(14), HC.gold, G_METAL);
  B.frus(0, Y(96.1), 0, 0.1, 0, Y(0.9), 6, HC.gold, G_METAL);
  yield;
}
