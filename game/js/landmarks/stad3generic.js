import { HC, G_PLAIN, G_METAL, G_GLASS } from './herokit.js';
import { slabs, exposedWalls, prism, growRing, punchedSteps, fitPitch, ribbon, parapet, plant, mast, entrance, groundGlass, farSlabs } from './stad3kit.js';
import { STAD3 } from './stad3data.js';

// Hero-landmarks stad 3: the data-driven office/institution model. One config per building (stepped slices along x on the real outline,
// a facade style, colours, roof, entrance); the shared pieces are in stad3kit.js. Two styles:
//   'punched': a solid wall (colour, group) with rows of punched windows in frames; ground floor glass.
//   'plates':  a glass body set back INSET m with a flush floor plate (colour) per floor and glazing with mullions and burning panes.
// Every number that is not from the map data is marked ESTIMATED in the config's comment and in docs/LANDMARKS-STAD-3.md.
export function makeOffice(cfg) {
  const D = STAD3.find((r) => r.id === cfg.id);
  const C = { fh: 3.6, mastH: 4, plantSeed: 1, inset: 0.45, ...cfg };
  const heights = C.heights;
  const win = { fh: C.fh, w: 1.3, h: 1.8, sill: 0.9, pitch: 3.0, margin: 1.5, frame: HC.steel, glass: HC.glass, first: null, ...(C.win || {}) };
  function* build(B, P) {
    void P;
    const sl = slabs(D.ring, C.cuts, heights);
    const top = sl.reduce((a, s) => (s.h > a.h ? s : a), sl[0]);
    if (C.style === 'plates') {
      for (const [si, s] of sl.entries()) {
        prism(B, growRing(s.ring, -C.inset), 0, s.h - 0.03, C.glassColor || 0x1f2f45, G_GLASS, 0.02);
        for (let y = 0, k = 0; y + C.fh <= s.h + 0.01; y += C.fh, k++) {
          const t = y + C.fh >= s.h - 0.01;
          if (B.hero || t || k % 3 === 2) prism(B, s.ring, y + C.fh - 0.5, y + C.fh, C.plateColor || 0xe9e8e3, G_PLAIN, 0.02);
          if (!t && B.hero && k % 2 === 0) yield;
        }
        prism(B, s.ring, 0, 0.35, 0x262b30, G_PLAIN, 0);
        const walls = exposedWalls(s);
        const shift = (F) => ({ ...F, o: [F.o[0] - F.n[0] * C.inset, F.o[1], F.o[2] - F.n[2] * C.inset] });
        for (const w of walls) {
          const lo = Math.max(w.lo, 0) + (w.lo > 0 ? 0 : C.fh);
          if (w.hi - lo < 2.5) continue;
          ribbon(B, shift(w.F), w.L, lo, w.hi - 0.5, { fh: C.fh, pitch: B.hero ? (C.mullion || 1.7) : 3.4, margin: 0.5, mullion: HC.steel, panes: B.hero });
          yield;
        }
        parapet(B, walls.map((w) => ({ ...w, hi: s.h })), s.h, { color: C.plateColor || 0xe9e8e3, coping: C.plateColor || 0xe9e8e3, h: 0.8 });
        plant(B, s.ring, s.h, { count: s === top ? 4 : 2, seed: si + C.plantSeed, maxH: s === top ? 3 : 2.4, color: HC.lead });
        yield;
      }
    } else {
      const walls = [];
      for (const s of sl) for (const w of exposedWalls(s)) walls.push({ ...w, s });
      const pitch = fitPitch(walls.map((w) => ({ ...w, lo: w.lo > 0 ? w.lo : C.ground + 0.3 })), win, B.hero ? (C.maxWins || 1000) : 220);
      for (const [si, s] of sl.entries()) {
        prism(B, s.ring, 0, s.h - 0.3, C.wall[0], C.wall[1], 0.05);
        prism(B, s.ring, s.h - 0.3, s.h, C.roof || 0x6c7176, G_PLAIN, 0.03);
        const mine = walls.filter((w) => w.s === s);
        for (const w of mine) {
          yield* punchedSteps(B, w.F, w.L, w.lo > 0 ? w.lo : C.ground + 0.3, w.hi - 0.3, { ...win, pitch, first: w.lo > 0 ? w.lo + 1.3 : C.ground + 1.1 });
          if (w.lo === 0 && w.L > 6) groundGlass(B, w.F, w.L, C.ground, { margin: 1.0 });
          if (C.strip && s.h >= C.strip.minH && w.L > 6) for (const a of [0, w.L - 1.2]) B.fbox(w.F, a, a + 1.2, w.lo > 0 ? w.lo : C.ground + 0.3, w.hi - 0.3, 0, 0.22, C.strip.color, G_GLASS);
          yield;
        }
        parapet(B, mine.map((w) => ({ ...w, hi: s.h })), s.h, { color: C.parapet || HC.stone });
        plant(B, s.ring, s.h, { count: s === top ? 4 : 2, seed: si + C.plantSeed, maxH: s === top ? 3 : 2.4 });
        yield;
      }
    }
    const ei = Math.min(C.entrance ?? 0, sl.length - 1);
    const ew = exposedWalls(sl[ei]).filter((w) => w.lo === 0).sort((a, b) => b.L - a.L)[0];
    if (ew) entrance(B, ew.F, ew.L / 2, { w: C.entranceW || 8, sign: C.sign });
    const c = top.ring.reduce((a, p) => [a[0] + p[0] / top.ring.length, a[1] + p[1] / top.ring.length], [0, 0]);
    mast(B, c[0], top.h, c[1], C.mastH);
    yield;
  }
  function* far(B, P) { void P; yield* farSlabs(B, D.ring, C.cuts, heights.map((h) => (h === Math.max(...heights) ? h + C.mastH : h)), C.farColor || C.wall?.[0] || 0xdfe0e0); }
  return { build, far };
}
