import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, wallFrame } from './herokit.js';
import { hash2 } from '../rng.js';
import { outlineFor, simplifyRing, prism, edgeFrame, offsetSafe, clipX } from './herooutline.js';

// Groninger Museum on its outline (game/stad.json, docs/MODELGATEN-19-12.md): the islands in the canal as the map draws them,
// from west to east: the west pavilion with its angular blue and red roof wedges, the low glass bridge, the big central block with
// the gold-yellow tower, the round drum with a spiral of windows, and the low east pavilion. One low plinth body on the whole
// outline (the bridges), the pavilions rise from it on their own part of the outline (5 cm inside, so no face is shared), all clad
// in a grid of coloured panels (yellow, pink, red, blue, green, white) with uneven window slits. Long axis along x.
export const MUSEUM = { id: 'museum', realH: 32 };
const PANEL = [0xe8c23a, 0xd9568a, 0xc2392f, 0x3a6fb0, 0x4c9a6a, 0xe9e5dc, 0xe8c23a, 0xf0a030];
const museumOutline = outlineFor('museum');
// the parts along x, in the table footprint's metres (140 m long): [x0, x1, height at k = 1]
const PARTS = [[-70.5, -37.9, 13], [-27.9, 16.45, 9], [37.25, 70.5, 7]];
const DRUM = { x: 26.2, z: 0, r: 5.4, h: 18 };
const TOWER = { x: -6, z: 0, s: 14, h: 25 };

// panels on one wall: cell x cell over a0..a1, y0..y1 on frame F, set proud of the wall, a window slit here and there
function clad(B, F, a0, a1, y0, y1, cell, seed, hue) {
  const nx = Math.max(1, Math.round((a1 - a0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell));
  const dx = (a1 - a0) / nx, dy = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const r = hash2(seed + i * 1.7, j * 2.3 + seed * 0.3);
    if (r > 0.9 && B.hero) { B.fbox(F, a0 + i * dx + 0.2, a0 + (i + 1) * dx - 0.2, y0 + j * dy + 0.3, y0 + (j + 1) * dy - 0.3, 0.01, 0.04, HC.glass, hash2(i, j) < 0.4 ? G_LIT : G_GLASS); continue; }
    const c = PANEL[Math.floor(hash2(i * 3.1 + seed, j * 1.3 + hue) * PANEL.length)];
    B.fbox(F, a0 + i * dx + 0.04, a0 + (i + 1) * dx - 0.04, y0 + j * dy + 0.04, y0 + (j + 1) * dy - 0.04, 0, 0.05 + (B.hero ? r * 0.04 : 0), c, G_PLAIN, 0.05);
  }
}
function* cladRing(B, R, y0, y1, cell, seed, skipX = null) {
  for (let i = 0; i < R.length; i++) {
    const F = edgeFrame(R, i, 0);
    if (F.len < 1.2) continue;
    if (skipX !== null && Math.abs(F.u[0]) < 0.05 && skipX.some((x) => Math.abs(F.o[0] - x) < 0.3)) continue; // a cut, not a wall
    clad(B, F, 0.1, F.len - 0.1, y0, y1, cell, seed + i * 7, seed);
    if (i % 4 === 3) yield;
  }
}

// P.passage { x0, x1, h }: the cycle bridge runs through the building (along z, between x0 and x1 in the table footprint's metres,
// h high): the plinth is cut open there. Only the Godot bake asks for it (hero_export.mjs); without it nothing changes.
export function* buildMuseum(B, P) {
  const k = P.h / MUSEUM.realH, sx = P.len / 140, sz = P.wid / 46.8;
  const cell = B.hero ? 1.8 : 6;
  const R = simplifyRing(museumOutline(P), 0.3);
  const base = 4.5 * k;
  const way = P.passage && { x0: P.passage.x0 * sx, x1: P.passage.x1 * sx, h: P.passage.h };
  if (way) {
    for (const [a, b] of [[-Infinity, way.x0], [way.x1, Infinity]]) {
      const half = clipX(R, a, b);
      if (!half) continue;
      prism(B, half, 0, base, HC.white, G_PLAIN);
      yield* cladRing(B, half, 0.3, base - 0.2, cell, 3, [way.x0, way.x1]); // the sides of the passage stay plain
    }
    const over = clipX(R, way.x0, way.x1);
    if (over) prism(B, over, way.h, base, HC.white, G_PLAIN);
  } else {
    prism(B, R, 0, base, HC.white, G_PLAIN);
    yield;
    yield* cladRing(B, R, 0.3, base - 0.2, cell, 3);
  }
  // the pavilions on their part of the outline
  for (const [pi, [a, b, h]] of PARTS.entries()) {
    const part = clipX(R, a * sx, b * sx);
    const inner = part && offsetSafe(part, -0.05);
    if (!inner) continue;
    prism(B, inner, base - 0.3, h * k, HC.white, G_PLAIN);
    yield* cladRing(B, inner, base, h * k - 0.1, cell, 11 + pi * 13, [a * sx, b * sx]);
  }
  yield;
  // angular roof wedges over the west pavilion, in blue and red
  const wx0 = PARTS[0][0] * sx + 2, wx1 = PARTS[0][1] * sx - 2, ww = 26 * sz;
  for (const [y, rh, col, tilt, f0, f1] of [[13 * k, 6 * k, 0x3a6fb0, 0, 0, 1], [18 * k, 5 * k, 0xc2392f, 0.25, 0.15, 0.6]]) {
    const x0 = wx0 + (wx1 - wx0) * f0, x1 = wx0 + (wx1 - wx0) * f1;
    B.ext([[-ww / 2, 0], [ww / 2, 0], [ww / 2 - ww * (0.2 + tilt), rh], [-ww / 2, rh * 0.55]], { o: [x1, y - 0.1, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0, x1 - x0, col, G_METAL, 0.04);
  }
  yield;
  // the gold-yellow tower on the central block, with a pink cap up to the top
  const ts = TOWER.s * Math.min(sx, sz), tx = TOWER.x * sx, th = TOWER.h * k;
  const tower = [[tx - ts / 2, -ts / 2], [tx + ts / 2, -ts / 2], [tx + ts / 2, ts / 2], [tx - ts / 2, ts / 2]];
  prism(B, tower, PARTS[1][2] * k - 0.3, th, HC.white, G_PLAIN);
  yield* cladRing(B, tower, PARTS[1][2] * k, th - 0.1, cell, 41);
  B.ext([[-ts / 2 - 0.4, 0], [ts / 2 + 0.4, 0], [ts / 2 * 0.55, P.h - th], [-ts / 2 - 0.4, (P.h - th) * 0.6]], { o: [tx + ts / 2 + 0.4, th - 0.05, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0, ts + 0.8, 0xd9568a, G_METAL, 0.04);
  yield;
  // the drum: a tiled cylinder with a spiral of windows and a flat gold roof
  const dr = DRUM.r * Math.min(sx, sz), dx = DRUM.x * sx;
  B.frus(dx, base - 0.3, DRUM.z, dr, dr, DRUM.h * k - base + 0.3, B.sides(20), 0xaab0b6, G_PLAIN, 0, 0.05);
  if (B.hero) for (let i = 0; i < 18; i++) { const a = i * 0.7, y = base + 1 + i * (DRUM.h * k - base - 3) / 18; B.blk(dx + Math.cos(a) * (dr + 0.03), y, Math.sin(a) * (dr + 0.03), 0.08, 1.1, 2.0, -a, HC.glass, i % 3 ? G_GLASS : G_LIT); }
  B.frus(dx, DRUM.h * k, DRUM.z, dr + 0.4, dr + 0.4, 0.5, B.sides(20), HC.gold, G_METAL);
  yield;
}
export function* farMuseum(B, P) {
  const k = P.h / MUSEUM.realH, sx = P.len / 140, sz = P.wid / 46.8;
  const R = simplifyRing(museumOutline(P), 1.5);
  prism(B, R, 0, 9 * k, 0xe9e5dc, G_PLAIN);
  const ts = TOWER.s * Math.min(sx, sz), tx = TOWER.x * sx;
  B.blk(tx, 0, 0, ts, P.h, ts, 0, 0xe8c23a, G_PLAIN);
  yield;
}
