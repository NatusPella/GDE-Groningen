// Voorwerpen in de hand van de modulaire mens (#1460, docs/ANIMATIE-OBJECTEN.md): eten, drinken, bellen en een tas. Gedeelde, merkloze lage-poly
// geometrie per voorwerp en per vulstand (geen extra materialen of programma's: het lijfmateriaal met vertexkleuren), en de bovenlijfhouding
// die de hand zo plaatst dat het voorwerp met zijn lip- of oorpunt op de mond of het oor van DEZE figuur rust (de maat volgt het hoofd, niet
// een vaste meter). De getallen en de cyclus staan in propgrips.js (puur); hier staat alleen wat three.js nodig heeft.
//
// Koppeling (modularpeople.js applyUpperAction): `handUpperAction(API, mesh, ud, name, w, side, t)` voor drink, eat, phone en bag; API =
// { reachWorld, handOnRod, handPoint, place, turn, setGrip } (de bestaande functies van modularpeople.js). Zo hangt deze module niet van
// modularpeople.js af (geen kringverwijzing) en blijft de wijziging daar klein. De kleding-agent raakt dit bestand niet.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { vcMaterial, markShared } from './pixelart3d.js';
import { SPECS, consumptie, palmTarget, tiltAt, rotZ, pickItem, BASE_TILT, PROP_TRI_BUDGET, AID } from './propgrips.js';

const HP_MAT = markShared(vcMaterial({ roughness: 0.7 }));
const col = new THREE.Color();

// ---- geometrie ----------------------------------------------------------------------------------------------------------------------
// Delen: [geometrie, kleur (hex), [x, y, z] verschuiving, [rx, ry, rz] draaiing, eet (true: krimpt mee als er van gegeten is)]
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const cyl = (rt, rb, h, seg = 9) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, sy = 1) => new THREE.SphereGeometry(r, 8, 6).scale(1, sy, 1);
function merge(parts, lenK = 1, h = 0, mirror = false) {
  const pos = [], colr = [];
  for (const [geo, hex, at = [0, 0, 0], rot = [0, 0, 0], eat = false] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    M4.compose(V.set(at[0], at[1], at[2]), Q.setFromEuler(E.set(rot[0], rot[1], rot[2])), ONE);
    g.applyMatrix4(M4);
    const p = g.attributes.position.array;
    col.setHex(hex);
    for (let i = 0; i < p.length; i += 3) {
      let y = p[i + 1];
      if (eat && lenK < 1) y = -h / 2 + (y + h / 2) * lenK;   // wat al opgegeten is, valt aan de mondkant weg
      pos.push(p[i], y, mirror ? -p[i + 2] : p[i + 2]); colr.push(col.r, col.g, col.b);
    }
    g.dispose();
    if (g !== geo) geo.dispose();
  }
  if (mirror) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const a = pos[i + 3 + k], b = colr[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = a; colr[i + 3 + k] = colr[i + 6 + k]; colr[i + 6 + k] = b; }   // gespiegeld: de draairichting van de driehoeken om
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  out.computeVertexNormals();
  return markShared(out);
}
const AMBER = 0xd9962b, FOAM = 0xf6efdc, GLASSP = 0xcfe3ea, COFFEE = 0x3a2316, WINE = 0x7a1e2c, PAPER = 0xf1ebe0;
// vulstand 3 (vol) .. 0 (leeg) van een drank: de vloeistof (kleur) tot het niveau, erboven de leeg ogende wand
function glassy(h, rT, rB, level, liquid, foam) {
  const f = level / 3, hl = Math.max(0.004, (h - 0.012) * f), y0 = -h / 2;
  const parts = [[cyl(rB * 1.0, rB, 0.01), GLASSP, [0, y0 + 0.005, 0]]];
  const rAt = (y) => rB + (rT - rB) * ((y - y0) / h);
  if (level > 0) parts.push([cyl(rAt(y0 + 0.01 + hl), rAt(y0 + 0.01), hl), liquid, [0, y0 + 0.01 + hl / 2, 0]]);
  if (level > 0 && foam) parts.push([cyl(rAt(y0 + 0.01 + hl) * 1.01, rAt(y0 + 0.01 + hl), 0.012), FOAM, [0, y0 + 0.01 + hl + 0.006, 0]]);
  const top = y0 + 0.01 + hl + (foam && level > 0 ? 0.012 : 0), rest = h - (top - y0);
  if (rest > 0.004) parts.push([cyl(rT, rAt(top), rest), GLASSP, [0, top + rest / 2, 0]]);
  return parts;
}
const BUILD = {
  beker: (s) => {   // koffiebeker van karton met een wikkel; de koffie is het niveau
    const h = 0.11, f = s / 3, yl = -h / 2 + 0.014 + f * (h - 0.03);
    const p = [[cyl(0.034, 0.026, h), PAPER], [cyl(0.0335, 0.0295, 0.045), 0xb88a5a, [0, -0.004, 0]], [cyl(0.0372, 0.0372, 0.005), 0xe8e0d0, [0, h / 2 - 0.0025, 0]]];
    if (s > 0) p.push([cyl(0.0325, 0.0325, 0.003), COFFEE, [0, yl, 0]]);
    return p;
  },
  mok: (s) => {
    const h = 0.095, f = s / 3;
    const p = [[cyl(0.04, 0.04, h), 0x4f8f9f], [cyl(0.0405, 0.0405, 0.006), 0x3d7684, [0, h / 2 - 0.003, 0]]];
    if (s > 0) p.push([cyl(0.0385, 0.0385, 0.003), 0x6b4a2e, [0, -h / 2 + 0.012 + f * (h - 0.03), 0]]);
    p.push([box(0.012, 0.012, 0.03), 0x4f8f9f, [0, 0.03, 0.055]], [box(0.012, 0.012, 0.03), 0x4f8f9f, [0, -0.03, 0.055]], [box(0.012, 0.072, 0.012), 0x4f8f9f, [0, 0, 0.066]]);
    return p;
  },
  glas: (s) => glassy(0.14, 0.038, 0.032, s, AMBER, true),
  bidon: (st) => [[cyl(0.037, 0.034, 0.17, 10), 0xe9eef2, [0, -0.015, 0]], [cyl(0.0375, 0.0375, 0.05, 10), 0x3d7fb8, [0, -0.04, 0]], [cyl(0.03, 0.037, 0.02), 0xe9eef2, [0, 0.08, 0]], ...(st === 9 ? [[cyl(0.014, 0.016, 0.02), 0x3d7fb8, [0, 0.1, 0]], [cyl(0.006, 0.01, 0.014), 0x2a5f8c, [0, 0.112, 0]]] : [[cyl(0.012, 0.014, 0.014), 0x3d7fb8, [0, 0.097, 0]]])],
  herbruikfles: (st) => [[cyl(0.033, 0.033, 0.19), 0x6fb3a5, [0, -0.03, 0]], [cyl(0.034, 0.034, 0.03), 0x3f7f73, [0, -0.115, 0]], [cyl(0.02, 0.033, 0.03), 0x6fb3a5, [0, 0.08, 0]], [cyl(0.02, 0.02, 0.025), 0x6fb3a5, [0, 0.107, 0]], ...(st === 9 ? [[cyl(0.022, 0.022, 0.03), 0x3f7f73, [0, 0.133, 0]], [box(0.03, 0.008, 0.008), 0x3f7f73, [0, 0.155, 0]]] : [[cyl(0.0215, 0.0215, 0.006), 0x3f7f73, [0, 0.12, 0]]])],
  thermos: (st) => [[cyl(0.04, 0.04, 0.2), 0x8d99a6, [0, -0.01, 0]], [cyl(0.0405, 0.0405, 0.02), 0x3b4650, [0, -0.1, 0]], [cyl(0.0405, 0.0405, 0.02), 0x3b4650, [0, 0.07, 0]], ...(st === 9 ? [[cyl(0.036, 0.036, 0.035), 0x3b4650, [0, 0.1, 0]]] : [[cyl(0.0345, 0.0345, 0.008), 0x23292f, [0, 0.094, 0]]])],
  fles: () => [[cyl(0.03, 0.03, 0.12), 0x2f6b3a, [0, -0.04, 0]], [cyl(0.0305, 0.0305, 0.05), 0xf0e8c8, [0, -0.045, 0]], [cyl(0.012, 0.03, 0.04), 0x2f6b3a, [0, 0.04, 0]], [cyl(0.012, 0.012, 0.04), 0x2f6b3a, [0, 0.08, 0]], [cyl(0.0145, 0.0145, 0.008), 0xb8b8b8, [0, 0.098, 0]]],
  blikje: () => [[cyl(0.033, 0.033, 0.122), 0xc9ced3], [cyl(0.0335, 0.0335, 0.05), 0x3d6fa8, [0, 0, 0]], [cyl(0.027, 0.033, 0.006), 0xe6e9ec, [0, 0.064, 0]], [cyl(0.027, 0.027, 0.004), 0xe6e9ec, [0, -0.062, 0]]],
  broodje: () => [[cyl(0.032, 0.032, 0.046), 0xd9a35a, [0, -0.04, 0], [0, 0, 0], true], [cyl(0.034, 0.034, 0.014), 0x7bbf5a, [0, -0.01, 0], [0, 0, 0], true], [cyl(0.034, 0.034, 0.016), 0xd96a5a, [0, 0.004, 0], [0, 0, 0], true], [cyl(0.032, 0.03, 0.05), 0xd9a35a, [0, 0.04, 0], [0, 0, 0], true]],
  kroket: () => [[cyl(0.02, 0.02, 0.1), 0xb9742d, [0, 0, 0], [0, 0, 0], true], [ball(0.02, 0.8), 0xb9742d, [0, -0.052, 0]], [ball(0.02, 0.8), 0xb9742d, [0, 0.052, 0], [0, 0, 0], true]],
  frietzak: (s) => {
    const p = [[cyl(0.042, 0.028, 0.1), 0xf2e6c4, [0, -0.045, 0]], [cyl(0.043, 0.0285, 0.025), 0xc9473c, [0, -0.03, 0]]];
    const n = [0, 3, 6, 9][s], R = [[0.01, 0.1, 0.0], [-0.012, 0.08, 0.008], [0.004, 0.09, -0.012], [0.016, 0.07, -0.006], [-0.006, 0.1, 0.014], [0.0, 0.06, 0.0], [-0.016, 0.075, -0.01], [0.012, 0.085, 0.014], [-0.002, 0.095, -0.004]];
    for (let i = 0; i < n; i++) p.push([box(0.009, 0.07, 0.009), 0xf0c04a, [R[i][0], R[i][1] - 0.0, R[i][2]], [R[i][2] * 4, 0, -R[i][0] * 4]]);
    return p;
  },
  ijsje: () => [[cyl(0.03, 0.004, 0.1), 0xd9a35a, [0, -0.04, 0]], [ball(0.036), 0xf2c7d6, [0, 0.025, 0], [0, 0, 0], true], [ball(0.012), 0xc43c3c, [0, 0.06, 0.01], [0, 0, 0], true]],
  appel: () => [[ball(0.04, 0.92), 0xc43c3c, [0, 0, 0], [0, 0, 0], true], [box(0.004, 0.014, 0.004), 0x5a3a1c, [0, 0.04, 0], [0, 0, 0], true], [box(0.02, 0.003, 0.01), 0x4a9a3c, [0.012, 0.04, 0], [0, 0, 0.3], true]],
  haring: () => [[cyl(0.017, 0.011, 0.134), 0xc7ced6, [0, 0.017, 0], [0, 0, 0], true], [cyl(0.0175, 0.0115, 0.042), 0x6f8798, [0, 0.058, 0.003], [0, 0, 0], true], [box(0.03, 0.026, 0.004), 0xaab4be, [0, -0.083, 0]], [ball(0.015, 1.1), 0xc7ced6, [0, 0.088, 0], [0, 0, 0], true]],
  pizzapunt: () => {
    const wedge = new THREE.CylinderGeometry(0.1333, 0.1333, 0.012, 3).rotateX(-Math.PI / 2).scale(0.55, 1, 1);
    return [[wedge, 0xe2b44a, [0, -0.0, 0.0], [0, 0, 0], true], [box(0.13, 0.02, 0.016), 0xc98b4b, [0, -0.09, 0]], [cyl(0.012, 0.012, 0.004), 0xb5402f, [0.012, 0.03, 0.007], [Math.PI / 2, 0, 0], true], [cyl(0.012, 0.012, 0.004), 0xb5402f, [-0.014, -0.02, 0.007], [Math.PI / 2, 0, 0], true]];
  },
  stok: () => [[cyl(0.009, 0.007, 0.86), 0x8a5a2b, [0, -0.1, 0]], [cyl(0.012, 0.012, 0.03), 0x2a2d33, [0, -0.52, 0]], [box(0.12, 0.024, 0.024), 0x6e4620, [0.04, 0.385, 0]], [cyl(0.012, 0.012, 0.06), 0x6e4620, [0.1, 0.355, 0]]],
  rollator: (st) => rollatorParts(st),
  telefoon: () => [[box(0.068, 0.145, 0.019), 0x2a2d33], [box(0.06, 0.13, 0.002), 0x5c7a96, [0, 0, -0.0095]]],
  tas: () => [[box(0.1, 0.24, 0.22), 0x2f7d4f, [0, -0.01, 0]], [box(0.012, 0.05, 0.01), 0x2f7d4f, [0, 0.145, 0.04]], [box(0.012, 0.05, 0.01), 0x2f7d4f, [0, 0.145, -0.04]], [box(0.012, 0.012, 0.09), 0x2f7d4f, [0, 0.17, 0]]],
};
// dopjes: stage 9 = dicht (in rust), anders open (tijdens het drinken, de dop eraf)
const CAPPED = new Set(['bidon', 'herbruikfles', 'thermos']);
// Rollator (merkloos, blauwgrijs): oorsprong op de grond in het midden, x naar voren (de mens loopt erachter), handgrepen achter bij de mens.
// stage 3 = open, 2 = open met boodschappen in het mandje, 9 = dichtgeklapt (smal)
function rollatorParts(st) {
  const wd = st === 9 ? 0.07 : 0.27, F = 0x5f7f96, D = 0x3d4f5c, P = [];
  const tube = (rr, h, x, y, z) => [cyl(rr, rr, h, 8), F, [x, y, z]];
  for (const z of [wd, -wd]) {
    P.push(tube(0.012, 0.86, -0.25, 0.53, z), tube(0.012, 0.52, 0.25, 0.36, z));   // achterpoot tot de handgreep, voorpoot
    P.push([box(0.12, 0.026, 0.026), 0x2a2d33, [-0.31, 0.96, z]]);   // handgreep naar achteren
    P.push([box(0.06, 0.012, 0.012), 0x9a9fa5, [-0.28, 0.92, z * 0.96]]);   // remhendel
    P.push([cyl(0.1, 0.1, 0.03, 16), 0x2a2d33, [-0.25, 0.1, z + Math.sign(z) * 0.03], [Math.PI / 2, 0, 0]], [cyl(0.1, 0.1, 0.03, 16), 0x2a2d33, [0.25, 0.1, z + Math.sign(z) * 0.03], [Math.PI / 2, 0, 0]], [cyl(0.04, 0.04, 0.036, 10), 0x9a9fa5, [-0.25, 0.1, z + Math.sign(z) * 0.03], [Math.PI / 2, 0, 0]], [cyl(0.04, 0.04, 0.036, 10), 0x9a9fa5, [0.25, 0.1, z + Math.sign(z) * 0.03], [Math.PI / 2, 0, 0]], [box(0.02, 0.1, 0.02), F, [-0.25, 0.17, z]], [box(0.02, 0.1, 0.02), F, [0.25, 0.17, z]]);
    P.push([cyl(0.008, 0.008, 0.5, 8), F, [0, 0.22, z], [0, 0, Math.PI / 2]]);   // schuine stang onder de zitting
  }
  P.push([cyl(0.01, 0.01, wd * 2, 6), F, [-0.25, 0.55, 0], [Math.PI / 2, 0, 0]], [cyl(0.01, 0.01, wd * 2, 6), F, [0.25, 0.55, 0], [Math.PI / 2, 0, 0]]);
  if (st !== 9) {
    P.push([box(0.3, 0.02, 0.5), D, [0, 0.52, 0]], [box(0.26, 0.04, 0.44), 0x7a8f9e, [0, 0.55, 0]]);   // zitplank en kussen
    P.push([box(0.3, 0.02, 0.44), 0x8aa0ad, [0.02, 0.28, 0]], [box(0.3, 0.2, 0.012), 0x8aa0ad, [0.02, 0.36, 0.22]], [box(0.3, 0.2, 0.012), 0x8aa0ad, [0.02, 0.36, -0.22]], [box(0.012, 0.2, 0.44), 0x8aa0ad, [0.17, 0.36, 0]]);   // mandje
    if (st === 2) P.push([box(0.2, 0.12, 0.3), 0xc9a24a, [0.0, 0.4, 0]], [box(0.08, 0.16, 0.08), 0x4a9a3c, [0.04, 0.46, 0.06]]);   // boodschappen
  }
  return P;
}
const EATH = { broodje: 0.13, kroket: 0.12, ijsje: 0.16, appel: 0.08, haring: 0.2, pizzapunt: 0.2 };
const geoCache = new Map();
// stage: 3 vol .. 0 op (alleen voor wat zichtbaar verandert); de geometrie is gedeeld per (voorwerp, stage)
export function itemGeometry(item, stage = 3, side = 'R') {
  const spec = SPECS[item];
  if (!spec || !BUILD[item]) return null;
  const st = item === 'rollator' ? (stage === 9 ? 9 : stage === 2 ? 2 : 3) : CAPPED.has(item) ? (stage === 9 ? 9 : 3) : spec.act === 'phone' || spec.act === 'bag' || item === 'fles' || item === 'blikje' ? 3 : Math.max(0, Math.min(3, stage | 0));
  const key = item + st + (side === 'L' ? 'L' : '');
  let g = geoCache.get(key);
  if (!g) {
    const eatH = EATH[item];
    g = merge(BUILD[item](st), eatH ? 0.3 + 0.7 * st / 3 : 1, eatH || 0, side === 'L');
    geoCache.set(key, g);
  }
  return g;
}
export const itemTris = (item, stage = 3, side = 'R') => { const g = itemGeometry(item, stage, side); return g ? g.attributes.position.count / 3 : 0; };
// de lengte van het voorwerp (de mondkant) bij een stage: het lippunt volgt hem, zodat een afgebeten broodje nog steeds de mond raakt
export const lipFor = (spec, item, stage, out) => {
  out[0] = spec.lip[0]; out[1] = spec.lip[1]; out[2] = spec.lip[2];
  const h = EATH[item];
  if (h) { const k = 0.3 + 0.7 * stage / 3; out[1] = -h / 2 + (spec.lip[1] + h / 2) * k; }
  return out;
};

// ---- hoofd: mond en oor van déze figuur --------------------------------------------------------------------------------------------------
// Het oor en de gezichtsvorm uit de hoofdpunten van de eigen geometrie (één keer per hoofdonderdeel, gecachet). Positie via skinning, dus
// het volgt de bot en elke lichaamsbouw.
const anchorCache = new Map();
function headAnchors(ud) {
  const g = ud.body.geometry, key = (ud.qLook && ud.qLook.rig) + '|' + (ud.qLook && ud.qLook.parts && ud.qLook.parts.hoofd);
  let a = anchorCache.get(key);
  if (a) return a;
  const P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, head = ud.qIdxBy.Head;
  let zMax = -9, zMin = 9;
  const mp = ud.mouth ? ud.mouth.position : null;   // alleen om de hoogte van het oor te kiezen: tussen mond en voorhoofd
  const ys = [];
  for (let i = 0; i < P.count; i++) if (SI.getX(i) === head && SW.getX(i) > 0.9) ys.push(P.getY(i));
  ys.sort((p, q) => p - q);
  const yLo = ys.length ? ys[Math.floor(ys.length * 0.35)] : 1.6, yHi = ys.length ? ys[Math.floor(ys.length * 0.7)] : 1.7;
  let iR = -1, iL = -1;
  for (let i = 0; i < P.count; i++) {
    if (SI.getX(i) !== head || SW.getX(i) <= 0.9) continue;
    const y = P.getY(i), z = P.getZ(i);
    if (y < yLo || y > yHi) continue;
    if (z > zMax) { zMax = z; iR = i; }
    if (z < zMin) { zMin = z; iL = i; }
  }
  a = { iR, iL, mp };
  anchorCache.set(key, a);
  return a;
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _mw = new THREE.Vector3(), _pl = new THREE.Vector3();
// mondpunt of oorpunt in de assen van de mens (mesh-lokaal, ongeschaald), uit de huidige pose. `into` = [x, y, z]
export function mouthLocal(mesh, ud, into) {
  if (!ud.mouth) return false;
  mesh.updateMatrixWorld(true);
  ud.mouth.getWorldPosition(_mw); mesh.worldToLocal(_mw);
  into[0] = _mw.x + 0.006; into[1] = _mw.y - 0.004; into[2] = _mw.z;   // de lippen liggen net voor en onder het mondplaatje
  return true;
}
export function earLocal(mesh, ud, side, into) {
  const a = headAnchors(ud), i = side === 'L' ? a.iL : a.iR;
  if (i < 0) return false;
  mesh.updateMatrixWorld(true);
  _v.fromBufferAttribute(ud.body.geometry.attributes.position, i);
  // een oorpunt met een bot die ontbreekt in het skelet (ander lichaamsmodel) gaf een TypeError in elk beeld (foutdialoog 'Er ging iets mis')
  try { ud.body.applyBoneTransform(i, _v); } catch (e) { a.iL = a.iR = -1; return false; }
  into[0] = _v.x; into[1] = _v.y; into[2] = _v.z + (side === 'L' ? -0.004 : 0.004);
  return true;
}

// ---- de houding ----------------------------------------------------------------------------------------------------------------------------
const LOW = [0.12, 0.86, 0.2], BAGHAND = [0.05, 0.72, 0.22];
const _c = { ph: 4, up: 0, tip: 0, jaw: 0, chew: 0, fill: 1, stage: 3, round: 0, shown: true };
const _m = [0, 0, 0], _low = [0, 0, 0], _pt = [0, 0, 0], _lip = [0, 0, 0], _o = [0, 0, 0], _G = [0, 0, 0], _pole = [0, -1, 0.9];
const _wp = new THREE.Vector3(), _rod = new THREE.Vector3(), _pu = new THREE.Vector3(), _q = new THREE.Quaternion(), _pa = new THREE.Vector3(), _ow = new THREE.Vector3();
const sstep = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// Het voorwerp van deze mens (mesh) voor deze actie: de variant uit het net (ud.qUpVariant, animstate.js) of uit het zaad van de figuur.
export function itemOf(ud, name) {
  const seed = ud.qLook ? ud.qLook.seed | 0 : 0;
  return pickItem(name, seed, (ud.qUpVariant | 0) || 0);
}
function propMesh(ud, name, item, side) {
  const key = 'up-' + name, props = ud.qProps || (ud.qProps = {});
  let m = props[key];
  if (!m) { m = new THREE.Mesh(itemGeometry(item, 3, side), HP_MAT); m.userData.hpItem = item; m.userData.hpStage = 3; m.userData.hpSide = side; props[key] = m; }
  m.visible = true;
  return m;
}
function setStage(m, item, stage, side) {
  if (m.userData.hpItem === item && m.userData.hpStage === stage && m.userData.hpSide === side) return;
  const g = itemGeometry(item, stage, side);
  if (g) m.geometry = g;
  m.userData.hpItem = item; m.userData.hpStage = stage; m.userData.hpSide = side;
}
// Zet de prop met zijn oorsprong op (palm - R*G) en draaiing a om z, met de IK-palm zoals de hand hem nu heeft (de greep is dus altijd 0 cm)
const _ox = new THREE.Vector3(), _oy = new THREE.Vector3(), _oz = new THREE.Vector3();
// De handpalm zoals de hand nu staat: de pols plus de vingerrichting van de hand (-y van de handhouder) over HAND_PALM; bij een hand die
// om een staaf draait (modularHandOnRod) wijkt dat af van de lijn langs de onderarm (modularHandPoint).
export function palmWorld(API, mesh, ud, side, out) {
  API.handAxes(mesh, side, _ox, _oy, _oz);
  ud.qBones[ud.qIdxBy['Wrist' + side]].getWorldPosition(out);
  return out.addScaledVector(_oy, -API.palm * (mesh.scale.y || 1));
}
// lipAt = het punt (mens-assen) waar het lippunt van het voorwerp heen moet: mist de hand door de grens van de pols of een brede bouw nog een stukje,
// dan schuift het voorwerp hoogstens SLIP (1 cm, onder de greepgrens van 1,5 cm) in de hand om dat goed te maken.
const SLIP = 0.01;
function placeOnHand(API, mesh, side, prop, spec, a, s, lipAt = null, lipLocal = null, ky = 1) {
  palmWorld(API, mesh, mesh.userData, side, _pa);
  mesh.worldToLocal(_pa);
  if (ky !== 1) rotZ([spec.G[0], spec.G[1] * ky, spec.G[2]], a, _G, s); else rotZ(spec.G, a, _G, s);
  _o[0] = _pa.x - _G[0]; _o[1] = _pa.y - _G[1]; _o[2] = _pa.z - _G[2];
  if (lipAt && lipLocal) {
    rotZ(lipLocal, a, _G, s);   // het lippunt in de assen van de mens, ten opzichte van de oorsprong
    const dx = lipAt[0] - (_o[0] + _G[0]), dy = lipAt[1] - (_o[1] + _G[1]), dz = lipAt[2] - (_o[2] + _G[2]), d = Math.hypot(dx, dy, dz), k = d > SLIP ? SLIP / d : 1;
    _o[0] += dx * k; _o[1] += dy * k; _o[2] += dz * k;
  }
  mesh.localToWorld(_ow.set(_o[0], _o[1], _o[2]));
  API.place(mesh, prop, 'Wrist' + side, _ow, [0, 0, a]);
}
// De hand om het voorwerp: een staaf langs de lange as, de handpalm naar het voorwerp (modularHandOnRod); lukt dat niet, dan alleen het punt
function reachGrip(API, mesh, side, spec, a, s, palmLocal, w) {
  mesh.localToWorld(_wp.set(palmLocal[0], palmLocal[1], palmLocal[2]));
  // de lange as en de richting van de handpalm in de wereld
  rotZ([0, 1, 0], a, _G, s); mesh.getWorldQuaternion(_q);
  _rod.set(_G[0], _G[1], _G[2]).applyQuaternion(_q);
  rotZ([0, 0, -s], a, _G, 1); _pu.set(_G[0], _G[1], _G[2]).applyQuaternion(_q);
  if (!API.handOnRod(mesh, side, _wp, _rod, _pu, w, _pole)) API.reachWorld(mesh, side, _wp, w, _pole);
  // een brede of smalle bouw (mesh.scale x en z anders dan y) laat de IK de eerste keer net missen: nog een ronde (hoogstens twee) tot de palm binnen 8 mm is
  if (w >= 0.999) for (let k = 0; k < 2; k++) {
    palmWorld(API, mesh, mesh.userData, side, _pa);
    if (_pa.distanceTo(_wp) < 0.008) break;
    API.handOnRod(mesh, side, _wp, _rod, _pu, w, _pole);
  }
}

// De bovenlijfhouding voor drink, eat, phone en bag. t = tijd sinds het begin van de actie (s). Geeft true als de module de houding
// heeft gezet (anders valt modularpeople.js terug op zijn eigen).
export function handUpperAction(API, mesh, ud, name, w, side, t) {
  const item = itemOf(ud, name), spec = SPECS[item];
  if (!spec || !BUILD[item]) return false;
  const s = side === 'L' ? -1 : 1;
  const gside = name === 'rollator' ? 'R' : side, prop = propMesh(ud, name, item, gside);
  setStage(prop, item, prop.userData.hpStage, gside);   // een rechtshandige kreeg zijn voorwerp gespiegeld voor links
  ud.qHandGrip = side;
  if (name !== 'rollator') API.setGrip(mesh, side);
  if (name === 'drink' || name === 'eat') {
    consumptie(spec, t, _c);
    // het hoofd eerst (naar achteren bij een slok, een beetje voorover bij een hap), dan pas de mond uitlezen
    const back = name === 'drink' ? -0.2 * _c.tip : item === 'haring' ? -0.3 * _c.tip : 0.02 * _c.tip;
    API.turn(mesh, 'Head', back * w);
    mesh.updateMatrixWorld(true);
    if (!mouthLocal(mesh, ud, _m)) return false;
    if (ud.mouth) { const j = Math.min(1, _c.jaw * w); if (j > 0.01 || ud.qJawSet) { ud.mouth.scale.y = j; ud.qJawSet = j > 0.01; } }
    setStage(prop, item, CAPPED.has(item) ? (_c.ph === 3 || _c.ph === 4 || (_c.ph === 0 && _c.up < 0.3) ? 9 : 3) : _c.stage, side);   // het dopje gaat eraf tijdens het drinken
    prop.visible = _c.shown;
    // de hand in rust hangt laag langs het lichaam: de rustplek in assen van de mens, links gespiegeld
    _low[0] = LOW[0]; _low[1] = LOW[1]; _low[2] = LOW[2] * s;
    const a = tiltAt(spec, _c);
    lipFor(spec, item, _c.stage, _lip);
    palmTarget(spec, _c, _m, _low, s, _pt, 0.05, _lip);
    reachGrip(API, mesh, side, spec, a, s, _pt, w);
    placeOnHand(API, mesh, side, prop, spec, a, s, w > 0.999 ? _m : null, _lip);
    ud.qHpAim = ud.qHpAim || { t: [0, 0, 0], m: [0, 0, 0] }; ud.qHpAim.t[0] = _pt[0]; ud.qHpAim.t[1] = _pt[1]; ud.qHpAim.t[2] = _pt[2]; ud.qHpAim.m[0] = _m[0]; ud.qHpAim.m[1] = _m[1]; ud.qHpAim.m[2] = _m[2];   // voor de test: waar de hand heen moest
    return true;
  }
  if (name === 'phone') {
    const up = sstep(0, 0.9, t);
    _c.up = up; _c.tip = 0; _c.ph = 1;
    API.turn(mesh, 'Head', 0.05 * w);   // het hoofd kantelt een beetje naar de telefoon
    mesh.updateMatrixWorld(true);
    if (!earLocal(mesh, ud, side, _m)) return false;
    _low[0] = LOW[0]; _low[1] = LOW[1]; _low[2] = LOW[2] * s;
    const a = spec.rest + (spec.tilt - spec.rest) * up;
    // het oorpunt van de telefoon (lip) op het oor: de handpalm komt een stukje onder en buiten het oor
    palmTarget(spec, _c, _m, _low, s, _pt, 0.06);
    reachGrip(API, mesh, side, spec, a, s, _pt, w);
    placeOnHand(API, mesh, side, prop, spec, a, s, w > 0.999 ? _m : null, spec.lip);
    return true;
  }
  if (name === 'bag') {
    const a = 0.07 * Math.sin(t * 6.4);   // de tas zwaait een beetje mee met de pas
    _pt[0] = BAGHAND[0]; _pt[1] = BAGHAND[1]; _pt[2] = BAGHAND[2] * s;
    mesh.localToWorld(_wp.set(_pt[0], _pt[1], _pt[2]));
    API.reachWorld(mesh, side, _wp, w, _pole);
    // de tas hangt aan de hand (G = het handvat boven), draait om het handvat
    placeOnHand(API, mesh, side, prop, spec, a, s);
    return true;
  }
  if (name === 'stok') return stokAction(API, mesh, ud, spec, prop, side, s, w, t);
  if (name === 'rollator') return rollatorAction(API, mesh, ud, spec, prop, w, t);
  return false;
}
// Wandelstok: de hand op de kromme greep, de punt op de grond; de stok gaat mee met de pas (de tegenovergestelde voet) en wordt bij elke tweede stap
// neergezet. Staat de figuur stil, dan leunt hij erop (de stok rechtop, de romp een beetje voorover).
function stokAction(API, mesh, ud, spec, prop, side, s, w, t) {
  const sp = ud.qSM ? ud.qSM.speed : 0, moving = sp > 0.2;
  const ph = t * Math.max(0.3, sp) / 1.4 * 0.9 * Math.PI;   // twee passen per stokbeweging
  const a = moving ? AID.stok.swing * Math.sin(ph) : 0.04;   // kanteling om z (positief: de punt naar voren)
  pitchBone(mesh, ud, 'Abdomen', (moving ? 0.03 : AID.stok.lean) * w);
  mesh.updateMatrixWorld(true);
  // de stok past bij de reikwijdte van deze figuur: de hand hangt een armlengte onder de schouder en de stok krijgt precies die lengte
  ud.qBones[ud.qIdxBy['UpperArm' + side]].getWorldPosition(_wp); mesh.worldToLocal(_wp);
  const hy0 = _wp.y - 0.4, ky = hy0 / AID.stok.len, len = AID.stok.len * ky, hy = len * Math.cos(a);
  const hx = 0.2 + len * Math.sin(a) * 0.9;
  _pt[0] = hx; _pt[1] = hy; _pt[2] = 0.2 * s;
  reachGrip(API, mesh, side, spec, a, s, _pt, w);
  palmWorld(API, mesh, ud, side, _pa); mesh.worldToLocal(_pa);   // waar de hand echt is: de stok krijgt precies de lengte tot de grond
  const ky2 = Math.max(0.8, Math.min(1.35, _pa.y / (AID.stok.len * Math.cos(a)))) * (mesh.scale.y / mesh.scale.x);   // ook bij een brede bouw (x en z anders dan y) komt de punt op de grond
  placeOnHand(API, mesh, side, prop, spec, a, s, null, null, ky2);
  prop.scale.y *= ky2;   // dezelfde gedeelde geometrie, korter of langer per figuur (de lengte van de stok volgt de arm)
  return true;
}
// Buig een bot om de zij-as van de MENS (z van de mesh, in de wereld) met `angle` rad (positief: voorover), onafhankelijk van de eigen assen van het bot
// (de rig-assen zijn niet precies die van de mens: een draai om de bot-as rolde de romp zijwaarts)
const _bq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _ax = new THREE.Vector3();
function pitchBone(mesh, ud, name, angle) {
  const b = ud.qBones[ud.qIdxBy[name]];
  mesh.updateMatrixWorld(true);
  mesh.getWorldQuaternion(_rq); _ax.set(0, 0, 1).applyQuaternion(_rq);
  b.getWorldQuaternion(_bq); b.parent.getWorldQuaternion(_pq);
  _rq.setFromAxisAngle(_ax, -angle);
  b.quaternion.copy(_pq.invert().multiply(_rq.multiply(_bq)));
  b.updateMatrixWorld(true);
}
// Leun de romp voorover tot de romphoek (graden, uit de heup en de nek) de gevraagde waarde heeft (een paar rondes)
function leanTo(API, mesh, deg, w) {
  for (let k = 0; k < 3; k++) {
    const Ln = API.lean(mesh);
    if (!Ln) return;
    const d = (deg * w - Ln.trunk) * Math.PI / 180;
    if (Math.abs(d) < 0.004) break;
    pitchBone(mesh, mesh.userData, 'Abdomen', d * 0.5); pitchBone(mesh, mesh.userData, 'Torso', d * 0.5);
    mesh.updateMatrixWorld(true);
  }
}
const _hl = new THREE.Vector3(), _hr2 = new THREE.Vector3();
// Rollator: beide handen op de handgrepen (naar achteren gericht, handpalm omlaag), de romp voorover, de rollator rolt mee met de pas.
function rollatorAction(API, mesh, ud, spec, prop, w, t) {
  const sp = ud.qSM ? ud.qSM.speed : 0, roll = 0.02 * Math.sin(t * 2 * Math.PI * Math.max(0.3, sp) / 1.4 * 0.9);
  leanTo(API, mesh, AID.rollator.lean * 180 / Math.PI, w);
  if (prop.parent !== mesh) mesh.add(prop);
  prop.scale.setScalar(1);
  prop.position.set(AID.rollator.at[0] + roll, AID.rollator.at[1], AID.rollator.at[2]); prop.quaternion.identity();
  prop.updateMatrix(); mesh.updateMatrixWorld(true);
  _rod.set(1, 0, 0).applyQuaternion(mesh.getWorldQuaternion(_q)); _pu.set(0, -1, 0);
  for (const side of ['R', 'L']) {
    const hd = spec.handles[side === 'R' ? 0 : 1];
    _wp.set(prop.position.x + hd[0], prop.position.y + hd[1], prop.position.z + hd[2]);
    mesh.localToWorld(_wp);
    if (!API.handOnRod(mesh, side, _wp, _rod, _pu, w, _pole)) API.reachWorld(mesh, side, _wp, w, _pole);
    API.handOnRod(mesh, side, _wp, _rod, _pu, w, _pole);
  }
  API.setGrip(mesh, true);
  ud.qHandGrip = true;
  return true;
}
// De houding is voorbij (de actie stopt): kaak weer dicht en de vingers open
export function handUpperEnd(API, mesh, ud) {
  if (ud.qJawSet && ud.mouth) { ud.mouth.scale.y = 0; ud.qJawSet = false; }
  if (ud.qHandGrip) { ud.qHandGrip = null; }
}
export { BASE_TILT, PROP_TRI_BUDGET };
