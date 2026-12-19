import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, wallFrame } from './herokit.js';

// Euroborg (stadium of the football club): one of its four stands per building footprint (the map has four Euroborg buildings).
// A stand: a facade of vertical fins in club green and white over glass, raked rows of seats in blocks, a cantilevered roof on
// truss ribs, light masts at both ends, flag masts on the roof edge. Local frame: x along the stand, the pitch on the +z side.
export const EUROBORG = { id: 'euroborg', realH: 36 };

// the facade is clad in vertical bronze-tan louvres over dark glass (photos, docs/HERO-VERGELIJK-19-12.md), not charcoal
const FACADE = 0xb19b7c;
const SEAT = [0x2f7a45, 0xe9e5dc, 0x2f7a45, 0x1d1c1a];

export function* buildEuroborg(B, P) {
  const L = P.len, W = P.wid, hx = L / 2, hz = W / 2, k = P.h / 36;
  const fh = 17 * k;
  // facade at the back (z = -hz): vertical fins every 2.25 m over a glass band, with transoms; a plinth of concrete
  const Fb = wallFrame(-hx, -hz, hx, -hz, [0, 0]);
  B.fbox(Fb, 0, Fb.len, 0, 1.2, -0.8, 0.2, HC.stone, G_PLAIN, 0.04);
  // the closed back wall runs up to the underside of the roof (the fins stop at fh; above them the wall closes the gap to the roof)
  B.fbox(Fb, 0, Fb.len, 1.2, fh + 2.6, -0.9, -0.5, FACADE, G_PLAIN, 0.03);
  const step = B.hero ? 2.25 : 4.5;
  for (let a = step / 2, i = 0; a < Fb.len; a += step, i++) {
    B.fbox(Fb, a - 0.35, a + 0.35, 1.2, fh, -0.5, 0.15, i % 3 === 2 ? HC.white : 0x2f7a45, G_PLAIN, 0.04);
    if (B.hero) B.fbox(Fb, a - step / 2 + 0.4, a + step / 2 - 0.4, 1.4, fh - 0.2, -0.55, -0.5 + 0.02, HC.glassLight, ((i * 7) % 5 === 0) ? G_LIT : G_GLASS);
  }
  if (B.hero) for (let y = 4.5; y < fh; y += 4.5) B.fbox(Fb, 0, Fb.len, y, y + 0.14, -0.55, 0.2, HC.steel, G_METAL);
  yield;
  // raked seating: 14 rows rising from the pitch side to the back, each tread a solid block down to the ground (no floating slabs,
  // no daylight under the stand), blocks of seats in club colours on top, a darker aisle strip every 18 m (hero)
  const rows = B.hero ? 14 : 7;
  const z0 = -hz + 5, z1 = hz - 1.2, dz = (z1 - z0) / rows;
  const rowY = (r) => 3.0 * k + (11 * k * (rows - 1 - r)) / (rows - 1);
  for (let r = 0; r < rows; r++) {
    if (r % 3 === 2) yield;
    const z = z0 + dz * r, y = rowY(r);
    B.blk(0, 0, z + dz / 2, L - 2, y, dz, 0, HC.stone, G_PLAIN, 0.04);
    if (B.hero) for (let a = -hx + 2.5; a < hx - 2; a += 2.4) B.blk(a, y, z + dz - 0.2, 0.06, 1.45, 0.06, 0, HC.steel, G_METAL);
    if (B.hero) B.blk(0, y + 1.4, z + dz - 0.2, L - 4.2, 0.06, 0.08, 0, HC.steel, G_METAL);
    if (B.hero) for (let a = -hx + 9; a < hx - 6; a += 18) B.blk(a, y, z + dz / 2, 1.2, 0.05, dz, 0, HC.charcoal, G_PLAIN);
    const seg = B.hero ? 6 : 24;
    for (let a = -hx + 2; a < hx - 2 - seg + 0.01; a += seg) {
      const c = SEAT[Math.abs(Math.round((a * 0.37 + r * 1.3))) % SEAT.length];
      B.blk(a + seg / 2 - 0.1, y, z + 0.5, seg - 0.2, 0.55, 0.6, 0, c, G_PLAIN, 0.06);
      if (B.hero) B.blk(a + seg / 2 - 0.1, y + 0.4, z + 0.18, seg - 0.2, 0.7, 0.14, 0, c, G_PLAIN, 0.06);
    }
  }
  // the concourse behind the top row: a solid block up to the top row (the back of the stand is not hollow air)
  B.blk(0, 0, (-hz + 0.2 + z0) / 2, L - 2, rowY(0), z0 + hz - 0.2, 0, HC.charcoal, G_PLAIN, 0.03);
  yield;
  // roof: a cantilevered slab sloping up to the back, on truss ribs every 4.5 m, a gutter beam at the front
  const ry = fh + 1.6, ryF = fh - 1.5;
  // the roof section in (z, y), a wedge, extruded along x (the frame runs from the right end towards -x)
  B.ext([[-hz - 0.4, ry + 0.8], [hz + 0.2, ryF], [hz + 0.2, ryF + 0.5], [-hz - 0.4, ry + 1.5]], { o: [hx, 0, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0, L, HC.charcoal, G_METAL, 0.03);
  B.ext([[-hz - 0.4, ry + 1.5], [hz + 0.2, ryF + 0.5], [hz + 0.2, ryF + 0.62], [-hz - 0.4, ry + 1.62]], { o: [hx, 0, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0.2, L - 0.2, HC.steel, G_METAL);
  if (B.hero) for (let a = -hx + 2.25; a < hx - 1; a += 4.5) {
    B.ext([[-hz + 0.5, ry + 0.8], [hz - 1, ryF], [hz - 1, ryF - 0.4], [-hz + 0.5, ry - 0.4]], { o: [a + 0.15, 0, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] }, 0, 0.3, HC.steel, G_METAL);
    for (let z = -hz + 3; z < hz - 2; z += 4) B.blk(a, ry - 1.8 - (z + hz) * 0.0, z, 0.2, 1.6, 0.2, 0, HC.steel, G_METAL);
  }
  // the two ends of the stand: a closed wall from the ground up to the underside of the roof (the stands meet at the corners of the
  // bowl; without it you looked under the roof and through the stand)
  const roofUnder = (z) => ry + 0.8 + ((ryF - ry - 0.8) * (z + hz + 0.4)) / (2 * hz + 0.6);
  for (const sx of [-1, 1]) {
    const Fe = { o: [sx * (hx - 0.4), 0, 0], u: [0, 0, 1], v: [0, 1, 0], n: [sx, 0, 0] };
    B.ext([[-hz, 0], [z1, 0], [z1, roofUnder(z1) + 0.1], [-hz, roofUnder(-hz) + 0.1]], Fe, -0.3, 0.3, HC.charcoal, G_PLAIN, 0.03);
  }
  yield;
  // light masts at both ends (tapering tubes with a head of lamps) and flag masts along the roof edge
  const mh = P.h;
  for (const sx of [-1, 1]) {
    const mx = sx * (hx - 1.2), mz = hz - 1.0;
    B.frus(mx, 0, mz, 0.45, 0.22, mh - 0.5, B.sides(12), HC.steel, G_METAL);
    B.blk(mx, mh - 4.2, mz, 5.6, 0.3, 1.0, 0, HC.charcoal, G_METAL);
    for (let i = 0; i < (B.hero ? 5 : 2); i++) for (let j = 0; j < (B.hero ? 3 : 1); j++) B.blk(mx - 2.4 + i * 1.2, mh - 3.9 + j * 0.74, mz - 0.5, 0.9, 0.7, 0.3, 0, 0xfff0c0, G_LIT);
    B.frus(mx, mh - 0.5, mz, 0.12, 0, 0.5, 6, HC.steel, G_METAL);
  }
  if (B.hero) for (let a = -hx + 8; a < hx - 6; a += 16) { B.frus(a, ryF, hz - 0.5, 0.07, 0.04, 8, 6, HC.steel, G_METAL); B.blk(a + 0.9, ryF + 6.8, hz - 0.5, 1.7, 1.1, 0.03, 0, 0x2f7a45, G_PLAIN); }
  yield;
}
// the open front of a stand (the pitch side under the roof): bewust open, the stepped rows and the concourse stand behind it
export function euroborgOpen(P) {
  const hx = P.len / 2, hz = P.wid / 2;
  return [{ box: [-hx - 1, 0, hz - 1.5, hx + 1, P.h, hz + 3], why: 'tribune: open naar het veld; erachter de rijen en de omloop, dicht tot op de grond' }];
}
export function* farEuroborg(B, P) {
  B.blk(0, 0, 0, P.len, P.h * 0.5, P.wid * 0.9, 0, HC.charcoal, G_PLAIN);
  B.blk(0, P.h * 0.5, 0, P.len, P.h * 0.1, P.wid, 0, HC.steel, G_METAL);
  yield;
}
