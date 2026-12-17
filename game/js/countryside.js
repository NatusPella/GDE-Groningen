import { hoofdspeler } from './players.js';
import { markInstancesDirty } from './util.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { applyInteriorCut } from './interiorcut3d.js';
import { createTerrainMaterial } from './terrain3d.js';
import {
  BLOCK, PW, PL, ROAD_IN, ROAD_W,
  chash, countryWeight, countryRect, edgeDistance, countryFiction, parcelAt, parcelUse, blockToWorld, edgeRoad, villageOf,
} from './countryfield.js';
import { SkinBuilder, vcMaterial, tubeGeometry, loftGeometry, markShared, composeMatrix } from './pixelart3d.js';
import { buildChickenMesh3D, buildCowMesh3D, buildSheepMesh3D, sheepVariantOf, buildDuckMesh3D, buildGooseMesh3D, animateWildlifeMesh3D, runOverAnimal, poseDeadAnimal, zetBlik, withLods, gooseBodyY } from './wildlife.js';
import { buildAnimalModel, preloadAnimalModels, animalModelReady, PASTURE_MODEL_IDS } from './animalmodels.js';
import { distToVehicleBody } from './vehicle.js';
import * as M3 from './countrymodels.js';
import {
  ROAD_C, FARM_TYPES,
  openLand, blockPlan, farmDetail, villagePlan, blockSigns, farmAt, inVillage, pushOutOfPlan,
} from './countryplan.js';
import { updateFarProps, farPropsStats } from './farprops.js';
import { updateCountryLife, lifeStats } from './countrylife.js';
import { buildSign, disposeSign } from './countrysigns.js';
import { EDGE, edgeBlocked, roadGap, landUseAt } from './countryedge.js';
import { propVrij } from './propclear.js';
import { baleSolid } from './bales.js';
import { ensureCountryEdge } from './countryplan.js';
import { provinceBlock } from './countryfield.js';
import { urbanWeight } from './provinceworld.js';
import { setTileTrunks, clearTileTrunks, pushOutOfTrunks, setTileSolids, clearTileSolids } from './countrywalls.js';
import { glowMaterial, poolGeometry } from './countryglow.js';
import { updateTileWater, tileWaterStats } from './tilewatermask.js';
import { waterAt } from './waterlevels.js';
import { propRadius } from './viewdist.js';
import { milkingPull } from './parcelambience.js'; // G44: melktijd, de koeien naar het hek

// Endless Ommelanden past the real map: a ground ring that follows the
// player (same terrain shader, so the feathered edge in terrain3d continues
// without a seam), deterministic prop tiles streamed around the player
// within a per-frame budget, and grazing herds that react to the player.
// What stands where comes from countryplan (farmsteads every few hundred
// metres, wierde villages, gas sites); farprops.js draws the real turbines and
// pylons and countrylife the traffic, boats and birds.
// Everything is instanced per prop type; only the nearest animals get rigs.

const TILE = 160;
const GROUND_Y = -0.05;
const GROUND_HALF = 4000;
const GROUND_SNAP = 500;
const GEN_BUDGET_MS = 1.2;
const SIM_R = 170;
const SKIN_R = 90;
const SKIN_MAX = 28;
const SHADOW_MAX = 8;
const SIGN_R = 260;

let S = null;

// ------------------------------------------------------------------ geometry

function loftX(rings, sides = 8) {
  const g = loftGeometry(rings.map((r) => ({ y: r.u, d: r.hh, w: r.hw, x: -r.cy })), sides, Math.PI / sides);
  g.rotateZ(-Math.PI / 2);
  const parts = [g];
  const a = rings[0], b = rings[rings.length - 1];
  const capA = new THREE.CircleGeometry(1, sides, Math.PI / sides).rotateY(-Math.PI / 2);
  capA.scale(1, a.hh, a.hw).translate(a.u, a.cy, 0);
  const capB = new THREE.CircleGeometry(1, sides, Math.PI / sides).rotateY(Math.PI / 2);
  capB.scale(1, b.hh, b.hw).translate(b.u, b.cy, 0);
  parts.push(capA.toNonIndexed(), capB.toNonIndexed());
  const pos = [];
  for (const p of parts) pos.push(...p.attributes.position.array);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return out;
}

// ------------------------------------------------------------------ horse

const HORSE_SPEC = [
  ['body', null, 0, 1.35, 0],
  ['head', 'body', 0.62, 1.5, 0],
  ['tail', 'body', -0.82, 1.52, 0],
  ['legFL', 'body', 0.55, 1.2, 0.17],
  ['legFR', 'body', 0.55, 1.2, -0.17],
  ['legBL', 'body', -0.6, 1.2, 0.17],
  ['legBR', 'body', -0.6, 1.2, -0.17],
  ['earL', 'head', 0.92, 2.17, 0.07],
  ['earR', 'head', 0.92, 2.17, -0.07],
  ['mane', 'head', 0.7, 1.95, 0],
];
const HORSE_COATS = [
  { coat: 0x6b3f22, mane: 0x1f1a17, sock: 0x1f1a17 },
  { coat: 0x8a4a24, mane: 0x5a2e16, sock: 0xd8d2c6 },
  { coat: 0xc9c4bb, mane: 0x8a867e, sock: 0x8a867e },
  { coat: 0x2c2724, mane: 0x151210, sock: 0x151210 },
  // 4 tot 7 (weiland-dieren): ezel (langere oren), pony (palomino) en twee paarden met een dekentje; de gewone generator kiest alleen uit de eerste vier
  { coat: 0x8b8379, mane: 0x4a443e, sock: 0xcfc8bb, ears: 1.55 },
  { coat: 0xc9a063, mane: 0xeee2c0, sock: 0xc9a063 },
  { coat: 0x6b3f22, mane: 0x1f1a17, sock: 0x1f1a17, blanket: 0x2f5d8a },
  { coat: 0xc9c4bb, mane: 0x8a867e, sock: 0x8a867e, blanket: 0xa23b2e },
];
export const HORSE_PLAIN = 4, HORSE_DONKEY = 4, HORSE_PONY = 5, HORSE_BLANKET = [6, 7];

function horseGeometry(v) {
  const C = HORSE_COATS[v];
  const I = {};
  HORSE_SPEC.forEach(([n], i) => { I[n] = i; });
  const B = new SkinBuilder(1);
  B.bone = I.body;
  B.geo(loftX([
    { u: -0.86, cy: 1.42, hh: 0.2, hw: 0.17 },
    { u: -0.74, cy: 1.38, hh: 0.31, hw: 0.26 },
    { u: -0.4, cy: 1.34, hh: 0.33, hw: 0.27 },
    { u: 0.1, cy: 1.33, hh: 0.33, hw: 0.26, front: 1.1 },
    { u: 0.5, cy: 1.38, hh: 0.33, hw: 0.24 },
    { u: 0.72, cy: 1.45, hh: 0.26, hw: 0.2 },
  ], 10), null, C.coat);
  for (const [name, x, z] of [['legFL', 0.55, 0.17], ['legFR', 0.55, -0.17], ['legBL', -0.6, 0.17], ['legBR', -0.6, -0.17]]) {
    B.bone = I[name];
    const back = x < 0;
    B.geo(loftGeometry([
      { y: 0.06, d: 0.055, w: 0.055 },
      { y: 0.28, d: 0.045, w: 0.045 },
      { y: 0.55, d: back ? 0.07 : 0.055, w: 0.055, x: back ? -0.03 : 0 },
      { y: 0.9, d: back ? 0.12 : 0.09, w: 0.085, x: back ? -0.02 : 0 },
      { y: 1.25, d: 0.14, w: 0.11 },
    ], 6), composeMatrix(x, 0, z), (px, py) => (py < 0.3 ? C.sock : C.coat));
    B.box(x + 0.01, 0.04, z, 0.13, 0.08, 0.12, 0x2a2622);
  }
  if (C.blanket) {   // een dekentje over de rug: een lage doos net om de romp, met een lichte rand
    B.bone = I.body;
    B.box(-0.05, 1.52, 0, 0.7, 0.34, 0.6, C.blanket);
    B.box(-0.05, 1.37, 0, 0.7, 0.04, 0.62, 0xe8e2d4);
  }
  B.bone = I.head;
  B.geo(tubeGeometry([0.55, 1.5, 0], [0.98, 2.02, 0], 0.2, 0.13, 7), null, C.coat);
  B.box(0.72, 1.93, 0, 0.42, 0.14, 0.05, C.mane, 0, 0, 0, 0.87);
  B.geo(tubeGeometry([0.9, 2.05, 0], [1.34, 1.72, 0], 0.13, 0.085, 7), null, C.coat);
  B.box(1.35, 1.71, 0, 0.08, 0.14, 0.15, 0x3a2e28);
  for (const s of [1, -1]) {
    B.bone = I[s > 0 ? 'earL' : 'earR'];
    B.geo(new THREE.ConeGeometry(0.035, 0.14 * (C.ears || 1), 4), composeMatrix(0.92, 2.2 + (C.ears ? 0.03 : 0), s * 0.07, s * -0.3, 0, 0), C.coat);
    B.bone = I.head;
    B.box(1.08, 1.98, s * 0.1, 0.04, 0.04, 0.02, 0x111111);
    B.box(1.34, 1.74, s * 0.055, 0.03, 0.035, 0.02, 0x2a1a1a);   // neusgat
  }
  if (v === 1 || v === 0) B.box(1.1, 1.96, 0, 0.3, 0.03, 0.07, 0xf0ece2, 0, 0, 0, -0.64);   // bles op de neus (de bruine en de vos)
  B.box(0.98, 2.1, 0, 0.12, 0.08, 0.1, C.mane);
  B.bone = I.mane;
  // de manen: een rij plukken langs de hals, die in de wind en bij de stap een beetje meezwaaien
  for (let i = 0; i < 6; i++) B.box(0.62 + (0.38 * i) / 5 - 0.12, 1.5 + (0.52 * i) / 5 + 0.06, 0, 0.07, 0.16, 0.05, C.mane, 0, 0, 0, 0.87);
  B.bone = I.head;
  B.bone = I.tail;
  B.geo(tubeGeometry([-0.84, 1.55, 0], [-1.02, 0.75, 0], 0.075, 0.04, 5), null, C.mane);
  return B.build();
}

const HORSE_MAT = markShared(vcMaterial({ roughness: 0.9 }));
const horseGeoCache = [];

export function buildHorseMesh(v) {
  const geo = horseGeoCache[v] || (horseGeoCache[v] = markShared(horseGeometry(v)));
  const group = new THREE.Group();
  const bones = [], byName = {}, abs = {};
  for (const [name, parent, x, y, z] of HORSE_SPEC) {
    const b = new THREE.Bone();
    b.name = name;
    abs[name] = [x, y, z];
    if (parent) {
      const p = abs[parent];
      b.position.set(x - p[0], y - p[1], z - p[2]);
      byName[parent].add(b);
    } else b.position.set(x, y, z);
    bones.push(b);
    byName[name] = b;
  }
  group.add(bones[0]);
  const mesh = new THREE.SkinnedMesh(geo, HORSE_MAT);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.8);
  group.add(mesh);
  group.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  for (const b of bones) b.userData.rest = b.position.clone();
  group.userData.lod = withLods(mesh);
  Object.assign(group.userData, {
    bones: byName, head: byName.head, headBaseRotZ: 0, legs: [byName.legFL, byName.legFR, byName.legBL, byName.legBR], tail: byName.tail, mane: byName.mane, grazeDip: 0.95, earMode: 'op',
  });
  return group;
}

// ------------------------------------------------------------------ animals

const KINDS = {
  cow: { walk: 0.55, run: 2.6, scare: 7, shadow: [1.3, 0.75], radius: 1.1 },
  sheep: { walk: 0.45, run: 3.2, scare: 9, shadow: [0.9, 0.6], radius: 0.6 },
  horse: { walk: 0.7, run: 5.5, scare: 11, shadow: [1.4, 0.7], radius: 1.1 },
  goose: { walk: 0.35, run: 2.2, scare: 12, shadow: [0.45, 0.3], radius: 0.4 },
  duck: { walk: 0.3, run: 1.4, scare: 8, shadow: null, radius: 0.3 },
  chicken: { walk: 0.3, run: 2.4, scare: 6, shadow: [0.35, 0.25], radius: 0.3 },
  alpaca: { walk: 0.5, run: 3.5, scare: 9, shadow: [1.1, 0.45], radius: 0.6 },
};
// Dieren zonder instanced variant (klein, of van een model dat pas laadt): alleen als huid, dus binnen SKIN_R.
const SKIN_ONLY = new Set(['chicken', 'alpaca']);

// 29-11 (kwaliteit): koeien en paarden zijn de Quaternius-modellen (animalmodels.js: ca. 2200 driehoeken met kop, oren, hoeven en
// vacht, clipanimatie) zodra die geladen zijn; tot dan en voor de eigen soorten (schaap, kip, eend, gans) de eigen bouw. De sleutel
// begint met 'P:' voor een pakketmodel. De ezel (variant HORSE_DONKEY) is het ezelmodel, de pony (HORSE_PONY) het paard op 0,72,
// de grijze paarden het witte paard. De eigen koe- en paardbouw blijft voor de rest van het spel (politiepaard, melkminigame, erf).
const PACK_PONY_SCALE = 0.72;
let packsAsked = false;
function packOf(a) {
  let id = null;
  if (a.kind === 'cow') id = 'koe';
  else if (a.kind === 'horse') id = a.variant === HORSE_DONKEY ? 'ezel' : (a.variant === 2 || a.variant === 7) ? 'paard_wit' : 'paard';
  if (!id) return null;
  if (!packsAsked) { packsAsked = true; preloadAnimalModels([...PASTURE_MODEL_IDS, 'ezel']); }
  return animalModelReady(id) ? { id, scale: a.kind === 'horse' && a.variant === HORSE_PONY ? PACK_PONY_SCALE : 1 } : null;
}
const packKey = (p) => `P:${p.id}:${p.scale}`;

function animalKey(a) {
  const pk = packOf(a);
  if (pk) return packKey(pk);
  if (a.kind === 'cow') return (a.variant === 'red' ? 'cowred' : 'cow') + (Math.floor(a.bobSeed * 1000) % 4);
  if (a.kind === 'horse') return 'horse' + a.variant;
  if (a.kind === 'chicken') return 'chicken' + a.variant;
  if (a.kind === 'sheep') return 'sheep' + sheepVariantOf(a.bobSeed);   // vier soorten schaap: een sleutel per soort, dus per soort een gedeelde geometrie
  return a.kind;
}

function buildAnimalMesh(a) {
  const pk = packOf(a);
  if (pk) { const g = buildAnimalModel(pk.id); g.scale.setScalar(pk.scale); return g; }
  switch (a.kind) {
    case 'cow': return buildCowMesh3D(a.bobSeed, a.variant === 'red');
    case 'sheep': return buildSheepMesh3D(sheepVariantOf(a.bobSeed));
    case 'horse': return buildHorseMesh(a.variant);
    case 'chicken': return buildChickenMesh3D(Number.isFinite(a.variant) ? a.variant : 0);
    case 'alpaca': preloadAnimalModels(['alpaca']); return buildAnimalModel('alpaca');
    case 'goose': return buildGooseMesh3D();   // one skinned mesh with legs and wings (wildlife.js)
    default: return buildDuckMesh3D(chash(Math.floor(a.bobSeed * 1e5), 1) < 0.5 ? 'drake' : 'hen');
  }
}

function templateGeometry(key) {
  if (key.startsWith('P:')) {
    const [, id, sc] = key.split(':');
    const g = buildAnimalModel(id);
    let mat = null;
    g.traverse((o) => { if (o.isSkinnedMesh && !mat) mat = o.material; });
    // de kudde ver weg: het verre niveau in de rusthouding, de huid (draai, maat, voeten op de grond, armatuur) in de hoekpunten gebakken
    const sm = g.userData.skinned, lod1 = g.userData.lod.geos[2] || g.userData.lod.geos[1];   // het verre niveau (ca. 860 driehoeken): een kudde telt snel op
    g.updateMatrixWorld(true);
    const keep = sm.geometry;
    sm.geometry = lod1;
    const geo = markShared(lod1.clone()), P = geo.attributes.position.clone(), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(lod1.attributes.position, i); sm.applyBoneTransform(i, v); v.applyMatrix4(sm.matrixWorld); P.setXYZ(i, v.x, v.y, v.z); }
    sm.geometry = keep;
    geo.setAttribute('position', P);
    geo.computeBoundingSphere();
    return { geo, mat, scale: +sc };
  }
  const probe = { kind: 'cow', variant: null, bobSeed: 0 };
  if (key.startsWith('cowred')) Object.assign(probe, { variant: 'red', bobSeed: (+key.slice(6)) / 1000 });
  else if (key.startsWith('cow')) probe.bobSeed = (+key.slice(3)) / 1000;
  else if (key.startsWith('horse')) Object.assign(probe, { kind: 'horse', variant: +key.slice(5) });
  else if (key.startsWith('sheep')) Object.assign(probe, { kind: 'sheep', bobSeed: (+key.slice(5)) / 1000 });
  else probe.kind = key;
  const m = buildAnimalMesh(probe);
  let geo = null, mat = null;
  m.traverse((o) => { if (o.isSkinnedMesh && !geo) { geo = o.geometry; mat = o.material; } });
  // the instanced herd beyond the skinned animals is the low variant: mesh LOD 1 (meshlod.js), about half the triangles
  if (m.userData.lod) geo = m.userData.lod.geos[1];
  return { geo, mat, scale: m.scale.x };
}

function newAnimal(kind, variant, x, y, rect, rng) {
  return {
    kind, variant, x, y, angle: rng() * Math.PI * 2, speed: 0, stride: 0, bobSeed: rng(),
    rect, hx: x, hy: y, tx: x, ty: y, timer: rng() * 6, flee: 0, fx: 0, fy: 0, state: 'swim', stateTimer: 5, stateAge: 0, size: 1,
  };
}

// ------------------------------------------------------------------ tiles

function mulberry(seed) {
  let s = (seed * 4294967296) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

// code: the facade code of a building piece (countrybuilding.js bldCode),
// folded into the red channel on top of the tint
// Clearance (m) each kind keeps from the edge of a road, cycle path or
// drive (countryedge.js roadGap, what the ground shader paints): crowns
// stay off the asphalt, reeds may reach the verge.
// Kinds not listed (bridges, paving, real buildings, glow) are not held back.
const ROAD_CLEAR = {
  tree: 1.2, poplar: 1.2, willow: 1.2, bale: 1.0, reed: 0.3,
  barrack: 1.5, shed: 1.5, mestsilo: 1.5, towersilo: 1.5, feedsilo: 1.5, clamp: 1.5, plough: 1,
  tractorBody: 1, tractorBase: 1, trailerBody: 1, trailerBase: 1, grave: 0.5, glass: 1.5, clubhouse: 1.5,
  mast: 0.5, goal: 1,
};
// De waarde per soort is de voetafdruk van die soort (kroon, heg, baal, paal): dezelfde
// regel in propclear.js houdt die afstand plus PROP_MARGE van elke verharding, ook die van
// de tegels (#502). Een prop die niet in de tabel staat (een brug, een erf, een silo) legt
// de bouw van het erf zelf neer.
const propVrijHier = (x, y, type) => propVrij(x, y, ROAD_CLEAR[type]);
// (de hash-weg alleen: voor de uiteinden van een draad en de plek van een kudde, waar de
//  prop zelf niet staat; de props gaan door propVrijHier)
const clearOfRoad = (x, y, m) => roadGap(x, y, m + 0.5) >= m;

function push(tile, type, x, y, rotY, sx, sy, sz, color = 0xffffff, jitter = 0.08, yOff = 0, code = 0) {
  const clear = ROAD_CLEAR[type];
  if (clear !== undefined) {
    if (!propVrijHier(x, y, type)) return false;
  }
  // a trunk is solid like the city's trees (0.22 m radius there, scaled with the crown)
  if ((type === 'tree' || type === 'poplar' || type === 'willow') && tile.tx !== undefined) {
    (tile.trunks || (tile.trunks = [])).push(x, y, x, y, 99, 0.22 * Math.max(0.8, Math.min(sx, sz)));
  }
  // #939: een hooibaal is een echt obstakel, geen decor. Hij staat in de losse
  // velden als een rond vast prop; auto's en voetgangers lopen ertegenaan.
  if (type === 'bale' && tile.tx !== undefined) {
    (tile.solids || (tile.solids = [])).push(...baleSolid(x, y, sx, sz));
  }
  const list = tile.items[type] || (tile.items[type] = { m: [], c: [] });
  _e.set(0, rotY, 0);
  _q.setFromEuler(_e);
  _m4.compose(_p.set(x, GROUND_Y + yOff, y), _q, _s.set(sx, sy, sz));
  for (let i = 0; i < 16; i++) list.m.push(_m4.elements[i]);
  _c.set(color);
  const j = 1 + (chash(Math.round(x * 10), Math.round(y * 10)) - 0.5) * jitter * 2;
  list.c.push(Math.min(1.99, _c.r * j) + code * 2, _c.g * j, _c.b * j);
  return true;
}

function okSpot(x, y, clearDitch = 0) {
  if (!openLand(x, y) || farmAt(x, y, 1) || inVillage(x, y, 3) || edgeBlocked(x, y, 2)) return false;
  const p = parcelAt(x, y);
  if (p.road) return false;
  return p.dDitch >= clearDitch && clearOfRoad(x, y, 1.5);
}

function inTile(tile, x, y) {
  const x0 = tile.tx * TILE, y0 = tile.ty * TILE;
  return x >= x0 && x < x0 + TILE && y >= y0 && y < y0 + TILE;
}

// A generator: the tile is laid out a section at a time, so streaming can
// spread a dense one (a village, a farm cluster) over several frames.
function* genTileSteps(tx, ty) {
  const tile = { tx, ty, items: {}, animals: [], flocks: [], signs: [], farms: 0, cx: (tx + 0.5) * TILE, cy: (ty + 0.5) * TILE };
  const x0 = tx * TILE, y0 = ty * TILE;
  const bx = Math.floor(x0 / BLOCK), by = Math.floor(y0 / BLOCK);
  const rot = chash(bx * 7 + 3, by * 13 + 1) < 0.5;
  const lx0 = x0 - bx * BLOCK, ly0 = y0 - by * BLOCK;
  const aMin = rot ? ly0 : lx0, bMin = rot ? lx0 : ly0;
  const aMax = aMin + TILE, bMax = bMin + TILE;
  const R = mulberry(chash(tx * 3 + 1, ty * 5 + 2));
  const W = (a, b) => blockToWorld(bx, by, rot, a, b);
  const lineAng = rot ? 0 : Math.PI / 2; // three rotY that lays local +X along the strip direction b
  const plan = blockPlan(bx, by);
  // #1092: no procedural field edges at all. A hedge, fence, ditch or tree row stands only where the map has
  // one (the tiles' mapped barrier=hedge|fence, natural=tree_row and waterway=ditch, drawn by tileworld.js and
  // streetfurniture3d.js with the one rule table of edgeclasses.js), so no parcel strip of the hash grid gets a
  // row of trees, a hedge, barbed wire, a bank or a gate any more (docs/PERCEELRANDEN-21-11.md).
  yield;

  yield;
  // parcels whose centre lies in this tile
  let parcels = 0;
  for (let col = Math.floor(aMin / PW); col * PW < aMax; col++) {
    const a0 = col * PW, a1 = a0 + PW;
    const ac = (a0 + a1) / 2;
    if (ac < aMin || ac >= aMax) continue;
    const off = chash(col + bx * 131 + by * 977, rot ? 18 : 17) * PL;
    for (let row = Math.floor((bMin - PL + off) / PL); row * PL - off < bMax + PL; row++) {
      const b0 = Math.max(0, row * PL - off), b1 = Math.min(BLOCK, (row + 1) * PL - off);
      if (b1 - b0 < 20) continue;
      const bc = (b0 + b1) / 2;
      if (bc < bMin || bc >= bMax) continue;
      genParcel(tile, bx, by, rot, col, row, a0, a1, b0, b1, W, lineAng);
      if (++parcels % 3 === 0) yield;
    }
  }

  // farmsteads whose house stands in this tile
  for (const f of plan.farms) {
    if (!inTile(tile, f.x, f.y)) continue;
    genFarm(tile, farmDetail(f));
    tile.farms++;
    yield;
  }
  if (plan.gas && inTile(tile, plan.gas.x, plan.gas.y)) push(tile, 'gas', plan.gas.x, plan.gas.y, 0, 1, 1, 1, 0xffffff, 0);
  for (const v of [plan.village, villageOf(bx + 1, by)]) {
    if (!v || v.x + v.r < x0 || v.x - v.r > x0 + TILE || v.y + v.r < y0 || v.y - v.r > y0 + TILE) continue;
    genVillage(tile, v);
  }
  yield;
  for (const sg of blockSigns(bx, by)) if (inTile(tile, sg.x, sg.y)) tile.signs.push(sg);

  for (const k in tile.items) {
    const it = tile.items[k];
    it.m = new Float32Array(it.m);
    it.c = new Float32Array(it.c);
  }
  return tile;
}

const FARM_POOL = { khr: 'fkhr', olda: 'folda', small: 'fsmall', dairy: 'fdairy' };
const PAIRED = { tractor: ['tractorBody', 'tractorBase'], trailer: ['trailerBody', 'trailerBase'] };

function genFarm(tile, f) {
  push(tile, FARM_POOL[f.type] + f.look, f.x, f.y, -f.angle, 1, 1, 1, 0xffffff, 0.04);
  const fc = Math.cos(f.angle), fs = Math.sin(f.angle);
  push(tile, 'glowPool', f.x + fc * 22 - fs * 14, f.y + fs * 22 + fc * 14, -f.angle, 1.3, 1, 1.3, 0xffffff, 0);
  for (const it of f.items) {
    const rotY = -f.angle + it.rot;
    // the tractors are real vehicles (parkedcars.js farmVehicleSpots)
    if (it.kind === 'tractor') continue;
    const pair = PAIRED[it.kind];
    if (pair) {
      push(tile, pair[0], it.x, it.y, rotY, it.sx, it.sy, it.sz, it.color, 0.06);
      push(tile, pair[1], it.x, it.y, rotY, it.sx, it.sy, it.sz, 0xffffff, 0);
    } else if (it.kind === 'slab') {
      // plain yard paving follows the farm axes (always a quarter turn)
      push(tile, 'slab', it.x, it.y, -f.angle, it.sx, 1, it.sz, it.color, 0.05);
    } else {
      push(tile, it.kind, it.x, it.y, rotY, it.sx, it.sy, it.sz, it.color, it.kind === 'tree' || it.kind === 'poplar' ? 0.1 : 0.04, it.h);
    }
  }
  if (f.lane) {
    // two dirt ruts with grass between them, from the road to the yard
    const [lx0, ly0, lx1, ly1] = f.lane;
    const alongX = lx1 - lx0 > ly1 - ly0;
    const mx = (lx0 + lx1) / 2, my = (ly0 + ly1) / 2, len = alongX ? lx1 - lx0 : ly1 - ly0;
    for (const o of [-0.85, 0.85]) {
      push(tile, 'slab', alongX ? mx : mx + o, alongX ? my + o : my, 0, alongX ? len : 0.75, 1, alongX ? 0.75 : len, 0x8a7a62, 0.05);
    }
  }
}

function genVillage(tile, v) {
  const V = villagePlan(v);
  const x0 = tile.tx * TILE, y0 = tile.ty * TILE;
  const here = (x, y) => x >= x0 && x < x0 + TILE && y >= y0 && y < y0 + TILE;
  if (here(v.x, v.y)) {
    push(tile, 'mound', v.x, v.y, 0, 1, 1, 1, 0xffffff, 0);
  }
  for (const h of V.houses) if (here(h.x, h.y)) push(tile, 'house' + h.kind + (h.look % 2), h.x, h.y, -h.angle, 1, 1, 1, 0xffffff, 0.06);
  for (const t of V.trees) {
    if (!here(t.x, t.y)) continue;
    const onTerp = Math.hypot(t.x - v.x, t.y - v.y) < 29;
    push(tile, t.poplar ? 'poplar' : 'tree', t.x, t.y, chash(Math.round(t.x), Math.round(t.y)) * 6.28, t.s, t.s, t.s, 0xffffff, 0.1, onTerp ? M3.TERP_H * 0.25 : 0);
  }
  for (const g of V.graves) if (here(g.x, g.y)) push(tile, 'grave', g.x, g.y, g.rot, g.s, g.s, g.s, 0xffffff, 0.12, M3.TERP_H - 0.1);
}

const parcelRng = (seed) => mulberry(chash(Math.floor(seed * 1e7), 91));
const HERD_STEP = 8;
function genParcel(tile, bx, by, rot, col, row, a0, a1, b0, b1, W, lineAng) {
  const seed = chash(col * 7 + bx * 1009, row * 13 + by * 2003 + 1);
  const [cx0, cy0] = W((a0 + a1) / 2, (b0 + b1) / 2);
  // the tiles' land use (OSM landuse) over the hash: arable is not grazed, a meadow is
  const real = landUseAt(cx0, cy0);
  // #1092: alleen echte kaartdata. Buiten de tegeldekking staat neutraal gras (geen erven, dorpen, gashuisjes, borden, hooibalen, vogels of
  // kuddes op een verzonnen kavel). Vee graast alleen waar de tegels een echte weide (OSM landuse=meadow) hebben; de hash geeft de kudde
  // wel een vaste plek en grootte (dezelfde in Samen spelen), maar niet de grond.
  const fic = countryFiction();
  if (!fic && real !== 'weide') return;
  const use = real === 'akker' ? 'crop' : real === 'weide' ? 'pasture' : parcelUse(seed);
  const R = parcelRng(seed);
  const [cx, cy] = W((a0 + a1) / 2, (b0 + b1) / 2);
  if (!openLand(cx, cy) || inVillage(cx, cy, -10)) return;
  const inReal = provinceBlock(bx, by);
  if (inReal && urbanWeight(cx, cy) > 0.3) return;
  const inset = 3;
  const c0 = W(a0 + inset, b0 + inset), c1 = W(a1 - inset, b1 - inset);
  const rect = [Math.min(c0[0], c1[0]), Math.min(c0[1], c1[1]), Math.max(c0[0], c1[0]), Math.max(c0[1], c1[1])];
  let herdsOk = openLand(rect[0], rect[1]) && openLand(rect[2], rect[1]) && openLand(rect[0], rect[3]) && openLand(rect[2], rect[3]);
  // real roads, water, the track or houses through the strip: no herd grazing on them (also in a block the tiles cover
  // only in part: realBlockedAt answers for the tiles that are in, and false for the rest)
  if (herdsOk) {
    // (every HERD_STEP m: the herd grazes over the whole strip; a 5 x 5 grid let a pond, a ditch or the track through, #210)
    const nx = Math.max(2, Math.ceil((rect[2] - rect[0]) / HERD_STEP)), ny = Math.max(2, Math.ceil((rect[3] - rect[1]) / HERD_STEP));
    for (let i = 0; i <= nx && herdsOk; i++) for (let j = 0; j <= ny; j++) { const hx = rect[0] + ((rect[2] - rect[0]) * i) / nx, hy = rect[1] + ((rect[3] - rect[1]) * j) / ny; if (edgeBlocked(hx, hy, 3) || (fic ? landUseAt(hx, hy) === 'akker' : landUseAt(hx, hy) !== 'weide')) { herdsOk = false; break; } }
  }

  // round bales on mown / hay strips, sometimes in long rows
  if ((use === 'hay' || use === 'mown') && R() < 0.45) {
    const colors = [0xe8e8e2, 0x2a2a2a, 0x9fb58a, 0xc9b26a, 0xc9b26a];
    const color = colors[Math.floor(R() * colors.length)];
    const n = 4 + Math.floor(R() * 10);
    const ba = a0 + 8 + R() * (PW - 16), bb = b0 + 15 + R() * Math.max(1, b1 - b0 - 30);
    const rowWise = R() < 0.5;
    for (let i = 0; i < n; i++) {
      const [x, y] = rowWise ? W(ba + (R() - 0.5) * 1.5, bb + i * 1.7) : W(ba + (R() - 0.5) * 14, bb + (R() - 0.5) * 40);
      if (!okSpot(x, y, 2)) continue;
      push(tile, 'bale', x, y, rowWise ? lineAng + Math.PI / 2 + (R() - 0.5) * 0.2 : R() * 6.28, 1, 1, 1, color, 0.05);
    }
  }

  // lapwings / starlings resting on open arable and mown strips
  if (use !== 'pasture' && R() < 0.22 && herdsOk) {
    const [fx, fy] = W(a0 + PW / 2 + (R() - 0.5) * 16, b0 + 20 + R() * Math.max(1, b1 - b0 - 40));
    if (okSpot(fx, fy, 3)) tile.flocks.push({ x: fx, y: fy, n: 8 + Math.floor(R() * 16), kind: R() < 0.7 ? 'lapwing' : 'starling', seed: R() });
  }

  if (!herdsOk || (use !== 'pasture' && !(use === 'mown' && R() < 0.3))) return;
  if (farmAt(cx, cy, 20)) return;
  const k = R();
  let kind = null, variant = null, n = 0, spread = 10, young = 0;
  if (k < 0.3) { kind = 'cow'; n = 6 + Math.floor(R() * 10); spread = 14; young = 0.15; }
  else if (k < 0.42) { kind = 'cow'; variant = 'red'; n = 4 + Math.floor(R() * 8); spread = 12; young = 0.2; }
  else if (k < 0.64) { kind = 'sheep'; n = 10 + Math.floor(R() * 16); spread = 10; young = R() < 0.6 ? 0.35 : 0; }
  else if (k < 0.73) { kind = 'horse'; variant = Math.floor(R() * HORSE_PLAIN); n = 2 + Math.floor(R() * 4); spread = 15; young = 0.25; }
  if (kind) {
    const hc = W(a0 + PW / 2 + (R() - 0.5) * (PW - 16), b0 + 20 + R() * Math.max(1, b1 - b0 - 40));
    for (let i = 0; i < n; i++) {
      const x = Math.min(rect[2], Math.max(rect[0], hc[0] + (R() - 0.5) * spread * 2));
      const y = Math.min(rect[3], Math.max(rect[1], hc[1] + (R() - 0.5) * spread * 2));
      if (farmAt(x, y, 1) || !animalSpotClear(x, y)) continue; // a narrow ditch slips between the grid points above
      const a = newAnimal(kind, kind === 'horse' ? (variant + (R() < 0.3 ? 1 : 0)) % HORSE_PLAIN : variant, x, y, rect, R);
      a.hx = hc[0]; a.hy = hc[1]; a.spread = spread;
      if (R() < young) a.size = kind === 'sheep' ? 0.6 : kind === 'horse' ? 0.62 : 0.66;
      tile.animals.push(a);
    }
  }
  // a flock of geese grazing near the ditch, or a pair of ducks in it
  if (R() < 0.14) {
    const gb = R() < 0.5 ? b0 + 5 : b1 - 5;
    const hc = W(a0 + 6 + R() * (PW - 12), gb);
    const m = 6 + Math.floor(R() * 12);
    for (let i = 0; i < m; i++) {
      const x = Math.min(rect[2], Math.max(rect[0], hc[0] + (R() - 0.5) * 10));
      const y = Math.min(rect[3], Math.max(rect[1], hc[1] + (R() - 0.5) * 10));
      if (farmAt(x, y, 1)) continue;
      const g = newAnimal('goose', null, x, y, rect, R);
      g.hx = hc[0]; g.hy = hc[1]; g.spread = 6;
      tile.animals.push(g);
    }
  } else if (fic && R() < 0.08) {
    const db = b0 + 20 + R() * Math.max(1, b1 - b0 - 40);
    const [dx0, dy0] = W(a0, db - 30), [dx1, dy1] = W(a0, db + 30);
    const drect = [Math.min(dx0, dx1) - 0.25, Math.min(dy0, dy1) - 0.25, Math.max(dx0, dx1) + 0.25, Math.max(dy0, dy1) + 0.25];
    for (let i = 0; i < 2; i++) {
      const [x, y] = W(a0, db + i * 1.2);
      if (!openLand(x, y) || parcelAt(x, y).road || farmAt(x, y, 1)) continue;
      const d = newAnimal('duck', null, x, y, drect, R);
      d.hx = x; d.hy = y; d.spread = 25;
      tile.animals.push(d);
    }
  }
}

// ------------------------------------------------------------------ pools

const farmGeo = (fn, looks) => looks.map((L) => () => fn(L));
const PROP_TYPES = {
  tree: { geo: M3.roundTreeGeometry, cap: 9000, shadow: true },
  poplar: { geo: M3.poplarGeometry, cap: 6000, shadow: true },
  willow: { geo: M3.willowGeometry, cap: 4000, shadow: true },
  bale: { geo: M3.baleGeometry, cap: 6000, shadow: true },
  barrack: { geo: M3.barrackGeometry, cap: 300, shadow: true },
  reed: { geo: M3.reedGeometry, cap: 14000, shadow: false, near: true, double: true },
  slab: { geo: M3.slabGeometry, cap: 7000, shadow: false, paving: true },
  grid: { geo: M3.cattleGridGeometry, cap: 400, shadow: false },
  shed: { geo: M3.shedGeometry, cap: 900, shadow: true },
  mestsilo: { geo: M3.mestSiloGeometry, cap: 300, shadow: true },
  towersilo: { geo: M3.towerSiloGeometry, cap: 200, shadow: true },
  feedsilo: { geo: M3.feedSiloGeometry, cap: 300, shadow: true },
  clamp: { geo: M3.clampGeometry, cap: 200, shadow: true },
  tractorBody: { geo: M3.tractorBodyGeometry, cap: 500, shadow: true },
  tractorBase: { geo: M3.tractorBaseGeometry, cap: 500, shadow: true },
  trailerBody: { geo: M3.trailerBodyGeometry, cap: 400, shadow: true },
  trailerBase: { geo: M3.trailerBaseGeometry, cap: 400, shadow: false },
  plough: { geo: M3.ploughGeometry, cap: 300, shadow: false },
  mound: { geo: M3.moundGeometry, cap: 40, shadow: false },
  grave: { geo: M3.graveGeometry, cap: 3000, shadow: false },
  gas: { geo: M3.gasSiteGeometry, cap: 40, shadow: true },
  bridge: { geo: M3.bridgeGeometry, cap: 300, shadow: true },
  glass: { geo: M3.greenhouseGeometry, cap: 400, shadow: false },
  clubhouse: { geo: M3.clubhouseGeometry, cap: 40, shadow: true },
  mast: { geo: M3.lightMastGeometry, cap: 200, shadow: true },
  goal: { geo: M3.goalGeometry, cap: 120, shadow: false },
};
farmGeo(M3.farmKHRGeometry, M3.FARM_LOOKS).forEach((g, i) => { PROP_TYPES['fkhr' + i] = { geo: g, cap: 120, shadow: true }; });
farmGeo(M3.farmOldaGeometry, M3.OLDA_LOOKS).forEach((g, i) => { PROP_TYPES['folda' + i] = { geo: g, cap: 120, shadow: true }; });
farmGeo(M3.farmSmallGeometry, M3.SMALL_LOOKS).forEach((g, i) => { PROP_TYPES['fsmall' + i] = { geo: g, cap: 120, shadow: true }; });
farmGeo(M3.farmDairyGeometry, M3.FARM_LOOKS).forEach((g, i) => { PROP_TYPES['fdairy' + i] = { geo: g, cap: 120, shadow: true }; });
for (let k = 0; k < 4; k++) for (let l = 0; l < 2; l++) PROP_TYPES['house' + k + l] = { geo: () => M3.houseGeometry(k, M3.HOUSE_LOOKS[l]), cap: 400, shadow: true };
Object.assign(PROP_TYPES, {
  // yard lights at night (countryglow.js; hidden by day)
  glowPool: { geo: () => poolGeometry(5), cap: 2000, shadow: false, glow: true },
});

// Props are drawn per chunk of CHUNK x CHUNK tiles: one instanced mesh per
// prop type present, with the chunk's bounding sphere, so the renderer culls
// whole chunks against the view and the shadow camera, and a tile coming or
// going re-uploads only its own chunk.
const CHUNK = 2;
const MID_R = 300;
const CHUNK_MS = 1.0;

function typeGeo(k) {
  return S.geos[k] || (S.geos[k] = markShared(PROP_TYPES[k].geo()));
}

function chunkMesh(ch, k, n) {
  const T = PROP_TYPES[k];
  // headroom: every tile that streams into the chunk grows it, and a full
  // reallocation (new mesh and GPU buffers) per tile is a hitch at long view distance
  const cap = Math.ceil((n * 1.4) / 64) * 64;
  const mesh = new THREE.InstancedMesh(typeGeo(k), T.glow ? glowMaterial() : T.double ? S.reedMat : T.paving ? S.pavingMat : S.propMat, cap);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  mesh.count = 0;
  mesh.boundingSphere = ch.sphere;
  mesh.castShadow = !!T.shadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.userData.shared = true;
  mesh.userData.kind = 'country:' + k;
  if (T.paving) mesh.renderOrder = -1;
  return mesh;
}

function chunkFor(t) {
  const kx = Math.floor(t.tx / CHUNK), ky = Math.floor(t.ty / CHUNK), key = kx * 100003 + ky;
  let ch = S.chunks.get(key);
  if (!ch) {
    const half = (CHUNK * TILE) / 2, cx = kx * CHUNK * TILE + half, cy = ky * CHUNK * TILE + half;
    ch = { key, cx, cy, tiles: new Set(), meshes: new Map(), dirty: true, sphere: new THREE.Sphere(new THREE.Vector3(cx, 8, cy), half * 1.42 + 30) };
    S.chunks.set(key, ch);
  }
  return ch;
}

const inTier = (k, t) => { const lod = PROP_TYPES[k].lod; return !lod || (lod === 'mid') === t.mid; };

function rebuildChunk(ch) {
  ch.dirty = false;
  const want = new Map();
  for (const t of ch.tiles) {
    for (const k in t.items) {
      if (k === 'reed' || !inTier(k, t)) continue;
      want.set(k, (want.get(k) || 0) + t.items[k].c.length / 3);
    }
  }
  for (const [k, mesh] of ch.meshes) {
    if (want.get(k)) continue;
    S.group.remove(mesh);
    mesh.dispose();
    ch.meshes.delete(k);
  }
  for (const [k, n] of want) {
    let mesh = ch.meshes.get(k);
    if (mesh && mesh.instanceMatrix.count < n) { S.group.remove(mesh); mesh.dispose(); mesh = null; }
    if (!mesh) { mesh = chunkMesh(ch, k, n); ch.meshes.set(k, mesh); S.group.add(mesh); }
    let off = 0;
    for (const t of ch.tiles) {
      const it = t.items[k];
      if (!it || !inTier(k, t)) continue;
      mesh.instanceMatrix.array.set(it.m, off * 16);
      mesh.instanceColor.array.set(it.c, off * 3);
      off += it.c.length / 3;
    }
    mesh.count = off;
    markInstancesDirty(mesh.instanceMatrix, off);
    markInstancesDirty(mesh.instanceColor, off);
  }
}

function dropChunk(ch) {
  for (const mesh of ch.meshes.values()) { S.group.remove(mesh); mesh.dispose(); }
  ch.meshes.clear();
  S.chunks.delete(ch.key);
}

// Tier per tile (with some slack), then the dirty chunks nearest first.
function syncChunks(px, py, budgetEnd) {
  for (const t of S.tiles.values()) {
    const d = Math.hypot(t.cx - px, t.cy - py);
    const mid = d > MID_R + (t.mid ? -30 : 30);
    if (mid !== t.mid) { t.mid = mid; chunkFor(t).dirty = true; }
  }
  const list = [];
  for (const ch of S.chunks.values()) if (ch.dirty) list.push([Math.hypot(ch.cx - px, ch.cy - py), ch]);
  list.sort((a, b) => a[0] - b[0]);
  let n = 0;
  for (const [, ch] of list) {
    if (n > 0 && performance.now() > budgetEnd) break;
    if (ch.tiles.size) rebuildChunk(ch); else dropChunk(ch);
    n++;
  }
}

function init(scene) {
  const group = new THREE.Group();
  group.name = 'countryside';
  group.matrixAutoUpdate = false;
  scene.add(group);
  const propMat = markShared(vcMaterial({ roughness: 0.9 }));
  const reedMat = markShared(vcMaterial({ roughness: 0.9, side: THREE.DoubleSide }));
  const pavingMat = markShared(vcMaterial({ roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  for (const m of [propMat, reedMat, pavingMat]) applyInteriorCut(m, { street: true }); // F3s: geen verharding, riet of hek door de vloer van een binnenset
  // geometries are made on first use (or one per frame ahead of need)
  S = {
    group, geos: {}, chunks: new Map(), gen: null, groundKey: '', blobs: null, propMat, reedMat, pavingMat,
    tiles: new Map(), queue: [], wantKey: '', genMax: 0,
    animals: [], animalDirty: true,
    skinned: new Map(), meshPool: new Map(), herdPools: new Map(),
    farmCount: 0, signs: new Map(), flocks: [], poolWarm: Object.keys(PROP_TYPES),
    prev: null, surf: null, splashAt: 0,
    audible: [], scene,
  };
  const groundMat = createTerrainMaterial();
  const ground = new THREE.Mesh(new THREE.BufferGeometry(), groundMat);
  ground.position.y = GROUND_Y;
  ground.receiveShadow = true;
  ground.userData.isTerrain = true;
  group.add(ground);
  S.ground = ground;

  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat, 3000);
  blobs.count = 0;
  blobs.frustumCulled = false;
  blobs.matrixAutoUpdate = false;
  group.add(blobs);
  S.blobs = blobs;
  // hidden samples of the prop materials for the shader warm-up (scene3d)
  const warm = new THREE.Group();
  warm.visible = false;
  for (const [k, shadow] of [['tree', true], ['reed', false], ['slab', false]]) {
    const m = chunkMesh({ sphere: new THREE.Sphere() }, k, 1);
    m.count = 1;
    m.castShadow = shadow;
    warm.add(m);
  }
  group.add(warm);
  window.__countryside = S;
}

// ------------------------------------------------------------------ ground ring

function updateGround(px, py) {
  const cx = Math.round(px / GROUND_SNAP) * GROUND_SNAP, cy = Math.round(py / GROUND_SNAP) * GROUND_SNAP;
  const key = cx + ',' + cy;
  if (key === S.groundKey) return;
  S.groundKey = key;
  const r = countryRect();
  // terrain3d's mesh spans the map bounds plus 15% of the larger extent
  const pad = Math.max(r.hx, r.hy) * 2 * 0.15 - 1;
  const I = [r.cx - r.hx - pad, r.cy - r.hy - pad, r.cx + r.hx + pad, r.cy + r.hy + pad];
  const O = [cx - GROUND_HALF, cy - GROUND_HALF, cx + GROUND_HALF, cy + GROUND_HALF];
  const rects = [];
  const ix0 = Math.max(O[0], I[0]), iy0 = Math.max(O[1], I[1]), ix1 = Math.min(O[2], I[2]), iy1 = Math.min(O[3], I[3]);
  if (ix0 >= ix1 || iy0 >= iy1) rects.push(O);
  else {
    if (O[1] < iy0) rects.push([O[0], O[1], O[2], iy0]);
    if (iy1 < O[3]) rects.push([O[0], iy1, O[2], O[3]]);
    if (O[0] < ix0) rects.push([O[0], iy0, ix0, iy1]);
    if (ix1 < O[2]) rects.push([ix1, iy0, O[2], iy1]);
  }
  const pos = [], idx = [];
  for (const [x0, y0, x1, y1] of rects) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / 400)), ny = Math.max(1, Math.ceil((y1 - y0) / 400));
    const base = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pos.push(x0 + ((x1 - x0) * i) / nx, 0, y0 + ((y1 - y0) * j) / ny);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  S.ground.geometry.dispose();
  S.ground.geometry = geo;
}

// ------------------------------------------------------------------ streaming


function syncTiles(px, py, viewDist, budgetEnd) {
  const R = propRadius(viewDist);
  const t0x = Math.floor((px - R) / TILE), t1x = Math.floor((px + R) / TILE);
  const t0y = Math.floor((py - R) / TILE), t1y = Math.floor((py + R) / TILE);
  const key = t0x + ',' + t0y + ',' + Math.round(R);
  if (key !== S.wantKey) {
    S.wantKey = key;
    const want = [];
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
        const d = Math.hypot(cx - px, cy - py);
        if (d > R + TILE * 0.71) continue;
        if (edgeDistance(cx, cy) < -(180 + 110 + TILE * 0.71)) continue;
        const k = tx + ',' + ty;
        if (!S.tiles.has(k)) want.push({ tx, ty, k, d });
      }
    }
    want.sort((a, b) => a.d - b.d);
    S.queue = want;
    for (const [k, t] of S.tiles) {
      if (Math.hypot(t.cx - px, t.cy - py) > R + TILE * 1.3) {
        unloadTile(t);
        S.tiles.delete(k);
      }
    }
    // a half-built tile the player has left behind is dropped
    if (S.gen && !want.some((w) => w.k === S.gen.w.k)) S.gen = null;
  }
  let steps = 0;
  while (steps === 0 || performance.now() < budgetEnd) {
    if (!S.gen) {
      let w = null;
      while (S.queue.length && !w) { const c = S.queue.shift(); if (!S.tiles.has(c.k)) w = c; }
      if (!w) break;
      S.gen = { w, steps: genTileSteps(w.tx, w.ty) };
    }
    const a = performance.now();
    const r = S.gen.steps.next();
    S.genMax = Math.max(S.genMax * 0.999, performance.now() - a);
    steps++;
    if (r.done) {
      const t = r.value;
      S.tiles.set(S.gen.w.k, t);
      loadTile(t);
      S.gen = null;
    }
  }
}

function loadTile(t) {
  setTileTrunks(t.tx, t.ty, t.trunks);
  setTileSolids(t.tx, t.ty, t.solids);
  t.mid = Math.hypot(t.cx - S.px, t.cy - S.py) > MID_R;
  const ch = chunkFor(t);
  ch.tiles.add(t);
  ch.dirty = true;
  for (const a of t.animals) S.animals.push(a);
  if (t.animals.length) S.animalDirty = true;
  for (const f of t.flocks) S.flocks.push(f);
  S.farmCount += t.farms;
  if (t.signs.length) {
    t.signMeshes = t.signs.map((sg) => {
      const m = buildSign(sg);
      S.group.add(m);
      return m;
    });
  }
}

function unloadTile(t) {
  clearTileTrunks(t.tx, t.ty);
  clearTileSolids(t.tx, t.ty);
  const ch = chunkFor(t);
  ch.tiles.delete(t);
  ch.dirty = true;
  if (t.animals.length) {
    const gone = new Set(t.animals);
    S.animals = S.animals.filter((a) => !gone.has(a));
    for (const a of t.animals) releaseSkin(a);
    S.animalDirty = true;
  }
  if (t.flocks.length) {
    const gone = new Set(t.flocks);
    S.flocks = S.flocks.filter((f) => !gone.has(f));
  }
  S.farmCount -= t.farms;
  if (t.signMeshes) {
    for (const m of t.signMeshes) { S.group.remove(m); disposeSign(m); }
    t.signMeshes = null;
  }
}

// the scene (for audits and tests).
// the scene (scripts/country_props_audit.mjs).
export function countryTileItems(tx, ty) {
  const g = genTileSteps(tx, ty);
  let r = g.next();
  while (!r.done) r = g.next();
  const tile = r.value;
  return tile;
}

// ------------------------------------------------------------------ animals

function acquireSkin(a) {
  const key = animalKey(a);
  const pool = S.meshPool.get(key);
  let mesh = pool && pool.length ? pool.pop() : buildAnimalMesh(a);
  mesh.userData.poolKey = key;
  if (mesh.userData.baseScale === undefined) mesh.userData.baseScale = mesh.scale.x;
  mesh.scale.setScalar(mesh.userData.baseScale * (a.size || 1));
  mesh.visible = true;
  S.group.add(mesh);
  S.skinned.set(a, mesh);
  return mesh;
}

function releaseSkin(a) {
  const mesh = S.skinned.get(a);
  if (!mesh) return;
  S.skinned.delete(a);
  S.animalDirty = true;
  S.group.remove(mesh);
  const key = mesh.userData.poolKey;
  if (!S.meshPool.has(key)) S.meshPool.set(key, []);
  const pool = S.meshPool.get(key);
  if (pool.length < 12) pool.push(mesh);
}

function makePool(geo, mat, cap, shadow) {
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.userData.shared = true;
  return mesh;
}

export { templateGeometry as herdTemplateGeometry };   // voor de beeldpagina en de kwaliteitstest
function herdPool(key) {
  let p = S.herdPools.get(key);
  if (!p) {
    const tpl = templateGeometry(key);
    p = makePool(tpl.geo, tpl.mat, 2500, false);
    p.userData.scale = tpl.scale;
    p.castShadow = false;
    S.group.add(p);
    S.herdPools.set(key, p);
  }
  return p;
}

function threatOf(world) {
  const p = hoofdspeler(world);
  const v = p.inVehicle;
  if (world.pigeonMode) return { x: p.x, y: p.y, r: 3, horn: false };
  if (v) {
    const sp = Math.abs(v.speed || 0);
    return { x: v.x, y: v.y, r: v.horn ? 45 : sp > 1.5 ? 14 + sp * 0.8 : 5, horn: !!v.horn, v, sp };
  }
  const sp = Math.hypot(p.vx || 0, p.vy || 0);
  return { x: p.x, y: p.y, r: sp > 4 ? 1.35 : sp > 0.5 ? 1 : 0.6, rel: true };
}

function clampRect(a) {
  const r = a.rect;
  a.x = Math.min(r[2], Math.max(r[0], a.x));
  a.y = Math.min(r[3], Math.max(r[1], a.y));
}

// A grazing spot has to lie on the pasture: off the roads (the hash polder roads
// too, which edgeBlocked does not know), the track, water and the buildings. A
// pasture's rect runs to the edge of the strip and knows nothing of the road, so
// a herd that grazed to it walked onto the carriageway (#502).
export function animalSpotClear(x, y) {
  return !edgeBlocked(x, y, 1) && roadGap(x, y, 2) >= 1;
}

// A duck lives in the ditch itself, so for it only the road is off limits.
const duckSpotClear = (x, y) => roadGap(x, y, 2) >= 1;
const spotClearFor = (kind) => (kind === 'duck' ? duckSpotClear : animalSpotClear);

// The next wander target: within the grazing radius and the pasture, but never on
// the road, the track or in the ditch. Null keeps the current target when four
// tries all land badly. `clear` is there for the test.
const GATE_INWARD = [0, 0, 0, 0.2, 0.35, 0.5];   // eerst bij het hek zelf, dan steeds verder naar binnen
export function animalTarget(a, rnd = Math.random, clear = null, pull = 0) {
  const ok = clear || spotClearFor(a.kind);
  // melktijd (G44): koeien met een hek lopen er een voor een heen en wachten daar (parcelambience.js milkingPull, herdGate)
  // G46 (in beeld gezien): de hoek van de graasrechthoek ligt bij een schuin kavel vaak al in de sloot of op de strook ernaast; dan vielen alle
  // pogingen af en graasde de koe gewoon verder (in een minuut melktijd kwam de kudde 3 m dichterbij). Nu schuift de plek dan over de lijn
  // van het hek naar het midden van de kudde naar binnen: de koe loopt nog steeds die kant op, nooit de sloot in.
  if (a.gate && pull > 0 && rnd() < pull) {
    const cx = Number.isFinite(a.hx) ? a.hx : (a.rect[0] + a.rect[2]) / 2, cy = Number.isFinite(a.hy) ? a.hy : (a.rect[1] + a.rect[3]) / 2;
    for (const t of GATE_INWARD) {
      const bx = a.gate[0] + (cx - a.gate[0]) * t, by = a.gate[1] + (cy - a.gate[1]) * t;
      const tx = Math.min(a.rect[2], Math.max(a.rect[0], bx + (rnd() - 0.5) * 5));
      const ty = Math.min(a.rect[3], Math.max(a.rect[1], by + (rnd() - 0.5) * 5));
      if (ok(tx, ty)) return [tx, ty];
    }
  }
  for (let k = 0; k < 4; k++) {
    const ang = rnd() * Math.PI * 2, rad = rnd() * (a.spread || 10);
    const tx = Math.min(a.rect[2], Math.max(a.rect[0], a.hx + Math.cos(ang) * rad));
    const ty = Math.min(a.rect[3], Math.max(a.rect[1], a.hy + Math.sin(ang) * rad));
    if (ok(tx, ty)) return [tx, ty];
  }
  return null;
}

// Where a scared animal runs to: away from the car first, then a quarter turn
// either way, then straight back, and never onto the road (#502). `clear` is
// there for the test.
export function fleeDirection(a, dx, dy, clear = null) {
  const ok = clear || spotClearFor(a.kind);
  const base = Math.atan2(dy, dx);
  for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const ang = base + turn;
    if (ok(a.x + Math.cos(ang) * 10, a.y + Math.sin(ang) * 10)) return [Math.cos(ang), Math.sin(ang)];
  }
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}

export function simAnimal(a, dt, th, time, world) {
  if (a.dead) return;
  const K = KINDS[a.kind];
  const clear = spotClearFor(a.kind);
  const dx = a.x - th.x, dy = a.y - th.y;
  const d = Math.hypot(dx, dy);
  // at speed the car doesn't shove it aside any more: it goes under
  // het vee van de landelijkheid (a.ambient, parcelambience3d.js) gaat nooit kapot: een auto die te hard komt jaagt het weg (hieronder)
  if (!a.ambient && th.v && d < th.v.halfLen + K.radius + 1 && distToVehicleBody(th.v, a.x, a.y) < K.radius * 0.7 && runOverAnimal(world, a, th.v)) {
    S.animalDirty = true;
    return;
  }
  if (a.kind !== 'duck') zetBlik(a, th.v ? null : th, 12);   // de kop volgt wie er aankomt
  const scareR = th.rel ? K.scare * th.r : th.r * (a.kind === 'cow' ? 0.8 : 1);
  if (d < scareR && a.flee <= 0.5) {
    a.flee = 2.5 + Math.random() * 2;
    const [fx, fy] = fleeDirection(a, dx, dy, clear);
    a.fx = fx; a.fy = fy;
  }
  // cars shove animals aside instead of driving through them
  if (th.v && d < K.radius + 1.6) {
    const push = (K.radius + 1.6 - d);
    const sx = a.x + (dx / (d || 1)) * push, sy = a.y + (dy / (d || 1)) * push;
    if (clear(sx, sy)) { a.x = sx; a.y = sy; }
  }
  const prevA = a.angle;
  if (a.flee > 0) {
    a.flee -= dt;
    const tx = a.x + a.fx * 10, ty = a.y + a.fy * 10;
    const want = Math.atan2(ty - a.y, tx - a.x);
    a.angle = lerpAngle(a.angle, want, Math.min(1, dt * 5));
    a.speed += (K.run * (a.flee > 1 ? 1 : a.flee) - a.speed) * Math.min(1, dt * 3);
  } else {
    // een jong (veulen, kalf, lam) blijft bij zijn moeder; raakt het achter, dan trippelt het sneller
    let boost = 1;
    if (a.follow) {
      const m = a.follow;
      if (m.gone || m.dead) a.follow = null;
      else {
        const md = Math.hypot(m.x - a.x, m.y - a.y);
        if (md > 4) {
          const ang = a.bobSeed * Math.PI * 2;
          if (clear(m.x + Math.cos(ang) * 1.8, m.y + Math.sin(ang) * 1.8)) { a.tx = m.x + Math.cos(ang) * 1.8; a.ty = m.y + Math.sin(ang) * 1.8; }
          if (md > 9) boost = 2.2; else boost = 1.4;
        }
      }
    }
    const td = Math.hypot(a.tx - a.x, a.ty - a.y);
    if (td < 0.8) {
      a.speed = Math.max(0, a.speed - dt * 1.5);
      a.timer -= dt;
      if (a.timer <= 0) {
        // bij een waterbak gaat een deel van de kudde af en toe drinken (staan met de kop omlaag)
        const tr = a.trough;
        if (tr && Math.random() < 0.3) {
          const tx = tr[0] + (Math.random() - 0.5) * 2.4, ty = tr[1] + (Math.random() - 0.5) * 2.4;
          if (tx >= a.rect[0] && tx <= a.rect[2] && ty >= a.rect[1] && ty <= a.rect[3] && clear(tx, ty)) { a.tx = tx; a.ty = ty; a.timer = 8 + Math.random() * 8; }
        } else {
          const t = animalTarget(a, Math.random, clear, a.gate ? milkingPull(world && world.dayNight ? world.dayNight.hour : 12) : 0);
          if (t) { a.tx = t[0]; a.ty = t[1]; }
          a.timer = 4 + Math.random() * 10;
        }
      }
    } else {
      a.angle = lerpAngle(a.angle, Math.atan2(a.ty - a.y, a.tx - a.x), Math.min(1, dt * 2.5));
      a.speed += (K.walk * boost - a.speed) * Math.min(1, dt * 2);
    }
  }
  const nx = a.x + Math.cos(a.angle) * a.speed * dt, ny = a.y + Math.sin(a.angle) * a.speed * dt;
  const r = a.rect;
  if (nx < r[0] || nx > r[2] || ny < r[1] || ny > r[3]) {
    // ditch ahead: slide along it, and turn away if fleeing into it
    if (a.flee > 0) {
      if (nx < r[0] || nx > r[2]) a.fx = -a.fx * 0.5;
      if (ny < r[1] || ny > r[3]) a.fy = -a.fy * 0.5;
      const l = Math.hypot(a.fx, a.fy) || 1;
      a.fx /= l; a.fy /= l;
    } else a.timer = 0;
  }
  // and the road, the track and the ditch: the pasture's rect does not know them,
  // so a step (walking, fleeing, shoved) may not put the animal on the asphalt (#502)
  if (a.speed > 0.01 && !clear(nx, ny)) {
    if (a.flee > 0) {
      const [fx, fy] = fleeDirection(a, -Math.cos(a.angle), -Math.sin(a.angle), clear);
      a.fx = fx; a.fy = fy;
    }
    // arrived, as far as the animal is concerned: the grazing timer picks a new target
    a.tx = a.x; a.ty = a.y;
    a.timer = 0;
    a.speed = 0;
  } else {
    a.x = nx; a.y = ny;
    clampRect(a);
  }
  a.stride += a.speed * dt;
  a.turn = (a.angle - prevA) / Math.max(dt, 1e-3);
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

// Een knal: het dier rent een paar seconden weg in een willekeurige richting (nooit de weg op: fleeDirection kijkt naar de grond).
export function scareByThunder(a) {
  if (a.flee > 0.5) return;
  a.flee = 2.5 + Math.random() * 2;
  const ang = Math.random() * Math.PI * 2;
  const [fx, fy] = fleeDirection(a, Math.cos(ang), Math.sin(ang), spotClearFor(a.kind));
  a.fx = fx; a.fy = fy;
}

// Een kip: pikken en op en neer lopen (geen poten in het skelet, dus een eigen eenvoudige beweging).
function animateFowl(mesh, a, time) {
  const b = mesh.userData.bones, seed = a.bobSeed || 0, walking = (a.speed || 0) > 0.05;
  const peck = !walking && Math.sin(time * 1.3 + seed * 20) > 0.2 ? Math.abs(Math.sin(time * 9 + seed * 7)) : 0;
  if (b.head) b.head.rotation.set(0, 0, -0.9 * peck + (walking ? Math.sin((a.stride || 0) * 14) * 0.18 : 0));
  if (b.body) b.body.position.y = b.body.userData.rest.y + (walking ? Math.abs(Math.sin((a.stride || 0) * 14)) * 0.012 : 0);
  if (b.tail) b.tail.rotation.set(0, 0, Math.sin(time * 2 + seed * 5) * 0.08 + peck * 0.3);
}

function updateAnimals(dt, world, time, simulate) {
  const p = hoofdspeler(world);
  const th = threatOf(world);
  const cands = [];
  // onweer: bij een nieuwe inslag (dezelfde teller als de donder in ambience.js) schrikt het vee binnen simulatiebereik en rent een eind weg
  const strikes = (S.scene && S.scene.userData && S.scene.userData.lightningStrikes) || 0;
  const thunder = strikes !== S.strikes && simulate && S.strikes !== undefined;
  S.strikes = strikes;
  for (const a of S.animals) {
    if (a.gone) continue;
    if (a.dead && time - a.deadAt > 60) { a.gone = true; S.animalDirty = true; continue; }
    const d2 = (a.x - p.x) ** 2 + (a.y - p.y) ** 2;
    if (d2 > SIM_R * SIM_R) continue;
    if (thunder && !a.dead && a.kind !== 'duck' && a.kind !== 'goose') scareByThunder(a);
    if (simulate) simAnimal(a, dt, th, time, world);
    a._d2 = d2;
    cands.push(a);
  }
  cands.sort((u, v) => u._d2 - v._d2);
  const want = new Set();
  for (let i = 0; i < cands.length && want.size < SKIN_MAX; i++) {
    if (cands[i]._d2 < SKIN_R * SKIN_R) want.add(cands[i]);
  }
  for (const a of [...S.skinned.keys()]) if (!want.has(a)) releaseSkin(a);
  let shadows = 0, fresh = 0;
  for (const a of want) {
    let mesh = S.skinned.get(a);
    if (!mesh) {
      if (fresh++ >= 4) continue;
      mesh = acquireSkin(a);
      S.animalDirty = true;
    }
    mesh.position.set(a.x, 0, a.y);
    mesh.rotation.y = -a.angle;
    mesh.rotation.x = 0;
    mesh.userData.ver = a._d2 > 45 * 45;   // ver weg alleen stap en grazen (animateGrazer)
    mesh.userData.lodD2 = a._d2;   // mesh LOD (meshlod.js)
    if (a.dead) poseDeadAnimal(mesh, a);
    else if (a.kind === 'duck') {
      animateWildlifeMesh3D(mesh, a, time);
      mesh.position.y = -0.06 + Math.sin(time * 1.7 + a.bobSeed * 6) * 0.008;
    } else if (a.kind === 'chicken') animateFowl(mesh, a, time);
    else animateWildlifeMesh3D(mesh, a, time);
    const cast = shadows < SHADOW_MAX && a._d2 < 40 * 40 && a.kind !== 'duck';
    if (cast) shadows++;
    if (mesh.userData.cast !== cast) {
      mesh.userData.cast = cast;
      mesh.traverse((o) => { if (o.isMesh) o.castShadow = cast; });
    }
  }

  // everything else: static instanced herds, refreshed a few times a second
  S.herdTimer = (S.herdTimer || 0) - dt;
  if (S.herdTimer <= 0 || S.animalDirty) {
    S.herdTimer = S.animalDirty ? 0 : 0.25;
    S.animalDirty = false;
    const counts = new Map();
    let built = 0;
    for (const pool of S.herdPools.values()) pool.count = 0;
    for (const a of S.animals) {
      if (S.skinned.has(a) || a.gone || SKIN_ONLY.has(a.kind)) continue;
      const key = animalKey(a);
      // one new herd template per frame keeps the first arrival hitch-free
      if (!S.herdPools.has(key)) {
        if (built++) { S.animalDirty = true; continue; }
      }
      const pool = herdPool(key);
      const n = counts.get(key) || 0;
      if (n >= 2500) continue;
      const sc = (pool.userData.scale || 1) * (a.size || 1);
      if (a.dead) _e.set(a.deadSide * 1.42, -a.angle, 0, 'YXZ');
      else _e.set(0, -a.angle, 0, 'XYZ');
      _q.setFromEuler(_e);
      _m4.compose(_p.set(a.x, a.dead ? 0.2 * (a.size || 1) : a.kind === 'goose' ? gooseBodyY() : a.kind === 'duck' ? -0.06 : 0, a.y), _q, _s.set(sc, sc, sc));
      _m4.toArray(pool.instanceMatrix.array, n * 16);
      pool.instanceColor.array[n * 3] = pool.instanceColor.array[n * 3 + 1] = pool.instanceColor.array[n * 3 + 2] = 1;
      counts.set(key, n + 1);
    }
    for (const [key, pool] of S.herdPools) {
      pool.count = counts.get(key) || 0;
      markInstancesDirty(pool.instanceMatrix, pool.count);
      markInstancesDirty(pool.instanceColor, pool.count);
    }
  }

  // soft blob shadows under every nearby animal
  let n = 0;
  const arr = S.blobs.instanceMatrix.array;
  for (const a of cands) {
    const sz = KINDS[a.kind].shadow;
    if (!sz || n >= 3000) continue;
    _e.set(0, -a.angle, 0);
    _q.setFromEuler(_e);
    _m4.compose(_p.set(a.x, 0.0, a.y), _q, _s.set(sz[0] * 1.5, 1, sz[1] * 1.8));
    _m4.toArray(arr, n * 16);
    n++;
  }
  S.blobs.count = n;
  markInstancesDirty(S.blobs.instanceMatrix, n);

  // ambience.js picks moos/bleats from world.countryAudible: keep it to the
  // two nearest cows and one sheep so it stays an occasional, distant sound
  const aud = S.audible;
  aud.length = 0;
  // een paard (hinnik) en een kip (gekakel) komen er in dezelfde zuinige vorm bij: het geluid zelf is er al (sfx/ambience.js: horse, chicken)
  let cows = 0, sheep = 0, horses = 0, hens = 0;
  for (const a of cands) {
    if (a._d2 > 90 * 90) break;
    if (a.kind === 'cow' && cows < 2) { aud.push(a); cows++; }
    else if (a.kind === 'sheep' && sheep < 1) { aud.push(a); sheep++; }
    else if (a.kind === 'horse' && horses < 1) { aud.push(a); horses++; }
    else if (a.kind === 'chicken' && hens < 1 && a._d2 < 45 * 45) { aud.push(a); hens++; }
    if (cows >= 2 && sheep >= 1 && horses >= 1 && hens >= 1) break;
  }
  world.countryAudible = aud;
}

// ------------------------------------------------------------------ gameplay

function gameplay(dt, world) {
  const p = hoofdspeler(world);
  if (world.pigeonMode || world.paused) { S.prev = null; return; }
  const v = p.inVehicle;
  // AI vehicles out here (police giving chase, parked cars) stay out of barns too
  for (const o of world.vehicles || []) {
    if (o === v || o.isBoat || o.wrecked || o.countryDrive || Math.abs(o.x - p.x) > 250 || Math.abs(o.y - p.y) > 250) continue;
    if (countryWeight(o.x, o.y) > 0.5 && pushOutOfPlan(o, 1.2)) o.speed *= 0.3;
    // the meadow drag and the ditches are vehicle.js offroadDrag, for every driver
    if (o.splashed) { o.splashed = false; if (Math.abs(o.x - p.x) < 80 && Math.abs(o.y - p.y) < 80) splash(world, o.x, o.y); }
  }
  if (v) {
    if (v.splashed) { v.splashed = false; splash(world, v.x, v.y); }
    S.surf = null;
    S.prev = null;
    return;
  }
  // on foot: wading in the tiles' shallow water, swimming in deep water (player.js)
  const w = edgeDistance(p.x, p.y) > 0 && !p.water && !p.swimming ? waterAt(world.map, p.x, p.y) : null;
  const wading = !!w && w.wade && w.body < 0 && !world.map.isOnBridge(p.x, p.y);
  if (wading && S.prev && Math.hypot(p.x - S.prev[0], p.y - S.prev[1]) < 3) {
    p.x = S.prev[0] + (p.x - S.prev[0]) * 0.45;
    p.y = S.prev[1] + (p.y - S.prev[1]) * 0.45;
  }
  if (wading && (p.z || 0) <= 0.001 && !(p.vz > 0)) p.z = -0.32;
  else if (!wading && p.z < 0 && !p.water) p.z = 0;
  if (wading && S.surf !== 'sloot') splash(world, p.x, p.y);
  if (countryWeight(p.x, p.y) > 0.5) {
    pushOutOfPlan(p, p.radius || 0.35);
    pushOutOfTrunks(p, p.radius || 0.35);
  }
  S.surf = wading ? 'sloot' : null;
  S.prev = [p.x, p.y];
}

function splash(world, x, y) {
  const now = world.time;
  if (now - S.splashAt < 0.8) return;
  S.splashAt = now;
  const q = world.audioEvents || (world.audioEvents = []);
  if (q.length < 64) q.push({ kind: 'splash', x, y });
}

// ------------------------------------------------------------------ entry

// One call per frame from scene3d's update3D (after gameplay, before the
// player mesh is placed): streams the countryside around the player, runs
// the herds and applies the meadow/ditch effects on the player.
export function updateCountryside(dt, world, scene, cam, viewDist) {
  // the map-edge layout is built once, well before the player can see it
  if (!EDGE.ready && world.map && edgeDistance(hoofdspeler(world).x, hoofdspeler(world).y) > -1600) ensureCountryEdge(world.map);
  if (!S) init(scene);
  // streams around the camera's focus in a cutscene (scene3d.js updateStreamFocus)
  const p = world.streamFocus || hoofdspeler(world);
  const t0 = performance.now();
  const near = edgeDistance(p.x, p.y) > -(propRadius(viewDist) + 200);
  updateGround(p.x, p.y);
  S.px = p.x; S.py = p.y;
  if (near || S.tiles.size) {
    syncTiles(p.x, p.y, viewDist, t0 + GEN_BUDGET_MS * (S.queue.length > 6 ? 2 : 1));
    // make one missing prop geometry per frame, before tiles need it
    if (S.poolWarm.length) typeGeo(S.poolWarm.shift());
    syncChunks(p.x, p.y, Math.max(performance.now(), t0 + GEN_BUDGET_MS) + CHUNK_MS);
    updateAnimals(world.paused ? 0 : dt, world, world.time, !world.paused);
  } else if (!S.idle) {
    // back in the city: drop whatever the last countryside frame left drawn
    for (const ch of [...S.chunks.values()]) dropChunk(ch);
    for (const pool of S.herdPools.values()) pool.count = 0;
    for (const a of [...S.skinned.keys()]) releaseSkin(a);
    S.blobs.count = 0;
    world.countryAudible = [];
  }
  S.idle = !(near || S.tiles.size);
  updateTileWater(world.map, scene, p.x, p.y, S.idle ? 0 : propRadius(viewDist) - 50, world.time, dt);
  gameplay(dt, world);
  updateFarProps(dt, world, scene, cam);
  updateCountryLife(dt, world, scene, S.idle ? [] : S.flocks, scene.fog ? scene.fog.far : viewDist);
  const ms = performance.now() - t0;
  S.ms = (S.ms || 0) * 0.95 + ms * 0.05;
  S.maxMs = Math.max((S.maxMs || 0) * 0.995, ms);
}

// #1354: hoeveel plattelandstegels nog gegenereerd moeten worden (voor de definitie van tegel-klaar, tileready.js)
export const countrysideQueued = () => (S ? S.queue.length : 0);

export function countrysideStats(world = null) { // world: alleen voor de koeien met een hek rond de speler (G46)
  if (!S) return null;
  const pools = {};
  let meshes = 0;
  for (const ch of S.chunks.values()) for (const [k, m] of ch.meshes) { pools[k] = (pools[k] || 0) + m.count; meshes++; }
  let herd = 0;
  for (const m of S.herdPools.values()) herd += m.count;
  // G46: de koeien met een hek (melktijd, parcelambience.js) binnen simulatiebereik: hoeveel en hoe ver gemiddeld van hun hek (de beeldtest
  // kijkt of ze erheen lopen; een kudde verder weg staat stil en telt niet mee)
  let gateCows = 0, gateSum = 0, gate0 = null;
  const p = world ? hoofdspeler(world) : null;
  for (const a of S.animals) {
    if (!a.gate || a.dead || (p && Math.hypot(a.x - p.x, a.y - p.y) > SIM_R)) continue;
    gateCows++; gateSum += Math.hypot(a.x - a.gate[0], a.y - a.gate[1]);
    if (!gate0) gate0 = [Math.round(a.gate[0]), Math.round(a.gate[1])];
  }
  return {
    ms: +(S.ms || 0).toFixed(3), maxMs: +(S.maxMs || 0).toFixed(2), genMax: +S.genMax.toFixed(2), tiles: S.tiles.size, queue: S.queue.length, chunks: S.chunks.size, meshes,
    animals: S.animals.length, skinned: S.skinned.size, herd, farms: S.farmCount, flocks: S.flocks.length, pools, gateCows, gateDist: gateCows ? +(gateSum / gateCows).toFixed(1) : null, gate0,
    farprops: farPropsStats(), life: lifeStats(), water: tileWaterStats(),
  };
}


// ------------------------------------------------------------------ vee van buiten (parcelambience3d.js)
// De kudden die de landelijkheid op niet-gekochte percelen zet (#1438) doen mee met de gewone beweging, vlucht, geluid en huiden van de generator;
// de aanroeper haalt ze weer weg. Geeft false zolang de generator nog niet draait (de aanroeper probeert het later opnieuw).
export function makeCountryAnimal(kind, variant, x, y, rect, rng) {
  return newAnimal(kind, kind === 'horse' && Number.isFinite(variant) ? variant % HORSE_COATS.length : variant, x, y, rect, rng);
}
// De dieren van de wereld (voor de beeldrun: de camera op een sfeerdier richten).
export const countryAnimals = () => (S ? S.animals : []);
export function addCountryAnimals(list) {
  if (!S) return false;
  for (const a of list) S.animals.push(a);
  if (list.length) S.animalDirty = true;
  return true;
}
export function removeCountryAnimals(list) {
  if (!S || !list.length) return;
  const gone = new Set(list);
  S.animals = S.animals.filter((a) => !gone.has(a));
  for (const a of list) releaseSkin(a);
  S.animalDirty = true;
}
