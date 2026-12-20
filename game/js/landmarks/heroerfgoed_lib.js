import { HC, G_PLAIN, G_BRICK, G_METAL, G_TILE, G_GLASS, G_LIT, wallFrame, windowPane, rectBox, rectBoxSteps, courses, cornice, band, louvre, disc, pinnacle, crockets, hip, farBlock } from './herokit.js';

// Erfgoed-hero's: gedeelde bouwstenen (docs/LANDMARKS-HERO-ERFGOED.md). Elk gebouw is een rij uit heroerfgoed_data.js (de echte
// omtrek in het lokale vlak, een rechthoekopdeling ervan en de hoogte) plus een kleine spec per gebouw (stijl, kleuren, toren,
// dak) in heroerfgoed_<groep>.js. De volumes volgen de rechthoeken van de opdeling, zodat de voetafdruk van het model de omtrek volgt.
// Lokaal vlak: x langs de lange as, z dwars, y omhoog, de oorsprong in het midden van de omhullende rechthoek.
// Samen spelen: statisch en deterministisch (geen willekeur buiten hash2 op de plaats); er gaat niets over het net.

export const REED = 0x8a7a4a; // riet
export const COL = {
  brickRed: 0xa4503a, brickBrown: 0x8c4a38, brickYellow: 0xc9ab72, brickPale: 0xc2a58a, tuff: 0xb8ad94, white: 0xe4ddcf, plaster: 0xdcd2bc, grey: 0x9a968c,
  tile: 0x9a4430, tileDark: 0x7e3626, slate: 0x4a525c, lead: 0x7c8387, copper: 0x7fae98, reed: REED, wood: 0x6b4a32, woodDark: 0x4b3424, green: 0x37603f,
};
const ROOFS = { tile: [COL.tile, G_TILE], tileDark: [COL.tileDark, G_TILE], slate: [HC.slate, G_PLAIN], lead: [COL.lead, G_PLAIN], reed: [COL.reed, G_TILE], copper: [COL.copper, G_METAL] };
export const roofOf = (k) => ROOFS[k] || ROOFS.tile;

const area = (r) => (r[1] - r[0]) * (r[3] - r[2]);
// the rectangles of the cover that are big enough to carry a wall (the data keeps the small ones as well), largest first,
// scaled to the footprint the game gives (the live outline differs from the data by a few centimetres)
export function usableRects(row, P, minSide = 0.9) {
  const sx = P.len / row.len, sz = P.wid / row.wid;
  return row.rects.map((r) => [r[0] * sx, r[1] * sx, r[2] * sz, r[3] * sz]).filter((r) => Math.min(r[1] - r[0], r[3] - r[2]) >= minSide && area(r) >= 2.5).sort((a, b) => area(b) - area(a));
}

// the strips of the outline too thin to carry a wall (buttresses, pilasters, little bays): brick posts with a cap, up to height h
export function thinRects(row, P, minSide = 0.9) {
  const sx = P.len / row.len, sz = P.wid / row.wid;
  return row.rects.map((r) => [r[0] * sx, r[1] * sx, r[2] * sz, r[3] * sz]).filter((r) => (Math.min(r[1] - r[0], r[3] - r[2]) < minSide || area(r) < 2.5) && Math.min(r[1] - r[0], r[3] - r[2]) >= 0.2 && Math.max(r[1] - r[0], r[3] - r[2]) <= 6.5 && area(r) >= 0.12);
}
export function posts(B, thin, h, color, stone, group = G_BRICK) {
  for (const r of thin) {
    const w = r[1] - r[0], d = r[3] - r[2], hh = Math.max(1.2, h);
    B.blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, w, hh * 0.86, d, 0, color, group, 0.05);
    B.blk((r[0] + r[1]) / 2, hh * 0.86, (r[2] + r[3]) / 2, w + 0.1, 0.18, d + 0.1, 0, stone, G_PLAIN, 0.03);
  }
}

// the part of side `side` of rect i (N: z = z0, S: z = z1, W: x = x0, E: x = x1) that another rect touches, as a fraction of the side
export function coveredFraction(rects, i, side) {
  const r = rects[i];
  const horiz = side === 'N' || side === 'S';
  const pos = side === 'N' ? r[2] : side === 'S' ? r[3] : side === 'W' ? r[0] : r[1];
  const a0 = horiz ? r[0] : r[2], a1 = horiz ? r[1] : r[3];
  let cov = 0;
  for (let j = 0; j < rects.length; j++) {
    if (j === i) continue;
    const q = rects[j];
    const qpos = horiz ? (side === 'N' ? q[3] : q[2]) : (side === 'W' ? q[1] : q[0]);
    if (Math.abs(qpos - pos) > 0.7) continue;
    const b0 = horiz ? q[0] : q[2], b1 = horiz ? q[1] : q[3];
    cov += Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  }
  return Math.min(1, cov / (a1 - a0));
}

// a volume on a rect with window walls; faces that another volume covers are left out. wall: { floors, w, h, kind, pitch, sillH, color }
export function volume(B, r, y0, y1, wall, rects, i, opts = {}) {
  const faces = {};
  for (const s of ['N', 'S', 'W', 'E']) faces[s] = coveredFraction(rects, i, s) > 0.95 ? null : (opts[s] === undefined ? ((s === 'N' || s === 'S' ? r[1] - r[0] : r[3] - r[2]) < 2.6 ? { plain: true, color: opts.color ?? wall.color } : wall) : opts[s]);
  const out = rectBox(B, r[0], r[1], r[2], r[3], y0, y1, faces, { plinth: opts.plinth ?? 0.9, t: Math.min(opts.t ?? 0.5, 0.45 * Math.min(r[1] - r[0], r[3] - r[2])), color: opts.color ?? wall.color ?? HC.brick, group: opts.group ?? G_BRICK, stone: opts.stone ?? HC.stone });
  B.blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, r[1] - r[0], 0.06, r[3] - r[2], 0, COL.woodDark, G_PLAIN); // the floor: the ground plan of the volume is a closed shape
  if (B.hero && opts.detail !== false) {
    for (const s of ['N', 'S', 'W', 'E']) if (out[s] && !(faces[s] && faces[s].plain)) glazing(B, out[s].F, out[s].wins, wall, wall.depth ?? 0.3);
    if (opts.quoins !== false) quoins(B, r, y0 + (opts.plinth ?? 0.9), y1, opts.stone ?? HC.stone, rects, i);
  }
  return out;
}

// volume as a generator: the same, but it yields between the faces (and every 30 m of a long wall), so a four-storey wall of windows is not one step
export function* volumeY(B, r, y0, y1, wall, rects, i, opts = {}) {
  const faces = {};
  for (const s of ['N', 'S', 'W', 'E']) faces[s] = coveredFraction(rects, i, s) > 0.95 ? null : (opts[s] === undefined ? ((s === 'N' || s === 'S' ? r[1] - r[0] : r[3] - r[2]) < 2.6 ? { plain: true, color: opts.color ?? wall.color } : wall) : opts[s]);
  const out = yield* rectBoxSteps(B, r[0], r[1], r[2], r[3], y0, y1, faces, { plinth: opts.plinth ?? 0.9, t: Math.min(opts.t ?? 0.5, 0.45 * Math.min(r[1] - r[0], r[3] - r[2])), color: opts.color ?? wall.color ?? HC.brick, group: opts.group ?? G_BRICK, stone: opts.stone ?? HC.stone });
  B.blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, r[1] - r[0], 0.06, r[3] - r[2], 0, COL.woodDark, G_PLAIN); // the floor
  if (B.hero && opts.detail !== false) {
    for (const s of ['N', 'S', 'W', 'E']) if (out[s] && !(faces[s] && faces[s].plain)) { glazing(B, out[s].F, out[s].wins, wall, wall.depth ?? 0.3); yield; }
    if (opts.quoins !== false) quoins(B, r, y0 + (opts.plinth ?? 0.9), y1, opts.stone ?? HC.stone, rects, i);
  }
  return out;
}

// glazing bars (roedenverdeling) in front of the panes of a window wall: wins = [[a, y centre], ...]
export function glazing(B, F, wins, spec, depth) {
  const w = spec.w ?? 1.2, h = spec.h ?? 2.2, rect = spec.kind === 'flat' ? h : h - (spec.kind === 'pointed' ? w * 0.9 : w / 2);
  const cols = w > 1.25 ? 4 : w > 0.8 ? 3 : 2, rows = Math.max(3, Math.round(rect / 0.4));
  for (const [a, yc] of wins) {
    const y0 = yc - h / 2;
    for (let c = 1; c < cols; c++) { const x = a - w / 2 + (w * c) / cols; B.fbox(F, x - 0.014, x + 0.014, y0 + 0.03, y0 + rect - 0.03, -depth + 0.02, -depth + 0.07, HC.frame, G_PLAIN); }
    for (let r = 1; r < rows; r++) { const y = y0 + (rect * r) / rows; B.fbox(F, a - w / 2 + 0.03, a + w / 2 - 0.03, y - 0.014, y + 0.014, -depth + 0.02, -depth + 0.07, HC.frame, G_PLAIN); }
  }
}

// quoins (hoekblokken): alternating long and short stones up the outer corners of a rect, a hair proud of the wall
export function quoins(B, r, y0, y1, color, rects, i) {
  if (Math.min(r[1] - r[0], r[3] - r[2]) < 3.0) return; // a small volume has no quoins (they would meet its neighbours' stones)
  const covered = (cx, cz) => rects.some((q, j) => j !== i && cx > q[0] - 0.3 && cx < q[1] + 0.3 && cz > q[2] - 0.3 && cz < q[3] + 0.3);
  const corners = [[r[0], r[2], 1, 1], [r[1], r[2], -1, 1], [r[1], r[3], -1, -1], [r[0], r[3], 1, -1]];
  for (const [x, z, sx, sz] of corners) {
    if (covered(x - sx * 0.35, z - sz * 0.35) || covered(x - sx * 0.35, z + sz * 0.35) || covered(x + sx * 0.35, z - sz * 0.35)) continue; // an inner corner or a corner shared with a neighbour: no quoins
    for (let k = 0, y = y0 + 0.2; y + 0.34 < y1 - 0.2; k++, y += 0.45) {
      const la = k % 2 ? 0.75 : 0.4, lb = k % 2 ? 0.4 : 0.75;
      B.blk(x + sx * (la / 2 - 0.02), y, z + sz * 0.1, la, 0.3, 0.24, 0, color, G_PLAIN, 0.06);
      B.blk(x + sx * 0.1, y + 0.03, z + sz * (lb / 2 - 0.02), 0.24, 0.27, lb, 0, color, G_PLAIN, 0.06);
    }
  }
}

// a gable roof over a rect (the ridge along the long side) in a roof material; rise in metres
export function roofOver(B, r, eave, rise, roof, { over = 0.4, ribStep: rs0 = 0.5, ribs = true } = {}) {
  const ribStep = rs0 * 0.7; // the tile lines on the slopes: dense, this is the hero level
  if (Math.min(r[1] - r[0], r[3] - r[2]) < 2.4) { // a strip too narrow for a ridge: a flat lead roof with a rim
    const lift = ((Math.round(r[0] * 10) + 3 * Math.round(r[2] * 10)) % 9 + 9) % 9 * 0.011; // neighbouring strips do not share one plane (z-fight)
    B.blk((r[0] + r[1]) / 2, eave + lift, (r[2] + r[3]) / 2, r[1] - r[0] + 0.3, 0.22, r[3] - r[2] + 0.3, 0, COL.lead, G_PLAIN, 0.05);
    return;
  }
  const alongZ = r[3] - r[2] > r[1] - r[0];
  const [c] = roofOf(roof);
  B.gable(r[0], r[1], r[2], r[3], eave, rise, c, { alongZ, over, ribStep, ribs });
}

// A square tower on rect t (or any [x0, x1, z0, z1]): a plinth, stages of brick with string courses, slit windows, a belfry with
// louvres, optional clock faces and corner turrets, then a cap: 'spire' | 'saddle' | 'tent' | 'flat' | 'lantern'.
// The apex is exactly at `top` (the real height).
export function* tower(B, t, top, spec = {}) {
  const { cap = 'spire', capH = null, wall = COL.brickRed, stone = HC.stone, stages = 3, kind = 'pointed', clock = false, corner = 'none', belfryH = null, ridgeAlongZ = true, spireColor = 'slate', pinnacles = false, bell = true } = spec;
  const mark = B.groups.map((g) => g.p.length); // for a leaning tower (spec.lean): every vertex added below is sheared at the end
  const cx = (t[0] + t[1]) / 2, cz = (t[2] + t[3]) / 2, hx = (t[1] - t[0]) / 2 - 0.15, hz = (t[3] - t[2]) / 2 - 0.15;
  const ch0 = capH ?? (cap === 'spire' ? Math.max(hx, hz) * 3.4 : cap === 'saddle' ? Math.max(hx, hz) * 1.0 : cap === 'tent' ? Math.max(hx, hz) * 1.7 : cap === 'lantern' ? Math.max(hx, hz) * 1.9 : 1.6);
  const ch = Math.min(ch0, top * 0.5); // a low church gets a squat cap
  const bodyTop = top - ch;
  const y0 = 0.9;
  B.blk(cx, 0, cz, hx * 2 + 0.3, y0, hz * 2 + 0.3, 0, stone, G_PLAIN, 0.04);
  const bH = belfryH ?? Math.min(bodyTop * 0.26, 7);
  const stageTop = [];
  for (let s = 1; s <= stages; s++) stageTop.push(y0 + ((bodyTop - bH - y0) * s) / stages);
  const body = [...stageTop, bodyTop];
  B.blk(cx, y0, cz, hx * 2, bodyTop - y0, hz * 2, 0, wall, G_BRICK, 0.05);
  const fr = () => [wallFrame(cx - hx, cz - hz, cx + hx, cz - hz, [cx, cz]), wallFrame(cx + hx, cz - hz, cx + hx, cz + hz, [cx, cz]), wallFrame(cx - hx, cz + hz, cx + hx, cz + hz, [cx, cz]), wallFrame(cx - hx, cz - hz, cx - hx, cz + hz, [cx, cz])];
  const F = fr();
  let prev = y0;
  yield;
  for (let s = 0; s < body.length; s++) {
    const yt = body[s], last = s === body.length - 1;
    for (const f of F) {
      const w = f.len;
      courses(B, f, 0.15, w - 0.15, prev + 0.3, yt - 0.4, { step: 0.9 });
      B.fbox(f, -0.08, w + 0.08, yt - 0.3, yt + 0.12, 0, 0.32, stone, G_PLAIN, 0.03); // string course
      if (!last) {
        if (s > 0 || stages === 1) windowPane(B, f, w / 2 - 0.4, prev + (yt - prev) * 0.3, 0.8, Math.min(2.4, (yt - prev) * 0.46), { kind, depth: 0.12, sill: true });
      } else {
        const lw = Math.min(1.4, w * 0.2);
        for (const o of w > 5 ? [-0.27, 0.27] : [0]) louvre(B, f, w / 2 + o * w, prev + 0.7, lw, Math.max(1.8, bH - 1.9), { depth: 0.2, kind: kind === 'flat' ? 'flat' : 'pointed' });
        if (clock) disc(B, f, w / 2, prev - 1.6 > y0 ? prev - 1.6 : prev + 0.4, Math.min(0.9, w * 0.17), 0, 0.14, HC.white, G_PLAIN, B.sides(20));
      }
    }
    prev = yt;
    yield;
  }
  if (spec.quoin && B.hero) quoins(B, [cx - hx - 0.15, cx + hx + 0.15, cz - hz - 0.15, cz + hz + 0.15], y0 + 0.3, bodyTop - 0.4, stone, [], -1);
  // corners: buttresses (gothic) or turrets
  if (corner === 'turret') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = cx + sx * (hx + 0.05), pz = cz + sz * (hz + 0.05), r = Math.min(0.5, hx * 0.1);
      B.frus(px, bodyTop - 3.2, pz, r, r, 3.2, B.sides(10), stone, G_PLAIN, 0, 0.04);
      B.frus(px, bodyTop, pz, r * 1.2, 0, r * 4, B.sides(10), HC.slate, G_PLAIN);
    }
  } else if (corner === 'buttress') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const h2 = bodyTop * 0.72;
      B.blk(cx + sx * (hx + 0.35), 0, cz + sz * (hz + 0.35), 0.9, h2, 0.9, 0, wall, G_BRICK, 0.05);
      B.blk(cx + sx * (hx + 0.35), h2, cz + sz * (hz + 0.35), 1.1, 0.3, 1.1, 0, stone, G_PLAIN, 0.03);
    }
  }
  const yTop = bodyTop;
  const [rc, rg] = roofOf(spireColor);
  if (cap === 'spire') {
    B.blk(cx, yTop, cz, hx * 2 + 0.4, 0.35, hz * 2 + 0.4, 0, stone, G_PLAIN, 0.03);
    B.pyr(cx, yTop + 0.35, cz, (hx + 0.1) * Math.SQRT2, (hz + 0.1) * Math.SQRT2, ch - 0.35 - 0.9, 4, rc, rg, Math.PI / 4, 0.04);
    B.frus(cx, top - 1.0, cz, 0.16, 0.0, 1.0, 6, HC.gold, G_METAL);
    if (pinnacles) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pinnacle(B, cx + sx * (hx - 0.1), cz + sz * (hz - 0.1), yTop + 0.35, Math.min(3.2, ch * 0.25), 0.28);
    if (B.hero) crockets(B, cx + hx * 0.9, yTop + 0.4, cz, cx, top - 1.2, cz, 7, 0.28, stone);
  } else if (cap === 'tent') {
    B.blk(cx, yTop, cz, hx * 2 + 0.5, 0.3, hz * 2 + 0.5, 0, stone, G_PLAIN, 0.03);
    B.pyr(cx, yTop + 0.3, cz, (hx + 0.35) * Math.SQRT2, (hz + 0.35) * Math.SQRT2, ch - 0.3 - 0.9, 4, rc, rg, Math.PI / 4, 0.04);
    B.frus(cx, top - 1.0, cz, 0.14, 0, 1.0, 6, HC.gold, G_METAL);
  } else if (cap === 'saddle') {
    B.blk(cx, yTop, cz, hx * 2 + 0.4, 0.3, hz * 2 + 0.4, 0, stone, G_PLAIN, 0.03);
    // gable ends: the stepped-brick ends of the saddle roof are part of the wall: a prism whose ends are the gables
    B.gable(cx - hx - 0.2, cx + hx + 0.2, cz - hz - 0.2, cz + hz + 0.2, yTop + 0.3, ch - 0.3 - 0.8, rc, { alongZ: ridgeAlongZ, over: 0.15, ribStep: 0.45 });
    B.frus(cx, top - 0.9, cz, 0.13, 0, 0.9, 6, HC.gold, G_METAL);
  } else if (cap === 'lantern') {
    B.blk(cx, yTop, cz, hx * 2 + 0.4, 0.3, hz * 2 + 0.4, 0, stone, G_PLAIN, 0.03);
    B.frus(cx, yTop + 0.3, cz, hx * 0.8, hx * 0.8, ch * 0.28, B.sides(12), stone, G_PLAIN, 0, 0.03);
    B.frus(cx, yTop + 0.3 + ch * 0.28, cz, hx * 0.9, 0.5, ch * 0.5, B.sides(12), rc, rg, 0, 0.04);
    B.frus(cx, top - 0.9, cz, 0.13, 0, 0.9, 6, HC.gold, G_METAL);
  } else { // flat: a parapet and a flagpole
    B.blk(cx, yTop, cz, hx * 2 + 0.5, 0.5, hz * 2 + 0.5, 0, stone, G_PLAIN, 0.03);
    B.frus(cx, yTop + 0.5, cz, 0.06, 0.06, top - yTop - 0.5, 6, HC.steel, G_METAL);
  }
  if (spec.lean) { // a leaning tower (the Walfriduskerk of Bedum): shear the tower by lean[0], lean[1] m at the top; the foot stays put, the solids stay closed
    for (let i = 0; i < B.groups.length; i++) { const p = B.groups[i].p; for (let k = mark[i]; k < p.length; k += 3) { p[k] += (spec.lean[0] * p[k + 1]) / top; p[k + 2] += (spec.lean[1] * p[k + 1]) / top; } }
  }
  void bell; void G_GLASS; void G_LIT; void cornice; void band; void hip;
  yield;
}

// A far silhouette from the rects: blocks, roofs and the tallest thing as a spike.
export function* farRects(B, rects0, eave, rise, towerAt, top) {
  const rects = rects0.slice(0, 6); // the far level is a handful of blocks
  for (const r of rects) {
    const h = r === rects[0] ? eave : eave * 0.8;
    B.blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, r[1] - r[0], h, r[3] - r[2], 0, HC.brick, G_BRICK);
    B.gable(r[0], r[1], r[2], r[3], h, r === rects[0] ? rise : rise * 0.8, HC.slate, { alongZ: r[3] - r[2] > r[1] - r[0], over: 0.1, ribs: false });
  }
  if (towerAt) {
    B.blk(towerAt[0], 0, towerAt[1], towerAt[2], top * 0.72, towerAt[2], 0, HC.brick, G_BRICK);
    B.frus(towerAt[0], top * 0.72, towerAt[1], towerAt[2] * 0.72, 0, top * 0.28, 4, HC.slate, G_PLAIN, Math.PI / 4);
  }
  yield;
}
export { farBlock };

// the z-extent of the outline at x (the widest cut of the polygon by the vertical line x)
export function widthAt(poly, x) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
    const z = a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
    if (z < lo) lo = z; if (z > hi) hi = z;
  }
  return hi > lo ? hi - lo : 0;
}
// which end of the long axis carries the tower: the wider end (the choir or apse is the narrower one); -1 or +1
export function wideEnd(row) {
  const L = row.len, a = widthAt(row.poly, -L / 2 + L * 0.06), b = widthAt(row.poly, L / 2 - L * 0.06);
  return b > a + 0.4 ? 1 : -1;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// a small deterministic hash of an id (the same for every player): picks one of several colours or options for buildings without a hand-made spec
export const idHash = (id) => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; };
export const pick = (id, list, salt = 0) => list[(idHash(id) + salt * 7919) % list.length];
