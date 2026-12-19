// De meeuwenzwerm in beeld (#1633, vliegpatroon in meeuwzwerm.js): drie InstancedMeshes (romp, linker- en rechtervleugel) voor hoogstens MAX_MEEUWEN vogels,
// dus drie tekenaanroepen en geen nieuwe objecten per beeld. De vleugels klappen door te rollen om de lengteas. Alleen op het eigen scherm.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { MAX_MEEUWEN } from './meeuwzwerm.js';
import { dsWereld } from './worldpalette.js';

let romp = null, links = null, rechts = null;
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1);
const AS_Y = new THREE.Vector3(0, 1, 0), AS_X = new THREE.Vector3(1, 0, 0);

function maakVleugel(zijde) {
  // een platte driehoek vanaf de romp naar buiten (lokaal +x vooruit, z zijwaarts), zijde 1 of -1
  const g = new THREE.BufferGeometry();
  const v = new Float32Array([0.15, 0, 0, -0.2, 0, 0, -0.05, 0, zijde * 0.75]);
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

function bouw(scene) {
  const wit = new THREE.MeshBasicMaterial({ color: dsWereld(0xf2f4f6), side: THREE.DoubleSide });
  const grijs = new THREE.MeshBasicMaterial({ color: dsWereld(0xb9c0c7), side: THREE.DoubleSide });
  const kop = new THREE.SphereGeometry(0.16, 6, 4); kop.scale(2.0, 0.8, 0.8);
  romp = new THREE.InstancedMesh(kop, wit, MAX_MEEUWEN);
  links = new THREE.InstancedMesh(maakVleugel(-1), grijs, MAX_MEEUWEN);
  rechts = new THREE.InstancedMesh(maakVleugel(1), grijs, MAX_MEEUWEN);
  for (const m of [romp, links, rechts]) { m.name = 'meeuwzwerm'; m.frustumCulled = false; m.count = 0; m.userData.shared = true; scene.add(m); }
}

// scene: de THREE-scene; meeuwen: de uitkomst van zwermStap ([] of null verbergt); hoogte(x, y): de grondhoogte.
// In THREE is wereld-y de z-as; de koers is de rijrichting in dat vlak.
export function zetMeeuwen(scene, meeuwen, hoogte) {
  if (!scene) return;
  if (!meeuwen || !meeuwen.length) { if (romp) romp.count = links.count = rechts.count = 0; return; }
  if (!romp) bouw(scene);
  const n = Math.min(MAX_MEEUWEN, meeuwen.length);
  for (let i = 0; i < n; i++) {
    const b = meeuwen[i];
    p.set(b.x, (hoogte ? hoogte(b.x, b.y) : 0) + b.hoog, b.y);
    q.setFromAxisAngle(AS_Y, -b.koers);
    m4.compose(p, q, s1); romp.setMatrixAt(i, m4);
    const rol = (b.klap - 0.5) * 1.1;   // klap: -0,55 tot +0,55 rad rond de lengteas
    qr.setFromAxisAngle(AS_X, rol); m4.compose(p, q.clone().multiply(qr), s1); links.setMatrixAt(i, m4);
    qr.setFromAxisAngle(AS_X, -rol); m4.compose(p, q.clone().multiply(qr), s1); rechts.setMatrixAt(i, m4);
  }
  for (const m of [romp, links, rechts]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
}
