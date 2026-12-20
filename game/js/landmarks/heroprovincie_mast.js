import { G_PLAIN, G_METAL, G_GLASS, G_LIT, IC, strut, pipe, warnLights, hoop } from './heroprovincie_kit.js';

// Hero-landmarks provincie: transmitter masts and harbour lights (docs/LANDMARKS-HERO-PROVINCIE.md). A mast is a lattice tower of three
// legs (closed struts), rings and zigzag braces, platforms with rails, panel antennas and dishes, a cable ladder, a cabinet at the foot and
// red aircraft lights; the height is the OSM height. A baken is a short harbour light: a post with a gallery and a lit lantern.
// Local frame: origin on the ground at the centre; the footprint is the base circle of the mast.
const TAU = Math.PI * 2;
const leg = (R, i, off = 0) => { const a = (i / 3) * TAU + off; return [Math.cos(a) * R, Math.sin(a) * R]; };

export function* buildMast(B, P) {
  const H = P.h, R0 = Math.max(0.9, Math.min(P.len, P.wid) / 2 - 1.5), Rt = Math.max(0.35, R0 * 0.3);
  const bay = B.hero ? 2.4 : 6, n = Math.max(3, Math.round((H - 3) / bay)), y0 = 0.8;
  const top = H - 2.2, span = top - y0;
  const rAt = (t) => R0 + (Rt - R0) * t;
  // the foundation: a triangular pad, and a cabinet with a door beside it
  B.frus(0, 0, 0, R0 + 1.45, R0 + 1.45, y0, B.sides(20), IC.concreteDark, G_PLAIN);
  B.blk(R0 + 0.2, 0, 0.2, 2.2, 2.4, 1.6, 0.3, IC.cladGrey, G_PLAIN, 0.03);
  B.blk(R0 + 0.2 + 1.12, 0.2, 0.2 + 0.3, 0.1, 2.0, 0.9, 0.3, IC.steelDark, G_METAL);
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n, r0 = rAt(t0), r1 = rAt(t1), ya = y0 + span * t0, yb = y0 + span * t1;
    for (let i = 0; i < 3; i++) {
      const [x0, z0] = leg(r0, i), [x1, z1] = leg(r1, i);
      strut(B, [x0, ya, z0], [x1, yb, z1], B.hero ? 0.2 - 0.08 * t0 : 0.18, IC.galv, G_METAL);
      const [nx0, nz0] = leg(r0, i + 1), [nx1, nz1] = leg(r1, i + 1);
      // ring at the bottom of the bay and a zigzag brace between this leg and the next
      strut(B, [x0, ya, z0], [nx0, ya, nz0], 0.08, IC.galv, G_METAL);
      if (B.hero) strut(B, [x0, ya, z0], [nx1, yb, nz1], 0.07, IC.galv, G_METAL);
      if (B.hero) B.frus(x0, ya - 0.1, z0, 0.16 - 0.04 * t0, 0.16 - 0.04 * t0, 0.2, 6, IC.steelDark, G_METAL); // a joint plate
    }
    if (k % 6 === 5) yield;
  }
  yield;
  // ladder with rungs on one face, cable tray on another
  const [lx0, lz0] = leg(R0, 0), [lx1, lz1] = leg(Rt, 0);
  if (B.hero) {
    for (let y = y0 + 0.4; y < top; y += 0.32) { const t = (y - y0) / span, r = rAt(t); const [ax, az] = leg(r, 0), [bx, bz] = leg(r, 1); strut(B, [(ax * 0.7 + bx * 0.3), y, (az * 0.7 + bz * 0.3)], [(ax * 0.3 + bx * 0.7), y, (az * 0.3 + bz * 0.7)], 0.03, IC.steelDark, G_METAL); }
  }
  void lx0; void lz0; void lx1; void lz1;
  yield;
  // platforms at 55%, 80% and the top: a ring deck with rails; panel antennas around the upper platform, dishes on the middle one
  const decks = [0.55, 0.8, 1.0].map((t) => ({ t, y: y0 + span * t }));
  for (const d of decks) {
    const r = rAt(d.t) + 1.0;
    B.frus(0, d.y, 0, r, r, 0.12, B.sides(12), IC.galv, G_METAL);
    hoop(B, 0, d.y + 1.05, 0, r - 0.05, B.hero ? 12 : 6, 0.05, IC.steelDark, G_METAL);
    if (B.hero) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; strut(B, [Math.cos(a) * (r - 0.05), d.y + 0.12, Math.sin(a) * (r - 0.05)], [Math.cos(a) * (r - 0.05), d.y + 1.05, Math.sin(a) * (r - 0.05)], 0.04, IC.steelDark, G_METAL); }
  }
  for (let i = 0; i < (B.hero ? 6 : 3); i++) { const a = (i / 6) * TAU, r = rAt(0.8) + 0.5; B.blk(Math.cos(a) * r, decks[1].y + 0.3, Math.sin(a) * r, 0.18, 2.2, 0.5, a, IC.cladWhite, G_PLAIN); }
  for (let i = 0; i < (B.hero ? 3 : 1); i++) { const a = (i / 3) * TAU + 0.5, r = rAt(0.55) + 0.9; B.blk(Math.cos(a) * r, decks[0].y + 0.4, Math.sin(a) * r, 0.2, 1.1, 1.1, a, IC.cladWhite, G_PLAIN); B.frus(Math.cos(a) * (r + 0.2), decks[0].y + 0.95, Math.sin(a) * (r + 0.2), 0.7, 0.55, 0.12, B.sides(14), IC.offWhite, G_PLAIN, 0); }
  yield;
  // the top: a mast pole and the lights; the model height is exactly H
  const yTop = decks[2].y + 0.12;
  B.frus(0, yTop, 0, 0.14, 0.1, H - yTop - 0.4, 6, IC.steel, G_METAL);
  B.blk(0, H - 0.4, 0, 0.3, 0.4, 0.3, 0, IC.red, G_LIT);
  if (H > 35) warnLights(B, 0, decks[1].y + 0.2, 0, rAt(0.8) + 0.6, 3);
  yield;
}
export function* farMast(B, P) { B.frus(0, 0, 0, Math.max(1, Math.min(P.len, P.wid) / 2 - 1), 0.2, P.h, 3, IC.galv, G_METAL, Math.PI / 6); yield; }

// ---- baken: a harbour light on a short steel post ------------------------------------------------------------------------------------
export function* buildBaken(B, P) {
  const H = P.h, R = Math.max(0.6, Math.min(P.len, P.wid) / 2 - 0.3), n = B.sides(24);
  B.frus(0, 0, 0, R + 0.35, R + 0.35, 0.8, B.sides(12), IC.concreteDark, G_PLAIN);
  const shaftH = H * 0.7;
  for (let i = 0; i < 6; i++) B.frus(0, 0.8 + (shaftH * i) / 6, 0, R * (1 - 0.03 * i), R * (1 - 0.03 * (i + 1)), shaftH / 6, n, i % 2 ? IC.red : IC.white, G_PLAIN, 0, 0.03);
  const yg = 0.8 + shaftH;
  B.frus(0, yg, 0, R + 0.9, R + 0.9, 0.12, n, IC.galv, G_METAL);
  hoop(B, 0, yg + 1.05, 0, R + 0.85, B.hero ? 16 : 8, 0.05, IC.steelDark, G_METAL);
  if (B.hero) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; strut(B, [Math.cos(a) * (R + 0.85), yg + 0.12, Math.sin(a) * (R + 0.85)], [Math.cos(a) * (R + 0.85), yg + 1.05, Math.sin(a) * (R + 0.85)], 0.04, IC.steelDark, G_METAL); }
  B.frus(0, yg + 0.12, 0, R * 0.8, R * 0.8, 0.5, n, IC.steelDark, G_METAL);
  const lh = H - yg - 0.12 - 0.5 - 0.7;
  B.frus(0, yg + 0.62, 0, R * 0.7, R * 0.7, Math.max(0.5, lh), n, 0xe8e4b8, G_LIT);
  if (B.hero) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; strut(B, [Math.cos(a) * R * 0.74, yg + 0.62, Math.sin(a) * R * 0.74], [Math.cos(a) * R * 0.74, yg + 0.62 + Math.max(0.5, lh), Math.sin(a) * R * 0.74], 0.05, IC.black, G_METAL); }
  B.frus(0, yg + 0.62 + Math.max(0.5, lh), 0, R * 0.9, 0.1, 0.7 + (H - (yg + 0.62 + Math.max(0.5, lh) + 0.7)), n, IC.red, G_PLAIN);
  if (B.hero) shaftLadderLite(B, R, 0.8, yg);
  yield;
}
function shaftLadderLite(B, R, y0, y1) {
  for (const s of [-1, 1]) strut(B, [R + 0.12, y0, s * 0.22], [R + 0.12, y1, s * 0.22], 0.04, IC.steelDark, G_METAL);
  for (let y = y0 + 0.3; y < y1; y += 0.3) strut(B, [R + 0.12, y, -0.22], [R + 0.12, y, 0.22], 0.03, IC.steelDark, G_METAL);
}
export function* farBaken(B, P) { const R = Math.max(0.6, Math.min(P.len, P.wid) / 2 - 0.3); B.frus(0, 0, 0, R, R * 0.8, P.h, 6, IC.white, G_PLAIN); yield; }
export { pipe, G_GLASS };
