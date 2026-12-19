import { HC, G_PLAIN, G_GLASS, G_METAL, frame } from './herokit.js';

// Stations-hero: the shared parts of the station models (docs/STATIONS-HERO.md). Pure functions on a HeroBuilder (herokit.js):
// cast-iron columns, canopy decks with rafters and glass strips, trusses, benches, bins, lamps, timetable cases, bike racks and the
// plain sign board (no text is drawn: the operator is the invented Noordrail, a place name would be real text).
// Local frame of every station model: x along the long axis of the footprint, z across, +z is the TRACK side (the footprint table
// turns a building by 180 degrees when the track lies on the other side), y up from the platform or ground.
export const SC = {
  castGreen: 0x2f4a3a, steelGrey: 0x6b7279, steelLight: 0x9aa1a7, concrete: 0xb4b2ac, concreteDark: 0x8d8b86,
  stucco: 0xe8e4d8, stuccoWarm: 0xd9c9a8, render: 0xd9894c, roofGrey: 0x4a4f55, roofTile: 0x7d3f2f,
  noordTeal: 0x1f6f78, noordYellow: 0xe9c24b, signWhite: 0xefece4, timber: 0x6b5139, bikeBlue: 0x2c5d8a,
};

// A cast-iron column: foot, fluted shaft and capital with a bracket plate.
export function castColumn(B, x, z, y0, y1, color = SC.castGreen) {
  const n = B.sides(12);
  B.frus(x, y0, z, 0.2, 0.2, 0.3, n, color, G_METAL);
  B.frus(x, y0 + 0.3, z, 0.12, 0.09, 0.15, n, color, G_METAL);
  B.frus(x, y0 + 0.45, z, 0.09, 0.09, Math.max(0.2, y1 - y0 - 1.0), n, color, G_METAL);
  B.frus(x, y1 - 0.55, z, 0.09, 0.17, 0.4, n, color, G_METAL);
  B.blk(x, y1 - 0.15, z, 0.46, 0.15, 0.46, 0, color, G_METAL);
}

// A square steel post with a foot plate (modern canopies).
export function steelPost(B, x, z, y0, y1, s = 0.16, color = SC.steelGrey) {
  B.blk(x, y0, z, s * 2.2, 0.12, s * 2.2, 0, SC.concreteDark, G_PLAIN);
  B.blk(x, y0 + 0.12, z, s, y1 - y0 - 0.12, s, 0, color, G_METAL);
}

// A sloped deck over x0..x1: high edge at (zA, yA), low edge at (zB, yB), thickness t. Rafters under it every `pitch` m (hero), glass
// strips on top (a `glass` share of the width). Closed solids all the way.
export function* canopyDeck(B, x0, x1, zA, zB, yA, yB, { t = 0.14, pitch = 1.2, glass = 0.7, color = SC.steelGrey, glassColor = HC.glassLight, rafterColor = SC.castGreen, strip = 2.4 } = {}) {
  const F = frame([x1, 0, 0], [0, 0, 1], [0, 1, 0]); // n = -x: depth d runs from x1 towards x0
  const len = x1 - x0;
  const zlo = Math.min(zA, zB), zhi = Math.max(zA, zB);
  const lerpY = (z) => yA + ((z - zA) / (zB - zA)) * (yB - yA);
  B.ext([[zA, yA], [zB, yB], [zB, yB + t], [zA, yA + t]], F, 0, len, color, G_METAL);
  const gz0 = zlo + (zhi - zlo) * (1 - glass) / 2, gz1 = zhi - (zhi - zlo) * (1 - glass) / 2;
  const za = zA < zB ? gz0 : gz1, zb = zA < zB ? gz1 : gz0;
  const pane = (d0, d1) => B.ext([[za, lerpY(za) + t + 0.02], [zb, lerpY(zb) + t + 0.02], [zb, lerpY(zb) + t + 0.06], [za, lerpY(za) + t + 0.06]], F, d0, d1, glassColor, G_GLASS);
  if (B.hero) {
    const n = Math.max(2, Math.round(len / pitch));
    for (let i = 0; i <= n; i++) {
      const d = Math.min(len - 0.08, Math.max(0.0, (i / n) * len - 0.04));
      B.ext([[zA, yA - 0.22], [zB, yB - 0.22], [zB, yB], [zA, yA]], F, d, d + 0.08, rafterColor, G_METAL);
      if (i % 4 === 0) yield;
    }
    const m = Math.max(1, Math.round(len / strip));
    for (let i = 0; i < m; i++) pane((i / m) * len + 0.1, ((i + 1) / m) * len - 0.1);
  } else pane(0.1, len - 0.1);
  yield;
}

// A Warren truss in the plane z = z0 between x0..x1, from y0 (lower chord) to y1 (upper chord), diagonals every `step`; closed beams.
export function truss(B, x0, x1, z0, y0, y1, { step = 1.5, w = 0.07, color = SC.castGreen, depth = 0.08 } = {}) {
  const F = frame([x0, 0, z0 - depth / 2], [1, 0, 0], [0, 1, 0]); // n = +z
  B.fbox(F, 0, x1 - x0, y0, y0 + w, 0, depth, color, G_METAL);
  B.fbox(F, 0, x1 - x0, y1 - w, y1, 0, depth, color, G_METAL);
  const n = Math.max(1, Math.round((x1 - x0) / step));
  const dx = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const xa = i * dx, xb = xa + dx, up = i % 2 === 0;
    const pa = [xa, up ? y0 + w : y1 - w], pb = [xb, up ? y1 - w : y0 + w];
    const L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), nx = (-(pb[1] - pa[1]) / L) * w / 2, ny = ((pb[0] - pa[0]) / L) * w / 2;
    B.ext([[pa[0] - nx, pa[1] - ny], [pb[0] - nx, pb[1] - ny], [pb[0] + nx, pb[1] + ny], [pa[0] + nx, pa[1] + ny]], F, 0, depth, color, G_METAL);
  }
}

// A bench (legs, slats, back rail), centre x, z, long side along the yaw direction.
export function bench(B, x, z, len = 1.8, yaw = 0, y0 = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (u, v) => [x + u * c - v * s, z + u * s + v * c];
  for (const u of [-len / 2 + 0.15, len / 2 - 0.15]) { const [px, pz] = at(u, 0); B.blk(px, y0, pz, 0.06, 0.45, 0.45, yaw, SC.steelGrey, G_METAL); }
  const slats = B.hero ? 4 : 1;
  for (let i = 0; i < slats; i++) {
    const v = slats > 1 ? -0.17 + i * (0.34 / (slats - 1)) : 0;
    const [px, pz] = at(0, v);
    B.blk(px, y0 + 0.45, pz, len, 0.04, slats > 1 ? 0.07 : 0.4, yaw, SC.timber, G_PLAIN, 0.1);
  }
  const [bx, bz] = at(0, -0.22);
  B.blk(bx, y0 + 0.62, bz, len, 0.28, 0.04, yaw, SC.timber, G_PLAIN, 0.1);
}

// A litter bin and a lamp post with an arm.
export function bin(B, x, z, y0 = 0) {
  B.frus(x, y0, z, 0.22, 0.22, 0.9, B.sides(12), SC.steelGrey, G_METAL);
  B.frus(x, y0 + 0.9, z, 0.24, 0.0, 0.1, B.sides(12), SC.steelLight, G_METAL);
}
export function lampPost(B, x, z, h = 4.6, arm = 0.8, armYaw = 0, y0 = 0, color = SC.castGreen) {
  B.frus(x, y0, z, 0.16, 0.12, 0.35, B.sides(10), color, G_METAL);
  B.frus(x, y0 + 0.35, z, 0.09, 0.06, h - 0.35, B.sides(10), color, G_METAL);
  const c = Math.cos(armYaw), s = Math.sin(armYaw);
  B.blk(x + c * arm * 0.5, y0 + h - 0.05, z + s * arm * 0.5, arm, 0.06, 0.06, armYaw, color, G_METAL);
  B.blk(x + c * arm, y0 + h - 0.16, z + s * arm, 0.5, 0.1, 0.22, armYaw, SC.steelLight, G_METAL);
}

// A timetable case on a post (a lit panel in a frame), panel facing +z.
export function timetable(B, x, z, y0 = 0) {
  B.blk(x, y0, z, 0.1, 1.1, 0.1, 0, SC.steelGrey, G_METAL);
  B.blk(x, y0 + 1.1, z, 0.95, 1.25, 0.12, 0, SC.steelGrey, G_METAL);
  B.blk(x, y0 + 1.2, z + 0.075, 0.8, 1.05, 0.03, 0, HC.glassLight, 5);
}

// The plain sign board in the invented operator colours (no text drawn), on a pole.
export function signBoard(B, x, z, y0, w = 1.4, h = 0.7) {
  B.blk(x, y0, z, 0.08, 2.2, 0.08, 0, SC.steelGrey, G_METAL);
  B.blk(x, y0 + 2.2, z, w, h, 0.07, 0, SC.noordTeal, G_PLAIN);
  B.blk(x, y0 + 2.2 + h - 0.14, z + 0.045, w - 0.12, 0.06, 0.02, 0, SC.signWhite, G_PLAIN);
}

// A bike rack run: a base rail with vertical loops every `pitch` between x0 and x1 at depth z.
export function bikeRack(B, x0, x1, z, { pitch = 0.45, y0 = 0, color = SC.steelLight } = {}) {
  B.blk((x0 + x1) / 2, y0 + 0.03, z + 0.12, x1 - x0, 0.05, 0.3, 0, color, G_METAL);
  const n = Math.max(2, Math.floor((x1 - x0) / pitch));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (i / n) * (x1 - x0);
    B.blk(x, y0 + 0.08, z, 0.03, 0.55, 0.03, 0, color, G_METAL);
    B.blk(x, y0 + 0.62, z, 0.03, 0.04, 0.5, 0, color, G_METAL);
    B.blk(x, y0 + 0.08, z + 0.24, 0.03, 0.55, 0.03, 0, color, G_METAL);
  }
}
