import { HC, G_PLAIN, G_BRICK, G_METAL, stepGable, windowPane } from './herokit.js';
import { simplifyRing, prism, slab, roofOn, windowsOn, edgeFrame, insideRing } from './herooutline.js';
import { outlineFor } from './provincehouse.js';

// Prinsenhof: the brick ensemble of the former convent and stadholder's court, on the BAG outline of pand 0014100010938866
// (docs/MODELGATEN-19-12.md): the wings round the inner court as the outline gives them, two floors of cross windows with
// sandstone dressings, steep tile roofs, step gables on the long fronts and the octagonal stair turret in the inner corner.
// 3D BAG: roofs at a median 11 m, top 18,8 m (the turret).
export const PRINSENHOF = { id: 'prinsenhof', realH: 18.8 };
export const prinsenhofOutline = outlineFor('prinsenhof');

// the inner corner for the stair turret: the reflex corner nearest the middle of the outline
function innerCorner(R) {
  const n = R.length, cx = R.reduce((s, p) => s + p[0], 0) / n, cz = R.reduce((s, p) => s + p[1], 0) / n;
  let best = null, bd = Infinity;
  for (let i = 0; i < n; i++) {
    const p = R[(i + n - 1) % n], c = R[i], q = R[(i + 1) % n];
    const cr = (c[0] - p[0]) * (q[1] - c[1]) - (c[1] - p[1]) * (q[0] - c[0]);
    if (cr >= 0) continue; // convex in a counter-clockwise ring
    const d = Math.hypot(c[0] - cx, c[1] - cz);
    if (d < bd) { bd = d; best = { c, p, q }; }
  }
  return best;
}

// half way into the court from that corner (outside the ring: the turret stands in the angle of the two wings)
function turretAt(R) {
  const ic = innerCorner(R);
  if (!ic) return null;
  const { c, p, q } = ic;
  const u0 = [(c[0] - p[0]), (c[1] - p[1])], u1 = [(q[0] - c[0]), (q[1] - c[1])];
  const l0 = Math.hypot(...u0) || 1, l1 = Math.hypot(...u1) || 1;
  const v = [u0[0] / l0 - u1[0] / l1, u0[1] / l0 - u1[1] / l1];
  const sg = insideRing(R, c[0] + v[0] * 1.4, c[1] + v[1] * 1.4) ? -1 : 1;
  return [c[0] + v[0] * 1.4 * sg, c[1] + v[1] * 1.4 * sg];
}

export function* buildPrinsenhof(B, P) {
  const k = P.h / PRINSENHOF.realH;
  const R = simplifyRing(prinsenhofOutline(P), 0.35);
  const eave = 8.2 * k;
  slab(B, R, 0.12, 0, 0.9, HC.sandstone);
  prism(B, R, 0.45, eave - 0.3, HC.brickRed, G_BRICK);
  slab(B, R, 0.07, eave / 2 - 0.1, eave / 2 + 0.1, HC.sandstone);
  slab(B, R, 0.45, eave - 0.55, eave + 0.1, HC.sandstone);
  yield;
  const roof = yield* roofOn(B, simplifyRing(R, 0.8), eave + 0.05, { over: 0.4, inset: 5.5, pitch: 1.1, color: HC.tile });
  yield;
  yield* windowsOn(B, R, 0.9, eave - 0.6, { floors: 2, w: 1.3, h: 2.1 * k, pitch: 3.0, surround: HC.sandstone });
  // step gables on the long fronts
  const edges = R.map((_, i) => edgeFrame(R, i, 0)).sort((a, b) => b.len - a.len);
  for (const F of edges.slice(0, 3)) {
    for (let a = 7; a < F.len - 5; a += 14) stepGable(B, F, a, 4.4, eave, 4, 0.9, HC.brickRed, 0.5, HC.sandstone);
  }
  if (B.hero) {
    const F = edges[0];
    windowPane(B, F, F.len / 2 - 1.2, 0.1, 2.4, 2.9, { kind: 'round', depth: -0.09, sill: false });
    B.fbox(F, F.len / 2 - 1.7, F.len / 2 + 1.7, 0, 3.5, 0, 0.3, HC.sandstone, G_PLAIN, 0.03);
    B.fbox(F, F.len / 2 - 1.1, F.len / 2 + 1.1, 0, 2.8, 0.3, 0.35, HC.door, G_PLAIN);
  }
  yield;
  // the octagonal stair turret in the inner corner, its spire up to the 3D BAG top
  const t = turretAt(R);
  if (t) {
    const [tx, tz] = t, r = 2.2;
    const sh = Math.min(P.h - 3.5, roof.top + 0.4); // the shaft rises clear of the roofs, the spire takes the rest to the top
    B.frus(tx, 0, tz, r, r, sh, B.sides(8), HC.brickRed, G_BRICK, Math.PI / 8, 0.05);
    B.frus(tx, sh, tz, r + 0.3, 0.3, P.h - sh - 0.6, B.sides(8), HC.slateDark, G_PLAIN, Math.PI / 8, 0.04);
    B.frus(tx, P.h - 0.6, tz, 0.1, 0, 0.6, 6, HC.gold, G_METAL);
    if (B.hero) for (let y = 2; y < sh - 0.5; y += 2.2) B.frus(tx, y, tz, r + 0.08, r + 0.08, 0.14, B.sides(8), HC.sandstone, G_PLAIN, Math.PI / 8);
  }
  yield;
}
export function* farPrinsenhof(B, P) {
  const R = simplifyRing(prinsenhofOutline(P), 2);
  prism(B, R, 0, 11 * (P.h / PRINSENHOF.realH), HC.brickRed, G_BRICK);
  const t = turretAt(simplifyRing(prinsenhofOutline(P), 0.35));
  if (t) B.frus(t[0], 0, t[1], 2.4, 0.3, P.h, 6, HC.slateDark, G_PLAIN, Math.PI / 6);
  yield;
}
