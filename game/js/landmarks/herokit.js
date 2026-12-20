import { GeoBuilder } from '../pixelart3d.js';
import { hash2 } from '../rng.js';

// Hero-landmarks (docs/LANDMARKS-HERO.md, ADR 0077): the shared building library. One class, HeroBuilder, builds a landmark as a
// stack of CLOSED SOLIDS (every primitive is a watertight mesh: the manifold check of scripts/landmarks_hero_test.mjs keys on
// that) in the six shared landmark materials (landmarkmaterials.js: plain, brick, glass, metal, tile, lit glass), vertex colours
// and planar metre UVs (the brick and tile textures keep their scale). No shader, no dynamic light: night lighting is the lit
// window groups and the glass emissive that setLandmarkNight already drives.
//
// Local frame of a model: metres, x along the long axis of the footprint, z across, y up, origin on the ground at the footprint
// centre. herolayer.js turns it onto the real footprint (centre and angle from the map data).
//
// Detail: B.lod 0 = hero (windows with reveals and sills, string courses, pilasters, balustrades, roof tile ribs, crockets,
// 14 to 24 sides on round parts), B.lod 1 = mass (windows as one recessed pane, no ribs, no small ornament, 8 to 12 sides).
// Parts are built in steps (generators in the modules yield between facades and roofs) so herobuild.js can spread a build over
// frames within a time slice.

export const G_PLAIN = 0, G_BRICK = 1, G_GLASS = 2, G_METAL = 3, G_TILE = 4, G_LIT = 5;
export const GROUP_COUNT = 6;

// Palette (hex; the world colour pass of pixelart3d.js softens them towards the design system)
export const HC = {
  brick: 0xa3503a, brickDark: 0x86402f, brickRed: 0x9c4531, brickYellow: 0xc4a066, stone: 0xd9ccae, sandstone: 0xcdb58a, whiteStone: 0xe6e0d4,
  slate: 0x4d5561, slateDark: 0x3d434b, lead: 0x7a8186, copper: 0x7fae98, copperDark: 0x5f8a78, gold: 0xf0c24e,
  glass: 0x2d3b44, glassLight: 0x5d7480, frame: 0xe6dfcf, dark: 0x2b2926, door: 0x3a2a20, white: 0xe9e5dc, steel: 0x8b9196,
  charcoal: 0x3c4044, tile: 0x8f3f2c, tileDark: 0x74301f, wood: 0x6b4a32, green: 0x3a7a4a, black: 0x1d1c1a,
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Ear clipping of a simple polygon [[x, y], ...] (any winding); returns triangles as index triples into the CCW-ordered list it
// also returns. Small polygons only (up to a few dozen points), no holes.
export function triangulate2(poly) {
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const idx = poly.map((_, i) => i);
  if (area < 0) idx.reverse();
  const out = [];
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = idx.length * idx.length + 10;
  while (idx.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
      const a = poly[i0], b = poly[i1], c = poly[i2];
      if (cr(a, b, c) <= 1e-12) continue;
      let inside = false;
      for (const j of idx) {
        if (j === i0 || j === i1 || j === i2) continue;
        const p = poly[j];
        if (cr(a, b, p) >= -1e-12 && cr(b, c, p) >= -1e-12 && cr(c, a, p) >= -1e-12) { inside = true; break; }
      }
      if (inside) continue;
      out.push([i0, i1, i2]);
      idx.splice(k, 1);
      clipped = true;
      break;
    }
    if (!clipped) break; // degenerate: leave the rest
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return { tris: out, ccw: area >= 0 };
}

// A frame in 3D: o origin, u and v in-plane axes, n = u x v the front normal.
export function frame(o, u, v) { return { o, u, v, n: cross(u, v) }; }
// A vertical wall frame on the ground plan from (x0, z0) to (x1, z1); u runs along the wall, v is up, n points to the side
// `outward` ([x, z] a point on the outside, or the building centre when `inward` is true) so n always faces out.
export function wallFrame(x0, z0, x1, z1, centre = [0, 0]) {
  let L = Math.hypot(x1 - x0, z1 - z0);
  let u = [(x1 - x0) / L, 0, (z1 - z0) / L];
  let o = [x0, 0, z0];
  let n = cross(u, [0, 1, 0]);
  const mx = (x0 + x1) / 2 - centre[0], mz = (z0 + z1) / 2 - centre[1];
  if (n[0] * mx + n[2] * mz < 0) { o = [x1, 0, z1]; u = [-u[0], 0, -u[2]]; n = cross(u, [0, 1, 0]); }
  return { o, u, v: [0, 1, 0], n, len: L };
}
export const at = (F, a, b, d = 0) => [F.o[0] + F.u[0] * a + F.v[0] * b + F.n[0] * d, F.o[1] + F.u[1] * a + F.v[1] * b + F.n[1] * d, F.o[2] + F.u[2] * a + F.v[2] * b + F.n[2] * d];

// Window profiles in (u, v) from (0, 0) at the lower left: round (semicircle head), pointed (gothic), flat
export function windowProfile(w, h, kind = 'flat', seg = 8) {
  if (kind === 'flat') return [[0, 0], [w, 0], [w, h], [0, h]];
  const rise = kind === 'pointed' ? w * 0.9 : w / 2;
  const spring = Math.max(0.05, h - rise);
  const p = [[0, 0], [w, 0], [w, spring]];
  if (kind === 'round') {
    for (let i = 1; i < seg; i++) { const a = (i / seg) * Math.PI; p.push([w / 2 + Math.cos(a) * w / 2, spring + Math.sin(a) * w / 2]); }
    p.push([0, spring]);
  } else { // pointed (lancet): two arcs meeting at the apex
    const half = Math.max(2, Math.round(seg / 2));
    for (let i = 1; i <= half; i++) { const t = i / (half + 1); p.push([w - (w / 2) * Math.sin(t * Math.PI / 2), spring + rise * (1 - Math.cos(t * Math.PI / 2))]); }
    p.push([w / 2, h]);
    for (let i = half; i >= 1; i--) { const t = i / (half + 1); p.push([(w / 2) * Math.sin(t * Math.PI / 2), spring + rise * (1 - Math.cos(t * Math.PI / 2))]); }
    p.push([0, spring]);
  }
  return p;
}

export class HeroBuilder extends GeoBuilder {
  constructor(lod = 0) {
    super(GROUP_COUNT);
    this.lod = lod;
    this.solids = []; // [{ g, from, to }]: the triangle range of each closed solid inside its group
    this.lit = true;
    this.xf = null; // { cx, cz, c, s }: see _solid
  }
  get hero() { return this.lod === 0; }
  // sides of a round part: full at the hero level, about half at the mass level
  sides(n) { return this.lod === 0 ? n : Math.max(6, Math.ceil(n / 2.2)); }

  // the one place a closed solid enters: tris is a list of [a, b, c] vertex triples; the winding is fixed so the volume is positive
  _solid(tris, color, g) {
    if (this.xf) { // a part placed on the model's plan: turned by yaw about y, then moved (stations on an L-shaped outline)
      const { cx, cz, c, s } = this.xf;
      tris = tris.map((t) => t.map((v) => [cx + v[0] * c - v[2] * s, v[1], cz + v[0] * s + v[2] * c]));
    }
    let vol = 0;
    for (const [a, b, c] of tris) vol += dot(a, cross(b, c));
    const flip = vol < 0;
    const G = this.groups[g], from = G.p.length / 9;
    const rgb = color;
    for (const [a, b, c] of tris) { if (flip) this._push(g, a, c, b, rgb, null); else this._push(g, a, b, c, rgb, null); }
    this.solids.push({ g, from, to: G.p.length / 9 });
  }
  _rgb(hex, key, amt) {
    const rgb = this._lin(hex);
    if (!amt) return rgb;
    const f = 1 + (hash2(key * 12.9898, key * 4.1414 + 7) - 0.5) * amt;
    return [rgb[0] * f, rgb[1] * f, rgb[2] * f];
  }
  _lin(hex) {
    let c = HeroBuilder._cache.get(hex);
    if (!c) { const t = new GeoBuilder(1); t.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], hex, 0); c = [t.groups[0].c[0], t.groups[0].c[1], t.groups[0].c[2]]; HeroBuilder._cache.set(hex, c); }
    return c;
  }

  // An extruded profile: poly [[u, v], ...] in frame F, from depth d0 to d1 along n. Closed.
  ext(poly, F, d0, d1, color, g = G_PLAIN, vary = 0) {
    if (d1 - d0 < 1e-4 || poly.length < 3) return this;
    let area2 = 0;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area2 += a[0] * b[1] - b[0] * a[1]; }
    if (area2 < 0) poly = poly.slice().reverse(); // counter-clockwise, so caps and sides wind the same way
    const { tris, ccw } = triangulate2(poly);
    const P = (p, d) => at(F, p[0], p[1], d);
    const T = [];
    for (const [i, j, k] of tris) {
      T.push([P(poly[i], d1), P(poly[j], d1), P(poly[k], d1)]);
      T.push([P(poly[i], d0), P(poly[k], d0), P(poly[j], d0)]);
    }
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue;
      T.push([P(a, d0), P(b, d0), P(b, d1)], [P(a, d0), P(b, d1), P(a, d1)]);
    }
    void ccw;
    this._solid(T, typeof color === 'number' ? this._rgb(color, F.o[0] * 3.1 + F.o[2] * 1.7 + d0 * 5 + poly[0][0] * 2.3 + poly[0][1], vary) : color, g);
    return this;
  }
  // rectangle in a frame: u in [a0, a1], v in [b0, b1], depth d0..d1
  fbox(F, a0, a1, b0, b1, d0, d1, color, g = G_PLAIN, vary = 0) {
    if (a1 - a0 < 1e-4 || b1 - b0 < 1e-4) return this;
    return this.ext([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], F, d0, d1, color, g, vary);
  }
  // an oriented box on the ground plan (yaw around y): centre, size, base height
  blk(cx, y0, cz, sx, sy, sz, yaw, color, g = G_PLAIN, vary = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // frame at the corner: u along (c, s), v up, n = u x v
    const F = frame([cx - (sx / 2) * c - (sz / 2) * -s * 0, y0, cz], [c, 0, s], [0, 1, 0]);
    const nrm = F.n; // (-s, 0, c)
    F.o = [cx - (sx / 2) * c - (sz / 2) * nrm[0], y0, cz - (sx / 2) * s - (sz / 2) * nrm[2]];
    return this.fbox(F, 0, sx, 0, sy, 0, sz, color, g, vary);
  }
  // A frustum (or cylinder when r1 = r0, a cone when r1 = 0), n sides, axis vertical; closed (a cone has one cap).
  frus(cx, y0, cz, r0, r1, h, n, color, g = G_PLAIN, rot = 0, vary = 0) {
    const T = [];
    const ring = (r, y) => { const o = []; for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; o.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]); } return o; };
    const A = ring(r0, y0), Bt = r1 > 1e-6 ? ring(r1, y0 + h) : null;
    const top = [cx, y0 + h, cz], bot = [cx, y0, cz];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      T.push([bot, A[j], A[i]]);
      if (Bt) { T.push([A[i], A[j], Bt[j]], [A[i], Bt[j], Bt[i]], [top, Bt[i], Bt[j]]); } else T.push([A[i], A[j], top]);
    }
    this._solid(T, this._rgb(color, cx * 7.1 + cz * 3.3 + y0 * 1.9 + r0, vary), g);
    return this;
  }
  // A pyramid on a regular n-gon ring (hip roof of a tower, a spire); a rotated polygon radius rx, rz
  pyr(cx, y0, cz, rx, rz, h, n, color, g = G_PLAIN, rot = Math.PI / 4, vary = 0) {
    const T = [], ring = [];
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; ring.push([cx + Math.cos(a) * rx, y0, cz + Math.sin(a) * rz]); }
    const top = [cx, y0 + h, cz], bot = [cx, y0, cz];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push([bot, ring[j], ring[i]], [ring[i], ring[j], top]); }
    this._solid(T, this._rgb(color, cx * 5.1 + cz * 2.3 + y0, vary), g);
    return this;
  }
  // A gable roof over the rectangle x0..x1, z0..z1: eave height y0, ridge height h above it, ridge along x (or z when alongZ);
  // an overhang o on all sides. A closed triangular prism plus (hero only) tile ribs on both slopes.
  gable(x0, x1, z0, z1, y0, h, color, { alongZ = false, over = 0.4, ribs = true, ribColor = null, ribStep = 0.5, end = 0 } = {}) {
    const X0 = x0 - (alongZ ? over * 0.5 : over), X1 = x1 + (alongZ ? over * 0.5 : over), Z0 = z0 - (alongZ ? over : over * 0.5), Z1 = z1 + (alongZ ? over : over * 0.5);
    // frame: u along the ridge, v up, n across (z for ridge along x)
    const len = alongZ ? Z1 - Z0 : X1 - X0, wid = alongZ ? X1 - X0 : Z1 - Z0;
    const F = alongZ ? frame([X1 - 0, y0, Z0], [0, 0, 1], [0, 1, 0]) : frame([X0, y0, Z0], [1, 0, 0], [0, 1, 0]);
    // the cross-section lives in (n, v): build the prism by hand
    const mid = wid / 2;
    const base = (s, hh) => at(F, s[0], hh, s[1]);
    void base;
    const sec = [[0, 0], [wid, 0], [mid, h]]; // (across, up)
    const P = (a, b, c) => alongZ ? [X1 - a * 1 + 0 * b, y0 + b, Z0 + c] : [X0 + c, y0 + b, Z0 + a];
    void P;
    const T = [];
    const pt = (acr, up, along) => (alongZ ? [X1 - acr, y0 + up, Z0 + along] : [X0 + along, y0 + up, Z0 + acr]);
    for (let e = 0; e < 3; e++) {
      const a = sec[e], b = sec[(e + 1) % 3];
      T.push([pt(a[0], a[1], 0), pt(b[0], b[1], 0), pt(b[0], b[1], len)], [pt(a[0], a[1], 0), pt(b[0], b[1], len), pt(a[0], a[1], len)]);
    }
    T.push([pt(sec[0][0], sec[0][1], 0), pt(sec[2][0], sec[2][1], 0), pt(sec[1][0], sec[1][1], 0)]);
    T.push([pt(sec[0][0], sec[0][1], len), pt(sec[1][0], sec[1][1], len), pt(sec[2][0], sec[2][1], len)]);
    this._solid(T, this._rgb(color, X0 * 1.3 + Z0 * 2.9 + y0, 0.04), color === HC.slate || color === HC.slateDark ? G_PLAIN : G_TILE);
    if (this.hero && ribs) {
      // ribs: thin slabs running up each slope every ribStep metres (tile or slate lines), a ridge cap on top
      const slope = Math.hypot(mid, h), sx = mid / slope, sy = h / slope;
      const rc = ribColor ?? color;
      for (const side of [0, 1]) {
        const steps = Math.max(1, Math.floor(len / ribStep));
        for (let i = 0; i < steps; i++) {
          const al = (i + 0.5) * (len / steps) - 0.03;
          const a0 = side ? wid : 0, dirA = side ? -1 : 1;
          const p0 = pt(a0, 0, al), p1 = pt(a0 + dirA * mid, h, al);
          void p1;
          // a rib is a thin prism along the slope direction
          const nrmA = -sy * dirA, nrmB = sx; // slope normal in (across, up)
          const w = 0.07, th = 0.045;
          const q = (s, t, wd) => pt(a0 + dirA * (mid * s) + nrmA * t, h * s + nrmB * t, al + wd);
          const s0 = 0.02, s1 = 0.98;
          const V = [q(s0, 0, -w / 2), q(s0, 0, w / 2), q(s1, 0, w / 2), q(s1, 0, -w / 2), q(s0, th, -w / 2), q(s0, th, w / 2), q(s1, th, w / 2), q(s1, th, -w / 2)];
          const Tr = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]].map((t) => t.map((k) => V[k]));
          this._solid(Tr, this._rgb(rc, al * 3.1 + side + y0, 0.18), G_TILE);
          void p0;
        }
      }
      // ridge cap
      const rcw = 0.22;
      const R0 = pt(mid - rcw, h - 0.02, 0), R1 = pt(mid + rcw, h - 0.02, 0);
      void R0; void R1;
      const cap = (acr, up, along) => pt(acr, up, along);
      const V = [cap(mid - rcw, h - 0.05, 0.1), cap(mid + rcw, h - 0.05, 0.1), cap(mid + rcw, h - 0.05, len - 0.1), cap(mid - rcw, h - 0.05, len - 0.1),
        cap(mid - rcw * 0.4, h + 0.14, 0.1), cap(mid + rcw * 0.4, h + 0.14, 0.1), cap(mid + rcw * 0.4, h + 0.14, len - 0.1), cap(mid - rcw * 0.4, h + 0.14, len - 0.1)];
      const Tr = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]].map((t) => t.map((k) => V[k]));
      this._solid(Tr, this._rgb(rc, y0 + len, 0.1), G_TILE);
    }
    void end; void F; void sec;
    return this;
  }
}
HeroBuilder._cache = new Map();

// --- library of building parts (functions on a HeroBuilder and a wall frame) -------------------------------------------------

// A string course (a protruding band) along the whole wall at height y, thickness t, projection d
export function band(B, F, a0, a1, y0, y1, d, color = HC.stone) { B.fbox(F, a0, a1, y0, y1, 0, d, color, G_PLAIN, 0.03); }

// Cornice with dentils (hero) or a plain slab: along a0..a1 at height y (top of the wall), depth d
export function cornice(B, F, a0, a1, y, { h = 0.6, d = 0.7, color = HC.stone, dentil = 0.32 } = {}) {
  B.fbox(F, a0 - 0.1, a1 + 0.1, y, y + h * 0.35, 0, d, color, G_PLAIN, 0.03);
  if (B.hero) {
    const step = dentil * 2;
    for (let a = a0 + dentil * 0.5; a + dentil <= a1; a += step) B.fbox(F, a, a + dentil, y - h * 0.4, y, 0, d * 0.6, color, G_PLAIN, 0.05);
  } else B.fbox(F, a0, a1, y - h * 0.4, y, 0, d * 0.5, color, G_PLAIN, 0.03);
  B.fbox(F, a0 - 0.2, a1 + 0.2, y + h * 0.35, y + h * 0.7, 0, d * 1.15, color, G_PLAIN, 0.03);
}

// Pilaster with a base and a capital: centre a, width w, from y0 to y1, projection d
export function pilaster(B, F, a, w, y0, y1, d, color = HC.stone) {
  B.fbox(F, a - w / 2, a + w / 2, y0, y1, 0, d, color, G_PLAIN, 0.03);
  if (B.hero) {
    B.fbox(F, a - w * 0.62, a + w * 0.62, y0, y0 + w * 0.45, 0, d * 1.3, color, G_PLAIN, 0.03);
    B.fbox(F, a - w * 0.62, a + w * 0.62, y1 - w * 0.5, y1, 0, d * 1.3, color, G_PLAIN, 0.03);
    B.fbox(F, a - w * 0.72, a + w * 0.72, y1, y1 + w * 0.2, 0, d * 1.45, color, G_PLAIN, 0.03);
  }
}

// A column (round shaft) in front of a wall: base point (x, z), radius r, from y0 to y1, with base and Ionic-ish capital
export function column(B, x, z, r, y0, y1, color = HC.whiteStone) {
  const n = B.sides(14);
  B.frus(x, y0, z, r * 1.25, r * 1.25, r * 0.5, n, color, G_PLAIN);
  B.frus(x, y0 + r * 0.5, z, r, r * 0.85, y1 - y0 - r * 1.5, n, color, G_PLAIN, 0, 0.02);
  B.frus(x, y1 - r, z, r * 1.3, r * 1.3, r * 0.5, n, color, G_PLAIN);
  B.blk(x, y1 - r * 0.5, z, r * 3, r * 0.5, r * 3, 0, color, G_PLAIN);
}

// A balustrade along a wall frame (a0..a1 at height y), height h: a rail, a base and balusters every `step`
export function balustrade(B, F, a0, a1, y, { h = 0.9, d = 0.0, depth = 0.25, color = HC.stone, step = 0.3 } = {}) {
  B.fbox(F, a0, a1, y, y + 0.12, d - depth / 2 + depth / 2 - depth, d, color, G_PLAIN, 0.03);
  B.fbox(F, a0, a1, y + h - 0.12, y + h, d - depth * 1.1, d + 0.04, color, G_PLAIN, 0.03);
  if (B.hero) {
    for (let a = a0 + step / 2; a < a1; a += step) {
      const w = 0.09;
      B.ext([[a - w, y + 0.12], [a + w, y + 0.12], [a + w * 0.55, y + h * 0.35], [a + w * 1.1, y + h * 0.5], [a + w * 0.55, y + h * 0.7], [a + w, y + h - 0.12], [a - w, y + h - 0.12], [a - w * 0.55, y + h * 0.7], [a - w * 1.1, y + h * 0.5], [a - w * 0.55, y + h * 0.35]], F, d - depth * 0.85, d - depth * 0.35, color, G_PLAIN, 0.02);
    }
  } else B.fbox(F, a0, a1, y + 0.12, y + h - 0.12, d - depth * 0.8, d - depth * 0.3, color, G_PLAIN, 0.03);
}

// A window in a wall: the opening (profile w x h at (a, y)), the reveal piers are the caller's; this adds the recessed pane (glass,
// lit or not), the frame (hero: a mullion and a transom) and a sill. depth: how far the pane lies behind the face.
export function windowPane(B, F, a, y, w, h, { kind = 'flat', depth = 0.35, sill = true, lintel = false, frame: fr = HC.frame, glassGroup = null, mullion = true, sillColor = HC.stone, seg = 8 } = {}) {
  const prof = windowProfile(w, h, kind, seg).map((p) => [p[0] + a, p[1] + y]);
  const gg = glassGroup ?? (hash2(a * 0.71 + y * 1.37, F.o[0] * 0.53 + F.o[2] * 0.29 - y * 0.29) < 0.36 ? G_LIT : G_GLASS);
  B.ext(prof, F, -depth - 0.06, -depth, HC.glass, gg);
  if (B.hero) {
    // frame: an outer slab slightly proud of the pane, with the mullion and transom as thin boxes on top of the glass
    if (mullion) {
      B.fbox(F, a + w / 2 - 0.03, a + w / 2 + 0.03, y + 0.02, y + h - (kind === 'flat' ? 0.02 : w * (kind === 'pointed' ? 0.9 : 0.5) * 0.5), -depth, -depth + 0.04, fr, G_PLAIN);
      B.fbox(F, a + 0.02, a + w - 0.02, y + h * 0.58, y + h * 0.58 + 0.05, -depth, -depth + 0.04, fr, G_PLAIN);
    }
    if (sill) B.fbox(F, a - 0.1, a + w + 0.1, y - 0.12, y, -0.02, 0.16, sillColor, G_PLAIN, 0.04);
    if (lintel) B.fbox(F, a - 0.12, a + w + 0.12, y + h, y + h + 0.16, 0, 0.1, sillColor, G_PLAIN, 0.04);
  }
}

// The wall left over beside an arched head (the two corners above the arc), full thickness, so no daylight shows past the pane
export function archSpandrels(B, F, a, y, w, h, kind, d0, color, group) {
  const prof = windowProfile(w, h, kind, 8).map((p) => [p[0] + a, p[1] + y]);
  const cx = a + w / 2, right = [], left = [];
  for (let i = 3; i < prof.length; i++) { const p = prof[i]; (p[0] > cx + 1e-6 ? right : p[0] < cx - 1e-6 ? left : []).push(p); }
  const apex = [cx, y + h];
  const spring = prof[2][1];
  B.ext([[a + w, spring], ...right, apex, [a + w, y + h]], F, d0, 0, color, group, 0.06);
  B.ext([apex, ...left, [a, y + h]], F, d0, 0, color, group, 0.06);
}

// A wall with window bays: brick wall over a0..a1 and y0..y1, thickness t, windows in a regular rhythm. The wall is built from
// piers, sills and heads (real recesses at the hero level), not one slab. spec: { cols, w, h, sillH, kind, floors: n, pitch, stone }
// Returns the list of window centres (for the tests and the lit-window count).
export function windowWall(B, F, a0, a1, y0, y1, spec = {}) {
  const { w = 1.2, h = 2.2, sillH = 0.9, kind = 'flat', pitch = 2.6, margin = 1.0, t = 0.5, color = HC.brick, depth = 0.3, stone = HC.stone, group = G_BRICK, floors = null, firstY = null, sillBand = false, pediment = false } = spec;
  const wins = [];
  const width = a1 - a0;
  const cols = spec.cols ?? Math.max(1, Math.floor((width - margin) / pitch));
  const span = width / cols;
  const fl = floors ?? Math.max(1, Math.floor((y1 - y0) / (h + sillH + 0.6)));
  const floorH = (y1 - y0) / fl;
  if (!B.hero) {
    // mass level: one slab and a pane per window row-column, panes flat on the face
    B.fbox(F, a0, a1, y0, y1, -t, 0, color, group, 0.05);
    for (let f = 0; f < fl; f++) for (let c = 0; c < cols; c++) {
      const ca = a0 + span * (c + 0.5) - w / 2, cy = y0 + f * floorH + (firstY ?? Math.min(sillH, floorH - h - 0.4));
      B.fbox(F, ca, ca + w, cy, cy + h, 0, 0.04, HC.glass, hash2(ca * 0.7 + cy, F.o[0] * 0.5 + F.o[2]) < 0.36 ? G_LIT : G_GLASS);
      wins.push([ca + w / 2, cy + h / 2]);
    }
    return wins;
  }
  for (let f = 0; f < fl; f++) {
    const fy0 = y0 + f * floorH, fy1 = fy0 + floorH;
    const sy = fy0 + (firstY ?? Math.min(sillH, floorH - h - 0.5));
    const top = sy + h;
    // sill band and spandrel under the windows, lintel zone above, full thickness
    B.fbox(F, a0, a1, fy0, sy, -t, 0, color, group, 0.06);
    B.fbox(F, a0, a1, top, fy1, -t, 0, color, group, 0.06);
    for (let c = 0; c < cols; c++) {
      const ca = a0 + span * (c + 0.5) - w / 2;
      // pier to the left of this window reaches from the previous window's right edge to this window's left edge
      const pierL = c === 0 ? a0 : a0 + span * (c - 0.5) + w / 2;
      B.fbox(F, pierL, ca, sy, top, -t, 0, color, group, 0.06);
      if (c === cols - 1) B.fbox(F, ca + w, a1, sy, top, -t, 0, color, group, 0.06);
      if (kind !== 'flat') archSpandrels(B, F, ca, sy, w, h, kind, -t, color, group);
      windowPane(B, F, ca, sy, w, h, { kind, depth, sill: true, sillColor: stone, lintel: kind === 'flat' });
      if (pediment && kind === 'flat' && f === 1) {
        B.ext([[ca - 0.2, top + 0.18], [ca + w + 0.2, top + 0.18], [ca + w / 2, top + 0.18 + 0.55]], F, 0, 0.14, stone, G_PLAIN, 0.04);
        for (const e of [ca - 0.05, ca + w - 0.15]) B.fbox(F, e, e + 0.2, sy - 0.42, sy - 0.12, 0, 0.2, stone, G_PLAIN, 0.04);
      }
      wins.push([ca + w / 2, sy + h / 2]);
    }
  }
  return wins;
}

// A step gable (trapgevel) on a wall frame: width w centred on a, from y0, steps of (sw x sh) up to a top step, thickness t
export function stepGable(B, F, a, w, y0, steps, sh, color = HC.brick, t = 0.5, capColor = HC.stone) {
  for (let i = 0; i < steps; i++) {
    const hw = w / 2 - i * (w / 2 / (steps + 0.5));
    B.fbox(F, a - hw, a + hw, y0 + i * sh, y0 + (i + 1) * sh, -t, 0, color, G_BRICK, 0.05);
    if (B.hero) { B.fbox(F, a - hw - 0.12, a - hw + 0.28, y0 + (i + 1) * sh, y0 + (i + 1) * sh + 0.14, -t - 0.05, 0.1, capColor, G_PLAIN, 0.03); B.fbox(F, a + hw - 0.28, a + hw + 0.12, y0 + (i + 1) * sh, y0 + (i + 1) * sh + 0.14, -t - 0.05, 0.1, capColor, G_PLAIN, 0.03); }
  }
}

// A pinnacle (spitse siertoren): a small shaft with a cone, crockets (hero: four little blocks) at x, z from y0
export function pinnacle(B, x, z, y0, h, r, color = HC.stone) {
  const n = B.sides(8);
  B.frus(x, y0, z, r, r * 0.85, h * 0.7, n, color, G_PLAIN, 0, 0.03);
  B.frus(x, y0 + h * 0.7, z, r * 1.1, 0, h * 0.3, n, color, G_PLAIN, 0, 0.03);
  if (B.hero) for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; B.blk(x + Math.cos(a) * r * 0.95, y0 + h * 0.75, z + Math.sin(a) * r * 0.95, r * 0.35, r * 0.4, r * 0.35, a, color, G_PLAIN); }
}

// A gas lantern on a post at (x, z), height h
export function lantern(B, x, z, h = 3.4, color = HC.black) {
  const n = B.sides(8);
  B.frus(x, 0, z, 0.16, 0.16, 0.5, n, color, G_METAL);
  B.frus(x, 0.5, z, 0.07, 0.05, h - 0.9, n, color, G_METAL);
  B.frus(x, h - 0.45, z, 0.16, 0.2, 0.34, 4, 0xfff0c0, G_LIT, Math.PI / 4);
  B.frus(x, h - 0.1, z, 0.26, 0, 0.22, 4, color, G_METAL, Math.PI / 4);
}

// --- more parts --------------------------------------------------------------------------------------------------------------

// Masonry courses: thin horizontal bands (2 cm proud, a shade darker/lighter) every `step` metres: the joints of the brickwork as
// geometry, on walls without windows (towers, gables, plinths). Hero level only.
export function courses(B, F, a0, a1, y0, y1, { step = 0.9, d = 0.025, color = HC.brickDark, thick = 0.07 } = {}) {
  if (!B.hero) return;
  for (let y = y0 + step * 0.5; y + thick < y1; y += step) B.fbox(F, a0, a1, y, y + thick, 0, d, color, G_BRICK, 0.08);
}

// A disc in a wall frame (a clock face, a roundel): centre (a, b), radius r, depth d0..d1, n sides
export function disc(B, F, a, b, r, d0, d1, color, g = G_PLAIN, n = 24) {
  const poly = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; poly.push([a + Math.cos(t) * r, b + Math.sin(t) * r]); }
  B.ext(poly, F, d0, d1, color, g);
}

// A hip roof with a ridge (ridge along x unless alongZ), closed solid; over x0..x1, z0..z1 from y0, rising h, the ridge inset by `inset`
export function hip(B, x0, x1, z0, z1, y0, h, color, { alongZ = false, inset = null, group = G_TILE } = {}) {
  const w = alongZ ? x1 - x0 : z1 - z0, l = alongZ ? z1 - z0 : x1 - x0;
  const ins = inset ?? Math.min(w / 2, l / 2) * 0.999;
  const A = [x0, y0, z0], Bp = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1];
  let R0, R1;
  if (!alongZ) { R0 = [x0 + ins, y0 + h, (z0 + z1) / 2]; R1 = [x1 - ins, y0 + h, (z0 + z1) / 2]; }
  else { R0 = [(x0 + x1) / 2, y0 + h, z0 + ins]; R1 = [(x0 + x1) / 2, y0 + h, z1 - ins]; }
  const T = [[A, C, Bp], [A, D, C]];
  if (!alongZ) T.push([A, Bp, R1], [A, R1, R0], [Bp, C, R1], [C, D, R0], [C, R0, R1], [D, A, R0]);
  else T.push([A, Bp, R0], [Bp, R1, R0], [Bp, C, R1], [C, D, R1], [D, R0, R1], [D, A, R0]);
  B._solid(T, B._rgb(color, x0 * 1.7 + z0 + y0, 0.05), group);
}

// Corner turret (hoektorentje): a round shaft with a conical roof, from y0 to y1 at (x, z), radius r
export function turret(B, x, z, y0, y1, r, { wall = HC.brick, roof = HC.slateDark, group = G_BRICK, roofH = null, n = 14 } = {}) {
  const s = B.sides(n);
  B.frus(x, y0, z, r, r, y1 - y0, s, wall, group, 0, 0.05);
  B.frus(x, y1, z, r * 1.25, r * 1.1, 0.35, s, HC.stone, G_PLAIN);
  B.frus(x, y1 + 0.35, z, r * 1.2, 0, roofH ?? r * 3.2, s, roof, G_PLAIN, 0, 0.05);
  if (B.hero) {
    for (let k = 0; k < 4; k++) { const yy = y0 + (y1 - y0) * (0.2 + 0.2 * k); B.frus(x, yy, z, r * 1.06, r * 1.06, 0.12, s, HC.stone, G_PLAIN); }
  }
}

// Crockets (kruisbloemen) up a spire edge: from (x0, y0, z0) to (x1, y1, z1), n of them, size s
export function crockets(B, x0, y0, z0, x1, y1, z1, n, s, color = HC.stone) {
  if (!B.hero) return;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    B.blk(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, s, s * 1.2, s, Math.atan2(z1 - z0, x1 - x0) + Math.PI / 4, color, G_PLAIN);
  }
}

// Louvred opening (galmgat): a pointed opening with slats, on a wall frame, centre a, bottom y, size w x h
export function louvre(B, F, a, y, w, h, { depth = 0.5, slats = 7, kind = 'pointed', color = HC.dark, frame: fr = HC.stone } = {}) {
  const prof = windowProfile(w, h, kind, 8).map((p) => [p[0] + a - w / 2, p[1] + y]);
  B.ext(prof, F, -depth - 0.05, -depth, color, G_PLAIN);
  if (B.hero) {
    const sh = (h * 0.62) / slats;
    for (let i = 0; i < slats; i++) B.fbox(F, a - w / 2 + 0.05, a + w / 2 - 0.05, y + 0.1 + i * sh, y + 0.1 + i * sh + sh * 0.45, -depth, -depth + 0.18, HC.wood, G_PLAIN, 0.1);
    B.fbox(F, a - w / 2 - 0.1, a - w / 2 + 0.08, y, y + h * 0.62, -0.02, 0.1, fr, G_PLAIN);
    B.fbox(F, a + w / 2 - 0.08, a + w / 2 + 0.1, y, y + h * 0.62, -0.02, 0.1, fr, G_PLAIN);
  }
}

// A rectangular tower shaft with its four wall frames (y is absolute, o.y = 0): returns the frames [N, E, S, W] for decoration. cx, cz centre, half sizes hx, hz
export function shaft(B, cx, cz, hx, hz, y0, y1, color = HC.brick, group = G_BRICK) {
  B.blk(cx, y0, cz, hx * 2, y1 - y0, hz * 2, 0, color, group, 0.05);
  return shaftFrames(cx, cz, hx, hz);
}
// the four wall frames of a rectangular shaft without a solid
export function shaftFrames(cx, cz, hx, hz) {
  return [
    wallFrame(cx - hx, cz - hz, cx + hx, cz - hz, [cx, cz]), wallFrame(cx + hx, cz - hz, cx + hx, cz + hz, [cx, cz]),
    wallFrame(cx - hx, cz + hz, cx + hx, cz + hz, [cx, cz]), wallFrame(cx - hx, cz - hz, cx - hx, cz + hz, [cx, cz]),
  ];
}

// One face of a rectBox over the range a0..a1 of its wall frame: plinth, then either a plain wall or a window wall
function drawFace(B, f, spec, y0, y1, a0, a1, { t = 0.5, color = HC.brick, group = G_BRICK, plinth = 0.9, stone = HC.stone } = {}) {
  if (plinth > 0) B.fbox(f, a0, a1, y0, y0 + plinth, -t, 0.12, stone, G_PLAIN, 0.04);
  const base = y0 + plinth;
  if (spec && spec.plain) { B.fbox(f, a0, a1, base, y1, -t, 0, spec.color ?? color, group, 0.05); courses(B, f, a0 + 0.2, a1 - 0.2, base, y1, { step: 1.0 }); return []; }
  return windowWall(B, f, a0, a1, base, y1, { t, color, group, stone, ...(spec || {}) });
}
const faceFrames = (x0, x1, z0, z1, t) => {
  const c = [(x0 + x1) / 2, (z0 + z1) / 2];
  return { N: wallFrame(x0, z0, x1, z0, c), S: wallFrame(x0, z1, x1, z1, c), W: wallFrame(x0, z0 + t, x0, z1 - t, c), E: wallFrame(x1, z0 + t, x1, z1 - t, c) };
};

// A rectangular volume with window walls: x0..x1, z0..z1, y0..y1, wall thickness t. faces: { N, S, W, E } each a windowWall spec, or
// null for no wall (the face abuts another volume); `plain: true` gives a closed brick wall with courses. The N and S walls run the
// full length, W and E between them, so no two wall slabs overlap at a corner. Returns { N, S, W, E } wall frames with their windows.
export function rectBox(B, x0, x1, z0, z1, y0, y1, faces = {}, opts = {}) {
  const F = faceFrames(x0, x1, z0, z1, opts.t ?? 0.5);
  const out = {};
  for (const k of ['N', 'S', 'W', 'E']) {
    if (faces[k] === null) continue;
    out[k] = { F: F[k], wins: drawFace(B, F[k], faces[k], y0, y1, 0, F[k].len, opts) };
  }
  return out;
}

// rectBox yielding between the faces and, on long walls, every ~30 m (a long wall of windows is the heaviest step of a model); returns the same map
export function* rectBoxSteps(B, x0, x1, z0, z1, y0, y1, faces = {}, opts = {}) {
  const F = faceFrames(x0, x1, z0, z1, opts.t ?? 0.5);
  const out = {};
  for (const k of ['N', 'S', 'W', 'E']) {
    if (faces[k] === null) continue;
    const f = F[k], parts = Math.max(1, Math.round(f.len / 30)), wins = [];
    for (let i = 0; i < parts; i++) { wins.push(...drawFace(B, f, faces[k], y0, y1, (f.len * i) / parts, (f.len * (i + 1)) / parts, opts)); yield; }
    out[k] = { F: f, wins };
  }
  return out;
}

// The far level (silhouette of a few dozen triangles) for most models: a block, a roof, optional tower. P: { len, wid, h }.
export function* farBlock(B, P, { frac = 0.55, roof = 0.2, tower = null } = {}) {
  const bh = P.h * frac;
  B.blk(0, 0, 0, P.len * 0.96, bh, P.wid * 0.96, 0, HC.brick, G_BRICK);
  B.gable(-P.len * 0.48, P.len * 0.48, -P.wid * 0.48, P.wid * 0.48, bh, P.h * roof, HC.slate, { over: 0.1, ribs: false });
  if (tower) { B.blk(tower.x, 0, tower.z, tower.w, P.h * 0.8, tower.w, 0, HC.brick, G_BRICK); B.frus(tower.x, P.h * 0.8, tower.z, tower.w * 0.7, 0, P.h * 0.2, 4, HC.slate, G_PLAIN, Math.PI / 4); }
  yield;
}
