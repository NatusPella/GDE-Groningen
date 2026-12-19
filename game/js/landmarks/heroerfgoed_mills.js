import { HC, G_PLAIN, G_BRICK, G_METAL, wallFrame, windowPane, balustrade } from './herokit.js';
import { COL, pick, usableRects, thinRects, posts, volume, roofOver } from './heroerfgoed_lib.js';

// Erfgoed-hero's, molens (docs/LANDMARKS-HERO-ERFGOED.md): een achtkant lichaam op de rechthoek van de omtrek, een stelling (galerij met
// hekwerk) bij een stellingmolen, een kap met askop en staart, vier roeden met hekwerk en een bord per wiek. De top van de bovenste wiek
// ligt op de echte hoogte; de wieken steken buiten de voetafdruk uit (dat staat in de entry: allow).
// De overige rechthoeken van de omtrek zijn schuren en een molenaarswoning met zadeldak.

function* buildMill(row, S, B, P) {
  const H = P.h;
  const rs = usableRects(row, P, 0.9);
  if (!rs.length) return;
  // the outline of a mill is its stage (stelling) or its ground floor: the body stands in the middle of the bounding box
  const cx = 0, cz = 0;
  const Rout = Math.min(P.len, P.wid) * 0.5 * (S.rout ?? 1.03);
  const r0 = S.type === 'stelling' ? Rout * 0.62 : Rout;
  const R = H * (S.sailR ?? 0.43); // the sail: from the axis to the tip
  const axisY = H - R;
  const stageY = S.type === 'stelling' ? axisY * (S.stageAt ?? 0.46) : 0;
  const bodyTop = axisY - (S.capH ?? Math.max(1.4, r0 * 0.5));
  const r1 = r0 * (S.taper ?? 0.62);
  void rs;
  const wallC = S.wall ?? COL.brickRed;
  const rAt = (y) => r0 - (r0 - r1) * ((y - Math.max(0.6, S.type === 'stelling' ? Math.max(3.2, stageY) : 0.6)) / Math.max(1, bodyTop - Math.max(0.6, S.type === 'stelling' ? Math.max(3.2, stageY) : 0.6)));
  // sheds and house on the other rects
  // the ground floor: for a stellingmolen all rects of the outline are one brick base up to the stage (flat platform under the body, gable roofs on the annexes);
  // for a ground sailer the round body stands on the ground and only the rects outside the circle are sheds
  const baseH = S.type === 'stelling' ? Math.max(3.2, stageY) : 0;
  const near = (r) => Math.hypot(Math.max(Math.abs(r[0]), Math.abs(r[1])), Math.max(Math.abs(r[2]), Math.abs(r[3]))) <= Rout * 1.08;
  const base = S.type === 'stelling' ? rs.filter((r) => Math.min(r[1] - r[0], r[3] - r[2]) >= 0.9) : rs.filter((r) => !near(r) && Math.min(r[1] - r[0], r[3] - r[2]) >= 2.2);
  for (let i = 0; i < base.length; i++) {
    const r = base[i], h = S.type === 'stelling' ? baseH : Math.min(S.shedH ?? 3.6, 3.6);
    const mn = Math.min(r[1] - r[0], r[3] - r[2]);
    volume(B, r, 0, h, { floors: 1, w: 0.9, h: 1.4, pitch: 3.2, sillH: 0.9, margin: 0.6, color: S.shedWall ?? S.wall ?? COL.brickBrown, depth: 0.25, t: 0.4 }, base, i, { t: 0.4, plinth: 0.4, color: S.shedWall ?? S.wall ?? COL.brickBrown });
    const centre = S.type === 'stelling' && (r[0] <= 0.5 && r[1] >= -0.5 && r[2] <= 0.5 && r[3] >= -0.5 || (r[1] - r[0]) * (r[3] - r[2]) > Math.PI * Rout * Rout * 0.35);
    if (centre) B.blk((r[0] + r[1]) / 2, h, (r[2] + r[3]) / 2, r[1] - r[0] + 0.3, 0.3, r[3] - r[2] + 0.3, 0, COL.woodDark, G_PLAIN);
    else roofOver(B, r, h, Math.min(2.4, mn * 0.5), S.shedRoof ?? 'tile', { over: 0.25, ribStep: 0.4 });
    yield;
  }
  if (B.hero) posts(B, thinRects(row, P), 3.0, S.shedWall ?? S.wall ?? COL.brickBrown, S.stone ?? HC.stone);
  // the body
  if (S.type === 'stelling') {
    B.frus(cx, baseH + 0.3, cz, r0, r1, bodyTop - baseH - 0.3, 8, wallC, S.group ?? G_BRICK, 0, 0.05);
  } else {
    B.frus(cx, 0, cz, r0 * 1.06, r0 * 1.02, 0.7, 8, S.stone ?? HC.stone, G_PLAIN, 0, 0.04);
    B.frus(cx, 0.6, cz, r0, r1, bodyTop - 0.6, 8, wallC, S.group ?? G_BRICK, 0, 0.05);
  }
  yield;
  // the stage: a railing ring round the body on the platform
  if (stageY > 0 && B.hero) {
    const rr = Math.min(Rout * 0.97, r0 + 1.9);
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
      const f = wallFrame(cx + Math.cos(a0) * rr, cz + Math.sin(a0) * rr, cx + Math.cos(a1) * rr, cz + Math.sin(a1) * rr, [cx, cz]);
      balustrade(B, f, 0.1, f.len - 0.1, baseH + 0.3, { h: 1.0, depth: 0.1, d: 0, color: COL.woodDark, step: 0.28 });
    }
  }
  // windows on the faces of the body, in two or three rows
  if (B.hero) {
    const rowsY = stageY > 0 ? [baseH + 2.0, (baseH + bodyTop) / 2 + 0.6, bodyTop - 3.0] : [bodyTop * 0.3, bodyTop * 0.62];
    for (const y of rowsY) {
      if (y + 1.3 > bodyTop) continue;
      for (let k = 0; k < 8; k += (k === 0 && S.door !== false ? 1 : 2)) {
        const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2, r = rAt(y);
        const f = wallFrame(cx + Math.cos(a0) * r, cz + Math.sin(a0) * r, cx + Math.cos(a1) * r, cz + Math.sin(a1) * r, [cx, cz]);
        if (k === 0 && y === rowsY[0] && stageY === 0) { B.fbox(f, f.len / 2 - 0.7, f.len / 2 + 0.7, 0, 2.3, 0, 0.12, HC.door, G_PLAIN); continue; }
        windowPane(B, f, f.len / 2 - 0.35, y, 0.7, 1.2, { kind: 'flat', depth: 0.12 });
      }
    }
  }
  yield;
  // the cap, the neck and the tail
  const capR = r1 * 1.12;
  B.frus(cx, bodyTop, cz, r1 * 1.08, capR, 0.3, 8, COL.woodDark, G_PLAIN, 0);
  B.frus(cx, bodyTop + 0.3, cz, capR, capR * 0.7, axisY - bodyTop + 0.2, B.sides(12), S.cap ?? COL.reed, G_PLAIN, 0, 0.05);
  B.frus(cx, axisY + 0.5, cz, capR * 0.7, 0, Math.min(1.6, capR), B.sides(12), S.cap ?? COL.reed, G_PLAIN, 0, 0.05);
  B.blk(cx, axisY - 0.3, cz + capR + 0.4, 0.7, 0.7, 1.2, 0, COL.woodDark, G_PLAIN);
  B.blk(cx, axisY - 0.15, cz - capR - (H * 0.28) / 2 + 0.1, 0.22, 0.22, H * 0.28, 0, COL.wood, G_PLAIN);
  if (B.hero) { // the tail: ladder rungs and the wind wheel
    for (let k = 0; k < 9; k++) B.blk(cx, axisY - 0.4, cz - capR - 0.6 - k * (H * 0.24 / 9), 0.7, 0.05, 0.06, 0, COL.wood, G_PLAIN);
    B.frus(cx, axisY - 0.5, cz - capR - H * 0.28 + 0.2, 0.55, 0.55, 0.06, 10, COL.wood, G_PLAIN, 0, 0.05);
  }
  yield;
  // the sails: four stocks in a cross, each with a lattice of rungs and a board
  const sz = cz + capR + 1.45;
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2; // 0: up, then clockwise
    const ux = Math.sin(a), uy = Math.cos(a);
    const mx = cx + ux * R / 2, my = axisY + uy * R / 2;
    if (q % 2 === 0) B.blk(cx, uy > 0 ? axisY : axisY - R, sz, 0.28, R, 0.2, 0, COL.woodDark, G_PLAIN, 0.05);
    else B.blk(ux > 0 ? cx : cx - R, axisY - 0.14, sz, R, 0.28, 0.2, 0, COL.woodDark, G_PLAIN, 0.05);
    const rungs = B.hero ? 20 : 4;
    for (let k = 0; k < rungs; k++) {
      const t = 0.18 + (0.8 * k) / rungs;
      const px = cx + ux * R * t, py = axisY + uy * R * t;
      if (q % 2 === 0) B.blk(px + 0.9, py - 0.04, sz + 0.1, 1.5, 0.08, 0.07, 0, COL.wood, G_PLAIN, 0.1);
      else B.blk(px - 0.04, py + 0.9, sz + 0.1, 0.08, 1.5, 0.07, 0, COL.wood, G_PLAIN, 0.1);
    }
    void mx; void my;
  }
  B.frus(cx, axisY - 0.0, sz + 0.05, 0.3, 0.3, 0.4, B.sides(10), HC.steel, G_METAL, 0, 0);
  yield;
}

function* farMill(row, S, B, P) {
  const rs = usableRects(row, P, 0.9);
  const main = rs[0] || [-3, 3, -3, 3];
  const cx = (main[0] + main[1]) / 2, cz = (main[2] + main[3]) / 2, r0 = Math.min(main[1] - main[0], main[3] - main[2]) * 0.5;
  B.frus(cx, 0, cz, r0, r0 * 0.6, P.h * 0.5, 8, S.wall ?? COL.brickRed, G_BRICK, 0);
  B.frus(cx, P.h * 0.5, cz, r0 * 0.7, 0, P.h * 0.08, 8, COL.reed, G_PLAIN);
  B.blk(cx, P.h * 0.57 - P.h * 0.43 / 2, cz + r0 * 0.7 + 1.4, 0.3, P.h * 0.43, 0.2, 0, COL.woodDark, G_PLAIN);
  yield;
}

export const MOLENS = {
  molenberg: { type: 'stelling', wall: COL.brickRed, stageAt: 0.5, shedWall: COL.brickBrown },
  molendijkstra: { type: 'stelling', wall: COL.brickPale, stageAt: 0.42 },
  // Mapillary (zichtbaar): een donker geteerd achtkant lichaam met een lichte stelling en wieken
  molenedens: { type: 'stelling', wall: 0x3d3029, group: G_PLAIN, stageAt: 0.4, sailR: 0.4, waarneming: 'lichaam donker geteerd' },
  hunsingo: { type: 'stelling', wall: 0x4b3b30, group: G_PLAIN, stageAt: 0.45 },
  westersemolen: { type: 'grond', wall: 0x4b3b30, group: G_PLAIN, cap: COL.reed, sailR: 0.46, taper: 0.55 },
  noordermolen: { type: 'grond', wall: COL.brickRed, sailR: 0.46, taper: 0.55 },
};

export function molenEntry(row) {
  // a mill without a hand-made spec: a small one is a ground sailer, a tall one a stage mill; colour from a hash of the id
  const S = MOLENS[row.id] || (row.hBag ?? 15) < 17 || row.area < 70 ? (MOLENS[row.id] || { type: 'grond', wall: pick(row.id, [COL.brickRed, 0x4b3b30, COL.brickPale]), taper: 0.58, sailR: 0.46 }) : { type: 'stelling', wall: pick(row.id, [COL.brickRed, COL.brickPale, 0x4b3b30]), stageAt: 0.42 };
  return {
    id: row.id, keys: row.key ? [row.key] : [], realH: S.h ?? Math.round((row.hBag ?? 20) * 2) / 2,
    build: (B, P) => buildMill(row, S, B, P), far: (B, P) => farMill(row, S, B, P),
    allow: Math.round((S.sailR ?? 0.43) * (row.hBag ?? 20)) + 2, tri0: [1500, 60000], tri1: [250, 6500],
  };
}
