import { HC, G_PLAIN, G_BRICK, G_METAL, G_TILE, G_GLASS, wallFrame, windowPane, cornice, courses, archSpandrels, louvre, stepGable } from './herokit.js';
import { COL, usableRects, volume, roofOver, clamp } from './heroerfgoed_lib.js';
import { borgEntry, BORGEN } from './heroerfgoed_manors.js';

// Erfgoed-hero's, poorten, torens en bijzondere bouwwerken (docs/LANDMARKS-HERO-ERFGOED.md): de poorten van de vesting Bourtange
// (een doorgang met rondboog door een baksteenmassa met dak), de watertoren, het Gotisch Huis (trapgevel) en het stoomgemaal (een
// hal met ronde ramen). Het Gotisch Huis en het stoomgemaal gebruiken de bouwer van de borgen (volumes, ramen, trapgevels).

function* buildGate(row, S, B, P) {
  const H = P.h, L = P.len, W = P.wid;
  const pw = Math.min(3.0, L * 0.34), ph = Math.min(3.4, H * 0.6);
  const wallC = S.wall ?? COL.brickRed;
  const eave = H * 0.72;
  // the passage runs through the width (z): two solid piers and a lintel, each the full depth of the gate; the faces are decorated on both sides
  const Fn = wallFrame(-L / 2, -W / 2, L / 2, -W / 2, [0, 0]), Fs = wallFrame(-L / 2, W / 2, L / 2, W / 2, [0, 0]);
  const a0 = L / 2 - pw / 2, a1 = L / 2 + pw / 2;
  B.fbox(Fn, 0, a0, 0, eave, -W, 0, wallC, G_BRICK, 0.06);
  B.fbox(Fn, a1, L, 0, eave, -W, 0, wallC, G_BRICK, 0.06);
  B.fbox(Fn, a0, a1, ph, eave, -W, 0, wallC, G_BRICK, 0.06);
  yield;
  if (B.hero) {
    for (const F of [Fn, Fs]) {
      const aa = F === Fn ? [a0, a1] : [L - a1, L - a0];
      courses(B, F, 0.1, aa[0] - 0.1, 0.5, eave - 0.3, { step: 0.5 });
      courses(B, F, aa[1] + 0.1, L - 0.1, 0.5, eave - 0.3, { step: 0.5 });
      B.fbox(F, aa[0] - 0.25, aa[0], 0, ph, 0, 0.18, HC.stone, G_PLAIN, 0.03);
      B.fbox(F, aa[1], aa[1] + 0.25, 0, ph, 0, 0.18, HC.stone, G_PLAIN, 0.03);
      B.fbox(F, aa[0] - 0.25, aa[1] + 0.25, ph, ph + 0.35, 0, 0.2, HC.stone, G_PLAIN, 0.03);
      cornice(B, F, 0, L, eave, { h: 0.5, d: 0.4, dentil: 0.36, color: HC.stone });
      for (const a of [L * 0.12, L * 0.88 - 0.7]) { B.fbox(F, a - 0.1, a + 0.8, eave * 0.5 - 0.12, eave * 0.5, 0, 0.16, HC.stone, G_PLAIN, 0.04); B.fbox(F, a, a + 0.7, eave * 0.5, eave * 0.5 + 1.3, 0, 0.05, HC.glass, G_GLASS); }
    }
  }
  // the ceiling of the passage and the roof
  B.blk(0, ph - 0.2, 0, pw, 0.2, W, 0, COL.woodDark, G_PLAIN);
  B.gable(-L / 2, L / 2, -W / 2, W / 2, eave, H - eave, S.roof === 'slate' ? HC.slate : COL.tile, { over: 0.45, ribStep: 0.35 });
  yield;
  void archSpandrels; void louvre; void stepGable; void clamp; void G_TILE;
}
function* farGate(row, S, B, P) {
  B.blk(0, 0, 0, P.len, P.h * 0.72, P.wid, 0, COL.brickRed, G_BRICK);
  B.gable(-P.len / 2, P.len / 2, -P.wid / 2, P.wid / 2, P.h * 0.72, P.h * 0.28, COL.tile, { over: 0.1, ribs: false });
  yield;
}

function* buildWaterTower(row, S, B, P) {
  const H = P.h;
  // the outline is the round ground floor (the pump house and the entrance), the shaft above it is narrower
  const cx = 0, cz = 0, R = Math.min(P.len, P.wid) * 0.5 * 0.97, r0 = R * 0.72;
  const baseH = Math.min(7.5, H * 0.2), tankY = H * 0.62, tankH = H * 0.2;
  B.frus(cx, 0, cz, R * 1.03, R * 1.0, 0.8, 16, HC.stone, G_PLAIN, 0, 0.04);
  B.frus(cx, 0.7, cz, R, R * 0.96, baseH - 0.7, 16, COL.brickRed, G_BRICK, 0, 0.05);
  B.frus(cx, baseH, cz, R * 1.04, R * 1.0, 0.35, 16, HC.stone, G_PLAIN, 0);
  B.frus(cx, baseH + 0.35, cz, R * 0.97, R * 0.95, 0.3, 16, COL.tileDark, G_TILE, 0);
  if (B.hero) {
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * Math.PI * 2, a1 = ((k + 1) / 16) * Math.PI * 2, rr = R * 0.985;
      const f = wallFrame(cx + Math.cos(a0) * rr, cz + Math.sin(a0) * rr, cx + Math.cos(a1) * rr, cz + Math.sin(a1) * rr, [cx, cz]);
      windowPane(B, f, f.len / 2 - 0.55, 1.5, 1.1, Math.min(3.6, baseH - 2.6), { kind: 'round', depth: 0.14 });
      courses(B, f, 0.1, f.len - 0.1, baseH - 1.0, baseH - 0.1, { step: 0.4 });
    }
  }
  yield;
  B.frus(cx, baseH + 0.65, cz, r0, r0 * 0.86, tankY - baseH - 0.65, 8, COL.brickRed, G_BRICK, 0, 0.05);
  if (B.hero) {
    for (let y = baseH + 3; y < tankY - 2.6; y += 4.5) for (let k = 0; k < 8; k++) {
      const rr = r0 - (r0 - r0 * 0.86) * ((y - baseH - 0.65) / (tankY - baseH - 0.65));
      const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
      const f = wallFrame(cx + Math.cos(a0) * rr, cz + Math.sin(a0) * rr, cx + Math.cos(a1) * rr, cz + Math.sin(a1) * rr, [cx, cz]);
      windowPane(B, f, f.len / 2 - 0.45, y, 0.9, 2.0, { kind: 'round', depth: 0.14 });
      courses(B, f, 0.1, f.len - 0.1, y + 2.6, y + 4.3, { step: 0.5 });
    }
    yield;
  }
  const rt = r0 * 1.35;
  B.frus(cx, tankY - 0.4, cz, rt * 1.04, rt * 1.04, 0.4, 16, HC.stone, G_PLAIN, 0);
  B.frus(cx, tankY, cz, rt, rt, tankH, B.sides(16), COL.brickYellow, G_BRICK, 0, 0.05);
  B.frus(cx, tankY + tankH, cz, rt * 1.08, rt * 1.03, 0.5, B.sides(16), HC.stone, G_PLAIN, 0);
  B.frus(cx, tankY + tankH + 0.5, cz, rt * 1.03, 0.45, H - tankY - tankH - 0.5 - 0.9, B.sides(16), COL.copper, G_METAL, 0, 0.04);
  B.frus(cx, H - 0.9, cz, 0.3, 0, 0.9, 6, HC.gold, G_METAL);
  if (B.hero) for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    B.blk(cx + Math.cos(a) * rt * 1.01, tankY + tankH * 0.35, cz + Math.sin(a) * rt * 1.01, 0.7, tankH * 0.38, 0.1, -a, HC.glass, k % 3 === 0 ? 5 : 2);
  }
  yield;
}
function* farWaterTower(row, S, B, P) {
  const r0 = Math.min(P.len, P.wid) * 0.34, cx = 0, cz = 0;
  B.frus(cx, 0, cz, r0, r0 * 0.86, P.h * 0.6, 8, COL.brickRed, G_BRICK, 0);
  B.frus(cx, P.h * 0.6, cz, r0 * 1.16, r0 * 1.16, P.h * 0.2, 8, COL.brickYellow, G_BRICK, 0);
  B.frus(cx, P.h * 0.8, cz, r0 * 1.2, 0, P.h * 0.2, 8, COL.copper, G_METAL, 0);
  yield;
}

const OVERIG = {
  friesepoort: { kind: 'gate', h: 6.5, wall: COL.brickRed },
  munsterseepoort: { kind: 'gate', h: 6.5, wall: COL.brickRed },
  watertoren: { kind: 'watertower' },
  gotischhuis: { kind: 'borg', spec: { floors: 4, wall: COL.brickRed, roof: 'tile', roofKind: 'gable', stepGables: 5, trim: HC.stone, chimneys: [0.2], winKind: 'pointed', winH: 2.6, winW: 1.0, pitch: 2.6, plinth: 0.6 } },
  stoomgemaal: { kind: 'borg', spec: { floors: 1, wall: COL.brickYellow, roof: 'slate', roofKind: 'gable', winKind: 'round', winH: 3.0, winW: 1.3, pitch: 3.4, trim: HC.stone, chimneys: 0, stepGables: 0 } },
};

const pw0 = (row) => Math.min(3.0, row.len * 0.34);
export function overigEntry(row) {
  const O = OVERIG[row.id];
  if (!O) return null;
  if (O.kind === 'borg') { BORGEN[row.id] = O.spec; return borgEntry(row); }
  const S = O;
  if (O.kind === 'gate') return { id: row.id, keys: row.key ? [row.key] : [], realH: S.h, build: (B, P) => buildGate(row, S, B, P), far: (B, P) => farGate(row, S, B, P), tri0: [1200, 60000], tri1: [40, 6500], open: [[-pw0(row) / 2, pw0(row) / 2, -row.wid / 2, row.wid / 2]] };
  return { id: row.id, keys: row.key ? [row.key] : [], realH: Math.round((row.hBag ?? 40) * 2) / 2, build: (B, P) => buildWaterTower(row, S, B, P), far: (B, P) => farWaterTower(row, S, B, P) };
}
