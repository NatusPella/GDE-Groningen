import { HC, G_PLAIN, G_BRICK, G_METAL, windowWall, windowPane, pinnacle, cornice } from './herokit.js';
import { outlineFor, simplifyRing, prism, edgeFrame, edgeDistance, churchOn, centreOf } from './herooutline.js';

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

// On the BAG outline of pand 0014100010953153 (docs/MODELGATEN-19-12.md): the hall nave, the transept and the choir with its
// polygonal east end (to -x; the Martinitoren stands at the west end, +x) under steep slate roofs, buttresses where the outline
// has them, tall pointed windows, and the flèche over the crossing up to the 3D BAG top (36,2 m; roofs at a median 20,5 m).
const martinikerkOutline = outlineFor('martinikerk');
export function* buildMartinikerk(B, P) {
  const k = P.h / MARTINIKERK.realH;
  const R = simplifyRing(martinikerkOutline(P), 0.35);
  const eave = 15 * k;
  const inset = 17, pitch = 0.9;
  yield* churchOn(B, R, { eave, inset, pitch, winH: 11 * k });
  // the west front by the tower: a big pointed window in the longest wall facing +x
  let Fw = null;
  for (let i = 0; i < R.length; i++) { const F = edgeFrame(R, i, 0); if (F.n[0] > 0.85 && (!Fw || F.len > Fw.len)) Fw = F; }
  if (Fw && B.hero) {
    windowPane(B, Fw, Fw.len / 2 - 2.2, 3.5, 4.4, Math.min(12, eave - 4.5), { kind: 'pointed', depth: -0.12, mullion: false });
    for (let i = 1; i < 5; i++) B.fbox(Fw, Fw.len / 2 - 2.2 + i * 0.88 - 0.05, Fw.len / 2 - 2.2 + i * 0.88 + 0.05, 3.7, Math.min(14.5, eave - 1), 0.1, 0.2, HC.stone, G_PLAIN);
  }
  yield;
  // flèche over the crossing (the middle of the plan): an eight-sided copper spirelet on a lead base, standing in the roof
  const c = centreOf(R);
  const fy = eave + pitch * Math.min(inset, edgeDistance(R, c.x, c.z)) - 2.5, sp = P.h - (fy + 2.4) - 1.5;
  B.frus(c.x, fy, c.z, 3.4, 2.6, 2.4, B.sides(8), HC.lead, G_METAL, Math.PI / 8);
  B.frus(c.x, fy + 2.4, c.z, 2.5, 0.35, sp, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(c.x, fy + 2.4 + sp, c.z, 0.5, 0.5, 0.5, 8, HC.gold, G_METAL);
  B.frus(c.x, fy + 2.9 + sp, c.z, 0.08, 0, 1.0, 6, HC.gold, G_METAL);
  if (B.hero) for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i / 8) * Math.PI * 2; pinnacle(B, c.x + Math.cos(a) * 2.7, c.z + Math.sin(a) * 2.7, fy, 2.2, 0.28); }
  yield;
}

export function* farMartinikerk(B, P) {
  const R = simplifyRing(martinikerkOutline(P), 2.5);
  prism(B, R, 0, 22 * (P.h / MARTINIKERK.realH), HC.brick, G_BRICK);
  const c = centreOf(R);
  B.frus(c.x, 22 * (P.h / MARTINIKERK.realH), c.z, 3, 0, P.h - 22 * (P.h / MARTINIKERK.realH), 6, HC.copper, G_METAL);
  yield;
}
