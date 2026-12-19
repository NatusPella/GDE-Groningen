import { HC, G_PLAIN, G_METAL, ringBuild, farOf, pickFront, balconies, entrance, plant, mast, longestEdge } from './herosteden_core.js';
import { bayCentres } from './herosteden_kit.js';
import { band } from './herokit.js';

// Hero-steden, group "flats en torens" (docs/LANDMARKS-HERO-STEDEN.md): a residential tower (toren) and a long slab (strook) on the real
// outline: window bays, balconies on the long faces, a glazed entrance hall with canopy, a roof deck with a lift overrun and a mast.
// Samen spelen: static data and deterministic, nothing over the net.

function* flatExtras(B, c, d, look) {
  const { E, L, nUp, upperH, wallTop } = c;
  const fh = upperH / nUp, base = L.ground + L.plinth;
  const bal = look.balcony;
  if (bal && B.hero) {
    const longest = [...E.edges].sort((a, b) => b.len - a.len).slice(0, bal.faces ?? 2);
    for (const e of longest) {
      if (e.len < 6) continue;
      const centres = bayCentres(e.a0, e.len, { pitch: c.pitch, margin: L.win.margin }).filter((_, i) => i % (bal.every ?? 2) === (bal.offset ?? 0));
      const ys = []; for (let k = (bal.from ?? 0); k < nUp; k++) ys.push(base + k * fh + 0.02);
      balconies(B, e.F, centres.filter((a) => a > e.a0 + 1.4 && a < e.len - 1.4), ys, { w: bal.w ?? L.win.w + 1.0, d: bal.d ?? 1.2, color: bal.color ?? HC.white, railColor: bal.rail ?? HC.steel });
      yield;
    }
  }
  // entrance on the street side: the long wall facing +z, at the ground
  const ee = pickFront(E, d, { frontEdge: look.entranceEdge });
  if (ee && ee.len > 5) entrance(B, ee.F, (ee.aFront ?? ee.len * (look.entranceAt ?? 0.5)), { w: look.entranceW ?? 2.8, h: 2.6, canopyDepth: 2.4 });
  yield;
  // roof: lift overrun and stair head in the middle, a mast on top (all below ~1.3 m above the parapet)
  const xs = d.local.map((p) => p[0]), zs = d.local.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const ph = L.parapet - 0.1;
  if (!c.pitched) plant(B, cx, cz, wallTop + 0.05, Math.min(5.5, (Math.max(...xs) - Math.min(...xs)) * 0.25), Math.min(4, (Math.max(...zs) - Math.min(...zs)) * 0.3), ph, { color: L.wall });
  if (B.hero && !c.pitched) mast(B, cx + 1.2, cz + 1.0, wallTop + 0.05 + ph, Math.min(1.4, 0.02 * d.h));
  void G_PLAIN; void G_METAL; void band;
}

export function buildFlat(d, look) {
  return function* build(B) { yield* ringBuild(B, d, look, (BB, c) => flatExtras(BB, c, d, look)); };
}
export const farFlat = farOf;
