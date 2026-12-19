import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, IC, prism, pipe, strut, hoop, shaftLadder, platedShell, warnLights, railing, insetPoly, edgeFrames, windowBand } from './heroprovincie_kit.js';
import { farBlock } from './herokit.js';
import { hash2 } from '../rng.js';

// Hero-landmarks provincie: the round families (docs/LANDMARKS-HERO-PROVINCIE.md): storage tank, silo, chimney stack, water tower.
// Each is a generator over a HeroBuilder (herokit.js): `yield` between the big parts so herobuild.js can slice the build.
// P: { len, wid, h, poly, round }. Local frame: origin on the ground at the footprint centre; nothing sticks out more than 3 m.

const TAU = Math.PI * 2;
const baseR = (P) => Math.min(P.len, P.wid) / 2;

// A spiral stair round a shaft of radius R from y0 to y1: treads (hero) with a stringer and a handrail; turns: the number of turns
export function spiralStair(B, cx, cz, R, y0, y1, { turns = 1.1, a0 = 0.4, width = 0.9, rise = 0.21, color = IC.steelDark } = {}) {
  const steps = Math.max(8, Math.round((y1 - y0) / rise));
  const rr = R + 0.55 + width / 2;
  for (let i = 0; i < steps; i++) {
    const t = i / steps, a = a0 + t * turns * TAU, y = y0 + t * (y1 - y0);
    const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    if (B.hero) {
      B.blk(x, y, z, 0.32 + (turns * TAU * rr) / steps, 0.05, width, a + Math.PI / 2, IC.galv, G_METAL);
      B.blk(x, y - 0.18, z, 0.1, 0.18, width * 0.92, a + Math.PI / 2, color, G_METAL);
      if (i % 3 === 0) { // handrail post on the outer side and the rail between posts
        const ro = rr + width / 2 + 0.03;
        strut(B, [cx + Math.cos(a) * ro, y, cz + Math.sin(a) * ro], [cx + Math.cos(a) * ro, y + 1.05, cz + Math.sin(a) * ro], 0.05, color);
        const t2 = Math.min(steps - 1, i + 3) / steps, a2 = a0 + t2 * turns * TAU, y2 = y0 + t2 * (y1 - y0);
        strut(B, [cx + Math.cos(a) * ro, y + 1.05, cz + Math.sin(a) * ro], [cx + Math.cos(a2) * ro, y2 + 1.05, cz + Math.sin(a2) * ro], 0.045, color);
        strut(B, [cx + Math.cos(a) * ro, y + 0.55, cz + Math.sin(a) * ro], [cx + Math.cos(a2) * ro, y2 + 0.55, cz + Math.sin(a2) * ro], 0.03, color);
      }
    } else if (i % 4 === 0) B.blk(x, y, z, 1.4, 0.12, width, a + Math.PI / 2, color, G_METAL);
  }
}

// ---- storage tank: plated shell, wind girder, roof with vents, spiral stair, level ladder, base pipes ----------------------------
export function* buildTank(B, P) {
  const R = baseR(P) - 0.3, H = P.h, n = B.sides(64);
  const roofH = Math.max(1.6, H * 0.075), shellH = H - roofH - 0.8; // the dome apex is 0.3 m under the top, the apex vent fills it
  B.frus(0, 0, 0, R + 0.28, R + 0.28, 0.5, n, IC.concreteDark, G_PLAIN, 0, 0.03);          // ring foundation
  const LK = P.look || {};
  platedShell(B, 0, 0, R, R, 0.5, shellH, n, shellH / 6, LK.shell ?? IC.white, { seam: LK.seam ?? IC.offWhite });
  yield;
  if (B.hero) { // vertical weld seams on every course
    const k = 56, courses = 6;
    for (let c = 0; c < courses; c++) for (let i = 0; i < k; i++) {
      const a = ((i + (c % 2) * 0.5) / k) * TAU, x = Math.cos(a) * (R + 0.03), z = Math.sin(a) * (R + 0.03);
      strut(B, [x, 0.5 + (shellH / courses) * c + 0.1, z], [x, 0.5 + (shellH / courses) * (c + 1) - 0.1, z], 0.05, IC.offWhite, G_PLAIN);
      if (i % 28 === 27) yield;
    }
  }
  yield;
  // wind girder (the stiffening ring) near the top and the roof edge platform with a handrail
  const yg = 0.5 + shellH * 0.78;
  B.frus(0, yg, 0, R + 0.08, R + 0.08, 0.35, n, IC.steel, G_METAL);
  if (B.hero) for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; B.frus(Math.cos(a) * (R + 0.1), yg + 0.38, Math.sin(a) * (R + 0.1), 0.055, 0.055, 0.06, 6, IC.steelDark, G_METAL); }
  const yt = 0.5 + shellH;
  B.frus(0, yt - 0.18, 0, R + 0.85, R + 0.85, 0.12, n, IC.galv, G_METAL);                   // roof edge walkway
  B.frus(0, yt - 0.1, 0, R + 0.86, R + 0.86, 0.1, n, IC.steelDark, G_METAL);
  hoop(B, 0, yt + 1.0, 0, R + 0.82, B.hero ? 64 : 16, 0.05, IC.steelDark, G_METAL);
  if (B.hero) { hoop(B, 0, yt + 0.5, 0, R + 0.82, 64, 0.04, IC.steelDark, G_METAL); for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU; strut(B, [Math.cos(a) * (R + 0.82), yt - 0.06, Math.sin(a) * (R + 0.82)], [Math.cos(a) * (R + 0.82), yt + 1.0, Math.sin(a) * (R + 0.82)], 0.05, IC.steelDark); } }
  yield;
  // roof: a shallow cone in rings, radial rafters (hero), vents, a manway, foam chambers
  const rings = B.hero ? 8 : 3;
  const hDome = (u) => roofH * Math.sqrt(Math.max(0, 1 - u * u)); // a dome: the height of the roof at u = r / R
  for (let i = 0; i < rings; i++) {
    const u0 = 1 - i / rings, u1 = Math.max(0, 1 - (i + 1) / rings);
    B.frus(0, yt + hDome(u0), 0, R * u0 + 0.02, R * u1 + (u1 > 0 ? 0.02 : 0), hDome(u1) - hDome(u0), n, IC.offWhite, G_PLAIN, 0, 0.03);
  }
  if (B.hero) for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; strut(B, [Math.cos(a) * R * 0.97, yt + hDome(0.97) + 0.05, Math.sin(a) * R * 0.97], [Math.cos(a) * R * 0.1, yt + hDome(0.1) + 0.05, Math.sin(a) * R * 0.1], 0.07, IC.steel); }
  yield;
  for (let i = 0; i < (B.hero ? 8 : 3); i++) { const a = (i / 8 + 0.06) * TAU, rr = R * 0.72; const yy = yt + hDome(rr / R); const vh = Math.min(0.7, roofH * 0.25), ch = Math.min(0.35, roofH * 0.12); B.frus(Math.cos(a) * rr, yy, Math.sin(a) * rr, 0.6, 0.6, vh, B.sides(12), IC.steel, G_METAL); B.frus(Math.cos(a) * rr, yy + vh, Math.sin(a) * rr, 0.75, 0.3, ch, B.sides(12), IC.steelDark, G_METAL); }
  if (B.hero) for (let i = 0; i < 6; i++) { const a = (i / 6 + 0.02) * TAU; B.blk(Math.cos(a) * (R - 0.9), yt - 0.4, Math.sin(a) * (R - 0.9), 1.4, 1.0, 1.2, a, IC.red, G_METAL); }
  // the apex: a vent platform and a vent cap; the top of the model is exactly H
  B.frus(0, yt + roofH, 0, 1.7, 1.7, 0.18, B.sides(14), IC.steel, G_METAL);
  B.frus(0, yt + roofH + 0.18, 0, 0.9, 0.5, H - (yt + roofH + 0.18), B.sides(14), IC.steelDark, G_METAL);
  yield;
  // stair and level ladder
  spiralStair(B, 0, 0, R, 0.7, yt - 0.1, { turns: 1.15, a0: 0.5 });
  if (B.hero) shaftLadder(B, 0, 0, R, 3.7, 0.5, yt, { pitch: 0.3, hoopPitch: 1.2 });
  yield;
  // base: nozzle pipes with flanges, a manhole cover, drain sump, earthing lugs
  for (let i = 0; i < (B.hero ? 6 : 2); i++) {
    const a = 2.4 + i * 0.37, x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, x1 = Math.cos(a) * (R + 2.3), z1 = Math.sin(a) * (R + 2.3);
    pipe(B, [x0, 0.9 + i * 0.12, z0], [x1, 0.9 + i * 0.12, z1], 0.32 - i * 0.02, B.sides(14), IC.steel, G_METAL);
    if (B.hero) { pipe(B, [x1, 0.9 + i * 0.12, z1], [Math.cos(a) * (R + 2.5), 0.9 + i * 0.12, Math.sin(a) * (R + 2.5)], 0.45 - i * 0.02, 12, IC.steelDark, G_METAL); strut(B, [x1, 0.9 + i * 0.12, z1], [x1, 0.1, z1], 0.14, IC.steelDark); }
  }
  if (B.hero) { B.frus(Math.cos(1.1) * R * 0.97, 0.5, Math.sin(1.1) * R * 0.97, 0.45, 0.45, 0.08, 14, IC.steelDark, G_METAL); for (let i = 0; i < 8; i++) { const a = 5.0 + i * 0.15; B.blk(Math.cos(a) * (R + 0.04), 0.55, Math.sin(a) * (R + 0.04), 0.2, 0.28, 0.22, a, IC.steelDark, G_METAL); } }
  yield;
}
export function* farTank(B, P) { const R = baseR(P); B.frus(0, 0, 0, R, R, P.h * 0.93, 10, IC.white, G_PLAIN); B.frus(0, P.h * 0.93, 0, R, 0.4, P.h * 0.07, 10, IC.offWhite, G_PLAIN); yield; }

// ---- silo: slip-formed concrete shaft, forming joints and strips, roof with a conveyor gallery and a head house, ladders -----------
export function* buildSilo(B, P) {
  const R = baseR(P) - 0.25, H = P.h, n = B.sides(72);
  const roofH = Math.max(2.5, R * 0.18), headH = Math.max(4.5, H * 0.09);
  B.frus(0, 0, 0, R + 0.22, R + 0.22, 1.1, n, IC.concreteDark, G_PLAIN, 0, 0.04);              // plinth
  const shellH = H - roofH * 0.9 - headH - 1.1 - 0.6 - 0.35 - 0.9; // the mast on the head house ends exactly at H
  const LK = P.look || {};
  platedShell(B, 0, 0, R, R, 1.1, shellH, n, 3.0, LK.shell ?? IC.concrete, { seam: IC.concreteDark, vary: 0.05 });
  B.frus(0, 1.1, 0, R + 0.04, R + 0.04, Math.min(5, shellH * 0.1), n, LK.base ?? IC.concreteDark, G_PLAIN); // the darker foot of the silo
  yield;
  if (B.hero) { // vertical formwork strips: every 6 degrees a thin strip per lift of 4.5 m, staggered
    const k = 60, lifts = Math.max(3, Math.round(shellH / 4.5));
    for (let c = 0; c < lifts; c++) for (let i = 0; i < k; i++) {
      const a = ((i + (c % 2) * 0.5) / k) * TAU, x = Math.cos(a) * (R + 0.04), z = Math.sin(a) * (R + 0.04);
      strut(B, [x, 1.1 + (shellH / lifts) * c + 0.15, z], [x, 1.1 + (shellH / lifts) * (c + 1) - 0.15, z], 0.06, IC.concreteLight, G_PLAIN);
      if (i % 20 === 19) yield;
    }
  }
  yield;
  const yt = 1.1 + shellH;
  B.frus(0, yt - 0.1, 0, R + 0.35, R + 0.35, 0.7, n, IC.concreteLight, G_PLAIN);                // roof ring beam
  const rings = B.hero ? 4 : 2;
  for (let i = 0; i < rings; i++) { const t0 = i / rings, t1 = (i + 1) / rings; B.frus(0, yt + 0.6 + roofH * t0, 0, R * (1 - t0 * 0.92) + 0.02, R * (1 - t1 * 0.92) + 0.02, roofH / rings, n, IC.concreteDark, G_PLAIN, 0, 0.03); }
  hoop(B, 0, yt + 1.5, 0, R + 0.3, B.hero ? 72 : 16, 0.05, IC.steelDark, G_METAL);
  if (B.hero) { hoop(B, 0, yt + 1.0, 0, R + 0.3, 72, 0.04, IC.steelDark, G_METAL); for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; strut(B, [Math.cos(a) * (R + 0.3), yt + 0.6, Math.sin(a) * (R + 0.3)], [Math.cos(a) * (R + 0.3), yt + 1.5, Math.sin(a) * (R + 0.3)], 0.05, IC.steelDark); } }
  yield;
  // the head house over the roof: a block with a lean-to roof, lit windows; a conveyor gallery runs across the roof on trestles
  const hy = yt + 0.6 + roofH * 0.9, hw = Math.min(R * 0.7, 9), hd = hw * 0.8;
  B.blk(0, hy, 0, hw, headH, hd, 0, IC.cladWhite, G_PLAIN, 0.03);
  B.blk(0, hy + headH, 0, hw + 0.5, 0.35, hd + 0.5, 0, IC.roofGrey, G_PLAIN);
  if (B.hero) for (let i = 0; i < 4; i++) { B.blk(-hw / 2 + 0.8 + i * ((hw - 1.6) / 3), hy + headH * 0.35, hd / 2 + 0.03, 0.9, headH * 0.4, 0.06, 0, IC.glass, i % 2 ? G_LIT : G_GLASS); B.blk(-hw / 2 + 0.8 + i * ((hw - 1.6) / 3), hy + headH * 0.35, -hd / 2 - 0.03, 0.9, headH * 0.4, 0.06, 0, IC.glass, G_GLASS); }
  const gy = hy + headH * 0.55, gl = Math.max(4, Math.min(R * 0.95, R + 2.4 - hw / 2));
  B.blk(hw / 2 + gl / 2 - 0.4, gy, 0, gl, 2.4, 2.2, 0, IC.cladGrey, G_PLAIN, 0.03);
  B.blk(hw / 2 + gl / 2 - 0.4, gy + 2.4, 0, gl + 0.3, 0.2, 2.6, 0, IC.roofGrey, G_PLAIN);
  if (B.hero) for (let i = 0; i < 6; i++) { const x = hw / 2 + (gl / 7) * (i + 1); strut(B, [x, gy, 0.8], [x - 0.5, hy - 0.3, 0], 0.1, IC.steel); strut(B, [x, gy, -0.8], [x - 0.5, hy - 0.3, 0], 0.1, IC.steel); B.blk(x, gy + 1.1, 1.13, 0.9, 0.7, 0.05, 0, IC.glass, i % 3 ? G_GLASS : G_LIT); B.blk(x, gy + 1.1, -1.13, 0.9, 0.7, 0.05, 0, IC.glass, G_GLASS); }
  yield;
  // ladders up the shaft with cages, a service door at the foot, aircraft light on the head house
  shaftLadder(B, 0, 0, R, 1.2, 1.1, yt + 0.7, { pitch: 0.3, hoopPitch: 0.9 });
  if (B.hero) shaftLadder(B, 0, 0, R, 4.3, 1.1, yt + 0.7, { pitch: 0.34, hoopPitch: 1.1 });
  B.blk(Math.cos(0.4) * (R + 0.1), 1.1, Math.sin(0.4) * (R + 0.1), 0.2, 2.4, 1.6, 0.4, IC.steelDark, G_METAL);
  for (let i = 0; i < (B.hero ? 5 : 2); i++) B.blk(Math.cos(2.5 + i * 0.5) * (R + 0.1), 1.2, Math.sin(2.5 + i * 0.5) * (R + 0.1), 0.2, 1.5, 1.4, 2.5 + i * 0.5, IC.steel, G_METAL);
  B.blk(0, hy + headH + 0.35, 0, 0.28, 0.56, 0.28, 0, IC.steelDark, G_METAL);
  B.blk(0, H - 0.34, 0, 0.28, 0.34, 0.28, 0, IC.red, G_LIT);
  yield;
}
export function* farSilo(B, P) { const R = baseR(P); B.frus(0, 0, 0, R, R, P.h * 0.88, 10, IC.concrete, G_PLAIN); B.frus(0, P.h * 0.88, 0, R, R * 0.2, P.h * 0.12, 10, IC.concreteDark, G_PLAIN); yield; }

// ---- chimney stack: a tapered shaft in segments, red and white bands at the top, platforms, ladder with cage, lights, flue duct -----
// stackAt: one stack standing at (cx, cz) with base radius R0 and total height H (also used inside the big power-station models)
export function* stackAt(B, cx, cz, R0, H, { yBase = 2.5, banded = true } = {}) {
  const n = B.sides(32);
  const Rt = Math.max(1.5, R0 * 0.55), segH = B.hero ? 4.0 : 8.0, segs = Math.max(8, Math.round(H / segH));
  B.frus(cx, 0, cz, R0 + 1.2, R0 + 1.2, yBase, B.sides(24), IC.concreteDark, G_PLAIN);
  const shaftH = H - yBase - 1.8;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, ra = R0 + (Rt - R0) * t0, rb = R0 + (Rt - R0) * t1;
    const top = banded && i / segs > 0.66; // red and white bands over the top third
    const band = Math.floor((i - Math.floor(segs * 0.66)) / 1.0);
    const col = top ? (band % 2 === 0 ? IC.red : IC.white) : IC.concrete;
    B.frus(cx, yBase + shaftH * t0, cz, ra, rb, shaftH / segs, n, col, G_PLAIN, 0, 0.04);
    if (B.hero && i > 0) B.frus(cx, yBase + shaftH * t0 - 0.05, cz, ra + 0.04, ra + 0.04, 0.12, n, IC.concreteDark, G_PLAIN);
    if (B.hero && !top) for (let k = 0; k < 24; k++) { const a = (k / 24 + (i % 2) * 0.02) * TAU; const rr = ra + (rb - ra) * 0.5 + 0.03; strut(B, [cx + Math.cos(a) * rr, yBase + shaftH * t0 + 0.2, cz + Math.sin(a) * rr], [cx + Math.cos(a) * rr, yBase + shaftH * t1 - 0.2, cz + Math.sin(a) * rr], 0.07, IC.concreteLight, G_PLAIN); }
    if (i % 4 === 3) yield;
  }
  yield;
  // the crown: a steel rim, a lightning rod; the top of the model is exactly H
  const yTop = yBase + shaftH;
  B.frus(cx, yTop, cz, Rt + 0.35, Rt + 0.35, 0.9, n, IC.steelDark, G_METAL);
  B.frus(cx, yTop + 0.9, cz, 0.1, 0.1, H - yTop - 0.9, 6, IC.steel, G_METAL);
  // working platforms (rings with railings) at a third, a half and four fifths of the shaft
  for (const t of [0.3, 0.55, 0.8]) {
    const y = yBase + shaftH * t, r = R0 + (Rt - R0) * t;
    B.frus(cx, y, cz, r + 1.1, r + 1.1, 0.14, n, IC.galv, G_METAL);
    hoop(B, cx, y + 1.1, cz, r + 1.05, B.hero ? 32 : 12, 0.05, IC.steelDark, G_METAL);
    if (B.hero) { hoop(B, cx, y + 0.55, cz, r + 1.05, 32, 0.035, IC.steelDark, G_METAL); for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; strut(B, [cx + Math.cos(a) * (r + 1.05), y + 0.14, cz + Math.sin(a) * (r + 1.05)], [cx + Math.cos(a) * (r + 1.05), y + 1.1, cz + Math.sin(a) * (r + 1.05)], 0.05, IC.steelDark); } }
    if (B.hero) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; strut(B, [cx + Math.cos(a) * (r + 0.05), y - 0.6, cz + Math.sin(a) * (r + 0.05)], [cx + Math.cos(a) * (r + 1.0), y, cz + Math.sin(a) * (r + 1.0)], 0.07, IC.steel); }
    warnLights(B, cx, y + 0.2, cz, r + 1.0, 3);
  }
  yield;
  // the ladder with cage up the whole shaft, in runs that follow the taper
  const runs = Math.max(4, Math.round(shaftH / 10));
  for (let k = 0; k < runs; k++) {
    const ya = yBase + (shaftH * k) / runs, yb = yBase + (shaftH * (k + 1)) / runs, tm = ((ya + yb) / 2 - yBase) / shaftH;
    shaftLadder(B, cx, cz, R0 + (Rt - R0) * tm, 0.8, ya, yb, { pitch: 0.3, hoopPitch: 0.9, rungs: B.hero, cage: B.hero });
    if (k % 2) yield;
  }
  // the breeching: a flue duct into the base and a service door
  B.blk(cx + R0 * 0.65, 0, cz, R0 * 1.6, 3.2, 3.4, 0, IC.steel, G_METAL, 0.03);
  B.blk(cx + R0 * 0.9, 3.2, cz, R0 * 1.1, 0.4, 3.8, 0, IC.steelDark, G_METAL);
  if (B.hero) for (let i = 0; i < 5; i++) B.blk(cx + R0 * 0.2 + i * R0 * 0.27, 3.6, cz, 0.14, 0.7, 3.6, 0, IC.steelDark, G_METAL);
  B.blk(cx - Math.cos(0.3) * (R0 + 0.15), yBase, cz - Math.sin(0.3) * (R0 + 0.15), 0.2, 2.1, 1.1, 0.3, IC.steelDark, G_METAL);
  yield;
}
export function* buildStack(B, P) { yield* stackAt(B, 0, 0, Math.max(2.0, Math.min(P.len, P.wid) / 2 - 1.3), P.h); }
export function* farStack(B, P) { const R = Math.max(2.4, Math.min(P.len, P.wid) / 2); B.frus(0, 0, 0, R, R * 0.55, P.h, 8, IC.concrete, G_PLAIN); yield; }

// ---- water tower: shaft, a gallery, a wider tank, a cone roof; round (a drum) or on the true polygon (e.g. an octagon) -------------
export function* buildWatertower(B, P) {
  const H = P.h, Rb = baseR(P) - 0.2, n = B.sides(48);
  const shaftTop = H * 0.56, tankH = H * 0.28, roofH = H - shaftTop - tankH - 0.6;
  const Rs = Rb - 0.1;
  const poly = !P.round && P.poly && P.poly.length >= 5 ? P.poly : null;
  if (poly) {
    prism(B, poly, 0, 1.2, IC.concreteDark, G_PLAIN);
    const ins = insetPoly(poly, 0.2);
    prism(B, ins, 1.2, shaftTop, IC.brick, 1, 0.05);
    for (const e of edgeFrames(ins)) { yield; // slit windows up the shaft and a plinth band
      const nWin = Math.max(1, Math.round(e.len / 2.4));
      for (let k = 0; k < nWin; k++) { const a = (e.len / nWin) * (k + 0.5) - 0.3; for (let f = 0; f < Math.round(shaftTop / 6); f++) B.fbox(e.F, a, a + 0.6, 3 + f * 6, 5.4 + f * 6, -0.08, 0.04, IC.glass, (k + f) % 4 ? G_GLASS : G_LIT); }
      if (B.hero) { for (let y = 2; y < shaftTop; y += 0.45) B.fbox(e.F, 0.1, e.len - 0.1, y, y + 0.05, 0, 0.05, IC.brickDark, 1); for (let a = 0.8; a < e.len - 0.8; a += 1.1) B.fbox(e.F, a, a + 0.18, 1.2, shaftTop, 0, 0.12, IC.brickDark, 1, 0.04); }
    }
  } else {
    B.frus(0, 0, 0, Rs + 0.6, Rs + 0.6, 1.2, n, IC.concreteDark, G_PLAIN);
    platedShell(B, 0, 0, Rs, Rs * 0.93, 1.2, shaftTop - 1.2, n, B.hero ? 0.9 : 3.2, IC.brick, { seam: IC.brickDark, g: 1 });
    for (let f = 0; f < Math.round(shaftTop / 5); f++) for (let k = 0; k < (B.hero ? 6 : 3); k++) { const a = (k / 6) * TAU + f * 0.5; const rr = Rs * (1 - 0.07 * ((3 + f * 5) / shaftTop)) + 0.04; B.blk(Math.cos(a) * rr, 3 + f * 5, Math.sin(a) * rr, 0.14, 2.4, 0.7, a, IC.glass, (k + f) % 4 ? G_GLASS : G_LIT); }
  }
  yield;
  // transition cone, the tank drum with a plated band, a gallery round the tank with a handrail
  const Rt = Rb + 0.9;
  B.frus(0, shaftTop, 0, Rs, Rt * 0.98, tankH * 0.22, n, IC.concrete, G_PLAIN);
  platedShell(B, 0, 0, Rt, Rt, shaftTop + tankH * 0.22, tankH * 0.78, n, B.hero ? tankH * 0.07 : tankH * 0.2, IC.cladWhite, { seam: IC.offWhite });
  if (B.hero) for (let c = 0; c < 4; c++) for (let i = 0; i < 48; i++) { const a = ((i + (c % 2) * 0.5) / 48) * TAU; strut(B, [Math.cos(a) * (Rt + 0.04), shaftTop + tankH * 0.22 + 0.2 + c * tankH * 0.19, Math.sin(a) * (Rt + 0.04)], [Math.cos(a) * (Rt + 0.04), shaftTop + tankH * 0.22 + (c + 1) * tankH * 0.19, Math.sin(a) * (Rt + 0.04)], 0.06, IC.offWhite); }
  B.frus(0, shaftTop + tankH * 0.22 - 0.1, 0, Rt + 0.9, Rt + 0.9, 0.16, n, IC.galv, G_METAL);
  hoop(B, 0, shaftTop + tankH * 0.22 + 1.0, 0, Rt + 0.88, B.hero ? 48 : 16, 0.05, IC.steelDark, G_METAL);
  if (B.hero) { hoop(B, 0, shaftTop + tankH * 0.22 + 0.5, 0, Rt + 0.88, 48, 0.035, IC.steelDark, G_METAL); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; strut(B, [Math.cos(a) * (Rt + 0.88), shaftTop + tankH * 0.22 + 0.04, Math.sin(a) * (Rt + 0.88)], [Math.cos(a) * (Rt + 0.88), shaftTop + tankH * 0.22 + 1.0, Math.sin(a) * (Rt + 0.88)], 0.05, IC.steelDark); } }
  yield;
  const yr = shaftTop + tankH;
  B.frus(0, yr, 0, Rt + 0.3, Rt + 0.3, 0.6, n, IC.concreteLight, G_PLAIN);
  B.frus(0, yr + 0.6, 0, Rt + 0.2, 0.9, roofH, n, IC.copperDark ?? 0x5f8a78, G_METAL, 0, 0.04);
  B.frus(0, yr + 0.6 + roofH, 0, 0.9, 0.9, 0.5, 8, IC.steelDark, G_METAL);
  B.frus(0, yr + 1.1 + roofH, 0, 0.1, 0.1, H - (yr + 1.1 + roofH), 6, IC.steel, G_METAL);
  if (B.hero) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; strut(B, [Math.cos(a) * (Rt + 0.1), yr + 0.65, Math.sin(a) * (Rt + 0.1)], [Math.cos(a) * 1.0, yr + 0.6 + roofH - 0.1, Math.sin(a) * 1.0], 0.06, IC.copperDark ?? 0x5f8a78); }
  warnLights(B, 0, yr + 0.9, 0, Rt - 0.4, 2);
  yield;
  shaftLadder(B, 0, 0, Rt, 2.0, shaftTop + tankH * 0.22, yr + 0.6, { pitch: 0.3, hoopPitch: 1.0 });
  B.blk(Math.cos(0.3) * (Rs + 0.1), 1.2, Math.sin(0.3) * (Rs + 0.1), 0.25, 2.5, 1.5, 0.3, IC.steelDark, G_METAL);
  yield;
}
export function* farWatertower(B, P) { const R = baseR(P); B.frus(0, 0, 0, R * 0.55, R * 0.55, P.h * 0.56, 8, IC.brick, G_PLAIN); B.frus(0, P.h * 0.56, 0, R, R, P.h * 0.3, 8, IC.cladWhite, G_PLAIN); B.frus(0, P.h * 0.86, 0, R, 0.3, P.h * 0.14, 8, IC.steel, G_METAL); yield; }

export { farBlock, hash2, G_GLASS, HC, windowBand };
