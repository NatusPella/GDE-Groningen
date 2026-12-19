import { HC, G_PLAIN, G_BRICK, G_METAL, wallFrame, stepGable, disc, courses, turret } from './herokit.js';
import { outlineFor, simplifyRing, prism, slab, roofOn, windowsOn, edgeFrame } from './herooutline.js';

// Groningen Hoofdstation (1896) on the BAG outline of pand 0014100010938997 (docs/MODELGATEN-19-12.md): the long red brick front
// to the station square (-z) with its projecting parts (the central hall, the two risalits beside it, the end pavilions), the
// straight back to the tracks (+z), round-arched windows, step gables, slate roofs that follow the plan, the high central hall
// with its great windows, a clock and a copper spirelet up to the 3D BAG top (32 m; roofs at a median 15,2 m), and towers with
// spires on the end pavilions. The platform canopies are their own buildings in the map (building=roof), not part of this model.
// No operator logo: the sign carries an invented operator name (Noordrail; as a plain board, text is not drawn). Long axis along x.
export const HOOFDSTATION = { id: 'hoofdstation', realH: 32, sign: 'Noordrail' };
const stationOutline = outlineFor('hoofdstation');

// the central hall: the part of the front that projects furthest (the deepest stretch of the plan round x = 0)
function hallOf(R) {
  const zAt = (x) => { const zs = []; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; if ((a[0] > x) !== (b[0] > x)) zs.push(a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])); } zs.sort((p, q) => p - q); return zs.length >= 2 ? [zs[0], zs[zs.length - 1]] : [0, 0]; };
  const [f0, b0] = zAt(0);
  let x0 = 0, x1 = 0;
  while (x0 > -40 && Math.abs(zAt(x0 - 0.5)[0] - f0) < 0.4) x0 -= 0.5;
  while (x1 < 40 && Math.abs(zAt(x1 + 0.5)[0] - f0) < 0.4) x1 += 0.5;
  return { x0, x1, z0: f0, z1: b0, zAt };
}

export function* buildHoofdstation(B, P) {
  const k = P.h / HOOFDSTATION.realH, hx = P.len / 2;
  const R = simplifyRing(stationOutline(P), 0.4);
  const wing = 11 * k, hallH = 17 * k;
  slab(B, R, 0.12, 0, 1.0, HC.sandstone);
  prism(B, R, 0.5, wing - 0.3, HC.brick, G_BRICK);
  yield;
  slab(B, R, 0.08, wing / 2 - 0.12, wing / 2 + 0.12, HC.sandstone);
  slab(B, R, 0.4, wing - 0.7, wing + 0.05, HC.sandstone);
  yield* roofOn(B, simplifyRing(R, 1.0), wing, { over: 0.55, inset: 6, pitch: 0.75, color: HC.tile });
  const H = hallOf(R);
  yield* windowsOn(B, R, 1.0, wing - 0.8, { floors: 2, w: 1.5, h: 3.4 * k, pitch: 4.2, kind: 'round', surround: HC.sandstone, minEdge: 3.5, skip: (i, a, f, F) => { const x = F.o[0] + F.u[0] * a; return x > H.x0 && x < H.x1 && F.n[2] < -0.8; } });
  // step gables along the front (the walls facing the square)
  for (let i = 0; i < R.length; i++) {
    const F = edgeFrame(R, i, 0);
    if (F.n[2] > -0.8 || F.len < 12) continue;
    for (let a = 4.2; a < F.len - 3; a += 8.4) { const x = F.o[0] + F.u[0] * a; if (x > H.x0 - 1 && x < H.x1 + 1) continue; stepGable(B, F, a, 3.6, wing, 3, 0.9, HC.brick, 0.5, HC.sandstone); }
  }
  yield;
  // the central hall: a tall brick block standing 0.3 m inside the front line, a step gable with the clock, three great windows
  const hall = [[H.x0 + 0.3, H.z0 + 0.3], [H.x1 - 0.3, H.z0 + 0.3], [H.x1 - 0.3, H.z1 - 0.3], [H.x0 + 0.3, H.z1 - 0.3]];
  prism(B, hall, 0.5, hallH, HC.brick, G_BRICK);
  slab(B, hall, 0.35, hallH - 0.6, hallH + 0.05, HC.sandstone);
  B.gable(H.x0 + 0.3, H.x1 - 0.3, H.z0 + 0.3, H.z1 - 0.3, hallH, 5 * k, HC.tile, { alongZ: false, over: 0.45, ribStep: 0.4 });
  for (const [za, zb] of [[H.z0 + 0.3, H.z1 - 0.3]]) {
    const Ff = wallFrame(H.x0 + 0.3, za, H.x1 - 0.3, za, [(H.x0 + H.x1) / 2, (za + zb) / 2]);
    const Ft = wallFrame(H.x1 - 0.3, zb, H.x0 + 0.3, zb, [(H.x0 + H.x1) / 2, (za + zb) / 2]);
    for (const f of [Ff, Ft]) {
      yield;
      stepGable(B, f, f.len / 2, f.len * 0.78, hallH, 6, 0.9, HC.brick, 0.5, HC.sandstone);
      disc(B, f, f.len / 2, hallH + 2.7, 1.5, 0, 0.15, HC.white, G_PLAIN, B.sides(24));
      disc(B, f, f.len / 2, hallH + 2.7, 1.8, -0.02, 0.08, HC.sandstone, G_PLAIN, B.sides(24));
      courses(B, f, 0.2, f.len - 0.2, wing + 0.6, hallH - 0.6, { step: 0.8 });
      for (let c = 0; c < 3; c++) {
        const a = f.len * (c + 1) / 4 - 1.3;
        B.ext([[a, 2.5], [a + 2.6, 2.5], [a + 2.6, 2.5 + 9 * k - 1.3], [a + 1.3, 2.5 + 9 * k], [a, 2.5 + 9 * k - 1.3]], f, 0.02, 0.08, HC.glass, 2);
        B.fbox(f, a - 0.2, a + 2.8, 2.3, 2.5, 0, 0.18, HC.sandstone, G_PLAIN);
      }
    }
    // the entrance on the square: three doors under a projecting steel porch with the sign board
    const f = Ff;
    B.fbox(f, f.len / 2 - 6, f.len / 2 + 6, 4.2, 4.5, -0.33, 2.6, HC.steel, G_METAL);
    B.fbox(f, f.len / 2 - 3.2, f.len / 2 + 3.2, 4.6, 5.6, -0.33, 0.35, HC.charcoal, G_PLAIN);
    if (B.hero) for (let a = -5.8; a <= 5.8; a += 1.45) B.fbox(f, f.len / 2 + a - 0.06, f.len / 2 + a + 0.06, 0, 4.2, 2.4, 2.6, HC.steel, G_METAL);
    for (let d = 0; d < 3; d++) B.fbox(f, f.len / 2 - 3.6 + d * 2.6, f.len / 2 - 2.0 + d * 2.6, 0, 3.6, 0, 0.08, HC.door, G_PLAIN);
  }
  // the spirelet on the hall ridge up to the 3D BAG top
  const cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2, sy = hallH + 5 * k - 0.6;
  B.frus(cx, sy, cz, 0.9, 0.9, 1.6, 8, HC.brick, G_BRICK);
  B.frus(cx, sy + 1.6, cz, 1.3, 0.1, P.h - sy - 2.0, B.sides(8), HC.copper, G_METAL, Math.PI / 8);
  B.frus(cx, P.h - 0.4, cz, 0.1, 0, 0.4, 6, HC.gold, G_METAL);
  yield;
  // towers with slate spires on the two end pavilions (the deepest parts of the plan beyond the wings)
  for (const s of [-1, 1]) {
    const tx = s * (hx - 11), [f0, b0] = H.zAt(tx), tz = (f0 + b0) / 2;
    if (b0 - f0 < 8) continue;
    B.blk(tx, wing - 0.5, tz, 6, 5 * k + 0.5, 6.4, 0, HC.brick, G_BRICK, 0.05);
    B.frus(tx, wing + 5 * k, tz, 4.7, 0.3, 9 * k, B.sides(4), HC.slateDark, G_PLAIN, Math.PI / 4);
    if (B.hero) for (const dx of [-1, 1]) for (const dz of [-1, 1]) turret(B, tx + dx * 2.9, tz + dz * 3.0, wing, wing + 5 * k, 0.5, { roofH: 2.6 });
  }
  yield;
}
export function* farHoofdstation(B, P) {
  const R = simplifyRing(stationOutline(P), 2), k = P.h / HOOFDSTATION.realH, H = hallOf(R);
  prism(B, R, 0, 13 * k, HC.brick, G_BRICK);
  B.blk((H.x0 + H.x1) / 2, 0, (H.z0 + H.z1) / 2, H.x1 - H.x0 - 0.6, 21 * k, H.z1 - H.z0 - 0.6, 0, HC.brick, G_BRICK);
  B.frus((H.x0 + H.x1) / 2, 21 * k, (H.z0 + H.z1) / 2, 1.3, 0, P.h - 21 * k, 6, HC.copper, G_METAL);
  yield;
}
