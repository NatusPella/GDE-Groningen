import { HC, G_PLAIN, G_METAL, G_GLASS } from './herokit.js';
import { slabs, exposedWalls, prism, growRing, safeInset, punchedSteps, fitPitch, ribbon, parapet, plant, mast, entrance, groundGlass, farSlabs, volumeSlices, exposedWallsAny, farLevels } from './stad3kit.js';
import { STAD3_VOLUMES } from './stad3volumes.js';
import { hip } from './herokit.js';
import { STAD3 } from './stad3data.js';
import { ringArea } from './stad3kit.js';

// Hero-landmarks stad 3: the data-driven office/institution model. One config per building (stepped slices along x on the real outline,
// a facade style, colours, roof, entrance); the shared pieces are in stad3kit.js. Two styles:
//   'punched': a solid wall (colour, group) with rows of punched windows in frames; ground floor glass.
//   'plates':  a glass body set back INSET m with a flush floor plate (colour) per floor and glazing with mullions and burning panes.
// Every number that is not from the map data is marked ESTIMATED in the config's comment and in docs/LANDMARKS-STAD-3.md.
export function makeOffice(cfg) {
  const D = STAD3.find((r) => r.id === cfg.id);
  const C = { fh: 3.6, mastH: 4, plantSeed: 1, inset: 0.45, ...cfg };
  const heights = C.heights;
  const V = C.volumes ? STAD3_VOLUMES.find((r) => r.id === cfg.id) : null; // measured volumes (AHN): the heights per volume
  const mastTop = (V ? V.levels[V.levels.length - 1].h : 0) + (C.topExtra ?? C.mastH); // roof + plant + mast of the highest volume
  const win = { fh: C.fh, w: 1.3, h: 1.8, sill: 0.9, pitch: 3.0, margin: 1.5, frame: HC.steel, glass: HC.glass, first: null, ...(C.win || {}) };
  function* build(B, P) {
    void P;
    if (V) { yield* buildVolumes(B); return; }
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
  // the volume mode: one solid per rectangle of a roof level, walls exposed above the lower neighbour, punched windows on the exposed walls
  function* buildVolumes(B) {
    const sl = [];
    for (const lv of V.levels) { sl.push(...volumeSlices(D.ring, [{ ...lv, rects: lv.rects.slice(0, 1) }])); }
    sl.length = 0;
    {
      let k = 0;
      for (const lv of V.levels) for (const r of lv.open ? [] : lv.rects) { sl.push(...volumeSlices(D.ring, [{ h: lv.h, rects: [r] }])); if (++k % 25 === 0) yield; }
    }
    const all = [];
    {
      let k = 0;
      for (const s of sl) { for (const w of exposedWallsAny(s, sl)) all.push(w); if (++k % 6 === 0) yield; }
    }
    const exposed = new Set(all.map((w) => w.s));
    const pitch = fitPitch(all.map((w) => ({ ...w, lo: w.lo > 0 ? w.lo : C.ground + 0.3 })), win, B.hero ? (C.maxWins || 1000) : 0);
    const top = sl.reduce((a, s) => (s.h > a.h ? s : a), sl[0]);
    let n = 0;
    if (C.style === 'plates') {
      const shift = (F) => ({ ...F, o: [F.o[0] - F.n[0] * C.inset, F.o[1], F.o[2] - F.n[2] * C.inset] });
      for (const s of sl) {
        const inner = exposed.has(s) ? safeInset(s.ring, C.inset) : null;
        s.flat = !inner;
        if (!inner) { prism(B, s.ring, 0, s.h, C.plateColor || 0xe9e8e3, G_PLAIN, 0.02); continue; } // an enclosed or thin volume: a plain slab
        prism(B, inner, 0, s.h - 0.03, C.glassColor || 0x1f2f45, G_GLASS, 0.02);
        for (let y = 0, k = 0; y + C.fh <= s.h - 0.6; y += C.fh, k++) if (B.hero || k % 4 === 3) prism(B, s.ring, y + C.fh - 0.5, y + C.fh, C.plateColor || 0xe9e8e3, G_PLAIN, 0.02);
        prism(B, s.ring, s.h - 0.5, s.h, C.plateColor || 0xe9e8e3, G_PLAIN, 0.02); // the roof plate sits exactly at the measured roof height
        if (B.hero && ++n % 4 === 0) yield;
      }
      yield;
      for (const w of all) {
        const lo = Math.max(w.lo, 0) + (w.lo > 0 ? 0 : C.fh);
        if (w.hi - lo < 2.5 || w.s.flat) continue;
        ribbon(B, shift(w.F), w.L, lo, w.hi - 0.5, { fh: C.fh, pitch: B.hero ? (C.mullion || 1.7) : 3.4, margin: 0.5, mullion: HC.steel, panes: B.hero });
        if (B.hero && ++n % 8 === 0) yield;
      }
      yield;
    } else for (const s of sl) {
      if (B.hero) { prism(B, s.ring, 0, s.h - 0.3, C.wall[0], C.wall[1], 0.05); prism(B, s.ring, s.h - 0.3, s.h, C.roof || 0x6c7176, G_PLAIN, 0.03); } else prism(B, s.ring, 0, s.h, C.wall[0], C.wall[1], 0.04);
      if (B.hero && ++n % 12 === 0) yield;
    }
    yield;
    // glass roofs: where the AHN found no return (glass) over a compact patch of at least 6 cells; a hip of glass on the surrounding roof
    for (const gl of V.glass || []) {
      const [x0, x1, z0, z1] = gl.rect, w = x1 - x0, d = z1 - z0;
      if (w < 3 || d < 3) continue;
      hip(B, x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, gl.around, Math.min(3.5, 0.3 * Math.min(w, d)), C.glassRoof || 0x3f8aa0, { group: G_GLASS });
    }
    yield;
    if (B.hero && C.style !== 'plates') {
      for (const w of all) {
        const lo = w.lo > 0 ? w.lo : C.ground + 0.3;
        if (w.hi - lo > 3) yield* punchedSteps(B, w.F, w.L, lo, w.hi - 0.3, { ...win, pitch, first: w.lo > 0 ? w.lo + 1.3 : C.ground + 1.1 });
        if (w.lo === 0 && w.L > 6) groundGlass(B, w.F, w.L, C.ground, { margin: 1.0 });
        if (C.strip && w.hi >= C.strip.minH && w.L > 6) for (const a of [0, w.L - 1.2]) B.fbox(w.F, a, a + 1.2, lo, w.hi - 0.3, 0, 0.22, C.strip.color, G_GLASS);
        yield;
      }
      for (const [i, s] of sl.entries()) if (s.h > 20 || i % 5 === 0) { parapet(B, all.filter((w) => w.s === s), s.h, { color: C.parapet || HC.stone, over: 0 }); }
      yield;
      for (const [i, s] of sl.entries()) if (Math.abs(ringArea(s.ring)) > 120) plant(B, s.ring, s.h, { count: s === top ? 4 : 1, seed: i + C.plantSeed, maxH: s === top ? 3 : 2.4 });
      yield;
    }
    const ew = all.filter((w) => w.lo === 0).sort((a, b) => b.L - a.L)[0];
    if (ew) entrance(B, ew.F, ew.L / 2, { w: C.entranceW || 8, sign: C.sign });
    const c = top.ring.reduce((a, p) => [a[0] + p[0] / top.ring.length, a[1] + p[1] / top.ring.length], [0, 0]);
    if (C.roofBox) B.blk(c[0] - 4, top.h, c[1], 9, C.roofBox.h, 7, 0, C.roofBox.color, G_GLASS);
    mast(B, c[0], top.h, c[1], C.mastH);
    yield;
  }
  function* far(B, P) { void P; if (V) { yield* farLevels(B, V.levels, mastTop, C.farColor || (C.wall && C.wall[0]) || C.plateColor || 0xdfe0e0); return; } yield* farSlabs(B, D.ring, C.cuts, heights.map((h) => (h === Math.max(...heights) ? h + C.mastH : h)), C.farColor || C.wall?.[0] || 0xdfe0e0); }
  return { build, far };
}
