import { HC, G_PLAIN, G_BRICK, column, balustrade, lantern } from './herokit.js';
import { outlineFor, simplifyRing, prism, slab, roofOn, windowsOn, edgeFrame, insideRing } from './herooutline.js';

// Korenbeurs and Stadsschouwburg: two neoclassical public halls from one builder, each on the BAG outline of its pand
// (docs/MODELGATEN-19-12.md): a pale stucco body with a sandstone plinth and band, tall round-headed windows, a cornice with a
// balustrade along the long fronts, a hipped slate roof that follows the plan, and a portico of columns with a pediment and steps
// on the main front (the longest wall facing +z). The theatre adds the tall stage house at the back. Heights from the 3D BAG:
// Korenbeurs top 16,6 m (roofs at a median 12,9 m); Stadsschouwburg top 28,8 m (the stage house), roofs at a median 19,8 m.
export const KORENBEURS = { id: 'korenbeurs', realH: 16.6 };
export const STADSSCHOUWBURG = { id: 'stadsschouwburg', realH: 28.8 };
const korenbeursOutline = outlineFor('korenbeurs');
const schouwburgOutline = outlineFor('stadsschouwburg');

function frontOf(R) {
  let best = null;
  for (let i = 0; i < R.length; i++) { const F = edgeFrame(R, i, 0); if (F.n[2] > 0.8 && (!best || F.len > best.len)) best = F; }
  return best || edgeFrame(R, 0, 0);
}
// the biggest axis-aligned box (x0..x1 at the back, z0..z1) that stands inside the ring: shrink it until its corners and edge
// midpoints are inside
function boxInside(R, x0, x1, z0, z1) {
  for (let t = 0; t < 12; t++) {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, z0], [(x0 + x1) / 2, z1], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]];
    if (pts.every(([x, z]) => insideRing(R, x, z))) return { x0, x1, z0, z1 };
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    x0 = cx + (x0 - cx) * 0.9; x1 = cx + (x1 - cx) * 0.9; z0 = cz + (z0 - cz) * 0.9; z1 = cz + (z1 - cz) * 0.9;
  }
  return null;
}

function* hall(B, P, outline, { eave0, stage }) {
  const k = P.h / (stage ? STADSSCHOUWBURG.realH : KORENBEURS.realH);
  const R = simplifyRing(outline(P), 0.4);
  const eave = eave0 * k;
  slab(B, R, 0.12, 0, 1.2, HC.sandstone);
  prism(B, R, 0.6, eave - 0.3, stage ? 0xcf9a8e : HC.brickRed, G_BRICK); // photos: pink brick panels (Stadsschouwburg), red-brown brick (Korenbeurs)
  yield;
  slab(B, R, 0.1, eave / 2 - 0.12, eave / 2 + 0.12, HC.sandstone);
  slab(B, R, 0.45, eave - 0.7, eave + 0.1, HC.whiteStone);
  yield;
  const roof = yield* roofOn(B, simplifyRing(R, 0.8), eave + 0.05, { over: 0.25, inset: 4.5, pitch: stage ? 0.75 : 1.0, color: HC.slateDark, g: G_PLAIN });
  void roof;
  yield* windowsOn(B, R, 1.2, eave - 0.9, { floors: 2, w: 1.4, h: 3.0 * k, pitch: 3.6, sillH: 1.0, kind: 'round', surround: HC.sandstone, minEdge: 3.2 });
  // the balustrade along the long fronts, on the cornice
  for (let i = 0; i < R.length; i++) {
    const F = edgeFrame(R, i, 0);
    if (F.len > 12 && Math.abs(F.n[2]) > 0.8) balustrade(B, F, 0.5, F.len - 0.5, eave + 0.1, { h: 0.9, depth: 0.3, d: 0.45, color: HC.whiteStone });
  }
  yield;
  // the portico on the main front: six columns, an entablature, the pediment and the steps
  const f = frontOf(R), cx = f.len / 2, ph = 8.6 * Math.min(k, 1.15), span = Math.min(10, f.len * 0.4);
  for (let i = 0; i < 6; i++) { const a = cx - span / 2 + (i / 5) * span; column(B, f.o[0] + f.u[0] * a + f.n[0] * 1.4, f.o[2] + f.u[2] * a + f.n[2] * 1.4, 0.42, 1.2, ph, HC.whiteStone); }
  B.fbox(f, cx - span / 2 - 0.8, cx + span / 2 + 0.8, ph, ph + 0.9, 0, 2.0, HC.whiteStone, G_PLAIN, 0.03);
  B.ext([[cx - span / 2 - 1.0, ph + 0.9], [cx + span / 2 + 1.0, ph + 0.9], [cx, ph + 0.9 + 2.2]], f, 0, 1.95, HC.whiteStone, G_PLAIN, 0.03);
  for (let s = 0; s < 5; s++) B.fbox(f, cx - span / 2 - 0.8 - s * 0.12, cx + span / 2 + 0.8 + s * 0.12, s * 0.24, (s + 1) * 0.24, 0, 2.9 - s * 0.3, HC.sandstone, G_PLAIN, 0.03);
  for (const dx of [-1, 1]) { const a = cx + dx * (span / 2 + 2.5); lantern(B, f.o[0] + f.u[0] * a + f.n[0] * 1.0, f.o[2] + f.u[2] * a + f.n[2] * 1.0, 3.2); }
  yield;
  if (stage) {
    // the stage house: a tall stucco box at the back (-z), inside the plan, with a shallow slate cap up to the 3D BAG top
    const hx = P.len / 2, hz = P.wid / 2;
    const bx = boxInside(R, -hx * 0.55, hx * 0.55, -hz + 1.5, -hz + P.wid * 0.45);
    if (bx) {
      const s = [[bx.x0, bx.z0], [bx.x1, bx.z0], [bx.x1, bx.z1], [bx.x0, bx.z1]];
      prism(B, s, eave - 1, P.h - 1.2, HC.whiteStone, G_PLAIN);
      slab(B, s, 0.3, P.h - 1.2, P.h, HC.slateDark, G_PLAIN);
      yield* windowsOn(B, s, eave + 1, P.h - 2.5, { floors: 2, w: 1.4, h: 2.4, pitch: 5, kind: 'round', surround: HC.sandstone, minEdge: 6 });
    }
  }
  yield;
}
export function* buildKorenbeurs(B, P) { yield* hall(B, P, korenbeursOutline, { eave0: 12, stage: false }); }
export function* buildStadsschouwburg(B, P) { yield* hall(B, P, schouwburgOutline, { eave0: 16.5, stage: true }); }
// far: the plan as one prism with the roof height, the stage house as a block
function* farHall(B, P, outline, stage) {
  const R = simplifyRing(outline(P), 2.5);
  prism(B, R, 0, stage ? 19 * (P.h / STADSSCHOUWBURG.realH) : P.h * 0.85, HC.whiteStone, G_PLAIN);
  if (stage) {
    const hx = P.len / 2, hz = P.wid / 2;
    const bx = boxInside(R, -hx * 0.55, hx * 0.55, -hz + 1.5, -hz + P.wid * 0.45);
    if (bx) prism(B, [[bx.x0, bx.z0], [bx.x1, bx.z0], [bx.x1, bx.z1], [bx.x0, bx.z1]], 0, P.h, HC.whiteStone, G_PLAIN);
  }
  yield;
}
export function* farKorenbeurs(B, P) { yield* farHall(B, P, korenbeursOutline, false); }
export function* farSchouwburg(B, P) { yield* farHall(B, P, schouwburgOutline, true); }
