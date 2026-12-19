import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, frame, at } from './herokit.js';
import { hash2 } from '../rng.js';

// Hero-landmarks provincie: helpers for the industrial families (docs/LANDMARKS-HERO-PROVINCIE.md). Everything is a closed solid on a
// HeroBuilder (herokit.js), in the model's local frame: x along the long axis of the footprint, z across, y up, origin on the ground
// at the footprint centre. Pure: no three.js, deterministic (hash2 of the position, never Math.random).

// Colours of the industrial parts (the world colour pass softens them towards the design system)
export const IC = {
  concrete: 0xb7b3a7, concreteDark: 0x9a968a, concreteLight: 0xcfcbc0, white: 0xe6e4dc, offWhite: 0xd9d8d0, red: 0xb5362c, redDark: 0x8e2a22,
  steel: 0x8b9196, steelDark: 0x5d6368, steelLight: 0xa9afb3, galv: 0xa7adb0, black: 0x24262a, grey: 0x7c8286,
  cladGrey: 0x9aa3a8, cladBlue: 0x6f8aa0, cladGreen: 0x7b8b7a, cladSand: 0xc2b894, cladWhite: 0xdad9d1, roofGrey: 0x868b8e,
  brick: 0x9c4a36, brickDark: 0x7e3b2b, yellow: 0xd8b13c, orange: 0xc9692a, glass: 0x2d3b44, tar: 0x3a3c3e, tile: 0x8f3f2c, green: 0x4f7a52,
  water: 0x4f6f86, zinc: 0xb4b9bc,
};

// a closed polygon in the (x, z) plane of the model (CCW with z as the second axis), as the data gives it
export function ccw(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a < 0 ? poly.slice().reverse() : poly;
}
export const polyArea = (poly) => { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
export function insetPoly(poly, d) { // a cheap inset: every vertex moves along the bisector (convex corners are fine, the shapes here are simple)
  const n = poly.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = poly[(i + n - 1) % n], c = poly[i], q = poly[(i + 1) % n];
    const e1 = [c[0] - p[0], c[1] - p[1]], e2 = [q[0] - c[0], q[1] - c[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2]; // left normal = inward for a CCW ring
    let bx = n1[0] + n2[0], bz = n1[1] + n2[1];
    const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
    const cosHalf = Math.max(0.3, bx * n1[0] + bz * n1[1]);
    out.push([c[0] + (bx * d) / cosHalf, c[1] + (bz * d) / cosHalf]);
  }
  return out;
}

// the wall frames of a polygon: one per edge, n pointing outward, u along the wall; [{ F, a, b, len }]
export function edgeFrames(poly) {
  const P = ccw(poly), out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.3) continue;
    // u runs against the edge so that n = u x v points to the right of the edge direction (outward for a CCW ring)
    const u = [(a[0] - b[0]) / len, 0, (a[1] - b[1]) / len];
    out.push({ F: { o: [b[0], 0, b[1]], u, v: [0, 1, 0], n: [-u[2], 0, u[0]], len }, a, b, len });
  }
  return out;
}

// a prism on a polygon from y0 to y1
export function prism(B, poly, y0, y1, color, g = G_PLAIN, vary = 0) {
  const F = frame([0, y1, 0], [1, 0, 0], [0, 0, 1]); // n = u x v points down: depth 0..(y1 - y0) goes down from y1
  B.ext(poly, F, 0, y1 - y0, color, g, vary);
}

// a round prism (pipe, drum) between two points, radius r, n sides; closed
export function pipe(B, p0, p1, r, n, color, g = G_METAL, vary = 0) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const L = Math.hypot(...d);
  if (L < 1e-4) return;
  const dn = [d[0] / L, d[1] / L, d[2] / L];
  const helper = Math.abs(dn[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [helper[1] * dn[2] - helper[2] * dn[1], helper[2] * dn[0] - helper[0] * dn[2], helper[0] * dn[1] - helper[1] * dn[0]];
  const ul = Math.hypot(...u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
  const v = [dn[1] * u[2] - dn[2] * u[1], dn[2] * u[0] - dn[0] * u[2], dn[0] * u[1] - dn[1] * u[0]];
  const poly = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; poly.push([Math.cos(a) * r, Math.sin(a) * r]); }
  B.ext(poly, { o: p0, u, v, n: dn }, 0, L, color, g, vary);
}

// a thin box between two points (a strut, a rail, a rung), square section s
export function strut(B, p0, p1, s, color, g = G_METAL) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const L = Math.hypot(...d);
  if (L < 1e-4) return;
  const dn = [d[0] / L, d[1] / L, d[2] / L];
  const helper = Math.abs(dn[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [helper[1] * dn[2] - helper[2] * dn[1], helper[2] * dn[0] - helper[0] * dn[2], helper[0] * dn[1] - helper[1] * dn[0]];
  const ul = Math.hypot(...u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
  const v = [dn[1] * u[2] - dn[2] * u[1], dn[2] * u[0] - dn[0] * u[2], dn[0] * u[1] - dn[1] * u[0]];
  const o = [p0[0] - u[0] * s / 2 - v[0] * s / 2, p0[1] - u[1] * s / 2 - v[1] * s / 2, p0[2] - u[2] * s / 2 - v[2] * s / 2];
  B.ext([[0, 0], [s, 0], [s, s], [0, s]], { o, u, v, n: dn }, 0, L, color, g);
}

// a ring (hoop) around a vertical axis: n boxes of section s at radius r, height y (a handrail, a cage hoop); hero only draws the full ring
export function hoop(B, cx, y, cz, r, n, s, color, g = G_METAL, arc = [0, Math.PI * 2]) {
  const steps = Math.max(6, n);
  for (let i = 0; i < steps; i++) {
    const a0 = arc[0] + ((arc[1] - arc[0]) * i) / steps, a1 = arc[0] + ((arc[1] - arc[0]) * (i + 1)) / steps;
    strut(B, [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r], s, color, g);
  }
}

// a vertical ladder with a cage up a round shaft: rungs every `pitch`, two rails, cage hoops every `hoopPitch` (hero); angle = where on the shaft
export function shaftLadder(B, cx, cz, R, angle, y0, y1, { pitch = 0.3, hoopPitch = 0.9, width = 0.5, color = IC.steelDark, cage = true, rungs = true } = {}) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const tx = -s, tz = c; // tangent
  const rr = R + 0.12;
  for (const side of [-1, 1]) strut(B, [cx + c * rr + tx * side * width / 2, y0, cz + s * rr + tz * side * width / 2], [cx + c * rr + tx * side * width / 2, y1, cz + s * rr + tz * side * width / 2], 0.05, color);
  if (rungs && B.hero) for (let y = y0 + pitch; y < y1; y += pitch) strut(B, [cx + c * rr - tx * width / 2, y, cz + s * rr - tz * width / 2], [cx + c * rr + tx * width / 2, y, cz + s * rr + tz * width / 2], 0.03, color);
  if (cage && B.hero) {
    const rc = rr + 0.4;
    for (let y = y0 + 2.2; y < y1; y += hoopPitch) {
      const a0 = angle - 0.5, a1 = angle + 0.5;
      // the hoop is an arc round the ladder; three straight struts each
      for (let k = 0; k < 3; k++) {
        const t0 = a0 + ((a1 - a0) * k) / 3, t1 = a0 + ((a1 - a0) * (k + 1)) / 3;
        strut(B, [cx + Math.cos(t0) * (R + 0.52), y, cz + Math.sin(t0) * (R + 0.52)], [cx + Math.cos(t1) * (R + 0.52), y, cz + Math.sin(t1) * (R + 0.52)], 0.04, color);
      }
      void rc;
    }
  }
}

// a ladder up a flat wall frame F at u = a, from y0 to y1 (a wall ladder with a cage hoop every metre, hero)
export function wallLadder(B, F, a, y0, y1, { pitch = 0.3, color = IC.steelDark, cage = true, off = 0.18, width = 0.5 } = {}) {
  B.fbox(F, a - width / 2 - 0.03, a - width / 2 + 0.03, y0, y1, off, off + 0.06, color, G_METAL);
  B.fbox(F, a + width / 2 - 0.03, a + width / 2 + 0.03, y0, y1, off, off + 0.06, color, G_METAL);
  if (B.hero) {
    for (let y = y0 + pitch; y < y1; y += pitch) B.fbox(F, a - width / 2, a + width / 2, y, y + 0.03, off + 0.015, off + 0.045, color, G_METAL);
    if (cage) for (let y = y0 + 2.4; y < y1; y += 1.0) {
      B.fbox(F, a - width / 2 - 0.1, a - width / 2 - 0.05, y, y + 0.04, off, off + 0.55, color, G_METAL);
      B.fbox(F, a + width / 2 + 0.05, a + width / 2 + 0.1, y, y + 0.04, off, off + 0.55, color, G_METAL);
      B.fbox(F, a - width / 2 - 0.1, a + width / 2 + 0.1, y, y + 0.04, off + 0.5, off + 0.55, color, G_METAL);
    }
  }
}

// a handrail on a polygon's edge or a straight run (posts + two rails), along u from a0 to a1 at height y on frame F, offset d
export function railing(B, F, a0, a1, y, d, { h = 1.1, post = 1.5, color = IC.steelDark } = {}) {
  B.fbox(F, a0, a1, y + h - 0.05, y + h, d, d + 0.05, color, G_METAL);
  if (B.hero) B.fbox(F, a0, a1, y + h * 0.5, y + h * 0.5 + 0.04, d, d + 0.04, color, G_METAL);
  const n = Math.max(1, Math.round((a1 - a0) / post));
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; B.fbox(F, a - 0.03, a + 0.03, y, y + h, d, d + 0.06, color, G_METAL); }
}

// a rooftop air-handling unit: a box with a fan (a round grille on top, hero) at (x, y, z) in the model frame, yaw about y
export function hvacUnit(B, x, y, z, w, h, d, yaw, color = IC.cladGrey) {
  B.blk(x, y, z, w, h, d, yaw, color, G_PLAIN, 0.04);
  if (B.hero) {
    const n = B.sides(14);
    B.frus(x, y + h, z, Math.min(w, d) * 0.34, Math.min(w, d) * 0.34, 0.12, n, IC.black, G_METAL);
    for (let k = 0; k < 3; k++) strut(B, [x - Math.cos(yaw) * w * 0.3, y + h + 0.13 + k * 0.02, z - Math.sin(yaw) * w * 0.3], [x + Math.cos(yaw) * w * 0.3, y + h + 0.13 + k * 0.02, z + Math.sin(yaw) * w * 0.3], 0.03, IC.steelLight);
  }
}

// a cylinder with weld seam rings every `step` m (hero): the plated shell of a tank or a tower; segments are separate closed solids
export function platedShell(B, cx, cz, r0, r1, y0, h, n, step, color, { seam = IC.steelDark, g = G_PLAIN, vary = 0.04 } = {}) {
  const k = Math.max(1, Math.round(h / step));
  for (let i = 0; i < k; i++) {
    const t0 = i / k, t1 = (i + 1) / k;
    const ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1;
    B.frus(cx, y0 + h * t0, cz, ra, rb, h / k, n, color, g, 0, vary);
    if (B.hero && i > 0) B.frus(cx, y0 + h * t0 - 0.06, cz, ra + 0.05, ra + 0.05, 0.14, n, seam, g);
  }
}

// aircraft warning lights: small lit boxes in the lit group (they burn at night); red
export function warnLights(B, cx, y, cz, r, count = 3) {
  for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2; B.blk(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, 0.28, 0.34, 0.28, a, IC.red, G_LIT); }
}

// a window band on a wall frame: n narrow windows (lit by hash) between a0 and a1 at height y (offices, control rooms)
export function windowBand(B, F, a0, a1, y, h, w, pitch, depth = 0.1) {
  for (let a = a0; a + w <= a1; a += pitch) {
    const lit = hash2(a * 0.77 + y, F.o[0] * 0.31 + F.o[2] * 0.53) < 0.3;
    B.fbox(F, a, a + w, y, y + h, -depth, 0.02, IC.glass, lit ? G_LIT : G_GLASS);
    if (B.hero) { B.fbox(F, a - 0.06, a + w + 0.06, y - 0.08, y, 0, 0.1, IC.steelLight, G_PLAIN); }
  }
}

// vertical sheet ribs across a wall (trapezoidal cladding): a rib every `step` m, proud by `d`
export function sheetRibs(B, F, a0, a1, y0, y1, step, color, d = 0.07, w = 0.12, skip = null) {
  for (let a = a0 + step / 2; a + w < a1; a += step) if (!skip || !skip(a - 0.03, a + w + 0.03)) B.fbox(F, a, a + w, y0, y1, 0, d, color, G_PLAIN, 0.03);
}

export { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, at };
