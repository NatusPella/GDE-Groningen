import { HC, G_PLAIN, G_METAL, G_GLASS } from './herokit.js';
import { slabs, exposedWalls, prism, growRing, ribbon, parapet, plant, mast, entrance, farSlabs, edgeFrames } from './stad3kit.js';
import { STAD3 } from './stad3data.js';

// "Studiedienst" (the real government study-finance office on the east side of the city, the Rijkskantoor Kempkensberg; the game's
// nickname is the Cruiseschip): a long curved slab on the real BAG outline, stepping up towards the east like decks of a ship: white
// curved floor plates (one per floor, flush with the outline) over a dark blue glass body set 0,45 m back, glazing with mullions and
// burning panes at night, a dark double-height ground floor, a plant deck and a mast on the highest deck.
// Measured: outline and height from OSM/BAG (92 m; 3D BAG max 98,9 m, median 48 m). Street photos (Mapillary, CC BY-SA 4.0): white
// bands, blue-black glass. ESTIMATED: the heights of the decks (the median of 3D BAG says half of the roof lies above 48 m).
const D = STAD3.find((r) => r.id === 'studiedienst');
export const STUDIEDIENST = { id: 'studiedienst', realH: 92, sign: 'Studiedienst', ring: D.ring };
export const STUDIEDIENST_CUTS = [-40, -2, 34];
export const STUDIEDIENST_HEIGHTS = [32.4, 46.8, 64.8, 86.4];
const WHITE = 0xe9e8e3, GLASS = 0x1f2f45, DARK = 0x262b30;
const FH = 3.6, INSET = 0.45;

export function* buildStudiedienst(B, P) {
  void P;
  const sl = slabs(D.ring, STUDIEDIENST_CUTS, STUDIEDIENST_HEIGHTS);
  for (const [si, s] of sl.entries()) {
    const body = growRing(s.ring, -INSET);
    prism(B, body, 0, s.h - 0.03, GLASS, G_GLASS, 0.02); // 3 cm under the top plate: no coplanar roofs
    // ground floor: dark and set back further; the plates are the white bands
    for (let y = 0, k = 0; y + FH <= s.h + 0.01; y += FH, k++) {
      const top = y + FH >= s.h - 0.01;
      if (B.hero || top || k % 3 === 2) prism(B, s.ring, y + FH - 0.5, y + FH, WHITE, G_PLAIN, 0.02); // mass level: a plate every third floor
      if (!top && B.hero && k % 2 === 0) yield;
    }
    prism(B, s.ring, 0, 0.35, DARK, G_PLAIN, 0); // the plinth
    const walls = exposedWalls(s);
    const shift = (F) => ({ ...F, o: [F.o[0] - F.n[0] * INSET, F.o[1], F.o[2] - F.n[2] * INSET] });
    for (const w of walls) {
      const lo = Math.max(w.lo, 0) + (w.lo > 0 ? 0 : FH);
      if (w.hi - lo < 2.5) continue;
      ribbon(B, shift(w.F), w.L, lo, w.hi - 0.5, { fh: FH, pitch: B.hero ? 1.7 : 3.4, margin: 0.5, mullion: HC.steel, panes: B.hero });
      yield;
    }
    parapet(B, walls.map((w) => ({ ...w, hi: s.h })), s.h, { color: WHITE, coping: WHITE, h: 0.8 });
    plant(B, s.ring, s.h, { count: si === sl.length - 1 ? 4 : 2, seed: si + 11, maxH: si === sl.length - 1 ? 3.0 : 2.4, color: HC.lead });
    yield;
  }
  // the entrance on the longest ground-floor wall of the second deck
  const walls2 = exposedWalls(sl[1]).filter((w) => w.lo === 0).sort((a, b) => b.L - a.L)[0];
  if (walls2) entrance(B, walls2.F, walls2.L / 2, { w: 8, h: 4.6, sign: 0x2a4a7a });
  const top = sl[sl.length - 1];
  const c = top.ring.reduce((a, p) => [a[0] + p[0] / top.ring.length, a[1] + p[1] / top.ring.length], [0, 0]);
  mast(B, c[0], top.h, c[1], 5.6);
  void edgeFrames;
  yield;
}
export function* farStudiedienst(B, P) { void P; yield* farSlabs(B, D.ring, STUDIEDIENST_CUTS, STUDIEDIENST_HEIGHTS.map((h, i) => (i === STUDIEDIENST_HEIGHTS.length - 1 ? 92 : h)), 0xdfe0e0); }
