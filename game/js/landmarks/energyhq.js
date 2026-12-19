import { HC, G_PLAIN, G_METAL, G_GLASS } from './herokit.js';
import { slabs, exposedWalls, prism, punchedSteps, punched, fitPitch, parapet, plant, mast, entrance, groundGlass, farSlabs } from './stad3kit.js';
import { STAD3 } from './stad3data.js';

// "Gasdienst Noord" (the real grid-operator head office on the south-west edge of the city; the game's nickname is the Apenrots):
// 9.500 m2 on the real BAG outline, 17 floors at the tallest, an ochre brick body that steps up in terraces towards the east end,
// small square punched windows, vertical blue glass strips on the corners of the tall parts, a double-height glass ground floor,
// a flat roof with plant and a mast. The sign board carries an invented name, no lettering, no logo.
// Measured (docs/LANDMARKS-STAD-3.md): outline and height from OSM/BAG (89 m; 3D BAG max 103,6 m incl. installations), colour OSM
// building:colour #ffd480 and street photos (Mapillary, CC BY-SA 4.0). ESTIMATED: the heights per terrace, the entrance position.
const D = STAD3.find((r) => r.id === 'gasdienst');
export const GASDIENST = { id: 'gasdienst', realH: 89, sign: 'Gasdienst Noord', ring: D.ring };
export const GASDIENST_CUTS = [-45, -12, 18, 46];
export const GASDIENST_HEIGHTS = [14, 26, 42, 64, 84];
const WALL = 0xe2aa72, ROOF = 0x6c7176, BLUE = 0x2f58a8, PARAPET = 0xc9b79a;

export function* buildGasdienst(B, P) {
  void P;
  const sl = slabs(D.ring, GASDIENST_CUTS, GASDIENST_HEIGHTS);
  const walls = [];
  for (const s of sl) for (const w of exposedWalls(s)) walls.push({ ...w, s });
  const o = { fh: 3.8, w: 1.35, h: 1.7, sill: 0.9, pitch: 3.0, margin: 1.6, frame: HC.white, glass: HC.glass, first: 0 };
  const pitch = fitPitch(walls.map((w) => ({ ...w, lo: w.lo > 0 ? w.lo : 4.4 })), { ...o, first: null }, B.hero ? 1050 : 220);
  for (const [si, s] of sl.entries()) {
    prism(B, s.ring, 0, s.h - 0.3, WALL, G_PLAIN, 0.05);
    prism(B, s.ring, s.h - 0.3, s.h, ROOF, G_PLAIN, 0.03);
    const mine = walls.filter((w) => w.s === s);
    for (const w of mine) {
      const first = w.lo > 0 ? w.lo + 1.3 : 5.4;
      yield* punchedSteps(B, w.F, w.L, w.lo > 0 ? w.lo : 4.4, w.hi - 0.3, { ...o, pitch, first });
      if (w.lo === 0 && w.L > 6) groundGlass(B, w.F, w.L, 4.3, { margin: 1.0 });
      yield;
      if (s.h >= 42 && w.L > 6) for (const a of [0, w.L - 1.2]) B.fbox(w.F, a, a + 1.2, w.lo > 0 ? w.lo : 4.4, w.hi - 0.3, 0, 0.22, BLUE, G_GLASS);
    }
    parapet(B, mine.map((w) => ({ ...w, hi: s.h })), s.h, { color: PARAPET });
    if (s.h >= 14) plant(B, s.ring, s.h, { count: si === sl.length - 1 ? 5 : 2, seed: si + 1, maxH: si === sl.length - 1 ? 3.0 : 2.4 });
    yield;
  }
  // the entrance: on the longest ground-floor wall of the middle terrace
  const mid = walls.filter((w) => w.s === sl[2] && w.lo === 0).sort((a, b) => b.L - a.L)[0];
  if (mid) entrance(B, mid.F, mid.L / 2, { w: 9, sign: 0x3c4044 });
  const top = sl[sl.length - 1];
  const c = top.ring.reduce((a, p) => [a[0] + p[0] / top.ring.length, a[1] + p[1] / top.ring.length], [0, 0]);
  mast(B, c[0] + 4, top.h, c[1], 5);
  yield;
}
export function* farGasdienst(B, P) { void P; yield* farSlabs(B, D.ring, GASDIENST_CUTS, GASDIENST_HEIGHTS.map((h, i) => (i === GASDIENST_HEIGHTS.length - 1 ? 89 : h)), WALL); }
