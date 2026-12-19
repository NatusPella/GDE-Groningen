import { HC, G_PLAIN, G_BRICK, G_METAL, cornice, band, stepGable, turret, hip, wallFrame, pilaster } from './herokit.js';
import { COL, pick, usableRects, thinRects, posts, volume, volumeY, roofOver, roofOf, tower, farRects, clamp, coveredFraction } from './heroerfgoed_lib.js';

// Erfgoed-hero's, borgen, kastelen en landhuizen (docs/LANDMARKS-HERO-ERFGOED.md). Volumes op de rechthoeken van de echte omtrek, de
// hoofdvleugel met een schilddak (of zadeldak), ramen met luiken, kroonlijst, schoorstenen, dakkapellen, hoektorens, trapgevels,
// een zijtoren of een belvedère: wat het gebouw kenmerkt zit in de spec. De top van het dak (of de toren) ligt op de echte hoogte.

function* buildBorg(row, S, B, P) {
  const H = P.h;
  const rs = usableRects(row, P);
  if (!rs.length) return;
  const main = rs[0];
  const floors = S.floors ?? 2;
  const eave = Math.min(S.eave ?? floors * 3.5 + 0.9, H * 0.66);
  const mW = Math.min(main[1] - main[0], main[3] - main[2]);
  const wallC = S.wall ?? COL.brickRed, trim = S.trim ?? HC.stone;
  const win = { floors, w: S.winW ?? 1.15, h: S.winH ?? 2.1, kind: S.winKind ?? 'flat', pitch: S.pitch ?? 3.1, sillH: 0.95, margin: 1.1, color: wallC, stone: trim, depth: 0.3, ...(S.window || {}) };
  win.h = Math.min(win.h, (eave - 0.9) / floors - 0.9);
  let ti = -1, tRect = null;
  if (S.tower) {
    if (S.tower.rect !== undefined) { ti = S.tower.rect; tRect = rs[ti]; }
    else { // a tower built into an end of the main wing
      const tw = S.tower.w ?? Math.min(6.5, mW * 0.7), end = S.tower.end ?? 1, alongX0 = main[1] - main[0] >= main[3] - main[2];
      const cx0 = (main[0] + main[1]) / 2, cz0 = (main[2] + main[3]) / 2;
      tRect = alongX0 ? [end > 0 ? main[1] - tw : main[0], end > 0 ? main[1] : main[0] + tw, cz0 - tw / 2, cz0 + tw / 2] : [cx0 - tw / 2, cx0 + tw / 2, end > 0 ? main[3] - tw : main[2], end > 0 ? main[3] : main[2] + tw];
    }
  }
  const ridgeRise = (r, e) => Math.min(H - e, Math.min(r[1] - r[0], r[3] - r[2]) * (S.roofPitch ?? 0.5));
  const mainRise = H - eave;
  const roofKind = S.roofKind ?? 'hip';
  const shutter = S.shutters;
  const mf = yield* volumeY(B, main, 0, eave, win, rs, 0, { color: wallC, stone: trim, plinth: S.plinth ?? 0.9, detail: S.light ? false : undefined });
  yield;
  for (let i = 1; i < rs.length; i++) {
    const r = rs[i];
    if (i === ti) continue;
    const e2 = Math.max(3.6, eave * (S.wingEave ?? 0.9)), rr = Math.min(ridgeRise(r, e2), mainRise * 0.9);
    volume(B, r, 0, e2, { ...win, floors: Math.max(1, Math.round(floors * (e2 / eave))) }, rs, i, { color: wallC, stone: trim, plinth: S.plinth ?? 0.9, detail: S.light ? false : undefined });
    if (Math.min(r[1] - r[0], r[3] - r[2]) >= 2.4 && (S.wingRoof === 'hip' || (S.wingRoof === undefined && roofKind === 'hip'))) hip(B, r[0] - 0.4, r[1] + 0.4, r[2] - 0.4, r[3] + 0.4, e2, rr, roofOf(S.roof ?? 'tile')[0], { alongZ: r[3] - r[2] > r[1] - r[0], group: roofOf(S.roof ?? 'tile')[1] });
    else roofOver(B, r, e2, rr, S.roof ?? 'tile', { over: 0.4, ribStep: 0.45 });
    yield;
  }
  // roof of the main wing: hip or gable, the ridge on the real height
  const [rcol, rgrp] = roofOf(S.roof ?? 'tile');
  const alongZ = main[3] - main[2] > main[1] - main[0];
  if (roofKind === 'hip') {
    hip(B, main[0] - 0.5, main[1] + 0.5, main[2] - 0.5, main[3] + 0.5, eave, mainRise, rcol, { alongZ, group: rgrp });
    if (B.hero) {
      // tile courses on the two long slopes of the hip: thin slabs parallel to the ridge every ~0.45 m of slope
      const w = alongZ ? main[1] - main[0] : main[3] - main[2], l = alongZ ? main[3] - main[2] : main[1] - main[0];
      const cxm = (main[0] + main[1]) / 2, czm = (main[2] + main[3]) / 2;
      const hw = w / 2 + 0.5, slope = Math.hypot(hw, mainRise), rows = Math.max(3, Math.floor(slope / 0.3) - 1);
      for (let k = 1; k <= rows; k++) {
        const t = k / (rows + 1), len = Math.max(0.6, l + 1 - 2 * hw * t);
        for (const s of [-1, 1]) {
          const off = s * hw * (1 - t), y = eave + mainRise * t - 0.02;
          B.blk(alongZ ? cxm + off : cxm, y, alongZ ? czm : czm + off, alongZ ? 0.22 : len, 0.07, alongZ ? len : 0.22, 0, rcol, G_PLAIN, 0.12);
        }
      }
    }
  } else roofOver(B, main, eave, mainRise, S.roof ?? 'tile', { over: 0.5, ribStep: 0.45 });
  yield;
  // cornice, shutters and the door on the main wing
  const cx = (main[0] + main[1]) / 2, cz = (main[2] + main[3]) / 2;
  for (const key of ['N', 'S', 'W', 'E']) {
    const m = mf[key];
    if (!m || coveredFraction(rs, 0, key) > 0.3) continue;
    const f = m.F;
    if (B.hero) cornice(B, f, 0, f.len, eave, { h: 0.6, d: 0.55, dentil: 0.34, color: trim });
    if (B.hero && shutter) for (const [a, y] of m.wins) {
      B.fbox(f, a - win.w / 2 - 0.52, a - win.w / 2 - 0.04, y - win.h / 2 - 0.05, y + win.h / 2 + 0.05, 0, 0.07, shutter, G_PLAIN, 0.08);
      B.fbox(f, a + win.w / 2 + 0.04, a + win.w / 2 + 0.52, y - win.h / 2 - 0.05, y + win.h / 2 + 0.05, 0, 0.07, shutter, G_PLAIN, 0.08);
    }
    if (B.hero && S.door !== false && key === (alongZ ? 'W' : 'S') && f.len > 4) {
      const a = f.len / 2;
      B.fbox(f, a - 1.5, a + 1.5, 0.12, 3.4, 0, 0.3, trim, G_PLAIN, 0.03);
      B.fbox(f, a - 1.0, a + 1.0, 0.12, 2.9, 0.05, 0.12, HC.door, G_PLAIN);
      for (let s = 0; s < 4; s++) B.fbox(f, a - 1.6 - s * 0.2, a + 1.6 + s * 0.2, 0, (4 - s) * 0.16, 0, 0.7 + s * 0.3, HC.stone, G_PLAIN, 0.03);
    }
    if (S.pilasters && B.hero && f.len > 8) for (const a of [0.35, f.len - 0.35]) pilaster(B, f, a, 0.6, 0.9, eave, 0.18, trim);
  }
  if (B.hero) posts(B, thinRects(row, P), eave * 0.9, wallC, trim);
  // step gables (trapgevels) on the short ends of the main wing
  if (S.stepGables) {
    for (const key of alongZ ? ['N', 'S'] : ['W', 'E']) {
      const m = mf[key];
      if (m) stepGable(B, m.F, m.F.len / 2, Math.min(m.F.len - 0.4, mW), eave, S.stepGables, Math.min(0.9, mainRise / (S.stepGables + 1)), wallC, 0.5, trim);
    }
  }
  yield;
  // corner turrets
  if (S.turrets) {
    const corners = [[main[0], main[2]], [main[1], main[2]], [main[1], main[3]], [main[0], main[3]]];
    const r = S.turretR ?? 1.3;
    for (let k = 0; k < 4; k++) {
      if (S.turrets !== 'all' && !S.turrets.includes(k)) continue;
      const [px, pz] = corners[k];
      turret(B, px + (k === 0 || k === 3 ? 0.35 : -0.35), pz + (k < 2 ? 0.35 : -0.35), eave * 0.35, eave + (S.turretUp ?? 0.6), r, { wall: wallC, roof: roofOf(S.turretRoof ?? 'slate')[0], group: G_BRICK, roofH: Math.min(r * 3.6, H * 0.95 - eave - 1.2) });
    }
  }
  // dormers and chimneys
  if (B.hero && roofKind === 'hip' && S.dormers && mainRise >= 4.5) {
    const l = alongZ ? main[3] - main[2] : main[1] - main[0], w = alongZ ? main[1] - main[0] : main[3] - main[2];
    const n = S.dormers;
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
      const a = -l / 2 + ((k + 0.5) * l) / n, t = 0.5;
      const off = s * (w / 2) * (1 - t * 0.9), y = eave + mainRise * t * 0.85;
      const px = alongZ ? cx + off : cx + a, pz = alongZ ? cz + a : cz + off;
      B.blk(px, y - 0.2, pz, alongZ ? 1.0 : 1.5, 1.7, alongZ ? 1.5 : 1.0, 0, trim, G_PLAIN, 0.04);
      B.gable(px - (alongZ ? 0.5 : 0.75), px + (alongZ ? 0.5 : 0.75), pz - (alongZ ? 0.75 : 0.5), pz + (alongZ ? 0.75 : 0.5), y + 1.5, 0.7, rcol, { alongZ: !alongZ, over: 0.15, ribStep: 0.35 });
    }
  }
  if (S.chimneys !== 0) {
    const l = alongZ ? main[3] - main[2] : main[1] - main[0];
    for (const t of S.chimneys === undefined ? [-0.28, 0.28] : S.chimneys) {
      const px = alongZ ? cx : cx + t * l, pz = alongZ ? cz + t * l : cz;
      const base = eave + mainRise * 0.55;
      B.blk(px, base, pz, 0.9, Math.max(0.5, H - 0.25 - base), 0.9, 0, COL.brickBrown, G_BRICK, 0.06);
      B.blk(px, H - 0.25, pz, 1.1, 0.25, 1.1, 0, trim, G_PLAIN);
    }
  }
  yield;
  // side tower and belvedere
  if (S.tower && tRect) yield* tower(B, tRect, H, { stages: 2, kind: 'flat', wall: wallC, stone: trim, ...S.tower });
  if (S.belvedere) {
    const bh = S.belvedere, bw = Math.min(mW * 0.28, 5);
    const by = eave + mainRise * 0.62;
    B.blk(cx, by, cz, bw, H - by - bh, bw, 0, S.trimWall ?? trim, G_PLAIN, 0.04);
    B.pyr(cx, H - bh, cz, bw * 0.62, bw * 0.62, bh - 0.4, 4, rcol, rgrp, Math.PI / 4);
    B.frus(cx, H - 0.5, cz, 0.1, 0, 0.5, 6, HC.gold, G_METAL);
    if (B.hero) for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) B.blk(cx + ox * bw * 0.5, by + 0.5, cz + oz * bw * 0.5, ox ? 0.06 : bw * 0.5, Math.max(1, H - by - bh - 1), oz ? 0.06 : bw * 0.5, 0, HC.glass, 2);
  }
  yield;
  void band; void wallFrame; void clamp;
}

function* farBorg(row, S, B, P) {
  const rs = usableRects(row, P);
  if (!rs.length) { yield; return; }
  const eave = Math.min(S.eave ?? (S.floors ?? 2) * 3.5 + 0.9, P.h * 0.66);
  yield* farRects(B, rs, eave, P.h - eave, null, P.h);
}

export const BORGEN = {
  menkemaborg: { floors: 3, wall: COL.brickRed, roof: 'slate', turrets: 'all', turretR: 1.5, turretRoof: 'tile', stepGables: 4, shutters: 0xf0ece0, dormers: 2, trim: COL.white, roofPitch: 0.55 },
  fraeylemaborg: { floors: 2, wall: COL.plaster, roof: 'slate', belvedere: 4.5, shutters: 0x3a6a4a, dormers: 3, trim: COL.white, pilasters: true, chimneys: [-0.34, 0.34] },
  verhildersum: { door: false, floors: 2, wall: COL.brickRed, roof: 'tile', tower: { end: 1, w: 6, cap: 'lantern', stages: 2, kind: 'flat' }, stepGables: 3, shutters: 0xe8e2d0, trim: COL.white, roofKind: 'gable', chimneys: [-0.3, 0.3] },
  allersmaborg: { floors: 2, wall: COL.brickRed, roof: 'tile', shutters: 0x2f4f3a, dormers: 2, trim: COL.white },
  piloersemaborg: { floors: 2, wall: COL.brickBrown, roof: 'tile', stepGables: 3, shutters: 0x7a2f26, dormers: 2, trim: HC.stone },
  ekenstein: { floors: 2, wall: COL.brickRed, roof: 'tile', turrets: [0, 2], turretR: 1.6, stepGables: 3, shutters: 0x7a2f26, trim: HC.stone },
  coendersborg: { floors: 2, wall: COL.plaster, roof: 'slate', shutters: 0x2f4f3a, dormers: 2, trim: COL.white, pilasters: true },
  ennemaborg: { floors: 3, wall: COL.brickRed, roof: 'tile', stepGables: 3, turrets: [0, 2], turretR: 1.0, trim: HC.stone, dormers: 1 },
  wedde: { floors: 3, wall: COL.brickBrown, roof: 'tile', turrets: 'all', turretR: 1.2, stepGables: 3, trim: HC.stone, shutters: 0x7a2f26 },
  ewsum: { floors: 2, wall: COL.brickBrown, roof: 'tile', trim: HC.stone, roofKind: 'gable', stepGables: 3, chimneys: 0 },
  huisteglimmen: { floors: 2, wall: COL.brickRed, roof: 'slate', turrets: [1, 3], turretR: 1.2, shutters: 0xe8e2d0, dormers: 2, trim: COL.white },
};

// a house without a hand-made spec: floors from the height, colours and roof from a hash of the id, a hip roof when the plan is wide
function autoBorg(row) {
  const H = row.hBag ?? 12, mn = Math.min(row.len, row.wid);
  return { floors: Math.max(1, Math.min(3, Math.round((H * 0.62) / 3.4))), wall: pick(row.id, [COL.brickRed, COL.brickBrown, COL.brickYellow, COL.plaster, COL.brickPale]), roof: pick(row.id, ['tile', 'slate', 'tile'], 1),
    light: row.area > 1100, roofKind: mn > 13 ? 'hip' : 'gable', dormers: mn > 11 ? 2 : 0, shutters: pick(row.id, [0x2f4f3a, 0x7a2f26, 0xe8e2d0, undefined], 2), trim: pick(row.id, [HC.stone, COL.white], 3), stepGables: mn <= 13 && row.len > 20 ? 3 : 0 };
}
export function borgEntry(row) {
  const S = BORGEN[row.id] || autoBorg(row);
  return {
    id: row.id, keys: row.key ? [row.key] : [], realH: S.h ?? Math.round((row.hBag ?? 14) * 2) / 2,
    build: (B, P) => buildBorg(row, S, B, P), far: (B, P) => farBorg(row, S, B, P),
  };
}
