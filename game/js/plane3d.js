// 3D-kant van het arcade-vliegtuig (planeflight.js): een low-poly tweezitter
// "Kist Kees", +x is voorwaarts, wielen op y = 0. Alleen THREE.
//
// #851/#853 (fixronde): de vleugel lag op y=2,0 en de glazen kap op y=2,2, waardoor de
// vleugel als een horizontale plaat dwars door de cockpitkap liep. De kap staat nu vóór
// de vleugel op de romptop en de vleugel ligt op de romptop, zodat ze elkaar niet raken
// (kap x 1,15-2,25 boven de romp; vleugel x -0,4-1,1 op y 2,10-2,22). Het glas is
// lichter en doorzichtiger zodat de kap niet meer als een donkere doos oogt. De wielen
// hangen op hun straal (onderkant op de grond) met een poot naar de romp; het staartwiel
// heeft een eigen poot, anders zweefde het 28 cm boven de baan.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export function buildPlaneMesh(v) {
  const wrecked = !!v.wrecked;
  const paint = new THREE.Color((v.model && v.model.color) || '#e9e4d3');
  if (wrecked) paint.set(0x2a2a2a);
  const body = new THREE.MeshLambertMaterial({ color: paint });
  const accent = new THREE.MeshLambertMaterial({ color: wrecked ? 0x1a1a1a : 0xd2552b });
  // #851: lichter en doorzichtiger; met 0,8 dekking en een donkerblauwe kleur leek de
  // cockpitkap een dichte doos in plaats van glas.
  const glass = wrecked
    ? new THREE.MeshLambertMaterial({ color: 0x1c1d20 })
    : new THREE.MeshLambertMaterial({ color: 0x9fbed2, transparent: true, opacity: 0.42, depthWrite: false });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1c1d20 });
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  // romp: y 0,8-2,10
  add(new THREE.BoxGeometry(6.8, 1.3, 1.3), body, 0, 1.45, 0);
  // #851: een zichtbare rode neusband onder de neus (de oude accent-box lag volledig
  // ín de romp en was onzichtbaar)
  add(new THREE.BoxGeometry(1.5, 0.5, 1.36), accent, 2.55, 1.06, 0);
  // cockpitkap op de romptop, vóór de vleugel (x 1,15-2,25; y 2,06-2,50)
  add(new THREE.BoxGeometry(1.1, 0.44, 1.0), glass, 1.7, 2.28, 0);
  // vleugel op de romptop (x -0,4-1,1; y 2,11-2,23), dus niet meer door de kap
  add(new THREE.BoxGeometry(1.5, 0.12, 10.6), body, 0.35, 2.17, 0);
  // stabilo + kielvlak achterop
  add(new THREE.BoxGeometry(1.0, 0.1, 3.8), body, -3.2, 1.7, 0);
  add(new THREE.BoxGeometry(1.0, 1.3, 0.12), accent, -3.2, 2.4, 0);
  const prop = new THREE.Group();
  prop.position.set(3.55, 1.45, 0);
  prop.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.2), dark));
  g.add(prop);
  g.userData.prop = prop;
  // #853: neuswielen op hun straal (0.35) met een poot naar de romp; het staartwiel op
  // zijn straal (0.22) met een staartpoot, anders hingen ze 5 resp. 28 cm boven de grond.
  for (const z of [-0.7, 0.7]) {
    add(new THREE.BoxGeometry(0.06, 0.5, 0.06), dark, 0.9, 0.6, z);
    add(new THREE.CylinderGeometry(0.35, 0.35, 0.22, 8), dark, 0.9, 0.35, z, Math.PI / 2, 0, 0);
  }
  add(new THREE.BoxGeometry(0.06, 0.56, 0.06), dark, -2.9, 0.52, 0);
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 8), dark, -2.9, 0.22, 0, Math.PI / 2, 0, 0);
  return g;
}
