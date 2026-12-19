import { HC, G_PLAIN, G_BRICK, G_METAL, wallFrame, stepGable, courses, turret, disc, louvre, windowPane, cornice } from './herokit.js';
import { simplifyRing, prism, slab, roofOn, windowsOn, edgeFrame, edgeDistance } from './herooutline.js';
import { outlineFor } from './provincehouse.js';

// Academiegebouw (University of Groningen, 1909), on the BAG outline of pand 0014100010960215 (docs/MODELGATEN-19-12.md): the
// Dutch neo-Renaissance main building in red brick and sandstone with its wings round the inner courts as the outline gives
// them, three storeys of cross-mullioned windows, step gables, steep slate roofs with dormers, and the tower over the entrance
// on the street front (+z, the Broerstraat side) with a clock, a belfry, corner turrets and a copper spire up to the 3D BAG
// top (59 m; roofs at a median 18 m).
export const ACADEMIEGEBOUW = { id: 'academiegebouw', realH: 59.1 };
export const academiegebouwOutline = outlineFor('academiegebouw');

// the street front: the longest wall facing +z, and the tower centre a little behind its middle
function frontOf(R) {
  let best = null;
  for (let i = 0; i < R.length; i++) {
    const F = edgeFrame(R, i, 0);
    if (F.n[2] < 0.8) continue;
    if (!best || F.len > best.len) best = F;
  }
  return best || edgeFrame(R, 0, 0);
}
function towerAt(R) {
  const F = frontOf(R), tw = 11;
  const m = [F.o[0] + F.u[0] * F.len / 2, F.o[2] + F.u[2] * F.len / 2];
  return { F, tw, x: m[0] - F.n[0] * (tw / 2 - 1.2), z: m[1] - F.n[2] * (tw / 2 - 1.2) };
}

export function* buildAcademiegebouw(B, P) {
  const k = P.h / ACADEMIEGEBOUW.realH;
  const R = simplifyRing(academiegebouwOutline(P), 0.45);
  const eave = 13.5 * k;
  slab(B, R, 0.14, 0, 1.2, HC.sandstone);
  prism(B, R, 0.6, eave - 0.3, HC.brick, G_BRICK);
  yield;
  slab(B, R, 0.08, eave / 3 - 0.12, eave / 3 + 0.12, HC.sandstone);
  slab(B, R, 0.08, (eave / 3) * 2 - 0.12, (eave / 3) * 2 + 0.12, HC.sandstone);
  slab(B, R, 0.45, eave - 0.75, eave + 0.1, HC.sandstone);
  yield;
  const roof = yield* roofOn(B, R, eave + 0.05, { over: 0.3, inset: 5, pitch: 1.35, color: HC.slateDark });
  yield;
  const T = towerAt(R);
  const h = T.tw / 2;
  yield* windowsOn(B, R, 1.2, eave - 0.9, { floors: 3, w: 1.5, h: 2.5 * k, pitch: 4.0, surround: HC.sandstone,
    skip: (i, a, f, F) => f === 0 && Math.hypot(F.o[0] + F.u[0] * a - T.x, F.o[2] + F.u[2] * a - T.z) < h + 1.5 });
  // step gables along the long walls, the entrance arch under the tower
  const long = R.map((_, i) => edgeFrame(R, i, 0)).filter((F) => F.len > 16).sort((a, b) => b.len - a.len).slice(0, 6);
  for (const F of long) for (let a = 9; a < F.len - 7; a += 18) {
    const p = [F.o[0] + F.u[0] * a, F.o[2] + F.u[2] * a];
    if (Math.hypot(p[0] - T.x, p[1] - T.z) < h + 5) continue;
    stepGable(B, F, a, 5.2, eave, 5, 1.0, HC.brick, 0.5, HC.sandstone);
  }
  if (B.hero) {
    const F = T.F, a = F.len / 2;
    B.fbox(F, a - 2.6, a + 2.6, 0, 5.4, 0, 0.5, HC.sandstone, G_PLAIN, 0.03);
    windowPane(B, F, a - 1.6, 0.4, 3.2, 4.2, { kind: 'round', depth: -0.09, sill: false });
    B.fbox(F, a - 1.5, a + 1.5, 0, 3.8, 0.5, 0.55, HC.door, G_PLAIN);
    for (let s = 0; s < 3; s++) B.fbox(F, a - 3 - s * 0.4, a + 3 + s * 0.4, 0, 0.18 * (3 - s), 0.5, 0.9 + s * 0.4, HC.stone, G_PLAIN);
  }
  yield;
  // the tower: a square brick shaft with sandstone bands, a clock and a belfry, corner turrets, a sandstone drum and the spire
  const ty1 = 34 * k;
  B.blk(T.x, 0, T.z, T.tw, ty1, T.tw, Math.atan2(T.F.u[2], T.F.u[0]), HC.brick, G_BRICK, 0.05);
  const c = Math.cos(Math.atan2(T.F.u[2], T.F.u[0])), s = Math.sin(Math.atan2(T.F.u[2], T.F.u[0]));
  const corner = (u, v) => [T.x + u * c - v * s, T.z + u * s + v * c];
  const cs = [corner(-h, -h), corner(h, -h), corner(h, h), corner(-h, h)];
  for (let i = 0; i < 4; i++) {
    yield;
    const a = cs[i], b = cs[(i + 1) % 4];
    const F = wallFrame(a[0], a[1], b[0], b[1], [T.x, T.z]);
    if (B.hero) courses(B, F, 0.1, F.len - 0.1, roof.top, ty1 - 6, { step: 0.9 });
    disc(B, F, F.len / 2, ty1 - 9, 1.8, 0, 0.14, HC.white, G_PLAIN, B.sides(24));
    disc(B, F, F.len / 2, ty1 - 9, 2.1, -0.02, 0.08, HC.gold, G_METAL, B.sides(24));
    louvre(B, F, F.len / 2, ty1 - 5.4, 2.4, 4.4, { depth: -0.09, kind: 'round' });
    windowPane(B, F, F.len / 2 - 0.8, eave + 2, 1.6, 3.4 * k, { kind: 'round', depth: -0.09 });
    cornice(B, F, 0, F.len, ty1, { h: 0.8, d: 0.7, color: HC.sandstone });
    if (B.hero) for (const y of [eave + 0.4, ty1 - 12]) B.fbox(F, -0.1, F.len + 0.1, y, y + 0.3, 0, 0.12, HC.sandstone, G_PLAIN);
  }
  for (const [x, z] of cs) turret(B, x, z, ty1 - 4, ty1 + 1.5, 0.85, { roofH: 4.4 });
  B.frus(T.x, ty1, T.z, h * 0.82, h * 0.76, 3.2, B.sides(8), HC.sandstone, G_PLAIN, Math.PI / 8);
  B.frus(T.x, ty1 + 3.2, T.z, h * 0.74, 0.25, P.h - ty1 - 3.2 - 1.6, B.sides(8), HC.copper, G_METAL, Math.PI / 8, 0.04);
  B.frus(T.x, P.h - 1.6, T.z, 0.3, 0.3, 0.7, 8, HC.gold, G_METAL);
  B.frus(T.x, P.h - 0.9, T.z, 0.09, 0, 0.9, 6, HC.gold, G_METAL);
  yield;
  // dormers on the roof slopes
  if (B.hero) for (const F of long) for (let a = 5; a < F.len - 5; a += 9) {
    const p = [F.o[0] + F.u[0] * a - F.n[0] * 1.8, F.o[2] + F.u[2] * a - F.n[2] * 1.8];
    if (edgeDistance(R, p[0], p[1]) < 1.4 || Math.hypot(p[0] - T.x, p[1] - T.z) < h + 3) continue;
    if ((a - 9) % 18 === 0) continue; // a step gable stands there
    const yaw = Math.atan2(F.u[2], F.u[0]);
    B.blk(p[0], eave + 0.3, p[1], 1.4, 1.7, 1.4, yaw, HC.brick, G_BRICK);
    B.blk(p[0], eave + 2.0, p[1], 1.7, 0.3, 1.7, yaw, HC.slateDark, G_PLAIN);
  }
  yield;
}
export function* farAcademiegebouw(B, P) {
  const R = simplifyRing(academiegebouwOutline(P), 3);
  prism(B, R, 0, 17 * (P.h / ACADEMIEGEBOUW.realH), HC.brick, G_BRICK);
  const T = towerAt(simplifyRing(academiegebouwOutline(P), 0.45));
  B.blk(T.x, 0, T.z, T.tw, P.h * 0.62, T.tw, Math.atan2(T.F.u[2], T.F.u[0]), HC.brick, G_BRICK);
  B.frus(T.x, P.h * 0.62, T.z, T.tw * 0.5, 0, P.h * 0.38, 4, HC.copper, G_METAL, Math.PI / 4 + Math.atan2(T.F.u[2], T.F.u[0]));
  yield;
}
