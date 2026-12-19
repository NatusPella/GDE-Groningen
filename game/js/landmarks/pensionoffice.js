import { HC, G_PLAIN, G_BRICK, G_METAL, G_GLASS } from './herokit.js';
import { slabs, exposedWalls, prism, punchedSteps, punched, fitPitch, parapet, plant, mast, entrance, groundGlass, farSlabs } from './stad3kit.js';
import { STAD3 } from './stad3data.js';

// "Pensioenbureau Noord" (a dark-brick office block on the east side of the city, an open U of two end blocks and a low slab between
// them): the real BAG outline, a tall west block, a long 5-floor slab and a lower east wedge, dark brown-black brick with regular punched
// windows and a glass box on the corner of the tall block, glass ground floor, plant and a mast.
// Measured: outline from OSM/BAG, 15 floors (OSM), height 59 m (3D BAG max 59,35 m, median 18,6 m: the long slab is low). ESTIMATED:
// which part is the tall one, the heights of the east wedge, and the identification with the pension office itself (no sign was
// legible in the street photos; the building is the tallest office block at this spot). Colours from Mapillary street photos (CC BY-SA 4.0).
const D = STAD3.find((r) => r.id === 'pensioenbureau');
export const PENSIOENBUREAU = { id: 'pensioenbureau', realH: 59, sign: 'Pensioenbureau Noord', ring: D.ring };
export const PENSIOEN_CUTS = [-50.7, 46.1];
export const PENSIOEN_HEIGHTS = [55.4, 19.6, 31.4];
const BRICK = 0x41342f, ROOF = 0x4a4d52;

export function* buildPensioenbureau(B, P) {
  void P;
  const sl = slabs(D.ring, PENSIOEN_CUTS, PENSIOEN_HEIGHTS);
  const walls = [];
  for (const s of sl) for (const w of exposedWalls(s)) walls.push({ ...w, s });
  const o = { fh: 3.7, w: 1.25, h: 2.0, sill: 0.9, pitch: 2.6, margin: 1.4, frame: HC.steel, glass: HC.glass, first: null };
  const pitch = fitPitch(walls.map((w) => ({ ...w, lo: w.lo > 0 ? w.lo : 4.2 })), o, B.hero ? 1000 : 220);
  for (const [si, s] of sl.entries()) {
    prism(B, s.ring, 0, s.h - 0.3, BRICK, G_BRICK, 0.06);
    prism(B, s.ring, s.h - 0.3, s.h, ROOF, G_PLAIN, 0.03);
    const mine = walls.filter((w) => w.s === s);
    for (const w of mine) {
      yield* punchedSteps(B, w.F, w.L, w.lo > 0 ? w.lo : 4.2, w.hi - 0.3, { ...o, pitch, first: w.lo > 0 ? w.lo + 1.3 : 5.0 });
      if (w.lo === 0 && w.L > 6) groundGlass(B, w.F, w.L, 4.0, { margin: 1.2 });
      yield;
    }
    parapet(B, mine.map((w) => ({ ...w, hi: s.h })), s.h, { color: 0x5a4a44 });
    plant(B, s.ring, s.h, { count: si === 0 ? 2 : 3, seed: si + 21, maxH: 2.6 });
    yield;
  }
  // the glass box on the roof of the tall block (a staircase and lift house), corner side
  const t = sl[0];
  const xs = t.ring.map((p) => p[0]), zs = t.ring.map((p) => p[1]);
  const gx = (Math.min(...xs) + Math.max(...xs)) / 2, gz = Math.max(...zs) - 6;
  B.blk(gx, t.h, gz, 9, 3.6, 7, 0, 0x5d7480, G_GLASS);
  B.blk(gx, t.h + 3.6, gz, 9.6, 0.2, 7.6, 0, HC.charcoal, G_METAL);
  const mid = walls.filter((w) => w.s === sl[1] && w.lo === 0).sort((a, b) => b.L - a.L)[0];
  if (mid) entrance(B, mid.F, mid.L / 2, { w: 8, sign: 0x3c4044 });
  mast(B, gx + 5, t.h, gz - 1, 3.0);
  yield;
}
export function* farPensioenbureau(B, P) { void P; yield* farSlabs(B, D.ring, PENSIOEN_CUTS, [59, 19.6, 31.4], BRICK); }
