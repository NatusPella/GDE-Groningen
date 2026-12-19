import { HC, G_PLAIN, G_GLASS, G_METAL, G_LIT, ringBuild, farOf, pickFront, entrance, plant, mast, skylights, longestEdge, courses, band } from './herosteden_core.js';
import { canopy, colonnade, tent } from './herosteden_kit.js';

// Hero-steden, group "publiek" (docs/LANDMARKS-HERO-STEDEN.md): theatres and arts centres, town halls and offices, schools, hospitals and
// care centres on the real outline. Each has its own big gesture: a glazed foyer and a fly tower (theater), an atrium portal with a canopy
// (kantoor), a wide entrance portal and roof plant (ziekenhuis), a covered entrance and a row of roof lights (school).
// Samen spelen: static data and deterministic, nothing over the net.

const bounds = (d) => { const xs = d.local.map((p) => p[0]), zs = d.local.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; };

// a glazed projecting box on wall frame F (the foyer, the atrium portal): width w centred on a, height h, projecting d; frame ribs (hero), a roof slab
function glassBox(B, F, a, w, h, d, { frame = HC.steel, roof = HC.charcoal, ribs = 1.6 } = {}) {
  B.fbox(F, a - w / 2, a + w / 2, 0.1, h, 0.05, d, HC.glass, G_LIT);
  B.fbox(F, a - w / 2 - 0.15, a + w / 2 + 0.15, h, h + 0.35, 0, d + 0.3, roof, G_METAL, 0.03);
  if (B.hero) {
    for (let u = a - w / 2; u <= a + w / 2 + 0.01; u += ribs) B.fbox(F, u - 0.04, u + 0.04, 0.1, h, d - 0.02, d + 0.1, frame, G_METAL);
    for (let y = 0.9; y < h; y += 1.2) B.fbox(F, a - w / 2, a + w / 2, y, y + 0.06, d - 0.02, d + 0.08, frame, G_METAL);
    B.fbox(F, a - w / 2, a + w / 2, 0.1, 0.5, d - 0.02, d + 0.1, HC.stone, G_PLAIN, 0.03);
  }
}

function* theaterExtras(B, c, d, look) {
  const { E, L, wallTop, H } = c;
  const b = bounds(d), W = b.x1 - b.x0, Dp = b.z1 - b.z0;
  const front = pickFront(E, d, look);
  if (front && look.colonnade) { colonnade(B, front.F, front.a0 + 1, front.len - 1, { ...look.colonnade, h: L.ground + L.plinth }); entrance(B, front.F, (front.aFront ?? front.len * (look.foyerAt ?? 0.5)), { w: 3.4, h: 2.7, canopyDepth: 0, step: true }); }
  else if (front) {
    glassBox(B, front.F, (front.aFront ?? front.len * (look.foyerAt ?? 0.5)), Math.min(front.len * 0.6, look.foyerW ?? 26), Math.min(5.2, c.wallTop * 0.5), 3.2);
    entrance(B, front.F, (front.aFront ?? front.len * (look.foyerAt ?? 0.5)) + 6, { w: 2.4, h: 2.5, canopyDepth: 0, step: true });
  }
  yield;
  // the fly tower: a plain high block over the back third of the main roof, up to the real height
  if (H - wallTop > 1.5) {
    const sx = W * (look.flyW ?? 0.42), sz = Dp * (look.flyD ?? 0.5);
    const cx = look.flyX ?? (b.x0 + b.x1) / 2, cz = look.flyZ ?? (b.z0 + sz / 2 + 1.5);
    const h = H - wallTop - 0.05;
    B.blk(cx, wallTop + 0.05, cz, sx, h - 0.35, sz, 0, L.wall, L.group, 0.05);
    B.blk(cx, H - 0.35, cz, sx + 0.3, 0.35, sz + 0.3, 0, HC.stone, G_PLAIN, 0.03);
    if (B.hero) { courses(B, { o: [cx - sx / 2, wallTop, cz + sz / 2], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], len: sx }, 0.2, sx - 0.2, 0.2, h - 0.5, { step: 1.0 }); yield; }
  }
  if (!c.pitched) skylights(B, b.x0 + W * 0.15, b.x1 - W * 0.15, b.z1 - Dp * 0.2, wallTop + 0.05, 4);
  void G_GLASS;
}

function* officeExtras(B, c, d, look) {
  const { E, L, wallTop } = c;
  const b = bounds(d);
  const front = pickFront(E, d, look);
  if (front) {
    glassBox(B, front.F, (front.aFront ?? front.len * (look.portalAt ?? 0.5)), look.portalW ?? 9, Math.min(L.ground + 3.4, 7), 2.2, { ribs: 1.5 });
    entrance(B, front.F, (front.aFront ?? front.len * (look.portalAt ?? 0.5)), { w: 3.0, h: 2.7, canopyDepth: 0, step: true });
  }
  yield;
  if (!c.pitched) plant(B, (b.x0 + b.x1) / 2 + 3, (b.z0 + b.z1) / 2, wallTop + 0.05, Math.min(7, (b.x1 - b.x0) * 0.2), Math.min(5, (b.z1 - b.z0) * 0.3), L.parapet - 0.1, { color: HC.stone });
  if (B.hero && !c.pitched) mast(B, (b.x0 + b.x1) / 2 - 3, (b.z0 + b.z1) / 2, wallTop + 0.05, Math.min(1.4, d.h * 0.02));
  yield;
}

function* hospitalExtras(B, c, d, look) {
  const { E, L, wallTop } = c;
  const b = bounds(d);
  const front = pickFront(E, d, look);
  if (front) {
    glassBox(B, front.F, (front.aFront ?? front.len * (look.portalAt ?? 0.5)), look.portalW ?? 14, 5.0, 4.0, { ribs: 1.8 });
    if (look.tents) { const fa = (front.aFront ?? front.len * (look.portalAt ?? 0.5)); for (let i = 0; i < look.tents; i++) { const a = fa + (i - (look.tents - 1) / 2) * 11; tent(B, front.F.o[0] + front.F.u[0] * a + front.F.n[0] * 9, front.F.o[2] + front.F.u[2] * a + front.F.n[2] * 9, 5.2, 2.8); } }
    else canopy(B, front.F, (front.aFront ?? front.len * (look.portalAt ?? 0.5)), (look.portalW ?? 14) + 4, 4.6, 6.0, { color: HC.white });
    entrance(B, front.F, (front.aFront ?? front.len * (look.portalAt ?? 0.5)), { w: 3.2, h: 2.7, canopyDepth: 0, step: false });
  }
  yield;
  // roof plant: three rooms spread over the deck, a stair head and a mast
  const W = b.x1 - b.x0, Dp = b.z1 - b.z0, ph = L.parapet - 0.1;
  for (const [fx, fz, sx, sz] of [[0.3, 0.5, 8, 5], [0.62, 0.35, 6, 4], [0.5, 0.7, 5, 4]]) plant(B, b.x0 + W * fx, b.z0 + Dp * fz, wallTop + 0.05, Math.min(sx, W * 0.15), Math.min(sz, Dp * 0.15), ph, { color: HC.stone });
  if (B.hero && !c.pitched) mast(B, b.x0 + W * 0.5, b.z0 + Dp * 0.5, wallTop + 0.05, Math.min(1.2, d.h * 0.02));
  yield;
}

function* schoolExtras(B, c, d, look) {
  const { E, L, wallTop } = c;
  const b = bounds(d);
  const front = pickFront(E, d, look);
  if (front) entrance(B, front.F, (front.aFront ?? front.len * (look.entranceAt ?? 0.5)), { w: 3.4, h: 2.7, canopyDepth: 3.0 });
  yield;
  if (!c.pitched) skylights(B, b.x0 + (b.x1 - b.x0) * 0.2, b.x1 - (b.x1 - b.x0) * 0.2, (b.z0 + b.z1) / 2, wallTop + 0.05, 5);
  if (!c.pitched) plant(B, b.x0 + (b.x1 - b.x0) * 0.8, b.z0 + (b.z1 - b.z0) * 0.3, wallTop + 0.05, 5, 3.5, L.parapet - 0.1, { color: HC.stone });
  yield;
  void G_GLASS; void band;
}

const mk = (extras) => (d, look) => function* build(B) { yield* ringBuild(B, d, look, (BB, c) => extras(BB, c, d, look)); };
export const buildTheater = mk(theaterExtras), buildOffice = mk(officeExtras), buildHospital = mk(hospitalExtras), buildSchool = mk(schoolExtras);
export const farPubliek = farOf;
