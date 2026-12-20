// The props of the six generic rides (sidejob_bijbaan.js, kwaliteitsronde 0.70 #1481), from the shared prop register
// (propregister.js, propmodels3d.js): the bale wagon with round bales, a bale that slid off, the milk churns at the farm gate,
// a soup pot on the courier's bike and the school children at the stop. Built once here so the host (sidejob_rideworld.js) and a
// guest (coopextra3d.js, the temporary props of the host) draw exactly the same thing. Only the person meshes own geometry
// references; release them with releaseRideProp.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { vcMaterial, markShared } from './pixelart3d.js';
import { propGeometry } from './propmodels3d.js';
import { WAGENVLOER } from './erfgebouwen3d.js';
import { buildPersonMesh, releasePersonGeometry } from './models3d_people.js';

let propMat = null;
const mat = () => propMat || (propMat = markShared(vcMaterial({ roughness: 0.75 })));
const propMesh = (id) => new THREE.Mesh(propGeometry(id), mat());

// The bale wagon (balenwagen: drawbar towards +x, 6 m bed at WAGENVLOER) with up to BALEN_OP_WAGEN round bales: eight on the bed
// in two rows of four, two on top. setWagonBales hides the top ones first, as they slide off first.
export const BALEN_OP_WAGEN = 10;
export const WAGON_BAR = 4.45; // m from the wagon centre to the eye of the drawbar
const BAAL_R = 0.66;
const BAAL_PLEK = [
  [-2.25, 0, -0.62], [-0.9, 0, -0.62], [0.45, 0, -0.62], [1.8, 0, -0.62],
  [-2.25, 0, 0.62], [-0.9, 0, 0.62], [0.45, 0, 0.62], [1.8, 0, 0.62],
  [-1.57, 1.1, 0], [-0.22, 1.1, 0],
];
export function buildHayWagon(n = BALEN_OP_WAGEN) {
  const g = new THREE.Group();
  g.add(propMesh('balenwagen'));
  g.userData.balen = BAAL_PLEK.map(([x, y, z]) => {
    const b = propMesh('hooibaal');
    b.position.set(x, WAGENVLOER + y, z);
    g.add(b);
    return b;
  });
  setWagonBales(g, n);
  return g;
}
export function setWagonBales(g, n) {
  const balen = g && g.userData.balen;
  if (!balen) return;
  // the top two go first, then the bed from the back
  const volgorde = [9, 8, 0, 4, 1, 5, 2, 6, 3, 7];
  const weg = BALEN_OP_WAGEN - Math.max(0, Math.min(BALEN_OP_WAGEN, n | 0));
  balen.forEach((b) => { b.visible = true; });
  for (let k = 0; k < weg; k++) balen[volgorde[k]].visible = false;
}
// A bale on the road, rolled a bit so it does not look placed.
export function buildFallenBale(tilt = 0.25) {
  const g = new THREE.Group();
  const b = propMesh('hooibaal');
  b.rotation.x = tilt;
  g.add(b);
  return g;
}

// A milk churn standing upright with its lid on (melkbus lies along +x with the mouth at +x; busdeksel on top).
function buildMilkChurn() {
  const g = new THREE.Group();
  const bus = propMesh('melkbus');
  bus.rotation.z = Math.PI / 2;
  g.add(bus);
  const box = new THREE.Box3().setFromObject(bus);
  bus.position.y -= box.min.y;
  bus.position.x -= (box.min.x + box.max.x) / 2;
  bus.position.z -= (box.min.z + box.max.z) / 2;
  const deksel = propMesh('busdeksel');
  deksel.position.y = box.max.y - box.min.y - 0.02;
  g.add(deksel);
  return g;
}
// Three churns on the verge, a hand apart.
export function buildChurnGroup(n = 3) {
  const g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const c = buildMilkChurn();
    c.position.set((k - (n - 1) / 2) * 0.42, 0, (k % 2) * 0.12);
    g.add(c);
  }
  return g;
}

// A soup pot with a lid on the rear rack of the courier's bike (bike meshes: +x forward, rack at x -0.66).
export function buildSoupPot() {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xc9ccd0 });
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.26, 12), steel);
  pan.position.y = 0.13;
  g.add(pan);
  const deksel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 12), steel);
  deksel.position.y = 0.275;
  g.add(deksel);
  const knop = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshLambertMaterial({ color: 0x2a2a2a }));
  knop.position.y = 0.3;
  g.add(knop);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.04, 0.05), new THREE.MeshLambertMaterial({ color: 0xe4572e }));
  band.position.y = 0.2;
  g.add(band);
  g.userData.ownsGeometry = true;
  return g;
}

// A student: a person of the crowd at adult height with a backpack (no minors exist in the game, owner decision 19-12). Never a pedestrian (vehiclehit.js isMinorPed:
// the pedestrian pool is not used here), so nothing in the world can hit it; it only walks between the kerb and the bus door.
const KIND_SHIRTS = [0xe4572e, 0x2e86c1, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xe67e22];
export const KIND_SCHAAL = 1; // students are full-size adults
export function buildSchoolKid(seed = 1) {
  const g = new THREE.Group();
  const shirt = KIND_SHIRTS[Math.abs(seed | 0) % KIND_SHIRTS.length];
  const p = buildPersonMesh(shirt, 0xe0b48a, { seed: 9000 + (seed | 0), role: 'sporter' });
  p.scale.setScalar(KIND_SCHAAL);
  g.add(p);
  const tas = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.26), new THREE.MeshLambertMaterial({ color: KIND_SHIRTS[(Math.abs(seed | 0) + 3) % KIND_SHIRTS.length] }));
  tas.position.set(-0.13, 0.78, 0);
  g.add(tas);
  g.userData.person = p;
  g.userData.ownsGeometry = true;
  return g;
}

// Free what a prop owns (the person geometry references and its own small meshes); the shared prop geometry stays.
export function releaseRideProp(g) {
  if (!g) return;
  if (g.userData.person) releasePersonGeometry(g.userData.person);
  if (!g.userData.ownsGeometry) return;
  g.traverse((o) => {
    if (o === g.userData.person || !o.isMesh || (g.userData.person && isChildOf(o, g.userData.person))) return;
    if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
    if (o.material && o.material !== propMat && !(o.material.userData && o.material.userData.shared)) o.material.dispose();
  });
}
function isChildOf(o, parent) {
  for (let p = o.parent; p; p = p.parent) if (p === parent) return true;
  return false;
}
