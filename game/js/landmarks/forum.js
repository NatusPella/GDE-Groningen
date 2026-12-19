import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, wallFrame, frame, triangulate2 } from './herokit.js';
import { hash2 } from '../rng.js';

// Forum Groningen (Nieuwe Markt, 2019), on its real shape (docs/FORUM-VORM.html, docs/MODELGATEN-19-12.md): the outline is the BAG
// outline of pand 0014100022188313 (OSM way 133261674, ref:bag), turned into the model's local frame; the heights come from the
// 3D BAG (top of the roof 49,1 m above the ground, median roof 48,4 m). The form, in our own detail: a glazed plinth set back under
// the building (the big overhang over the square on the south and west sides), a sloped soffit up to the full outline, a tall
// body of natural stone with irregular window bands, a crown whose facets lean inwards (hardest at the west end, towards the
// Martinitoren) and a roof that climbs from west to east to a roof terrace with a glass parapet. Facade colour from the
// facade-colour data (v077-x-gevelkleur: w133261674, photo, a brown-grey natural stone). No names, no lettering on the facade.
// Every volume is one closed solid (a loft between two rings with both caps): no open sides.
export const FORUM = { id: 'forum', realH: 49 };

// the BAG outline in the local frame of the footprint box (x along the long axis, z across; metres): 81,5 x 37,7 m
const OUTLINE = [[-40.76, -11.59], [-39.55, 5.06], [-31.09, 8.13], [-17.55, 13.07], [-1.03, 18.9], [40.71, 18.86], [39.08, -4.55], [-1.19, -18.84], [-13.85, -16.59]];
const OUT_LEN = 81.47, OUT_WID = 37.74;
// pale limestone cladding (photos and street views, docs/HERO-VERGELIJK-19-12.md; the earlier brown 0x5c4b3e came from a facade sample that included windows and shade)
const STONE = 0xd2c5ac, STONE_DARK = 0xbcae95, STONE_LIGHT = 0xe0d5bf;

// the outline scaled onto the footprint the game gives (the same building: the box of the live outline), counter-clockwise in (x, z)
export function forumOutline(P) {
  const sx = P.len / OUT_LEN, sz = P.wid / OUT_WID;
  const R = OUTLINE.map(([x, z]) => [x * sx, z * sz]);
  let a = 0;
  for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a < 0 ? R.reverse() : R;
}
// a ring scaled about the box centre and shifted (the plinth and the crown are the outline set in)
const inset = (R, sx, sz, dx, dz) => R.map(([x, z]) => [x * sx + dx, z * sz + dz]);

// the plinth ring (set back 5 m on the south and west sides, about 2 m on the others) and the crown ring (the top of the leaning facets)
const plinthRing = (O, P) => inset(O, 0.92, 0.82, 1.6 * (P.len / OUT_LEN), -1.5 * (P.wid / OUT_WID));
const crownRing = (O, P) => inset(O, 0.84, 0.8, 4.0 * (P.len / OUT_LEN), 0);
// the roof line over the crown ring: 45,5 m at the west end, the full height (49 m) at the east end
function roofLine(T, k) {
  let a = Infinity, b = -Infinity;
  for (const p of T) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
  return (x) => (45.5 + 3.5 * ((x - a) / (b - a))) * k;
}

// A closed solid between ring A at height(s) yA and ring Bq at height(s) yB (same vertex count, counter-clockwise in (x, z));
// a height may be a number or one per vertex (a sloped roof).
function loft(B, A, yA, Bq, yB, color, g, vary = 0.03) {
  const ya = (i) => (typeof yA === 'number' ? yA : yA[i]), yb = (i) => (typeof yB === 'number' ? yB : yB[i]);
  const T = [];
  const { tris: ta } = triangulate2(A), { tris: tb } = triangulate2(Bq);
  const pa = (i) => [A[i][0], ya(i), A[i][1]], pb = (i) => [Bq[i][0], yb(i), Bq[i][1]];
  for (const [i, j, k] of ta) T.push([pa(i), pa(j), pa(k)]); // bottom cap: counter-clockwise in (x, z) faces down
  for (const [i, j, k] of tb) T.push([pb(i), pb(k), pb(j)]); // top cap faces up
  const n = A.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push([pa(j), pa(i), pb(i)], [pa(j), pb(i), pb(j)]); }
  B._solid(T, B._rgb(color, A[0][0] * 1.3 + ya(0) * 2.1 + A[0][1], vary), g);
}

// the wall frame of edge i of a ring (outward normal), at height y0
function edgeFrame(R, i, y0 = 0) {
  const a = R[i], b = R[(i + 1) % R.length];
  const F = wallFrame(a[0], a[1], b[0], b[1], [0, 0]);
  F.o = [F.o[0], y0, F.o[2]];
  return F;
}
const lit = (a, b) => hash2(a * 0.37 + 11, b * 0.61 + 5) < 0.3;

// the stone body: per floor a band, windows of uneven width (a few two floors high), mullions and a transom at the hero level
function* facade(B, R, y0, y1, floors) {
  const fh = (y1 - y0) / floors;
  for (let i = 0; i < R.length; i++) {
    const F = edgeFrame(R, i, 0);
    const L = F.len;
    if (L < 3) continue;
    let tallAbove = [], tallHere = [];
    for (let f = 0; f < floors; f++) {
      tallHere = tallAbove; tallAbove = [];
      const fy = y0 + f * fh;
      B.fbox(F, 0, L, fy - 0.14, fy + 0.14, 0, 0.16, STONE_DARK, G_PLAIN, 0.03);
      let a = 0.8, k = 0;
      while (a < L - 1.6) {
        const h0 = hash2(i * 13.1 + f * 3.7 + k * 1.9, 4.2 + a * 0.13);
        const w = Math.min(L - 0.8 - a, B.hero ? 1.3 + h0 * 2.8 : 2.2 + h0 * 3.4);
        if (w < 0.9) break;
        // a two-storey window from the floor below runs through here: no window over it
        const blocked = tallHere.find(([t0, t1]) => a < t1 + 0.3 && a + w > t0 - 0.3);
        if (blocked) { a = blocked[1] + 0.9; k++; continue; }
        const tall = f < floors - 1 && hash2(a * 0.7 + i, f * 1.3 + 2) < 0.12;
        if (tall) tallAbove.push([a, a + w]);
        const wy0 = fy + 0.55, wy1 = fy + (tall ? 2 : 1) * fh - 0.55;
        const on = lit(i * 7 + a, f);
        B.fbox(F, a, a + w, wy0, wy1, 0, 0.06, on ? 0xfff0c0 : HC.glassLight, on ? G_LIT : G_GLASS);
        if (B.hero) {
          for (let m = a + 1.25; m < a + w - 0.4; m += 1.25) B.fbox(F, m - 0.04, m + 0.04, wy0, wy1, 0.06, 0.12, HC.charcoal, G_METAL);
          B.fbox(F, a, a + w, wy0 + (wy1 - wy0) * 0.62, wy0 + (wy1 - wy0) * 0.62 + 0.07, 0.06, 0.12, HC.charcoal, G_METAL);
          B.fbox(F, a - 0.18, a + w + 0.18, wy0 - 0.12, wy0, 0, 0.22, STONE_LIGHT, G_PLAIN, 0.03);
          // the stone surround: jambs and a head, a deep reveal round the glass
          B.fbox(F, a - 0.18, a, wy0, wy1, 0, 0.22, STONE_LIGHT, G_PLAIN, 0.03);
          B.fbox(F, a + w, a + w + 0.18, wy0, wy1, 0, 0.22, STONE_LIGHT, G_PLAIN, 0.03);
          B.fbox(F, a - 0.18, a + w + 0.18, wy1, wy1 + 0.16, 0, 0.22, STONE_LIGHT, G_PLAIN, 0.03);
        }
        a += w + 0.9 + hash2(k * 2.3 + i, f + a) * (B.hero ? 1.4 : 2.2);
        k++;
      }
      if (B.hero && f % 2 === 1) yield;
    }
    yield;
  }
}

// glass bands on the leaning facets of the crown: a frame in the plane of the facet (u along the edge, v up the slope)
function crownGlass(B, Rb, yb, Rt, yt, i) {
  const n = Rb.length, j = (i + 1) % n;
  const A0 = [Rb[i][0], yb, Rb[i][1]], A1 = [Rb[j][0], yb, Rb[j][1]], T0 = [Rt[i][0], yt[i], Rt[i][1]], T1 = [Rt[j][0], yt[j], Rt[j][1]];
  const L = Math.hypot(A1[0] - A0[0], A1[2] - A0[2]);
  if (L < 6) return;
  const u = [(A1[0] - A0[0]) / L, 0, (A1[2] - A0[2]) / L];
  const mb = [(A0[0] + A1[0]) / 2, yb, (A0[2] + A1[2]) / 2], mt = [(T0[0] + T1[0]) / 2, (T0[1] + T1[1]) / 2, (T0[2] + T1[2]) / 2];
  let v = [mt[0] - mb[0], mt[1] - mb[1], mt[2] - mb[2]];
  const du = v[0] * u[0] + v[2] * u[2];
  v = [v[0] - du * u[0], v[1], v[2] - du * u[2]];
  const S = Math.hypot(...v);
  v = v.map((c) => c / S);
  let F = frame(A0, u, v);
  // outward: the facet normal must point away from the centre
  if (F.n[0] * mb[0] + F.n[2] * mb[2] < 0) F = frame(A1, [-u[0], 0, -u[2]], v);
  const ta = (p) => (p[0] - F.o[0]) * F.u[0] + (p[2] - F.o[2]) * F.u[2];
  const a0 = Math.max(1.2, Math.min(ta(T0), ta(T1)) + 1.2), a1 = Math.min(L - 1.2, Math.max(ta(T0), ta(T1)) - 1.2);
  if (a1 - a0 < 2) return;
  for (const [s0, s1] of [[0.18, 0.36], [0.56, 0.7]]) {
    const on = lit(i * 3 + s0 * 10, yt[i]);
    B.fbox(F, a0, a1, S * s0, S * s1, 0.08, 0.15, on ? 0xfff0c0 : HC.glassLight, on ? G_LIT : G_GLASS);
    if (B.hero) for (let m = a0 + 1.5; m < a1 - 0.5; m += 1.5) B.fbox(F, m - 0.05, m + 0.05, S * s0, S * s1, 0.15, 0.2, HC.charcoal, G_METAL);
  }
}

export function* buildForum(B, P) {
  const k = P.h / 49;
  const O = forumOutline(P);
  const yP = 8.4 * k, yK = 12.6 * k, yC = 33.6 * k;
  // the plinth: glass, set back 5 m on the south (+z) and west sides (the overhang over the square), 2 m on the others
  const I = plinthRing(O, P);
  loft(B, I, 0, I, yP, HC.glassLight, G_GLASS, 0);
  // the soffit: a sloped underside from the plinth out to the full outline (the cantilever), dark stone
  loft(B, I, yP - 0.05, O, yK, STONE_DARK, G_PLAIN); // each volume starts a hair inside the one below (no doubled cap)
  yield;
  // plinth mullions and a transom, entrance canopies on the long sides
  for (let i = 0; i < I.length; i++) {
    const F = edgeFrame(I, i, 0);
    if (F.len < 2) continue;
    const step = B.hero ? 1.8 : 4.5;
    for (let a = step / 2; a < F.len - 0.2; a += step) B.fbox(F, a - 0.06, a + 0.06, 0, yP, 0, 0.14, HC.charcoal, G_METAL);
    B.fbox(F, 0, F.len, 4.2 * k, 4.2 * k + 0.12, 0, 0.14, HC.charcoal, G_METAL);
  }
  yield;
  // the body: one stone solid over the full outline, then the window bands
  loft(B, O, yK - 0.05, O, yC, STONE, G_PLAIN);
  yield* facade(B, O, yK, yC, 5);
  // the crown: the facets lean in, hardest at the west end; the roof climbs from 45,5 m (west) to the top (east)
  const T = crownRing(O, P);
  const roofY = roofLine(T, k);
  const yT = T.map(([x]) => roofY(x));
  loft(B, O, yC - 0.05, T, yT, STONE_LIGHT, G_PLAIN);
  for (let i = 0; i < O.length; i++) crownGlass(B, O, yC, T, yT, i);
  yield;
  // the roof: a parapet along the sloping edge, the roof terrace at the high east end with a glass parapet and planters
  for (let i = 0; i < T.length; i++) {
    const j = (i + 1) % T.length;
    const F = edgeFrame(T, i, 0);
    if (F.len < 0.5) continue;
    const startI = Math.hypot(F.o[0] - T[i][0], F.o[2] - T[i][1]) < 1e-6;
    const ys = startI ? yT[i] : yT[j], ye = startI ? yT[j] : yT[i];
    F.o = [F.o[0], ys, F.o[2]];
    B.ext([[0, -0.2], [F.len, ye - ys - 0.2], [F.len, ye - ys + 0.9], [0, 0.9]], F, -0.35, 0, STONE_DARK, G_PLAIN, 0.03);
  }
  // the roof terrace: a flat deck at the top of the slope (east), a glass parapet on three sides, planters
  let Tx1 = -Infinity; for (const p of T) Tx1 = Math.max(Tx1, p[0]);
  const sl = P.len / OUT_LEN, sw = P.wid / OUT_WID;
  const tx1 = Tx1 - 5 * sl, tx0 = tx1 - 16 * sl, tz0 = -3 * sw, tz1 = 11 * sw;
  const top = roofY(Tx1);
  const deck = [[tx0, tz0], [tx1, tz0], [tx1, tz1], [tx0, tz1]];
  loft(B, deck, deck.map(([x]) => roofY(x) - 0.4), deck, top, HC.wood, G_PLAIN, 0.05);
  for (const z of [tz0 + 0.04, tz1 - 0.04]) B.blk((tx0 + tx1) / 2, top, z, tx1 - tx0, 1.1, 0.08, 0, HC.glassLight, G_GLASS);
  B.blk(tx0 + 0.04, top, (tz0 + tz1) / 2, 0.08, 1.1, tz1 - tz0 - 0.2, 0, HC.glassLight, G_GLASS);
  if (B.hero) for (let a = tx0 + 2; a < tx1 - 1.5; a += 3.5) B.blk(a, top, (tz0 + tz1) / 2, 1.4, 0.55, 1.4, 0, HC.green, G_PLAIN, 0.1);
  yield;
}

// far: the outline as one solid with the leaning crown and the sloped roof (a few dozen triangles)
export function* farForum(B, P) {
  const k = P.h / 49;
  const O = forumOutline(P);
  const T = crownRing(O, P), roofY = roofLine(T, k);
  loft(B, plinthRing(O, P), 0, O, 12.6 * k, STONE_DARK, G_PLAIN);
  loft(B, O, 12.6 * k - 0.05, T, T.map(([x]) => roofY(x)), STONE, G_PLAIN);
  yield;
}
