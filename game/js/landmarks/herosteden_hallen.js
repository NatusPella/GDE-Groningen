import { HC, G_PLAIN, G_GLASS, G_METAL, G_BRICK, G_LIT, ringBuild, farOf, pickFront, entrance, plant, skylights, longestEdge, courses } from './herosteden_core.js';
import { canopy } from './herosteden_kit.js';

// Hero-steden, group "hallen en bedrijven" (docs/LANDMARKS-HERO-STEDEN.md): shopping centres, factories and warehouses, a hotel and sports
// centres on the real outline. Wide low volumes: shop fronts and covered entrances (winkelcentrum), a ribbon of high windows, dock doors,
// silos and a chimney (fabriek), balconies (hotel), a glazed lobby and roof lights (sporthal). All invented signage: blank panels only.
// Samen spelen: static data and deterministic, nothing over the net.

const bounds = (d) => { const xs = d.local.map((p) => p[0]), zs = d.local.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; };
const PANEL = [0x4a7a8c, 0xb8553a, 0xd0a23a, 0x5f8a5a, 0x7a5a8c]; // blank sign panels: colours only, no text, no logos

function* shopExtras(B, c, d, look) {
  const { E, L, wallTop } = c;
  const b = bounds(d), W = b.x1 - b.x0, Dp = b.z1 - b.z0;
  // blank fascia panels above the shop fronts on the long walls, a covered entrance every ~45 m on the longest wall
  const long = [...E.edges].sort((a, b2) => b2.len - a.len).slice(0, 2);
  let k = 0;
  for (const e of long) {
    const n = Math.max(1, Math.floor(e.len / 14));
    for (let i = 0; i < n; i++) {
      const a = e.a0 + ((e.len - e.a0) * (i + 0.5)) / n;
      if (B.hero) B.fbox(e.F, a - 3.0, a + 3.0, (L.ground > 0 ? L.ground + L.plinth : wallTop - 0.4) - 1.0, (L.ground > 0 ? L.ground + L.plinth : wallTop - 0.4) - 0.25, 0, 0.18, PANEL[k++ % PANEL.length], G_PLAIN, 0.03);
    }
    const ne = Math.max(1, Math.round(e.len / 45));
    for (let i = 0; i < ne; i++) entrance(B, e.F, e.a0 + ((e.len - e.a0) * (i + 0.5)) / ne, { w: 3.6, h: 2.8, canopyDepth: 3.0 });
    yield;
  }
  if (!c.pitched) skylights(B, b.x0 + W * 0.12, b.x1 - W * 0.12, (b.z0 + b.z1) / 2, wallTop + 0.05, Math.max(3, Math.round(W / 14)));
  if (!c.pitched) plant(B, b.x0 + W * 0.3, b.z0 + Dp * 0.25, wallTop + 0.05, 6, 4, L.parapet - 0.1, { color: HC.stone });
  if (!c.pitched) plant(B, b.x0 + W * 0.7, b.z0 + Dp * 0.75, wallTop + 0.05, 6, 4, L.parapet - 0.1, { color: HC.stone });
  yield;
  void G_GLASS;
}

function* factoryExtras(B, c, d, look) {
  const { E, L, wallTop, H } = c;
  const b = bounds(d), W = b.x1 - b.x0, Dp = b.z1 - b.z0;
  // dock doors along the longest wall: dark roller doors every 12 m
  const e = E.edges[look.dockEdge ?? longestEdge(E, 1)];
  if (e) {
    const n = Math.max(2, Math.min(14, Math.floor(e.len / 14)));
    for (let i = 0; i < n; i++) {
      const a = e.a0 + ((e.len - e.a0) * (i + 0.5)) / n;
      B.fbox(e.F, a - 1.7, a + 1.7, 0, 3.8, -0.2, 0.12, HC.dark, G_METAL);
      if (B.hero) for (let y = 0.6; y < 3.7; y += 0.5) B.fbox(e.F, a - 1.65, a + 1.65, y, y + 0.05, 0.1, 0.16, HC.steel, G_METAL);
    }
    yield;
  }
  if (!c.pitched) skylights(B, b.x0 + W * 0.1, b.x1 - W * 0.1, b.z0 + Dp * 0.35, wallTop + 0.05, Math.max(3, Math.round(W / 16)), { w: 3, d: 3 });
  if (!c.pitched) skylights(B, b.x0 + W * 0.1, b.x1 - W * 0.1, b.z0 + Dp * 0.65, wallTop + 0.05, Math.max(3, Math.round(W / 16)), { w: 3, d: 3 });
  // silos (look.silos: [{ x, z, r }]) up to the real height, a chimney
  for (const s of look.silos || []) {
    B.frus(s.x, 0, s.z, s.r, s.r, H - 0.6, B.sides(20), L.silo ?? HC.stone, G_PLAIN, 0, 0.03);
    B.frus(s.x, H - 0.6, s.z, s.r, 0.6, 0.6, B.sides(20), HC.steel, G_METAL);
    if (B.hero) for (let y = 2; y < H - 1; y += 2.4) B.frus(s.x, y, s.z, s.r + 0.05, s.r + 0.05, 0.12, B.sides(20), HC.steel, G_METAL);
  }
  if (look.chimney) B.frus(look.chimney.x, 0, look.chimney.z, look.chimney.r, look.chimney.r * 0.6, H - 0.2, B.sides(14), HC.brickDark, G_BRICK, 0, 0.04);
  yield;
}

function* hotelExtras(B, c, d, look) {
  const { E, L } = c;
  const front = pickFront(E, d, look);
  if (front) entrance(B, front.F, (front.aFront ?? front.len * 0.5), { w: 3.4, h: 2.7, canopyDepth: 3.2 });
  yield;
  void L;
}

function* sportExtras(B, c, d, look) {
  const { E, L, wallTop } = c;
  const b = bounds(d), W = b.x1 - b.x0, Dp = b.z1 - b.z0;
  const front = pickFront(E, d, look);
  if (front) {
    const a = (front.aFront ?? front.len * (look.lobbyAt ?? 0.3)), w = look.lobbyW ?? 16;
    B.fbox(front.F, a - w / 2, a + w / 2, 0.1, 4.6, 0.05, 2.6, HC.glass, G_LIT);
    B.fbox(front.F, a - w / 2 - 0.3, a + w / 2 + 0.3, 4.6, 4.95, 0, 3.0, HC.steel, G_METAL, 0.03);
    if (B.hero) for (let u = a - w / 2; u <= a + w / 2 + 0.01; u += 1.6) B.fbox(front.F, u - 0.04, u + 0.04, 0.1, 4.6, 2.55, 2.65, HC.steel, G_METAL);
    entrance(B, front.F, a, { w: 3.2, h: 2.7, canopyDepth: 0, step: true });
  }
  yield;
  if (!c.pitched) skylights(B, b.x0 + W * 0.1, b.x1 - W * 0.1, b.z0 + Dp * 0.5, wallTop + 0.05, Math.max(4, Math.round(W / 10)), { w: 2.4, d: 6, h: 0.7 });
  if (!c.pitched) plant(B, b.x0 + W * 0.85, b.z0 + Dp * 0.2, wallTop + 0.05, 6, 4, L.parapet - 0.1, { color: HC.stone });
  yield;
  void canopy; void courses; void G_PLAIN;
}

const mk = (extras) => (d, look) => function* build(B) { yield* ringBuild(B, d, look, (BB, c) => extras(BB, c, d, look)); };
export const buildShop = mk(shopExtras), buildFactory = mk(factoryExtras), buildHotel = mk(hotelExtras), buildSport = mk(sportExtras);
export const farHallen = farOf;
