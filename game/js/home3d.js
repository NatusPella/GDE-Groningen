import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { canvasTex } from './canvastex.js';
import { buildBuildingMesh } from './models3d_buildings.js';
import { GeoBuilder } from './pixelart3d.js';
import { LANDMARK_MATERIALS } from './landmarks3d.js';
import { interiorProp, registeredProp } from './interiorprops3d.js';
import { FLAT_WALL_H, FRONT_DOOR, BALCONY, wallBlocksView } from './flatplan.js';
import { COR, BACK_Z, LIFTS, LIFT_DOOR, STAIRWELL, CALL_PANEL, stairSteps } from './flathal.js';
import { FLAT_DRESSING } from './akte1sets.js';
import { growthDressing } from './homegrowth.js';
import { adoptSetLight } from './setlights.js';
import { dsWereld } from './worldpalette.js';
import { woonPalet } from './woonpalet.js';
import { buildNeighbourPlates, buildBellPanel } from './deurplaat3d.js';

// Meshes for Tammo and Tessa's home (home.js): the private garage in the
// plinth of their flat, the lobby door with the bike rack, the flat's floor
// as a cutaway (only while they are upstairs) and the tower below it.
// Geometry is baked in world coordinates, like the buildings.

const lit = (hex, glow = 0.18) => {
  const m = new THREE.MeshLambertMaterial({ color: hex });
  m.emissive = new THREE.Color(hex).multiplyScalar(glow);
  return m;
};
const M = {
  concrete: lit(0x8d8f8c), floor: lit(0x5d6062, 0.12), wall: lit(0xd39b55, 0.14), roof: lit(0x80868c), // AAA-30: het afdak, het garagedak en de dakplaat waren bijna zwart (RGB 5-11)
  cement: lit(0xe8d9b8, 0.16), party: lit(0xb7b1a6), vent: lit(0x2a2622, 0.05), door: lit(0x5a5f64, 0.12), trim: lit(0x2f6fb0), line: new THREE.MeshBasicMaterial({ color: dsWereld(0xe9e6dc) }),
  hero: lit(0x8e2323, 0.1), lamp: new THREE.MeshBasicMaterial({ color: dsWereld(0xfff1cf) }), steel: lit(0x8a9096, 0.1),
  glass: new THREE.MeshLambertMaterial({ color: dsWereld(0x9fc4d6), transparent: true, opacity: 0.28, depthWrite: false }),
  frame: lit(0x2b2d30, 0.1), doorFrame: lit(0xf1efe9, 0.2), doorLeaf: lit(0xa23b2e, 0.2), brass: lit(0xd9a53a, 0.3), lobbyFrame: lit(0x2f7f78, 0.15), lobbyGlow: new THREE.MeshBasicMaterial({ color: dsWereld(0xcfe3d8) }), lampOn: new THREE.MeshBasicMaterial({ color: dsWereld(0xfff1cf) }), screen: new THREE.MeshBasicMaterial({ color: dsWereld(0x3fc97a) }),
  laminate: lit(0xb88d5f, 0.22), tiles: lit(0xd9d6cf, 0.22), carpet: lit(0x6f86a3, 0.2), innerWall: lit(0xece6da, 0.25),
  sofa: lit(0x3f5d4a, 0.2), wood: lit(0x7a5436, 0.2), white: lit(0xf1efe9, 0.25), black: lit(0x1d1f22, 0.1),
  bed: lit(0xe4dccb, 0.25), duvet: lit(0x2f6fb0, 0.2), rug: lit(0xa8452f, 0.2), oil: lit(0xd9a53a, 0.35),
  fridge: lit(0xdfe3e6, 0.25), tvScreen: new THREE.MeshBasicMaterial({ color: dsWereld(0x1b2a38) }), plant: lit(0x3c7a3a, 0.2),
};
for (const m of Object.values(M)) m.userData.shared = true;
const BOX = new THREE.BoxGeometry(1, 1, 1);
BOX.userData.shared = true;
const CUT_H = 1.05; // the glass facade, lowered to hip height while the camera stands outside it
const WALL_H = FLAT_WALL_H; // the flat's inner walls: a normal ceiling height (#1343)

function box(group, mat, x, y, z, sx, sy, sz, rotY = 0) {
  const m = new THREE.Mesh(BOX, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.y = rotY;
  group.add(m);
  return m;
}

// A box spanning world segment (x1,y1)-(x2,y2), thickness t, from y0 to y0+h.
function segBox(group, mat, x1, y1, x2, y2, t, y0, h) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  return box(group, mat, (x1 + x2) / 2, y0 + h / 2, (y1 + y2) / 2, len, h, t, -Math.atan2(y2 - y1, x2 - x1));
}

function flatShape(pts, y, mat, group, thick = 0) {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = thick ? new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  const m = new THREE.Mesh(geo, mat);
  group.add(m);
  return m;
}

function signTexture(text, sub) {
  return canvasTex(512, 128, (g) => {
    g.fillStyle = '#1b1c1f';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#2f6fb0';
    g.fillRect(0, 112, 512, 16);
    g.fillStyle = '#f4f2ec';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 54px sans-serif';
    g.fillText(text, 256, 46);
    g.font = '26px sans-serif';
    g.fillStyle = 'rgba(244,242,236,0.75)';
    g.fillText(sub, 256, 92);
  });
}

// --- garage + lobby ------------------------------------------------------------

// home: the layout from home.js (polygon, walls, bays, door, panel, rack, lobby).
export function buildHomeExterior3D(home) {
  const g = new THREE.Group();
  const H = home.garage.height;
  flatShape(home.garage.poly, 0.035, M.floor, g);
  const walls = new THREE.Group();
  // the parking plinth as built (thuis3d.js has the sources): the towers'
  // golden cemented brick, a cemented string course, open brick-lattice vents
  // high in the wall, and on the roof the parking deck's masonry parapet
  for (const [x1, y1, x2, y2] of home.garage.walls) {
    segBox(walls, M.wall, x1, y1, x2, y2, 0.3, 0, H);
    const L = Math.hypot(x2 - x1, y2 - y1);
    const tx = (x2 - x1) / L, ty = (y2 - y1) / L;
    const onTower = home.tower && [[x1, y1], [x2, y2]].every(([x, y]) => home.tower.pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.2));
    const n = onTower ? 0 : Math.floor(L / 3.2);
    for (let i = 0; i < n; i++) {
      const t = (L - n * 3.2) / 2 + 3.2 * (i + 0.5);
      segBox(walls, M.vent, x1 + tx * (t - 1.05), y1 + ty * (t - 1.05), x1 + tx * (t + 1.05), y1 + ty * (t + 1.05), 0.34, H - 1.25, 0.7);
    }
    segBox(walls, M.cement, x1, y1, x2, y2, 0.38, H - 0.4, 0.22);
  }
  g.add(walls);
  const roof = new THREE.Group();
  flatShape(home.garage.poly, H, M.roof, roof, 0.3);
  for (const [x1, y1, x2, y2] of home.garage.walls) {
    segBox(roof, M.wall, x1, y1, x2, y2, 0.3, H + 0.3, 1.0);
    segBox(roof, M.cement, x1, y1, x2, y2, 0.42, H + 1.3, 0.12);
  }
  const dr = home.garage.door;
  segBox(roof, M.wall, dr.x1, dr.y1, dr.x2, dr.y2, 0.3, H + 0.3, 1.0);
  segBox(roof, M.cement, dr.x1, dr.y1, dr.x2, dr.y2, 0.42, H + 1.3, 0.12);
  for (const l of home.garage.lamps) box(roof, M.lamp, l.x, H - 0.04, l.y, 2.2, 0.05, 0.25, -l.angle);
  g.add(roof);
  // bay markings: one line between each pair of bays, a red floor for the Escapade
  for (const b of home.garage.bays) {
    const fx = Math.cos(b.angle), fy = Math.sin(b.angle), sx = -fy, sy = fx;
    for (const s of [-1, 1]) {
      const cx = b.x + sx * s * b.w / 2, cy = b.y + sy * s * b.w / 2;
      box(g, M.line, cx, 0.045, cy, b.d * 0.9, 0.01, 0.1, -b.angle);
    }
    if (b.hero) box(g, M.hero, b.x, 0.04, b.y, b.d * 0.85, 0.01, b.w - 0.3, -b.angle);
  }
  const d = home.garage.door;
  const door = segBox(g, M.door, d.x1, d.y1, d.x2, d.y2, 0.12, 0, H - 0.1);
  g.userData.door = door;
  const tex = signTexture('Privégarage', 'Tammo & Tessa');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(d.cx + d.nx * 0.2, H + 0.7, d.cy + d.ny * 0.2);
  sign.rotation.y = -Math.atan2(d.ny, d.nx) + Math.PI / 2;
  g.add(sign);
  g.userData.sign = sign;
  const p = home.garage.panel;
  box(g, M.frame, p.x, 1.3, p.y, 0.5, 0.8, 0.12, -p.angle);
  box(g, M.screen, p.x + Math.cos(p.angle) * 0.07, 1.4, p.y + Math.sin(p.angle) * 0.07, 0.36, 0.4, 0.02, -p.angle);
  // lobby: glass door with a canopy, a rail for the bikes on either side
  const L = home.lobby;
  const lx = Math.cos(L.angle), ly = Math.sin(L.angle);
  const ax = -ly, ay = lx;
  box(g, M.lobbyFrame, L.x + lx * 0.12, 1.35, L.y + ly * 0.12, 0.2, 2.7, 2.6, -L.angle); // a bright teal frame, the door is easy to spot from the street (#1343)
  box(g, M.lobbyGlow, L.x + lx * 0.3, 1.3, L.y + ly * 0.3, 0.02, 2.4, 2.0, -L.angle); // the lit hall behind the glass
  box(g, M.glass, L.x + lx * 0.2, 1.3, L.y + ly * 0.2, 0.04, 2.5, 2.1, -L.angle);
  box(g, M.roof, L.x + lx * 1.2, 3.05, L.y + ly * 1.2, 2.4, 0.16, 3.4, -L.angle);
  // AAA-30 (28-11): het afdak heeft geen steunpalen meer, het hangt aan de gevel: de speler begint er pal naast (0,5 m) en de paal stond midden in het
  // Privégarage-bord op het startbeeld (kijklijn camera naar bord, scripts/kwaliteit/eerste30.mjs --set=straat).
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: signTexture('Voordeur', 'Lift naar de 11e') }));
  front.position.set(L.x + lx * 0.16, 3.6, L.y + ly * 0.16);
  front.rotation.y = -L.angle + Math.PI / 2;
  g.add(front);
  // the number plate and the bell panel beside the door, and a lamp over it
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.25), new THREE.MeshBasicMaterial({ map: signTexture('11.03', 'Tammo & Tessa') }));
  plate.position.set(L.x + lx * 0.2 + ax * 1.7, 1.45, L.y + ly * 0.2 + ay * 1.7);
  plate.rotation.y = -L.angle + Math.PI / 2;
  g.add(plate);
  box(g, M.brass, L.x + lx * 0.18 + ax * 1.7, 1.0, L.y + ly * 0.18 + ay * 1.7, 0.06, 0.12, 0.12, -L.angle);
  const bell = buildBellPanel(undefined, { home: '1101' }); // the bell panel of the portiek: every door of the tower, the own one marked
  bell.position.set(L.x + lx * 0.2 + ax * 2.55, 1.35, L.y + ly * 0.2 + ay * 2.55);
  bell.rotation.y = -L.angle + Math.PI / 2;
  g.add(bell);
  box(g, M.lampOn, L.x + lx * 0.45, 2.95, L.y + ly * 0.45, 0.3, 0.12, 0.5, -L.angle);
  for (const r of home.rack.rails) segBox(g, M.steel, r.x1, r.y1, r.x2, r.y2, 0.06, 0.62, 0.06);
  for (const r of home.rack.rails) {
    const n = Math.max(2, Math.round(Math.hypot(r.x2 - r.x1, r.y2 - r.y1) / 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      box(g, M.steel, r.x1 + (r.x2 - r.x1) * t, 0.33, r.y1 + (r.y2 - r.y1) * t, 0.06, 0.62, 0.06);
    }
  }
  g.userData.walls = walls;
  g.userData.roof = roof;
  return g;
}

// Walls down and roof off while the player is inside the garage.
// The plinth seen from afar (past the exterior's stream radius): its walls,
// roof and deck parapet as one merged mesh in the shared landmark materials,
// so the tower never floats over an empty lot.
export function buildGarageShell(home) {
  const B = new GeoBuilder(5);
  const H = home.garage.height;
  const ring = home.garage.poly;
  const W = (x, y, z) => [x, y, z];
  const wallOf = (x1, y1, x2, y2, y0, y1h, color, g) => B.quad(W(x1, y0, y1), W(x2, y0, y2), W(x2, y1h, y2), W(x1, y1h, y1), color, g);
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    wallOf(x1, y1, x2, y2, 0, H + 1.3, 0xd39b55, 1);
    wallOf(x1, y1, x2, y2, H - 0.4, H - 0.18, 0xe8d9b8, 0);
    wallOf(x1, y1, x2, y2, H + 1.3, H + 1.42, 0xe8d9b8, 0);
  }
  const shape = new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y)));
  const tris = THREE.ShapeUtils.triangulateShape(shape.getPoints(), []);
  for (const [a, b, c] of tris) B.tri(W(ring[a][0], H + 0.3, ring[a][1]), W(ring[b][0], H + 0.3, ring[b][1]), W(ring[c][0], H + 0.3, ring[c][1]), 0x3f4245, 0);
  const mesh = new THREE.Mesh(B.build(), LANDMARK_MATERIALS);
  mesh.name = 'homeGarageShell';
  return mesh;
}

// The outdoor dressing round the towers (home.js picks the spots): trees and
// hedges in the green zone along the water, benches facing it, park lamps
// along the path, planters by the doors. One merged mesh.
export function buildHomeDressing(props) {
  const B = new GeoBuilder(5);
  const ob = (x, z, y0, sx, sz, h, rot, color, g) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const P = (a, b, y) => [x + a * c - b * s, y, z + a * s + b * c];
    const p = [P(-sx / 2, -sz / 2, y0), P(sx / 2, -sz / 2, y0), P(sx / 2, sz / 2, y0), P(-sx / 2, sz / 2, y0)];
    const q = p.map(([px, , pz]) => [px, y0 + h, pz]);
    for (let i = 0; i < 4; i++) B.quad(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i], color, g);
    B.quad(q[0], q[1], q[2], q[3], color, g);
  };
  const ico = (x, y, z, r, color) => B.geo(new THREE.IcosahedronGeometry(r, 0), new THREE.Matrix4().makeTranslation(x, y, z), color, 0);
  for (const p of props) {
    const { x, y: z, angle: a = 0 } = p;
    if (p.kind === 'tree') {
      ob(x, z, 0, 0.28, 0.28, 3.0 * p.s, 0, 0x5b4632, 0);
      ico(x, 3.0 * p.s + 1.3 * p.s, z, 1.9 * p.s, p.s > 1.1 ? 0x3d7438 : 0x4f8a40);
      ico(x + 0.6, 3.0 * p.s + 0.5 * p.s, z - 0.4, 1.3 * p.s, 0x447d3a);
    } else if (p.kind === 'hedge') {
      ob(x, z, 0, p.l || 4, 0.9, 0.95, a, 0x355f2e, 0);
    } else if (p.kind === 'bench') {
      const c = Math.cos(a), s = Math.sin(a);
      for (const k of [-0.75, 0.75]) ob(x + c * k, z + s * k, 0, 0.08, 0.5, 0.42, a, 0x2c2f33, 3);
      ob(x, z, 0.42, 1.8, 0.45, 0.06, a, 0x8a6142, 0);
      ob(x - s * 0.22, z + c * 0.22, 0.48, 1.8, 0.06, 0.4, a, 0x8a6142, 0);
    } else if (p.kind === 'lamp') {
      ob(x, z, 0, 0.14, 0.14, 4.2, 0, 0x2c2f33, 3);
      ob(x, z, 4.2, 0.42, 0.42, 0.22, 0, 0x2c2f33, 3);
      ob(x, z, 3.95, 0.36, 0.36, 0.25, 0, 0xfff1cf, 2);
    } else if (p.kind === 'planter') {
      ob(x, z, 0, 1.3, 1.3, 0.6, a, 0xd39b55, 1);
      ob(x, z, 0.6, 1.15, 1.15, 0.12, a, 0x3c2f25, 0);
      ico(x, 1.05, z, 0.62, 0x4c8a3f);
    }
  }
  const mesh = new THREE.Mesh(B.build(), LANDMARK_MATERIALS);
  mesh.name = 'homeDressing';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function setGarageCutaway(root, k) {
  const { walls, roof } = root.userData;
  roof.visible = k < 0.5;
  const s = 1 - 0.72 * k;
  walls.scale.y = s;
}

// --- a safehouse in an existing building (#458) ---------------------------------

// The sign above the door: "TE KOOP" or "JOUW HUIS" with a key in the level's
// colour. One texture per house, cached while the game runs.
const SAFEHUIS_BORD = new Map();
function safehuisBord(naam, kleur, eigen) {
  const key = `${eigen}|${kleur}|${naam}`;
  let tex = SAFEHUIS_BORD.get(key);
  if (tex) return tex;
  tex = canvasTex(512, 160, (g) => {
    g.fillStyle = '#1b1c1f';
    g.fillRect(0, 0, 512, 160);
    g.fillStyle = kleur; // de kleur van de laag (de vlag van de speler die het huis heeft)
    g.fillRect(0, 148, 512, 12);
    g.strokeStyle = kleur;
    g.lineWidth = 10;
    g.beginPath(); g.arc(72, 66, 24, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(96, 66); g.lineTo(160, 66); g.lineTo(160, 88); g.moveTo(136, 66); g.lineTo(136, 84); g.stroke();
    g.fillStyle = '#f4f2ec';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = 'bold 46px sans-serif';
    g.fillText(eigen ? 'JOUW HUIS' : 'TE KOOP', 188, 60);
    g.font = '24px sans-serif';
    g.fillStyle = 'rgba(244,242,236,0.72)';
    g.fillText(naam, 188, 104);
  });
  SAFEHUIS_BORD.set(key, tex);
  return tex;
}

// The marker of a safehouse in an existing OSM building: a door in the facade
// and a sign above it, in the level's colour once it is yours. No new volume:
// the building itself stays as the world built it. Placed at the facade point
// (x, y) of the door, ang the outward normal; the caller sets the ground height.
export function buildSafehouseMarker3D({ x, y, ang, eigen = false, kleur = '#8a3b2e', naam = 'Safehouse' }) {
  const g = new THREE.Group();
  g.position.set(x, 0, y);
  g.rotation.y = Math.PI / 2 - ang;
  const frame = new THREE.MeshLambertMaterial({ color: dsWereld(0x2b2d30) });
  const deurMat = new THREE.MeshLambertMaterial({ color: eigen ? kleur : 0x8a3b2e });
  box(g, frame, 0, 1.12, 0.05, 1.36, 2.24, 0.1);
  box(g, deurMat, 0, 1.05, 0.11, 1.1, 2.1, 0.08);
  box(g, M.steel, 0.4, 1.02, 0.17, 0.1, 0.1, 0.06);
  const mat = new THREE.MeshBasicMaterial({ map: safehuisBord(naam, kleur, eigen) });
  mat.userData.shared = true;
  const bord = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.49), mat);
  bord.position.set(0, 2.56, 0.1);
  g.add(bord);
  g.userData.sign = bord;
  return g;
}

// --- the room of a safehouse in an existing building (#458) ---------------------

// One room behind the front door of a safehouse in an existing pand: the same
// cutaway style as the flat (walls up to hip height, the camera above them),
// with a bed, a wardrobe, a kitchen block, a table and the lift to the street
// next to the front door. kamer is the layout from safehuizen.js: the floor sits
// at kamer.floorY, x runs along the facade and z into the building.
export function buildSafehuisKamer3D(kamer) {
  const g = new THREE.Group();
  const g2 = new THREE.Group(); // de kamer zelf, in het frame van de gevel
  const W = kamer.w, D = kamer.d, low = CUT_H, s = kamer.spots;
  // de verdiepingsvloer van het pand en de laminaatvloer van de kamer
  box(g2, M.concrete, W / 2, -0.09, D / 2, W + 0.3, 0.16, D + 0.3);
  box(g2, M.laminate, W / 2, 0.01, D / 2, W, 0.02, D);
  // muren tot heuphoogte (de cutaway), met een plint langs de vloer
  for (const [x1, z1, x2, z2] of [[0, 0, 0, D], [W, 0, W, D], [0, D, W, D], [0, 0, W, 0]]) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    box(g2, M.innerWall, (x1 + x2) / 2, low / 2, (z1 + z2) / 2, len, low, 0.14, -Math.atan2(z2 - z1, x2 - x1));
  }
  // de voordeur in de voorgevel, met een mat; de lift ernaast naar de straat
  const dx = kamer.deurX;
  box(g2, M.frame, dx, low / 2 + 0.02, 0.08, 1.14, low, 0.12);
  box(g2, M.wood, dx, low / 2, 0.13, 1.0, low - 0.02, 0.08);
  box(g2, M.steel, dx + 0.36, low * 0.5, 0.18, 0.06, 0.06, 0.05);
  box(g2, M.rug, dx, 0.03, 0.62, 1.0, 0.02, 0.6);
  const lx = kamer.liftX;
  box(g2, M.frame, lx, low / 2 + 0.02, 0.08, 0.98, low, 0.12);
  box(g2, M.steel, lx, low / 2, 0.13, 0.9, low - 0.02, 0.08);
  box(g2, M.screen, lx, low * 0.72, 0.18, 0.1, 0.06, 0.02);
  const lift = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), new THREE.MeshBasicMaterial({ map: signTexture('LIFT', 'naar de straat') }));
  lift.position.set(lx, low - 0.14, 0.19);
  g2.add(lift);
  // het bed tegen de achterwand, met een dekbed en een kussen
  const b = s.bed;
  box(g2, M.wood, b.x, 0.15, b.z, 1.9, 0.3, 0.9);
  box(g2, M.bed, b.x, 0.37, b.z, 1.84, 0.16, 0.86);
  box(g2, M.duvet, b.x, 0.46, b.z - 0.16, 1.8, 0.05, 0.54);
  box(g2, M.white, b.x - 0.6, 0.5, b.z + 0.28, 0.5, 0.12, 0.32);
  // de kast aan de linkermuur
  const k = s.kast;
  box(g2, M.wood, k.x, 1.0, k.z, 0.56, 2.0, 1.3);
  box(g2, M.frame, k.x + 0.29, 1.0, k.z, 0.01, 1.8, 1.2);
  box(g2, M.steel, k.x + 0.31, 1.05, k.z + 0.2, 0.03, 0.2, 0.03);
  // het keukenblok aan de rechterwand: blad, spoelbak, twee kookplaten, koelkast eronder
  const kk = s.keuken;
  box(g2, M.white, kk.x, 0.45, kk.z, 0.56, 0.9, 1.4);
  box(g2, M.black, kk.x, 0.92, kk.z, 0.58, 0.04, 1.42);
  box(g2, M.steel, kk.x - 0.06, 0.945, kk.z + 0.32, 0.36, 0.03, 0.32);
  box(g2, M.black, kk.x - 0.04, 0.945, kk.z - 0.32, 0.34, 0.02, 0.3);
  box(g2, M.fridge, kk.x + 0.02, 0.4, kk.z - 0.02, 0.5, 0.74, 1.2);
  // een tafel met een stoel, een kleed en een plant
  const t = s.tafel;
  box(g2, M.wood, t.x, 0.72, t.z, 0.7, 0.05, 0.5);
  for (const [ex, ez] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) box(g2, M.wood, t.x + ex, 0.36, t.z + ez, 0.05, 0.72, 0.05);
  box(g2, M.wood, t.x, 0.42, t.z + 0.52, 0.44, 0.05, 0.44);
  box(g2, M.wood, t.x, 0.68, t.z + 0.72, 0.44, 0.5, 0.05);
  box(g2, M.rug, t.x, 0.02, t.z - 0.05, 1.7, 0.01, 1.2);
  box(g2, M.wood, W - 0.4, 0.15, 0.45, 0.34, 0.3, 0.34);
  box(g2, M.plant, W - 0.4, 0.65, 0.45, 0.5, 0.7, 0.5);
  // een lamp, zodat de kamer ook 's nachts leesbaar is
  box(g2, M.lamp, W / 2, 2.4, D / 2, 0.5, 0.04, 0.5);
  g2.position.set(kamer.ox, kamer.floorY, kamer.oy);
  g2.rotation.y = -kamer.angle;
  g.name = 'safehuisKamer';
  g.add(g2);
  return g;
}

export function setGarageDoor(root, open, H) {
  const door = root.userData.door;
  door.scale.y = Math.max(0.04, (H - 0.1) * (1 - open));
  door.position.y = H - 0.05 - door.scale.y / 2;
}

export function disposeHomeExterior(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && !m.userData.shared) { if (m.map) m.map.dispose(); m.dispose(); }
  });
}

// --- the flat -----------------------------------------------------------------

// The tower up to the flat's floor, standing in for the full building while
// the upper floors are hidden.
export function buildLowerTower3D(tower, levels) {
  const pts = tower.pts.map((p) => [p[0], p[1]]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return buildBuildingMesh({ pts, h: levels, type: tower.type || 'apartments', model: tower.model, modelFrame: tower.modelFrame, modelCut: true, bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
}

// Interior in the flat's local frame (x along the facade, z inward, y up),
// placed at the flat's origin. flat: layout from home.js; skip: the stock
// pieces an EIKEA piece replaces (furniture.js).
// #1409: the chosen start home (startwoning.js) gives the flat its summer palette: walls, laminate, sofa and rug. The tower flat of the story ('toren')
// keeps its original colours (same anchors and mood as the scenes); only colours change, never the layout. Local per player, nothing over the net.
const PALET_ORIGINEEL = {};
export function applyWoonPalet(id, paletId) {
  for (const k of ['innerWall', 'laminate', 'sofa', 'rug']) if (!PALET_ORIGINEEL[k]) PALET_ORIGINEEL[k] = M[k].color.getHex();
  const p = id === 'toren' || !paletId ? null : woonPalet(paletId);
  const set = (k, hex) => { M[k].color.setHex(hex); M[k].emissive.setHex(hex).multiplyScalar(0.2); };
  set('innerWall', p ? p.wall : PALET_ORIGINEEL.innerWall);
  set('laminate', p ? p.floor : PALET_ORIGINEEL.laminate);
  set('sofa', p ? p.fabric : PALET_ORIGINEEL.sofa);
  set('rug', p ? p.accent : PALET_ORIGINEEL.rug);
}

export function buildFlat3D(flat, skip = new Set(), groei = null) {
  const g = new THREE.Group();
  const W = flat.w, D = flat.d, T = flat.tower;
  const low = WALL_H;
  // the whole floor slab of the tower, a parapet round it and the other flats as closed blocks
  const slab = new THREE.Group();
  // one storey of plain wall under the floor hides the roof clutter of the tower below
  box(slab, M.wall, T.w / 2, -1.6, T.d / 2, T.w, 3.2, T.d);
  box(slab, M.cement, T.w / 2, -0.35, T.d / 2, T.w + 0.12, 0.3, T.d + 0.12);
  box(slab, M.concrete, T.w / 2, -0.1, T.d / 2, T.w + 0.2, 0.2, T.d + 0.2);
  // (no parapet in front of the flat's own glass and garage-side wall)
  for (const [x, z, sx, sz] of [[(W + T.w) / 2, 0, T.w - W, 0.2], [T.w / 2, T.d, T.w, 0.2], [0, (D + T.d) / 2, 0.2, T.d - D], [T.w, T.d / 2, 0.2, T.d]]) box(slab, M.concrete, x, 0.5, z, sx, 1, sz);
  // the neighbours' flats, cut off at the same height as our walls; a corridor
  // behind the hall leads to the lift
  const cor = COR;
  // (the two blocks behind the hall stay at hip height: the follow camera stands over them when you arrive from the lift)
  for (const [x0, z0, x1, z1, hh] of [[W + 0.3, 0.3, T.w - 0.3, T.d * 0.48, WALL_H], [W + 0.3, T.d * 0.48 + 0.3, T.w - 0.3, T.d - 0.3, WALL_H], [0.3, D + cor, STAIRWELL.x0, T.d - 0.3, CUT_H], [STAIRWELL.x1, D + cor, W + 0.3, T.d - 0.3, CUT_H]]) {
    // closed blocks in the brick of the tower with a light cap: they read as the neighbours' flats, not as a big dark terrace (#1343)
    box(slab, M.wall, (x0 + x1) / 2, hh / 2, (z0 + z1) / 2, x1 - x0, hh, z1 - z0);
    box(slab, M.cement, (x0 + x1) / 2, hh + 0.01, (z0 + z1) / 2, x1 - x0, 0.02, z1 - z0).name = 'burendak';
  }
  box(slab, M.tiles, W / 2, 0.01, D + cor / 2, W, 0.02, cor - 0.1);
  g.add(slab);
  // floors: laminate in the living room, tiles in the kitchen and hall, carpet in the bedroom
  for (const r of flat.rooms) box(g, M[r.floor], (r.x0 + r.x1) / 2, 0.01, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.02, r.z1 - r.z0);
  // facade: glass from floor to ceiling in dark frames (lowered by setFlatFacade)
  const facade = new THREE.Group();
  box(facade, M.glass, W / 2, WALL_H / 2, 0.05, W, WALL_H, 0.04);
  for (let x = 0; x <= W + 0.01; x += W / 5) box(facade, M.frame, x, WALL_H / 2, 0.05, 0.08, WALL_H, 0.1);
  box(facade, M.frame, W / 2, WALL_H, 0.05, W, 0.1, 0.12);
  box(facade, M.frame, W / 2, 0.05, 0.05, W, 0.1, 0.12);
  g.add(facade);
  g.userData.facade = facade;
  g.add(buildBalcony());
  // cutaway walls
  g.userData.wallList = [];
  for (const [x1, z1, x2, z2] of flat.walls) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const wm = box(g, M.innerWall, (x1 + x2) / 2, low / 2, (z1 + z2) / 2, len, low, 0.14, -Math.atan2(z2 - z1, x2 - x1));
    wm.userData.cur = 1;
    g.userData.wallList.push({ m: wm, w: [x1, z1, x2, z2] });
  }
  // front door in the hall, the lift right behind it in the corridor, a doormat
  // a recognisable front door (#1343): a white frame, a red leaf (the Quaternius door of the interior register), the house number and a
  // bell beside it, a lamp over it, and the doormat. The lift stays behind it in the corridor.
  const fd = flat.spots.door, FD = FRONT_DOOR;
  const dz = fd.z + 0.02;
  // the door, its frame, plate, bell and lamp sink with the back wall while that wall is cut (setFlatWalls): the door leaf, 2,1 m high, stood
  // full height in the cut wall and hid the player in the hall when the camera hung behind it (#1343, hal)
  const doorG = new THREE.Group();
  doorG.name = 'voordeur';
  g.add(doorG);
  box(doorG, M.doorFrame, fd.x - FD.w / 2 - 0.05, FD.h / 2, dz, 0.1, FD.h, 0.2);
  box(doorG, M.doorFrame, fd.x + FD.w / 2 + 0.05, FD.h / 2, dz, 0.1, FD.h, 0.2);
  box(doorG, M.doorFrame, fd.x, FD.h + 0.05, dz, FD.w + 0.2, 0.1, 0.2);
  doorG.add(interiorProp('deur', { x: fd.x, y: 0, z: dz - 0.02, rot: Math.PI / 2, fit: { h: FD.h - 0.05, d: FD.w - 0.06 }, kleuren: { White: 0xa23b2e } }));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshBasicMaterial({ map: signTexture('11.03', '') }));
  plate.position.set(fd.x + FD.w / 2 + 0.3, 1.55, dz - 0.115);
  plate.rotation.y = Math.PI;
  doorG.add(plate);
  box(doorG, M.brass, fd.x + FD.w / 2 + 0.3, 1.25, dz - 0.1, 0.07, 0.07, 0.04);
  box(doorG, M.lampOn, fd.x, FD.h + 0.3, dz - 0.18, 0.3, 0.1, 0.1).name = 'deurlamp';
  const doorLamp = adoptSetLight(new THREE.PointLight(0xffdcb0, 3, 4.5, 1.5));
  doorLamp.position.set(fd.x, FD.h + 0.2, dz - 0.5);
  doorG.add(doorLamp);
  g.userData.doorCut = { grp: doorG, wall: flat.walls.findIndex((w) => w[1] === w[3] && w[1] >= flat.d - 0.01) };
  g.add(buildLiftHall(D));
  g.add(buildNeighbourPlates(undefined, { home: '1101' })); // the neighbours' door plates (deurplaat3d.js)
  box(g, M.rug, fd.x, 0.025, fd.z - 0.6, 1.1, 0.01, 0.7);
  // the door to the roof stairs on the hall's side wall, with its sign
  const rd = flat.spots.roof;
  if (rd) {
    box(g, M.frame, rd.x, 1.05, rd.z, 0.14, 2.1, 1.05).name = 'dakdeur';
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshBasicMaterial({ map: signTexture('DAK', 'helidek') }));
    sign.position.set(rd.x + 0.09, low + 0.3, rd.z);
    sign.rotation.y = Math.PI / 2;
    sign.name = 'dakdeur';
    g.add(sign);
  }
  // the furniture (23-11, akte 1 op eindniveau): registered props from the Quaternius packs (akte1sets.js FLAT_DRESSING, one LOD
  // each), on the spots of flatplan.js. A piece an EIKEA one replaces (furniture.js) is skipped.
  // #1372: thuis groeit mee (homegrowth.js): na het opknappen verdwijnen de verhuisdozen en komen de voorwerpen van het verhaal erbij
  const groeiZet = groei ? growthDressing(groei) : null;
  for (const e of groeiZet ? [...FLAT_DRESSING, ...groeiZet.items] : FLAT_DRESSING) {
    if (e.vervangt && (skip.has(e.vervangt) || (groeiZet && groeiZet.weg.has(e.vervangt)))) continue;
    // a prop from the prop register (the tv, the fryer, the books, the laundry, the prints) or a piece from the interior register
    g.add(e.prop ? registeredProp(e.id, { x: e.u, y: e.h, z: e.v, rot: e.rot, scale: e.scale || 1 }) : interiorProp(e.id, { x: e.u, y: e.h, z: e.v, rot: e.rot, fit: e.fit, scale: e.scale, kleuren: e.kleuren }));
  }
  // light per room: warm lamps borrowed from the night rig (setlights.js), no fixtures floating over the cutaway walls
  for (const [x, y, z, i] of [[3.4, 2.3, 2.6, 7], [8.9, 2.3, 2.2, 6], [7.2, 2.3, 7.3, 7]]) {
    const l = adoptSetLight(new THREE.PointLight(0xffdcb0, i, 7.5, 1.5));
    l.position.set(x, y, z);
    g.add(l);
  }
  g.position.set(flat.ox, flat.floorY, flat.oy);
  g.rotation.y = -flat.angle;
  return g;
}

// #1372: de binnenkant van de hoeve en het museum (homeplans.js): vloeren per kamer, de wanden met hun deuropeningen, de meubels uit het
// register en een lamp per plek, in de eigen maten van het plan (plan.w x plan.d, de voorkant z = 0 open voor de camera). `items`: de lijst van
// planDressing(plan, snap).items. Alleen de schil en de inrichting: waar het plan in de wereld staat zet de beller (g.position, g.rotation.y).
// Nog niet in beeld bekeken (geen Electron-run); de geometrie is in node getoetst (scripts/homeplans_test.mjs).
export function buildHomePlan3D(plan, items = plan.dressing) {
  const g = new THREE.Group();
  g.name = 'thuis:' + plan.interior;
  const h = plan.wallH || 2.5, T = 0.14;
  for (const r of plan.rooms) box(g, M[r.floor] || M.laminate, (r.x0 + r.x1) / 2, 0.01, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.02, r.z1 - r.z0);
  for (const [x1, z1, x2, z2] of plan.walls) {
    const buiten = (x1 === x2 && (x1 === 0 || x1 === plan.w)) || (z1 === z2 && z1 === plan.d);
    const sx = Math.abs(x2 - x1) || T, sz = Math.abs(z2 - z1) || T;
    box(g, buiten ? M.wall : M.innerWall, (x1 + x2) / 2, h / 2, (z1 + z2) / 2, sx, h, sz);
  }
  // de voordeur: een kozijn en een blad in het gat van de achterwand
  const f = plan.front;
  if (f) {
    box(g, M.doorFrame, (f.x0 + f.x1) / 2, f.h + 0.04, plan.d, f.x1 - f.x0 + 0.1, 0.08, 0.18).name = 'voordeur';
    box(g, M.doorLeaf, (f.x0 + f.x1) / 2, f.h / 2, plan.d - 0.02, f.x1 - f.x0 - 0.06, f.h, 0.05).name = 'voordeur';
  }
  for (const e of items) {
    if (e.vervangt) continue;
    g.add(e.prop ? registeredProp(e.id, { x: e.u, y: e.h, z: e.v, rot: e.rot, scale: e.scale || 1 }) : interiorProp(e.id, { x: e.u, y: e.h, z: e.v, rot: e.rot, fit: e.fit, scale: e.scale, kleuren: e.kleuren }));
  }
  for (const [x, y, z, i] of plan.lights || []) {
    const l = adoptSetLight(new THREE.PointLight(0xffdcb0, i, 7.5, 1.5));
    l.position.set(x, y, z);
    g.add(l);
  }
  return g;
}

// The lift hall behind the front door (#1408, flathal.js): two lifts with steel doors, a call panel and floor display, and the stairwell
// with its flight of steps and handrail. Everything at hip height, like the neighbours' blocks, so the follow camera never loses the player.
function buildLiftHall(D) {
  const g = new THREE.Group(), z = BACK_Z - 0.04, h = CUT_H, LD = LIFT_DOOR;
  g.name = 'liftportaal';
  // the corridor wall in front of the blocks, one slab so the lift and stair doors sit in a clean face
  for (const L of LIFTS) {
    box(g, M.doorFrame, L.x - LD.w / 2 - LD.frame / 2, h / 2, z, LD.frame, h, 0.12);
    box(g, M.doorFrame, L.x + LD.w / 2 + LD.frame / 2, h / 2, z, LD.frame, h, 0.12);
    box(g, M.doorFrame, L.x, h - 0.04, z, LD.w + LD.frame * 2, 0.08, 0.12);
    // two steel leaves with a dark seam and a floor display ("11") above them
    for (const s of [-1, 1]) {
      const leaf = box(g, M.steel, L.x + s * LD.w / 4, (h - 0.08) / 2, z - 0.01, LD.w / 2 - 0.01, h - 0.08, 0.05);
      leaf.userData.liftLeaf = { lift: L.id, side: s, x0: leaf.position.x }; // slides with the doors of the lift state machine (liftportaal3d.js)
    }
    box(g, M.black, L.x, (h - 0.08) / 2, z - 0.045, 0.02, h - 0.08, 0.02);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.12), new THREE.MeshBasicMaterial({ map: signTexture('11', L.label) }));
    disp.position.set(L.x, h + 0.12, z - 0.07);
    disp.userData.liftDisplay = L.id;
    disp.rotation.y = Math.PI;
    g.add(disp);
    box(g, M.screen, L.x, h + 0.12, z - 0.05, 0.02, 0.02, 0.01);
  }
  // the call panel between the two lifts (steel plate, an up and a down button)
  box(g, M.steel, CALL_PANEL.x, CALL_PANEL.y, z - 0.03, 0.14, 0.3, 0.04);
  box(g, M.lampOn, CALL_PANEL.x, CALL_PANEL.y + 0.07, z - 0.06, 0.05, 0.05, 0.02);
  box(g, M.lampOn, CALL_PANEL.x, CALL_PANEL.y - 0.07, z - 0.06, 0.05, 0.05, 0.02);
  // the stairwell: a sign over the alcove, side walls, the flight (concrete steps) and a handrail along it
  const S = STAIRWELL, cx = (S.x0 + S.x1) / 2, len = S.depth;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshBasicMaterial({ map: signTexture('TRAP', 'ook naar het dak') }));
  sign.position.set(cx, h + 0.2, z - 0.05);
  sign.rotation.y = Math.PI;
  g.add(sign);
  box(g, M.doorFrame, S.x0 + 0.04, h / 2, BACK_Z + len / 2, 0.08, h, len);
  box(g, M.doorFrame, S.x1 - 0.04, h / 2, BACK_Z + len / 2, 0.08, h, len);
  box(g, M.concrete, cx, 0.01, BACK_Z + len / 2, S.x1 - S.x0 - 0.1, 0.02, len);
  box(g, M.doorFrame, cx, h / 2, BACK_Z + len + 0.04, S.x1 - S.x0, h, 0.08); // the end wall: without it the flight ends in the open slab
  box(g, M.concrete, cx, 0.03, BACK_Z + S.landing / 2, S.w, 0.06, S.landing); // the landing in front of the flight
  for (const st of stairSteps()) box(g, M.concrete, cx, st.top / 2, st.z, S.w, st.top, S.tread);
  const topY = S.riser * S.steps;
  const railY = (a) => a + 0.9;
  for (const side of [-1, 1]) {
    const rx = cx + side * (S.w / 2 + 0.02);
    box(g, M.steel, rx, 0.45, BACK_Z + S.landing, 0.04, 0.9, 0.04);
    box(g, M.steel, rx, topY + 0.45, BACK_Z + S.landing + S.tread * S.steps, 0.04, 0.9, 0.04);
    const run = S.tread * S.steps, slope = Math.atan2(topY, run);
    const rail = box(g, M.steel, rx, railY(topY / 2), BACK_Z + S.landing + run / 2, 0.04, 0.04, Math.hypot(run, topY));
    rail.rotation.x = -slope;
  }
  return g;
}

// The balcony outside the glass (z < 0): a concrete slab, a balustrade with glass panels, a sliding door in the facade with its frame
// and handle, two chairs, a small table and a plant from the interior register (#1343).
function buildBalcony() {
  const B = BALCONY, g = new THREE.Group(), w = B.x1 - B.x0, cx = (B.x0 + B.x1) / 2, zc = -B.depth / 2;
  g.name = 'balkon';
  box(g, M.concrete, cx, -0.06, zc, w, 0.12, B.depth);
  box(g, M.cement, cx, -0.14, zc, w + 0.1, 0.08, B.depth + 0.1);
  box(g, M.glass, cx, B.rail / 2, -B.depth, w, B.rail, 0.03);
  for (const s of [-1, 1]) box(g, M.glass, cx + s * w / 2, B.rail / 2, zc, 0.03, B.rail, B.depth);
  box(g, M.steel, cx, B.rail, -B.depth, w + 0.06, 0.06, 0.06);
  for (const s of [-1, 1]) box(g, M.steel, cx + s * w / 2, B.rail, zc, 0.06, 0.06, B.depth);
  for (const x of [B.x0, cx, B.x1]) box(g, M.steel, x, B.rail / 2, -B.depth, 0.06, B.rail, 0.06);
  // the sliding door: two frame posts, a header, a handle
  const dw = B.door.x1 - B.door.x0, dx = (B.door.x0 + B.door.x1) / 2;
  for (const x of [B.door.x0, B.door.x1]) box(g, M.doorFrame, x, B.door.h / 2, 0.05, 0.08, B.door.h, 0.14);
  box(g, M.doorFrame, dx, B.door.h, 0.05, dw + 0.08, 0.08, 0.14);
  box(g, M.doorFrame, dx, 0.04, 0.05, dw, 0.08, 0.14);
  box(g, M.brass, dx + 0.1, 1.05, -0.02, 0.04, 0.3, 0.04);
  g.add(interiorProp('salontafel', { x: B.x1 - 1.3, y: 0, z: -0.9, fit: { b: 0.6, h: 0.5, d: 0.6 } }));
  g.add(interiorProp('keukenstoel', { x: B.x1 - 1.3, y: 0, z: -0.35, rot: Math.PI, scale: 0.94 }));
  g.add(interiorProp('keukenstoel', { x: B.x1 - 0.55, y: 0, z: -0.9, rot: Math.PI / 2, scale: 0.94 }));
  g.add(interiorProp('kamerplant', { x: B.x0 + 0.35, y: 0, z: -B.depth + 0.35 }));
  return g;
}

// Walls between the camera and the player drop to hip height (smoothly), all others stand at ceiling height (#1343).
export function setFlatWalls(root, cam, player, dt) {
  for (const e of root.userData.wallList || []) {
    const want = cam && player && wallBlocksView(e.w, cam, player) ? CUT_H / WALL_H : 1;
    const c = e.m.userData.cur;
    e.m.userData.cur = c + Math.max(-dt * 6, Math.min(dt * 6, want - c));
    e.m.scale.y = WALL_H * e.m.userData.cur;
    e.m.position.y = e.m.scale.y / 2;
  }
  // the front door follows the back wall it stands in (#1343)
  const dc = root.userData.doorCut, bw = dc && (root.userData.wallList || [])[dc.wall];
  if (bw) dc.grp.scale.y = Math.max(0.01, bw.m.userData.cur);
}

// k 0..1: the glass facade from full height down to the cutaway walls.
export function setFlatFacade(root, k) {
  const f = root.userData.facade;
  if (f) f.scale.y = 1 - (1 - CUT_H / WALL_H) * k;
}
