import { HC, G_PLAIN, G_BRICK, G_METAL, G_TILE, rectBox, wallFrame, windowPane, cornice, band, hip, courses, disc, farBlock } from './herokit.js';
import { SC, castColumn, steelPost, canopyDeck, truss, bench, bin, lampPost, timetable, signBoard, bikeRack } from './stationkit.js';

// Stations-hero: the station BUILDINGS (docs/STATIONS-HERO.md): the small regional station (streekstation) and the large station
// building (stationsgebouw, a main building with a central pavilion). One parametric builder per style:
//   S.wall   'stucco' (white render), 'brick' (red brick with cream arch trims), 'render' (1980s orange render)
//   S.roof   'hip' | 'gable' | 'flat' ; S.arch round-arched windows ; S.pavilion a taller central block with a cross gable
//   S.canopy 'cast' (cast-iron columns, glass roof), 'steel' (square posts), 'none' ; S.over how far the canopy reaches over the platform
//   S.lantern a ridge lantern (dakruiter) ; S.clock a clock on the platform face
// No operator logo; the sign boards carry the invented Noordrail colours and no text. Local frame: +z is the track side.
const WALL = {
  stucco: { color: SC.stucco, group: G_PLAIN, trim: HC.whiteStone },
  brick: { color: HC.brickRed, group: G_BRICK, trim: HC.stone },
  render: { color: SC.render, group: G_PLAIN, trim: SC.stuccoWarm },
};

export function makeStation(S0) {
  function* buildStation(B, P, S) {
    const W = WALL[S.wall] || WALL.brick;
    const hx = P.len / 2, hz = P.wid / 2, H = P.h;
    const flat = S.roof === 'flat';
    const rise = flat ? 0.5 : Math.min(H * 0.4, hz * (S.roof === 'hip' ? 0.9 : 1.0));
    const eave = H - rise - (S.roof === 'gable' ? 0.16 : 0);
    const floors = eave >= 6 ? 2 : 1;
    const floorH = eave / floors;
    const win = { w: 1.1, h: Math.min(2.1, floorH - 1.5), sillH: 0.9, kind: S.arch ? 'round' : 'flat', floors, pitch: 2.9, margin: 1.4, stone: W.trim, color: W.color, group: W.group };
    const pav = S.pavilion ? Math.min(P.len * 0.38, 18) : 0;
    const wingE = S.pavilion ? eave * 0.8 : eave;
    const wingF = S.pavilion ? Math.max(1, Math.round(wingE / floorH)) : floors;
    const wwin = { ...win, floors: wingF, h: Math.min(2.1, wingE / wingF - 1.5) };
    // main body: one box, or two wings and a pavilion
    const sidesOf = [];
    if (!pav) sidesOf.push(rectBox(B, -hx, hx, -hz, hz, 0, eave, { N: win, S: win, W: { ...win, cols: Math.max(1, Math.floor((P.wid - 1) / 2.8)) }, E: { ...win, cols: Math.max(1, Math.floor((P.wid - 1) / 2.8)) } }, { plinth: 0.9, stone: W.trim, color: W.color, group: W.group }));
    else {
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? -hx : pav, x1 = s < 0 ? -pav : hx;
        sidesOf.push(rectBox(B, x0, x1, -hz, hz, 0, wingE, { N: wwin, S: wwin, W: s < 0 ? { ...wwin, cols: 2 } : null, E: s < 0 ? null : { ...wwin, cols: 2 } }, { plinth: 0.9, stone: W.trim, color: W.color, group: W.group }));
        yield;
      }
      const pw = { ...win, cols: 3, w: 1.5, h: Math.min(3.2, floorH - 1.0), floors: floors };
      sidesOf.push(rectBox(B, -pav, pav, -hz, hz, 0, eave, { N: pw, S: pw, W: null, E: null }, { plinth: 0.9, stone: W.trim, color: W.color, group: W.group }));
    }
    yield;
    // string courses and cornices on the long faces
    for (const r of sidesOf) for (const key of ['N', 'S']) {
      if (!r[key]) continue;
      const f = r[key].F;
      cornice(B, f, 0, f.len, key === 'N' || !pav ? (pav ? wingE : eave) : eave, { h: 0.5, d: 0.5, color: W.trim });
      if (B.hero) { for (let a = 0.4; a < f.len - 0.4; a += 0.7) B.fbox(f, a, a + 0.18, (key === 'N' || !pav ? (pav ? wingE : eave) : eave) - 0.6, (key === 'N' || !pav ? (pav ? wingE : eave) : eave) - 0.05, 0.0, 0.42, W.trim, G_PLAIN, 0.03);
        band(B, f, 0, f.len, 1.0, 1.2, 0.08, W.trim); if (S.wall === 'brick') courses(B, f, 0.2, f.len - 0.2, 1.3, Math.min(eave, 3.0), { step: 0.9 }); }
    }
    if (B.hero && !pav) { // quoins: alternating corner stones up the four corners
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = 1.0, i = 0; y < eave - 0.5; y += 0.45, i++) {
        const w = i % 2 ? 0.7 : 0.45;
        B.blk(sx * (hx - w / 2 + 0.03), y, sz * (hz - 0.3 + 0.03), w, 0.4, 0.6, 0, W.trim, G_PLAIN, 0.03);
      }
    }
    yield;
    // roofs
    const tile = S.wall === 'stucco' ? SC.roofGrey : (S.roofColor ?? SC.roofTile);
    if (flat) {
      B.blk(0, eave, 0, P.len + 0.4, 0.5, P.wid + 0.4, 0, SC.concrete, G_PLAIN);
      B.blk(hx * 0.4, eave + 0.5, 0, 3.0, H - eave - 0.5, 2.4, 0, SC.concreteDark, G_PLAIN);
    } else if (S.roof === 'hip') {
      hip(B, -hx - 0.45, hx + 0.45, -hz - 0.45, hz + 0.45, eave, rise, tile, { group: G_TILE });
    } else if (!pav) {
      B.gable(-hx, hx, -hz, hz, eave, rise, tile, { over: 0.4, ribStep: 0.45 });
    } else {
      for (const s of [-1, 1]) B.gable(s < 0 ? -hx : pav, s < 0 ? -pav : hx, -hz, hz, wingE, Math.min(rise * 0.7, H - wingE - 0.2), tile, { over: 0.35, ribStep: 0.45 });
      B.gable(-pav, pav, -hz, hz, eave, rise, tile, { alongZ: true, over: 0.35, ribStep: 0.45 });
    }
    yield;
    // chimneys (top at the model height) and an optional ridge lantern
    if (!flat) for (const sx of [-0.55, 0.55]) { B.blk(sx * hx, eave, 0.0, 0.9, H - eave, 0.7, 0, HC.brickDark, G_BRICK, 0.05); B.blk(sx * hx, H - 0.14, 0.0, 1.05, 0.14, 0.85, 0, SC.concreteDark, G_PLAIN); }
    if (S.lantern && !flat) {
      const Lh = H - eave - 0.1;
      B.blk(0, eave + rise * 0.55 - 0.1, 0, 1.6, Math.min(Lh, 1.6), 1.2, 0, W.color, W.group);
    }
    yield;
    // entrance, platform side and street side: a door in a stone portal, a porch roof, the sign board
    if (!S.wing) for (const key of ['N', 'S']) {
      const f = (pav ? sidesOf[2] : sidesOf[0])[key].F;
      const a = f.len / 2 - 0.9;
      B.fbox(f, a - 0.25, a + 1.95, 0.9, 3.0, -0.02, 0.2, W.trim, G_PLAIN, 0.03);
      B.fbox(f, a, a + 1.7, 0.9, 2.9, 0.18, 0.26, HC.door, G_PLAIN, 0.05);
      if (B.hero) { B.fbox(f, a + 0.82, a + 0.88, 0.95, 2.85, 0.26, 0.3, HC.frame, G_PLAIN); B.fbox(f, a + 0.1, a + 1.6, 2.0, 2.04, 0.26, 0.3, HC.frame, G_PLAIN); }
      B.fbox(f, a - 0.6, a + 2.3, 3.0, 3.14, 0.0, 0.9, SC.steelGrey, G_METAL);
      yield;
    }
    // platform side: the canopy on columns over the platform, a clock, bench, lamp, timetable
    const over = Math.max(0, S.over || 0);
    if (S.canopy !== 'none' && over >= 0.8) {
      const yHi = Math.min(3.9, eave - 0.35), yLo = yHi - 0.55;
      const x0 = -hx + 0.4, x1 = hx - 0.4;
      yield* canopyDeck(B, x0, x1, hz - 0.1, hz + over, yHi, yLo, { t: 0.14, pitch: 1.25, glass: 0.62, color: S.canopy === 'steel' ? SC.steelGrey : SC.castGreen });
      const cols = Math.max(3, Math.round((x1 - x0) / 3.4));
      for (let i = 0; i <= cols; i++) { const x = x0 + 0.3 + (i / cols) * (x1 - x0 - 0.6); if (S.canopy === 'steel') steelPost(B, x, hz + over - 0.3, 0, yLo + 0.1); else castColumn(B, x, hz + over - 0.3, 0, yLo + 0.1); }
      if (B.hero && S.canopy === 'cast') truss(B, x0 + 0.3, x1 - 0.3, hz + over - 0.3, yLo - 0.2, yLo + 0.04, { step: 1.7 });
    } else if (over > 0.1) {
      B.blk(0, 0, hz + over * 0.5, P.len * 0.5, 0.12, over, 0, SC.concrete, G_PLAIN); // a doorstep strip
    }
    if (S.clock) {
      const f = (pav ? sidesOf[2] : sidesOf[0]).S.F;
      disc(B, f, f.len / 2, eave - 0.9, 0.55, 0.0, 0.1, HC.white, G_PLAIN, B.sides(20));
      disc(B, f, f.len / 2, eave - 0.9, 0.62, -0.02, 0.05, SC.steelGrey, G_METAL, B.sides(20));
    }
    yield;
    const zs = hz + Math.max(0.3, over) - 0.25; // the platform-side prop line: never beyond the canopy reach (the track clearance)
    if (B.hero && !S.wing) {
      for (const s of [-1, 1]) bench(B, s * hx * 0.5, zs - 0.2, 1.8, 0);
      bin(B, hx * 0.8, zs);
      timetable(B, -hx * 0.25, zs - 0.05);
      lampPost(B, hx * 0.65, zs, 4.4, 0.0, 0);
      signBoard(B, -hx * 0.8, zs, 0, 1.4, 0.7);
      bikeRack(B, -hx * 0.5, hx * 0.1, -hz - 1.3, { pitch: 0.4 });
      bikeRack(B, -hx * 0.5, hx * 0.1, -hz - 2.2, { pitch: 0.4 });
      lampPost(B, -hx * 0.55, -hz - 2.5, 4.4, 0.7, Math.PI / 2);
    } else if (!S.wing) {
      bench(B, 0, zs - 0.2, 1.8, 0);
    }
    yield;
  }
  // an L-, T- or U-shaped outline: the model is built as rectangles (P.rects, [cx, cz, len, wid, yaw] in the model plan; stations_rects.mjs),
  // the largest one is the main body with the canopy and the entrance, the others are wings under a lower roof
  return function* build(B, P) {
    if (!P.rects || !P.rects.length) { yield* buildStation(B, P, S0); return; }
    const limit = P.wid / 2 + (S0.over || 0);
    for (let i = 0; i < P.rects.length; i++) {
      const [cx, cz, l, w, yaw] = P.rects[i];
      B.xf = { cx, cz, c: Math.cos(yaw), s: Math.sin(yaw) };
      if (i === 0) yield* buildStation(B, { len: l, wid: w, h: P.h }, { ...S0, over: Math.max(0, Math.min(2.4, limit - (cz + w / 2))) });
      else yield* buildStation(B, { len: l, wid: w, h: P.h * 0.82 }, { ...S0, canopy: 'none', over: 0, clock: false, lantern: false, pavilion: false, wing: true });
    }
    B.xf = null;
  };
}

export function* farStation(B, P) { yield* farBlock(B, P, { frac: 0.62, roof: 0.34 }); }
