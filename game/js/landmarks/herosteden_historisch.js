import { HC, G_PLAIN, G_METAL, G_BRICK, G_LIT, ringBuild, farOf } from './herosteden_core.js';
import { balconies } from './herosteden_kit.js';

// Hero-steden, group "historisch" (docs/LANDMARKS-HERO-STEDEN.md): the canal houses of Appingedam with their hanging kitchens (hangende keukens): a brick house
// on the Damsterdiep whose kitchen sticks out over the water on beams, a box on two posts or consoles with its own small window and a lean-to roof. Built on the
// real footprint with the real (steep) roof of the 3D BAG; the kitchens stand on the wall facing the water (the wall opposite to the street). WHICH houses of the
// row are the famous hanging kitchens is not established in the data: these are the houses at the water's edge in the centre (see the doc).
// Samen spelen: static data and deterministic, nothing over the net.

function* keukenExtras(B, c, d, look) {
  const { E, L } = c;
  // the water side: the long wall farthest from the street point (d.front), else the wall facing +z
  let w = null;
  if (d.front && d.front.l) { let far = -1; for (const e of E.edges) { if (e.len < 4) continue; const mx = e.F.o[0] + e.F.u[0] * e.len / 2, mz = e.F.o[2] + e.F.u[2] * e.len / 2, k = Math.hypot(mx - d.front.l[0], mz - d.front.l[1]); if (k > far) { far = k; w = e; } } }
  w = w || [...E.edges].filter((e) => e.F.n[2] > 0.5).sort((a, b) => b.len - a.len)[0] || E.edges[0];
  const n = Math.max(1, Math.min(3, Math.round(w.len / 6)));
  for (let i = 0; i < n; i++) {
    const a = w.a0 + ((w.len - w.a0) * (i + 0.5)) / n, kw = Math.min(3.0, (w.len - w.a0) / n - 1.0), y0 = L.ground + L.plinth - 0.3, kh = 2.5, dp = 1.5;
    const F = w.F;
    B.fbox(F, a - kw / 2, a + kw / 2, y0, y0 + 0.16, 0, dp + 0.1, HC.wood, G_PLAIN, 0.06); // the floor of the kitchen
    B.fbox(F, a - kw / 2, a + kw / 2, y0 + 0.16, y0 + kh, dp - 0.12, dp, look.kitchen ?? L.wall, G_PLAIN, 0.05); // the outer wall
    B.fbox(F, a - kw / 2, a - kw / 2 + 0.12, y0 + 0.16, y0 + kh, 0, dp, look.kitchen ?? L.wall, G_PLAIN, 0.05); // the two side walls
    B.fbox(F, a + kw / 2 - 0.12, a + kw / 2, y0 + 0.16, y0 + kh, 0, dp, look.kitchen ?? L.wall, G_PLAIN, 0.05);
    B.fbox(F, a - kw / 2 - 0.1, a + kw / 2 + 0.1, y0 + kh, y0 + kh + 0.14, -0.05, dp + 0.15, HC.slateDark, G_PLAIN, 0.03); // the lean-to roof slab
    if (B.hero) {
      B.fbox(F, a - kw * 0.32, a + kw * 0.32, y0 + 0.9, y0 + 1.9, dp - 0.04, dp + 0.04, HC.glass, G_LIT); // the kitchen window
      B.fbox(F, a - kw * 0.34, a + kw * 0.34, y0 + 0.86, y0 + 0.92, dp - 0.04, dp + 0.12, HC.frame, G_PLAIN);
      for (const s of [-1, 1]) B.fbox(F, a + s * (kw / 2 - 0.2) - 0.08, a + s * (kw / 2 - 0.2) + 0.08, y0 - 1.6, y0, dp - 0.3, dp - 0.14, HC.wood, G_PLAIN, 0.06); // the two posts
      for (const s of [-1, 1]) B.fbox(F, a + s * (kw / 2 - 0.2) - 0.06, a + s * (kw / 2 - 0.2) + 0.06, y0 - 0.5, y0, 0, dp, HC.wood, G_PLAIN); // the console beams
    }
    yield;
  }
  if (look.shutters && B.hero) for (const e of E.edges) if (e.len > 6) balconies(B, e.F, [], [], {}); // (the shutters are painted into the windows' colour: no geometry)
}

export const buildKeuken = (d, look) => function* build(B) { yield* ringBuild(B, d, look, (BB, c) => keukenExtras(BB, c, d, look)); };
export const farKeuken = farOf;
void G_METAL; void G_BRICK;
