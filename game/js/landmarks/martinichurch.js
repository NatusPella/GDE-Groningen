import { HC, G_PLAIN, G_BRICK, G_METAL, windowWall, rectBox, wallFrame, windowPane, pinnacle, cornice, courses, farBlock, balustrade } from './herokit.js';

// Martinikerk: a Gothic hall church: a nave of three aisles' width under one roof, a transept, a taller choir with a polygonal
// apse, tall pointed windows with mullions between stepped buttresses, a copper spirelet (flèche) over the crossing, and the west
// front with a big pointed window. The tower is the Martinitoren next door (not part of this model).
export const MARTINIKERK = { id: 'martinikerk', realH: 36.2 };

const at2 = (F, a, d) => [F.o[0] + F.u[0] * a + F.n[0] * d, F.o[2] + F.u[2] * a + F.n[2] * d];
export function buttresses(B, F, y0, y1, span, d = 0.9, color = HC.brick) {
  const cols = Math.round(F.len / span);
  for (let c = 0; c <= cols; c++) {
    const a = Math.min(F.len - 0.5, Math.max(0.5, c * span));
    B.fbox(F, a - 0.45, a + 0.45, y0, y1 * 0.97, 0, d, color, G_BRICK, 0.06);
    B.fbox(F, a - 0.38, a + 0.38, y0 + (y1 - y0) * 0.25, y1 * 0.8, d, d + 0.45, HC.stone, G_PLAIN, 0.04);
    if (B.hero) { B.fbox(F, a - 0.5, a + 0.5, y1 * 0.97 - 0.1, y1 * 0.97 + 0.5, 0, d + 0.1, HC.stone, G_PLAIN, 0.04); pinnacle(B, ...at2(F, a, d * 0.5), y1 * 0.97 + 0.5, 2.0, 0.32); }
  }
}

// tracery bars over a pointed opening (mullions and two transoms), set in the recess of a window wall
export function traceryBars(B, F, a, y, w, h) {
  if (!B.hero) return;
  for (const f of [1 / 3, 2 / 3]) B.fbox(F, a + w * f - 0.05, a + w * f + 0.05, y + 0.1, y + h * 0.72, -0.34, -0.1, HC.stone, G_PLAIN);
  B.fbox(F, a + 0.05, a + w - 0.05, y + h * 0.45, y + h * 0.45 + 0.08, -0.34, -0.1, HC.stone, G_PLAIN);
  B.fbox(F, a + 0.05, a + w - 0.05, y + h * 0.7, y + h * 0.7 + 0.08, -0.34, -0.1, HC.stone, G_PLAIN);
}
// a flush (blind) pointed window with tracery on a solid face (the apse)
export function tracery(B, F, a, y, w, h) {
  windowPane(B, F, a, y, w, h, { kind: 'pointed', depth: -0.09, sill: true, mullion: false });
  traceryBars(B, F, a, y, w, h);
}

// A side wall with real recessed pointed windows between buttresses (a window wall, then the tracery and the buttresses)
export function* sideWall(B, F, y0, y1, glassH, pitch) {
  const cols = Math.max(1, Math.round(F.len / pitch));
  const span = F.len / cols;
  const wins = windowWall(B, F, 0, F.len, y0, y1, { w: 2.3, h: glassH, firstY: 2.4, kind: 'pointed', cols, floors: 1, t: 0.7, depth: 0.45, stone: HC.stone });
  void wins;
  for (let c = 0; c < cols; c++) traceryBars(B, F, span * (c + 0.5) - 1.15, y0 + 2.4, 2.3, glassH);
  buttresses(B, F, y0, y1, span);
  cornice(B, F, 0, F.len, y1 - 0.2, { h: 0.7, d: 0.7 });
  yield;
}

export function* buildMartinikerk(B, P) {
  const L = P.len, W = P.wid, k = P.h / 40;
  const xt = -L / 2 + L * 0.5, tw = Math.min(11, L * 0.14);
  const Wn = W * 0.74, Wc = W * 0.6, Rc = Wc / 2;
  const eaveN = 16 * k, eaveC = 20 * k;
  // nave: west end to the transept
  const nx0 = -L / 2, nx1 = xt - tw / 2;
  B.blk((nx0 + nx1) / 2, 0, 0, nx1 - nx0, 0.9, Wn, 0, HC.stone, G_PLAIN);
  for (const s of [-1, 1]) {
    const F = wallFrame(nx0, s * Wn / 2, nx1, s * Wn / 2, [0, 0]);
    yield* sideWall(B, F, 0.9, eaveN, 11.5 * k, 6.3);
  }
  // west front: closed brick gable with a big pointed window and a stepped crest
  const Fw = wallFrame(nx0, -Wn / 2 + 0.7, nx0, Wn / 2 - 0.7, [0, 0]);
  B.ext([[0, 0.9], [Fw.len, 0.9], [Fw.len, eaveN], [Fw.len / 2, eaveN + 9 * k - 0.4], [0, eaveN]], Fw, -0.6, 0, HC.brick, G_BRICK, 0.05);
  windowPane(B, Fw, Fw.len / 2 - 2.2, 4.5, 4.4, 17, { kind: 'pointed', depth: -0.09, mullion: false });
  if (B.hero) for (let i = 1; i < 5; i++) B.fbox(Fw, Fw.len / 2 - 2.2 + i * 0.88 - 0.05, Fw.len / 2 - 2.2 + i * 0.88 + 0.05, 4.7, 14.5, -0.45, -0.1, HC.stone, G_PLAIN);
  courses(B, Fw, 0.2, Fw.len - 0.2, 1, eaveN, { step: 1.0 });
  B.gable(nx0 + 0.3, nx1, -Wn / 2, Wn / 2, eaveN, 9 * k, HC.slate, { over: 0.35, ribStep: 0.4 });
  yield;
  // transept
  const tx0 = xt - tw / 2, tx1 = xt + tw / 2;
  rectBox(B, tx0, tx1, -W / 2, W / 2, 0, eaveN, { W: null, E: null, N: { w: 2.3, h: 8.2 * k, sillH: 3.2, kind: 'pointed', cols: 2, floors: 1, pitch: 5, margin: 1 }, S: { w: 2.3, h: 8.2 * k, sillH: 3.2, kind: 'pointed', cols: 2, floors: 1, pitch: 5, margin: 1 } }, { plinth: 0.85 });
  B.gable(tx0, tx1, -W / 2, W / 2, eaveN, 7 * k, HC.slate, { alongZ: true, over: 0.35, ribStep: 0.4 });
  // the transept's end walls beside the nave and the choir (the middle is open into the church)
  for (const s of [-1, 1]) {
    const Fa = wallFrame(tx0, s * (Wn / 2 + 0.7), tx0, s * (W / 2 - 0.5), [0, 0]), Fb = wallFrame(tx1, s * (Wc / 2 + 0.7), tx1, s * (W / 2 - 0.5), [0, 0]);
    B.fbox(Fa, 0, Fa.len, 0.85, eaveN, -0.6, 0, HC.brick, G_BRICK, 0.05);
    B.fbox(Fb, 0, Fb.len, 0.85, eaveN, -0.6, 0, HC.brick, G_BRICK, 0.05);
  }

  yield;
  // choir: taller, with polygonal apse
  const cx0 = tx1, cx1 = L / 2 - Rc, ap = Rc * Math.tan(Math.PI / 8); // the apse faces take over the plane of the side walls
  B.blk((cx0 + cx1 - ap) / 2, 0, 0, cx1 - ap - cx0, 0.95, Wc, 0, HC.stone, G_PLAIN);
  for (const s of [-1, 1]) {
    const F = wallFrame(cx0, s * Wc / 2, cx1 - ap, s * Wc / 2, [0, 0]);
    yield* sideWall(B, F, 0.95, eaveC, 15 * k, 6.3);
  }
  B.gable(cx0, cx1, -Wc / 2, Wc / 2, eaveC, 10.5 * k, HC.slate, { over: 0.35, ribStep: 0.4 });
  // apse: seven faces of a polygon round the east end, with windows
  const n = 8;
  B.frus(cx1, 0, 0, Rc / Math.cos(Math.PI / n), Rc / Math.cos(Math.PI / n), 0.9, n, HC.stone, G_PLAIN, Math.PI / n);
  B.frus(cx1, 0.9, 0, Rc / Math.cos(Math.PI / n), Rc / Math.cos(Math.PI / n), eaveC - 0.9, n, HC.brick, G_BRICK, Math.PI / n, 0.05);
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI / n + (i / n) * Math.PI * 2, a1 = Math.PI / n + ((i + 1) / n) * Math.PI * 2, R = Rc / Math.cos(Math.PI / n);
    const mx = Math.cos((a0 + a1) / 2);
    if (mx < -0.05) continue; // the west half is inside the choir
    const F = wallFrame(cx1 + Math.cos(a0) * R, Math.sin(a0) * R, cx1 + Math.cos(a1) * R, Math.sin(a1) * R, [cx1, 0]);
    tracery(B, F, F.len / 2 - 1.1, 3.4, 2.2, 14 * k);
    courses(B, F, 0.1, F.len - 0.1, 1, eaveC - 1, { step: 1.0 });
  }
  B.frus(cx1, eaveC, 0, Rc / Math.cos(Math.PI / n) + 0.5, 0.4, 9.5 * k, n, HC.slate, G_PLAIN, Math.PI / n, 0.04);
  yield;
  // flèche over the crossing: an eight-sided copper spirelet on a lead base
  const fy = eaveN + 6.6 * k, sp = P.h - (fy + 2.4) - 1.5;
  B.frus(xt, fy, 0, 3.4, 2.6, 2.4, B.sides(8), HC.lead, G_METAL, Math.PI / 8);
  B.frus(xt, fy + 2.4, 0, 2.5, 0.35, sp, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(xt, fy + 2.4 + sp, 0, 0.5, 0.5, 0.5, 8, HC.gold, G_METAL);
  B.frus(xt, fy + 2.9 + sp, 0, 0.08, 0, 1.0, 6, HC.gold, G_METAL);
  if (B.hero) for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i / 8) * Math.PI * 2; pinnacle(B, xt + Math.cos(a) * 2.7, Math.sin(a) * 2.7, fy, 2.2, 0.28); }
  // pinnacles on the west gable and buttress tops
  if (B.hero) for (const s of [-1, 1]) pinnacle(B, nx0 + 0.5, s * (Wn / 2 - 0.3), eaveN + 0.2, 3.6, 0.45);
  yield;
}

export function* farMartinikerk(B, P) {
  yield* farBlock(B, P, { frac: 0.42, roof: 0.3 });
}
