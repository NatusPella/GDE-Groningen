// De tekenlaag van het veld- en dierendecor (parcelfield.js, #1438 golf 2): sloten, hekken, palen met draad, schuilhutten, silo's, kapschuren, hooibergen,
// windpompen, drinkbakken, geiten, liggende dieren en vogels. Alles InstancedMesh met vertexkleur en MeshLambertMaterial: een vaste, kleine set tekencalls
// (ca. 24, nooit per object een mesh), harde plafonds per soort en een afstandsgrens per soort. Geen nieuwe shaders, geen lichten, geen botsing.
// Samen spelen: de plekken, de geiten en de vliegende ganzen volgen uit perceel-id en speltijd (parcelfield.js); alleen het opvliegen van vogels voor
// jouw eigen camera is lokaal. De koppeling met de ontwerpen (welke percelen er staan, krimp bij aankoop) staat in parcelambience3d.js.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { applyInteriorCut } from './interiorcut3d.js';
import { GeoBuilder } from './pixelart3d.js';
import { barrackGeometry, towerSiloGeometry } from './countrymodels.js';
import * as F from './parcelfield.js';
import { markInstancesDirty } from './util.js';

export const R_DITCH = 420, R_FENCE = 230, R_POLE = 480, R_BUILD = 460, R_TROUGH = 260, R_LIE = 300, R_GOAT = 300, R_BIRD = 220, R_SKY = 1000;
export const CAP = { ditch: 260, post: 900, rail: 1800, pole: 140, wire: 320, shelter: 40, silo: 24, barn: 24, rick: 24, pump: 16, trough: 70, cow: 60, sheep: 70, horse: 30, goatS: 60, goatL: 60, bird: 110, flyBody: 90, wing: 180 };
export const SCARE_R = 20, SCARE_S = 14, BACK_S = 50;     // m: vogels vliegen op als je dichterbij komt; s: hoe lang ze weg zijn

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), c3 = new THREE.Color(), e4 = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0), XAXIS = new THREE.Vector3(1, 0, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const hash01 = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---- geometrie ----
const box = (B, x, y, z, sx, sy, sz, c, rx = 0, ry = 0, rz = 0) => B.box(x, y, z, sx, sy, sz, c, 0, rx, ry, rz);
const done = (B) => { const g = B.build(); g.userData.shared = true; return g; };

export function poleGeometry() {
  const B = new GeoBuilder();
  B.geo(new THREE.CylinderGeometry(0.1, 0.16, F.POLE_H, 6), new THREE.Matrix4().makeTranslation(0, F.POLE_H / 2, 0), 0x8f8d86);
  box(B, 0, F.POLE_H - 0.5, 0, 0.12, 0.12, 2.0, 0x5a4a38);
  for (const z of [-0.85, 0, 0.85]) box(B, 0, F.POLE_H - 0.3, z, 0.1, 0.22, 0.1, 0xd8d4c8);
  return done(B);
}
export function shelterGeometry() {   // schuilhut: open aan de voorkant (+x), achterwand en zijwanden van planken, schuin dak
  const B = new GeoBuilder(), wood = 0x7a5a38, dark = 0x5a4228, roof = 0x6b6f6c;
  box(B, -1.2, 1.0, 0, 0.12, 2.0, 5.0, wood);
  for (const z of [-2.45, 2.45]) box(B, -0.1, 0.9, z, 2.5, 1.8, 0.1, wood);
  for (const z of [-2.45, 2.45]) box(B, 1.15, 1.1, z, 0.14, 2.2, 0.14, dark);
  B.quadOut([-1.4, 2.0, -2.7], [1.5, 2.45, -2.7], [1.5, 2.45, 2.7], [-1.4, 2.0, 2.7], [0, 1, 0], roof);
  B.quadOut([-1.4, 1.9, -2.7], [-1.4, 1.9, 2.7], [1.5, 2.35, 2.7], [1.5, 2.35, -2.7], [0, -1, 0], dark);
  return done(B);
}
export function barnGeometry() {      // kapschuur: een dak op palen met hooi eronder, open zijkanten (lengte langs x)
  const B = new GeoBuilder(), post = 0x6a5a44, roof = 0x9aa09a;
  for (const x of [-6.6, -2.2, 2.2, 6.6]) for (const z of [-3.6, 3.6]) box(B, x, 2.6, z, 0.28, 5.2, 0.28, post);
  B.quadOut([-7.4, 5.0, 4.4], [7.4, 5.0, 4.4], [7.4, 7.0, 0], [-7.4, 7.0, 0], [0, 1, 1], roof);
  B.quadOut([-7.4, 5.0, -4.4], [-7.4, 7.0, 0], [7.4, 7.0, 0], [7.4, 5.0, -4.4], [0, 1, -1], roof);
  B.quadOut([-7.4, 5.0, 4.4], [-7.4, 7.0, 0], [7.4, 7.0, 0], [7.4, 5.0, 4.4], [0, -1, -1], 0x7a7e78);
  B.triOut([-7.4, 5.0, 4.4], [-7.4, 5.0, -4.4], [-7.4, 7.0, 0], [-1, 0, 0], 0x8a8e88);
  B.triOut([7.4, 5.0, 4.4], [7.4, 7.0, 0], [7.4, 5.0, -4.4], [1, 0, 0], 0x8a8e88);
  box(B, -2.6, 1.7, 0.4, 9.5, 3.4, 5.4, 0xc4ad62);   // het hooi
  for (let i = 0; i < 5; i++) box(B, -6.4 + i * 2.1, 3.5, 0.4, 1.9, 0.5, 5.2, 0xb59c52);
  return done(B);
}
export function pumpMillGeometry() {   // windpomp: roosterwerk van vier poten, platform en staartvin; het rad is een eigen mesh
  const B = new GeoBuilder(), steel = 0x7c8288;
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) B.geo(new THREE.CylinderGeometry(0.05, 0.1, 8.2, 4), new THREE.Matrix4().compose(new THREE.Vector3(x * 0.8, 4.1, z * 0.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(-z * 0.04, 0, x * 0.04)), new THREE.Vector3(1, 1, 1)), steel);
  for (const y of [2.2, 4.6, 7.0]) box(B, 0, y, 0, 1.2, 0.07, 1.2, steel);
  box(B, 0, 8.3, 0, 0.5, 0.45, 0.5, 0x5a6066);
  box(B, -1.6, 8.35, 0, 2.2, 0.06, 0.04, steel);
  box(B, -2.7, 8.35, 0, 0.05, 0.9, 0.7, 0xb84a32);
  box(B, 0, 0.4, 0.8, 0.06, 0.06, 0.06, steel);
  return done(B);
}
export function pumpRotorGeometry() {   // rad in het YZ-vlak, draait om x; 18 bladen
  const B = new GeoBuilder();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    B.geo(new THREE.BoxGeometry(0.04, 1.7, 0.32), new THREE.Matrix4().compose(new THREE.Vector3(0, Math.cos(a) * 1.25, Math.sin(a) * 1.25), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, 0)), new THREE.Vector3(1, 1, 1)), i % 2 ? 0xb9bdbd : 0xa6abab);
  }
  B.geo(new THREE.SphereGeometry(0.22, 6, 4), null, 0x5a6066);
  return done(B);
}
export function troughGeometry() {
  const B = new GeoBuilder();
  box(B, 0, 0.25, 0, 2.2, 0.5, 0.7, 0x6b4c33);
  B.quadOut([-0.95, 0.45, -0.22], [0.95, 0.45, -0.22], [0.95, 0.45, 0.22], [-0.95, 0.45, 0.22], [0, 1, 0], 0x5a8fb3);
  return done(B);
}
export function ditchGeometry() {      // een vlak van 1 x 1 (x lengte, z breedte): donker water met een lichtere bermrand
  const B = new GeoBuilder();
  B.quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], 0xffffff);
  return done(B);
}
// dieren: dit zijn vaste standen (geen skelet), het levende vee van de generator beweegt wel; kleur via de instantiekleur
export function lyingCowGeometry() {
  const B = new GeoBuilder(), w = 0xefeee8, k = 0x24211f;
  box(B, 0, 0.42, 0, 1.9, 0.72, 0.95, w);
  for (const [x, z, sx, sz] of [[-0.3, 0.1, 0.7, 0.55], [0.5, -0.12, 0.5, 0.5], [-0.75, -0.15, 0.4, 0.6]]) box(B, x, 0.5, z, sx, 0.66, sz + 0.1, k);
  box(B, 1.12, 0.62, 0.05, 0.42, 0.42, 0.4, w); box(B, 1.34, 0.56, 0.05, 0.14, 0.2, 0.3, 0xe3b9a8);
  for (const z of [-0.2, 0.3]) box(B, 1.1, 0.88, z, 0.07, 0.14, 0.12, k);
  for (const z of [-0.55, 0.55]) box(B, 0.45, 0.14, z, 0.9, 0.2, 0.18, w);   // voorpoten onder het lijf gevouwen
  box(B, -1.0, 0.48, 0.02, 0.1, 0.5, 0.1, k);
  return done(B);
}
export function lyingSheepGeometry() {
  const B = new GeoBuilder(), w = 0xf0ece0;
  B.geo(new THREE.IcosahedronGeometry(0.46, 0), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.34, 0), new THREE.Quaternion(), new THREE.Vector3(1.35, 0.75, 0.9)), w);
  box(B, 0.62, 0.38, 0, 0.3, 0.26, 0.24, 0x3b3430);
  for (const z of [-0.14, 0.14]) box(B, 0.76, 0.5, z, 0.08, 0.06, 0.1, 0x3b3430);
  return done(B);
}
export function lyingHorseGeometry() {
  const B = new GeoBuilder(), c = 0xffffff, mane = 0x2c2622;
  box(B, 0, 0.5, 0, 1.9, 0.75, 0.75, c);
  box(B, 1.0, 1.0, 0, 0.35, 0.8, 0.3, c, 0, 0, -0.5);
  box(B, 1.28, 1.25, 0, 0.55, 0.3, 0.26, c, 0, 0, -0.1);
  box(B, 0.88, 1.18, 0, 0.12, 0.7, 0.1, mane, 0, 0, -0.5);
  box(B, -1.05, 0.55, 0, 0.12, 0.6, 0.08, mane);
  for (const z of [-0.45, 0.45]) box(B, 0.2, 0.14, z, 1.3, 0.2, 0.2, c);
  return done(B);
}
export function goatGeometry(lying = false) {
  const B = new GeoBuilder(), w = 0xffffff, dk = 0x6a5e50;
  if (lying) {
    box(B, 0, 0.28, 0, 0.95, 0.42, 0.4, w); box(B, 0.58, 0.55, 0, 0.3, 0.3, 0.22, w);
  } else {
    box(B, 0, 0.62, 0, 0.95, 0.42, 0.38, w);
    for (const [x, z] of [[-0.36, -0.14], [-0.36, 0.14], [0.36, -0.14], [0.36, 0.14]]) box(B, x, 0.22, z, 0.07, 0.44, 0.07, dk);
    box(B, 0.58, 0.95, 0, 0.18, 0.5, 0.18, w, 0, 0, -0.35); box(B, 0.74, 1.12, 0, 0.3, 0.24, 0.2, w);
  }
  const hy = lying ? 0.7 : 1.28, hx = lying ? 0.64 : 0.74;
  for (const z of [-0.07, 0.07]) B.geo(new THREE.ConeGeometry(0.035, 0.28, 4), new THREE.Matrix4().compose(new THREE.Vector3(hx - 0.05, hy, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.5)), new THREE.Vector3(1, 1, 1)), 0x3c3630);
  box(B, hx + 0.12, hy - 0.2, 0, 0.05, 0.14, 0.05, dk);
  return done(B);
}
export function gooseGeometry() {      // staande gans van 0,75 m: lichaam, hals, kop, snavel, poten
  const B = new GeoBuilder();
  B.geo(new THREE.IcosahedronGeometry(0.22, 0), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.42, 0), new THREE.Quaternion(), new THREE.Vector3(1.5, 1, 0.9)), 0x8c8376);
  B.geo(new THREE.IcosahedronGeometry(0.14, 0), new THREE.Matrix4().compose(new THREE.Vector3(-0.28, 0.44, 0), new THREE.Quaternion(), new THREE.Vector3(1.3, 0.8, 0.7)), 0xe8e4da);
  box(B, 0.28, 0.62, 0, 0.09, 0.4, 0.09, 0x6f675c, 0, 0, -0.3);
  box(B, 0.38, 0.82, 0, 0.17, 0.12, 0.11, 0x5a544c); box(B, 0.5, 0.8, 0, 0.1, 0.05, 0.07, 0xe89a2e);
  for (const z of [-0.07, 0.07]) box(B, 0, 0.14, z, 0.04, 0.28, 0.04, 0xe89a2e);
  return done(B);
}
export function lapwingGeometry() {    // kievit van 0,3 m: zwart-wit met een kuifje
  const B = new GeoBuilder();
  B.geo(new THREE.IcosahedronGeometry(0.09, 0), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.2, 0), new THREE.Quaternion(), new THREE.Vector3(1.5, 1, 0.9)), 0x2f4a40);
  box(B, 0.04, 0.17, 0, 0.18, 0.1, 0.13, 0xf2f2ee);
  B.geo(new THREE.IcosahedronGeometry(0.055, 0), new THREE.Matrix4().compose(new THREE.Vector3(0.15, 0.3, 0), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)), 0x202824);
  box(B, 0.12, 0.38, 0, 0.1, 0.05, 0.015, 0x202824, 0, 0, 0.8);
  for (const z of [-0.035, 0.035]) box(B, 0, 0.08, z, 0.015, 0.16, 0.015, 0xb06a5a);
  return done(B);
}
export function smallBirdGeometry() {  // meeuw of kievit in de vlucht: lichte buik, grijze rug, gele snavel
  const B = new GeoBuilder();
  B.geo(new THREE.IcosahedronGeometry(0.11, 0), new THREE.Matrix4().compose(new THREE.Vector3(0, 0, 0), new THREE.Quaternion(), new THREE.Vector3(1.7, 0.8, 0.8)), 0xf2f2ee);
  box(B, 0, 0.07, 0, 0.26, 0.04, 0.16, 0x6f7880); box(B, 0.2, 0.0, 0, 0.1, 0.03, 0.03, 0xe8b438);
  return done(B);
}
export function heronGeometry() {      // blauwe reiger van 1 m hoog: lange hals, snavel en poten
  const B = new GeoBuilder();
  B.geo(new THREE.IcosahedronGeometry(0.17, 0), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.7, 0), new THREE.Quaternion(), new THREE.Vector3(1.6, 1, 0.8)), 0x8d99a6);
  box(B, 0.24, 1.0, 0, 0.07, 0.55, 0.07, 0xdfe3e6, 0, 0, -0.18);
  box(B, 0.3, 1.3, 0, 0.14, 0.09, 0.08, 0xdfe3e6); box(B, 0.44, 1.28, 0, 0.24, 0.035, 0.035, 0xd9b04a);
  for (const z of [-0.04, 0.04]) box(B, 0, 0.32, z, 0.025, 0.64, 0.025, 0x9a8a5a);
  return done(B);
}
export function wingGeometry(len = 0.5, chord = 0.22) {   // een vleugel in het XZ-vlak vanaf de romp naar +z
  const B = new GeoBuilder();
  B.quad([-chord * 0.5, 0, 0], [chord * 0.5, 0, 0], [chord * 0.2, 0, len], [-chord * 0.7, 0, len * 0.9], 0xffffff);
  B.quad([-chord * 0.5, 0, 0], [-chord * 0.7, 0, len * 0.9], [chord * 0.2, 0, len], [chord * 0.5, 0, 0], 0xffffff);
  return done(B);
}

function instanced(geo, mat, cap, shadow = false) {
  const m = new THREE.InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
  m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true;
  return m;
}

// env: { scene (of group), warm(obj)?, groundAt(x, y), blocked(x, y, margin) }; geeft de laag terug: { group, rebuild, frame, clear, fieldOf, stats }
export function createFieldLayer(env, parent) {
  const group = new THREE.Group();
  group.name = 'parcelfield';
  parent.add(group);
  const lam = () => applyInteriorCut(new THREE.MeshLambertMaterial({ vertexColors: true }), { street: true });
  const mat = lam(), wingMat = applyInteriorCut(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { street: true });
  const ditchMat = applyInteriorCut(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), { street: true });
  const M = {
    ditch: instanced(ditchGeometry(), ditchMat, CAP.ditch),
    post: instanced(new GeoBuilder().box(0, 0.55, 0, 0.12, 1.1, 0.12, 0x7a5c3c).build(), mat, CAP.post),
    rail: instanced(new GeoBuilder().box(0.5, 0, 0, 1, 0.07, 0.05, 0xa08660).build(), mat, CAP.rail),
    pole: instanced(poleGeometry(), mat, CAP.pole, true),
    wire: instanced(new GeoBuilder().box(0.5, 0, 0, 1, 0.025, 0.025, 0x2a2a2a).build(), mat, CAP.wire),
    shelter: instanced(shelterGeometry(), mat, CAP.shelter, true),
    silo: instanced(towerSiloGeometry(), mat, CAP.silo, true),
    barn: instanced(barnGeometry(), mat, CAP.barn, true),
    rick: instanced(barrackGeometry(), mat, CAP.rick, true),
    pump: instanced(pumpMillGeometry(), mat, CAP.pump, true),
    rotor: instanced(pumpRotorGeometry(), mat, CAP.pump),
    trough: instanced(troughGeometry(), mat, CAP.trough),
    cow: instanced(lyingCowGeometry(), mat, CAP.cow), sheep: instanced(lyingSheepGeometry(), mat, CAP.sheep), horse: instanced(lyingHorseGeometry(), mat, CAP.horse),
    goatS: instanced(goatGeometry(false), mat, CAP.goatS), goatL: instanced(goatGeometry(true), mat, CAP.goatL),
    goose: instanced(gooseGeometry(), mat, CAP.bird), lapwing: instanced(lapwingGeometry(), mat, CAP.bird), heron: instanced(heronGeometry(), mat, 24),
    fly: instanced(gooseGeometry(), mat, CAP.flyBody), flyW: instanced(wingGeometry(0.62, 0.26), wingMat, CAP.wing),
    flyS: instanced(smallBirdGeometry(), mat, 60), flySW: instanced(wingGeometry(0.22, 0.12), wingMat, 120),
  };
  for (const m of Object.values(M)) group.add(m);   // de opwarm van de programma's doet de ouder (parcelambience3d.js warmt zijn hele groep)
  const S = { fields: new WeakMap(), vis: null, goats: [], pumps: [], flocks: new Map(), t: 0, gullKey: null, view: { x: 0, y: 0 }, tH: 0, stats: {} };
  const ground = (x, y) => (env.groundAt ? env.groundAt(x, y) : 0);
  const put = (mesh, i, x, y, z, yaw, sx = 1, sy = 1, sz = 1, col = null, pitch = 0) => {
    q4.setFromEuler(e4.set(0, -yaw, pitch, 'YXZ'));
    m4.compose(p3.set(x, y, z), q4, s3.set(sx, sy, sz));
    mesh.setMatrixAt(i, m4);
    if (col !== null) mesh.setColorAt(i, c3.setHex(col));
  };
  // golf3-p27: (nieuw gemaakte meshes blijven zichtbaar tot de eerste flush: de opwarm van de programma's in parcelambience3d.js
  // slaat onzichtbare meshes over) een lege mesh is onzichtbaar en uploadt niets (de 24 meshes gingen elk beeld door de renderlijst en kregen een volle
  // bufferSubData, ook met telling 0); een mesh met instanties uploadt alleen de eerste `count` (markInstancesDirty)
  const flush = (...ms) => {
    for (const o of ms) {
      const c = o.count;
      o.visible = c > 0;
      if (c === 0) continue;
      markInstancesDirty(o.instanceMatrix, c);
      if (o.instanceColor) markInstancesDirty(o.instanceColor, c);
    }
  };

  // het veld van een ontwerp (gecachet per ontwerp; een nieuw ontwerp na krimp of wissen rekent opnieuw)
  const fieldOf = (d) => {
    if (!d) return null;
    let f = S.fields.get(d);
    if (f === undefined) { f = F.fieldDesign(d, null, env.blocked ? (x, y, m) => env.blocked(x, y, m) : null); S.fields.set(d, f); }
    return f;
  };
  const COAT = { cow: [0xffffff, 0xf2e8e0, 0xe8e8e8], sheep: [0xffffff, 0xeee8da, 0x8d857a], horse: [0x8a4f2a, 0x2a2522, 0x6b4128, 0xb8b4aa, 0x9c6a3a], goat: [0xffffff, 0xd9c8a8, 0xa87c58, 0x4a403a] };

  // Alles wat stil staat (hekken, palen, gebouwen, liggende dieren, drinkbakken, sloten): hoogstens eens per tik of bij krimp. list: [{ d, sh }]
  function rebuild(list, view, tH) {
    S.view = { x: view.x, y: view.y }; S.tH = tH;
    const n = { ditch: 0, post: 0, rail: 0, pole: 0, wire: 0, shelter: 0, silo: 0, barn: 0, rick: 0, pump: 0, trough: 0, cow: 0, sheep: 0, horse: 0, goatS: 0, goatL: 0, goose: 0, lapwing: 0, heron: 0 };
    const rest = F.restFraction(tH % 24);
    const near = (x, y, r) => Math.hypot(x - view.x, y - view.y) < r;
    S.vis = { goats: [], pumps: [], birds: [] };
    const sorted = list.map((e) => ({ ...e, f: fieldOf(e.d) })).filter((e) => e.f && e.sh > 0)
      .sort((a, b) => Math.hypot(a.d.plots[0].cx - view.x, a.d.plots[0].cy - view.y) - Math.hypot(b.d.plots[0].cx - view.x, b.d.plots[0].cy - view.y));
    for (const { d, f, sh } of sorted) {
      for (const t of f.ditches) {
        if (n.ditch >= CAP.ditch || !near(t.x, t.y, R_DITCH)) continue;
        put(M.ditch, n.ditch, t.x, ground(t.x, t.y) + 0.07, t.y, t.ang, t.len * sh, 1, t.w * sh, 0x3b6670); n.ditch++;
      }
      for (const fe of f.fences) {
        if (!near(fe.posts[0][0], fe.posts[0][1], R_FENCE)) continue;
        if (n.post + fe.posts.length > CAP.post || n.rail + fe.rails.length * 2 > CAP.rail) continue;
        for (const [x, y] of fe.posts) { put(M.post, n.post, x, ground(x, y), y, 0, sh, sh, sh, 0xffffff); n.post++; }
        for (const [x0, y0, x1, y1] of fe.rails) {
          const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, g = ground(mx, my), ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
          for (const h of [0.5, 0.95]) { put(M.rail, n.rail, x0, g + h * sh, y0, ang, len * sh, sh, sh, 0xffffff); n.rail++; }
        }
      }
      for (const [x, y] of f.poles) { if (n.pole < CAP.pole && near(x, y, R_POLE)) { put(M.pole, n.pole, x, ground(x, y), y, d.a, sh, sh, sh, 0xffffff); n.pole++; } }
      for (const [x0, y0, x1, y1] of f.wires) {
        if (!near(x0, y0, R_POLE) || n.wire + 2 > CAP.wire) continue;
        const ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0), nx = -Math.sin(ang) * 0.85, ny = Math.cos(ang) * 0.85;
        for (const s of [-1, 1]) {
          const ax = x0 + nx * s, ay = y0 + ny * s, bx = x1 + nx * s, by = y1 + ny * s, ya = ground(ax, ay) + (F.POLE_H - 0.1) * sh, yb = ground(bx, by) + (F.POLE_H - 0.1) * sh;
          put(M.wire, n.wire, ax, ya, ay, ang, len * sh, sh, sh, 0xffffff, Math.atan2(yb - ya, len)); n.wire++;
        }
      }
      for (const [k, key, cap, sc] of [['shelter', 'shelters', CAP.shelter, 1], ['silo', 'silos', CAP.silo, 0.7], ['barn', 'barns', CAP.barn, 1], ['rick', 'ricks', CAP.rick, 1], ['pump', 'pumps', CAP.pump, 1]]) {
        for (const o of f[key]) {
          if (n[k] >= cap || !near(o.x, o.y, R_BUILD)) continue;
          put(M[k], n[k], o.x, ground(o.x, o.y), o.y, o.ang, sc * sh, sc * sh, sc * sh, 0xffffff);
          if (k === 'pump') S.vis.pumps.push({ i: n.pump, x: o.x, y: ground(o.x, o.y) + 8.35 * sh, z: o.y, ang: o.ang, sh });
          n[k]++;
        }
      }
      for (const t of f.troughs) {   // de bakken van de paarden tekent parcelambience3d.js zelf
        if (n.trough < CAP.trough && near(t.x, t.y, R_TROUGH)) { put(M.trough, n.trough, t.x, ground(t.x, t.y), t.y, t.ang, sh, sh, sh, 0xffffff); n.trough++; }
      }
      for (const l of f.lying) {
        const k = l.kind, cap = CAP[k];
        if (n[k] >= cap || !near(l.x, l.y, R_LIE)) continue;
        const grow = clamp((rest - l.th) / 0.06, 0, 1) * sh;
        if (grow <= 0) continue;
        const set = COAT[k], col = set[Math.floor(l.tint * 997) % set.length];
        put(M[k], n[k], l.x, ground(l.x, l.y), l.y, l.ang, l.size * grow, l.size * grow, l.size * grow, col); n[k]++;
      }
      for (const g of f.goats) if (near(g.x, g.y, R_GOAT)) S.vis.goats.push({ g, sh, col: COAT.goat[Math.floor(g.phase * 100) % COAT.goat.length] });
      for (const b of f.birds) if (near(b.x, b.y, R_BIRD)) S.vis.birds.push({ b, sh, id: b.plot ? b.plot + '|' + b.kind : d.id + '|heron' });
    }
    for (const [k, c] of Object.entries(n)) if (M[k]) M[k].count = c;
    flush(M.ditch, M.post, M.rail, M.pole, M.wire, M.shelter, M.silo, M.barn, M.rick, M.pump, M.trough, M.cow, M.sheep, M.horse);
    S.stats = { ...n, rest: +rest.toFixed(2), goats: S.vis.goats.length, birdFlocks: S.vis.birds.length };
  }

  // Wat beweegt: geiten, het rad van de windpomp en de vogels (op de grond, opgevlogen, in een V, meeuwen bij een ploeger). Elke beeldstap; alles begrensd.
  const flapOf = (t, ph) => Math.sin((t * 11 + ph) * 1.0) * 0.9;
  function frame(dt, view, tH, farmers = []) {
    S.t += dt; S.view = { x: view.x, y: view.y }; S.tH = tH;
    if (!S.vis) { for (const k of ['goatS', 'goatL', 'goose', 'lapwing', 'heron', 'fly', 'flyW', 'flyS', 'flySW']) { M[k].count = 0; M[k].visible = false; } return; }
    const rest = F.restFraction(tH % 24);
    // geiten: staan of lopen (functie van de speltijd), liggen als het warm is
    let ns = 0, nl = 0;
    for (const { g, sh, col } of S.vis.goats) {
      const p = F.goatAt(g, tH), y = ground(p.x, p.y);
      if (rest > g.th) { if (nl < CAP.goatL) { put(M.goatL, nl, g.x, ground(g.x, g.y), g.y, g.ang, g.size * sh, g.size * sh, g.size * sh, col); nl++; } }
      else if (ns < CAP.goatS) { put(M.goatS, ns, p.x, y, p.y, p.ang, g.size * sh, g.size * sh, g.size * sh, col, p.moving ? 0 : -0.1 * Math.max(0, Math.sin(S.t * 0.9 + g.phase))); ns++; }
    }
    M.goatS.count = ns; M.goatL.count = nl; flush(M.goatS, M.goatL);
    // het rad van de windpomp
    let np = 0;
    for (const w of S.vis.pumps) { const a = tH * 60 * 1.4; q4.setFromAxisAngle(UP, -w.ang).multiply(qa.setFromAxisAngle(XAXIS, a)); m4.compose(p3.set(w.x + Math.cos(w.ang) * 0.5, w.y, w.z + Math.sin(w.ang) * 0.5), q4, s3.set(w.sh, w.sh, w.sh)); M.rotor.setMatrixAt(np++, m4); }
    M.rotor.count = np; flush(M.rotor);
    // vogels: gewone staande vogels, opgevlogen vogels en V-ganzen delen de vliegmeshes
    const cnt = { goose: 0, lapwing: 0, heron: 0, fly: 0, flyW: 0, flyS: 0, flySW: 0 };
    const fly = (kind, x, y, z, ang, ph, size = 1, col = 0xffffff) => {
      const small = kind === 'small', body = small ? M.flyS : M.fly, wings = small ? M.flySW : M.flyW, k = small ? 'flyS' : 'fly', kw = small ? 'flySW' : 'flyW';
      if (cnt[k] >= body.instanceMatrix.count || cnt[kw] + 2 > wings.instanceMatrix.count) return;
      const fl = flapOf(S.t, ph), ws = small ? 0.9 : 0.75, base = ground(x, y);
      put(body, cnt[k], x, base + z + 0.4 * size * ws, y, ang, size * ws, size * ws, size * ws, col, -0.15); cnt[k]++;
      for (const side of [1, -1]) {
        q4.setFromAxisAngle(UP, -ang).multiply(qb.setFromAxisAngle(XAXIS, fl * side));
        m4.compose(p3.set(x, base + z + 0.55 * size * ws, y), q4, s3.set(size * ws, 1, side * size * ws));
        wings.setMatrixAt(cnt[kw], m4); wings.setColorAt(cnt[kw], c3.setHex(col === 0xffffff ? (small ? 0x2a3a34 : 0x7a7468) : col)); cnt[kw]++;
      }
    };
    const seen = new Set();
    for (const { b, sh, id } of S.vis.birds) {
      seen.add(id);
      let fs = S.flocks.get(id);
      if (!fs) { fs = { scared: false, t0: 0, away: 0 }; S.flocks.set(id, fs); }
      const dist = Math.hypot(b.x - view.x, b.y - view.y);
      if (!fs.scared && dist < SCARE_R) { fs.scared = true; fs.t0 = S.t; fs.dx = b.x - view.x; fs.dy = b.y - view.y; const l = Math.hypot(fs.dx, fs.dy) || 1; fs.dx /= l; fs.dy /= l; }
      if (fs.scared && S.t - fs.t0 > BACK_S && dist > SCARE_R * 2) fs.scared = false;
      const age = S.t - fs.t0;
      for (let i = 0; i < b.n; i++) {
        const h = hash01(b.seed * 0.001 + i * 7.1), ox = (hash01(h * 31) - 0.5) * 7, oy = (hash01(h * 57) - 0.5) * 7;
        const x = b.x + ox, y = b.y + oy, big = b.kind === 'goose', kindMesh = b.kind;
        if (fs.scared) {
          if (age < SCARE_S) {   // op en weg, van je af, met een boog omhoog
            const sp = (big ? 6 : 8) * (0.8 + 0.4 * h), up = Math.min(9 + 6 * h, age * 4.5);
            const dir = Math.atan2(fs.dy + (h - 0.5) * 0.7, fs.dx + (hash01(h * 9) - 0.5) * 0.7);
            fly(big ? 'big' : 'small', x + Math.cos(dir) * sp * age, y + Math.sin(dir) * sp * age, up, dir, h * 6.28 + i, big ? 1 : 1, 0xffffff);
          }
          continue;
        }
        const w = b.kind === 'heron' ? M.heron : M[kindMesh];
        const c = cnt[kindMesh]++;
        if (c >= w.instanceMatrix.count) { cnt[kindMesh]--; continue; }
        const peck = b.kind === 'heron' ? 0 : Math.max(0, Math.sin(S.t * 1.7 + h * 20)) * 0.45;
        put(w, c, x, ground(x, y), y, h * 6.28, sh, sh, sh, b.kind === 'goose' ? [0xffffff, 0xe8e0d0, 0xd0c8b8][i % 3] : 0xffffff, -peck);
      }
    }
    if (S.flocks.size) for (const id of [...S.flocks.keys()]) if (!seen.has(id)) S.flocks.delete(id);
    // ganzen in een V hoog in de lucht (alleen 's ochtends en aan het eind van de middag)
    for (const fl of F.skyFlocks(view, tH)) {
      if (Math.hypot(fl.x - view.x, fl.y - view.y) > R_SKY) continue;
      const form = F.vFormation(fl.n), c = Math.cos(fl.ang), s = Math.sin(fl.ang);
      form.forEach((f2, i) => fly('big', fl.x + c * f2.dx - s * f2.dy, fl.y + s * f2.dx + c * f2.dy, fl.z + Math.sin(S.t * 0.5 + i) * 0.4, fl.ang, fl.phase + i * 0.7, 1.0, 0xffffff));
    }
    // meeuwen achter een trekker die ploegt of oogst
    for (const f of farmers) {
      if (f.work !== 'ploegen' && f.work !== 'oogsten') continue;
      if (Math.hypot(f.x - view.x, f.y - view.y) > R_BUILD) continue;
      F.gullsAround(f.x, f.y, tH, 5, f.key).forEach((g, i) => fly('small', g.x, g.y, g.z, g.ang, i * 1.3, 1.1, 0xf4f4f0));
    }
    M.goose.count = cnt.goose; M.lapwing.count = cnt.lapwing; M.heron.count = cnt.heron; M.fly.count = cnt.fly; M.flyW.count = cnt.flyW; M.flyS.count = cnt.flyS; M.flySW.count = cnt.flySW;
    flush(M.goose, M.lapwing, M.heron, M.fly, M.flyW, M.flyS, M.flySW);
    S.stats.flying = cnt.fly + cnt.flyS; S.stats.groundBirds = cnt.goose + cnt.lapwing + cnt.heron;
  }

  function clear() {
    for (const m of Object.values(M)) { m.count = 0; m.visible = false; }
    S.vis = null; S.flocks.clear(); S.fields = new WeakMap();
  }
  function dispose() { clear(); parent.remove(group); }
  return { group, rebuild, frame, clear, dispose, fieldOf, stats: () => ({ ...S.stats }), _meshes: M, _state: S };
}
