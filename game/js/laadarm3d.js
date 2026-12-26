// De beweegbare delen van de laadmachine: de arm draait om zijn scharnier op het achterframe, de bak om het eind van de arm
// (hij blijft vlak als de arm omhoog gaat) en de twee hefcilinders rekken mee.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder } from './pixelart3d.js';
import { C } from './vehicle_shapes.js';

const SCHARNIER = [-0.15, 1.75],
  BAKPUNT = [1.55, 0.88]; // gelijk aan de arm in vehicle_farm.js
const VOET = [0.5, 0.82, 0.55],
  OOG = [0.55, 1.28, 0.74]; // de hefcilinder: op het frame en op de arm
let stang = null;

// Een cilinder van lengte 1 langs y; per stand geschaald.
function stangGeo() {
  if (!stang) {
    const B = new GeoBuilder(3);
    B.geo(new THREE.CylinderGeometry(0.055, 0.055, 1, 8), null, C.CHROME);
    B.geo(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8).translate(0, -0.25, 0), null, C.DARK);
    stang = B.build();
    stang.userData.shared = true;
  }
  return stang;
}

export function maakLaadarm(body, geo, mats, ud) {
  const arm = new THREE.Group(),
    bak = new THREE.Group();
  arm.position.set(SCHARNIER[0], SCHARNIER[1], 0);
  const armMesh = new THREE.Mesh(geo.arm, mats);
  armMesh.position.set(-SCHARNIER[0], -SCHARNIER[1], 0);
  bak.position.set(BAKPUNT[0] - SCHARNIER[0], BAKPUNT[1] - SCHARNIER[1], 0);
  const bakMesh = new THREE.Mesh(geo.bak, mats);
  bakMesh.position.set(-BAKPUNT[0], -BAKPUNT[1], 0);
  bak.add(bakMesh);
  arm.add(armMesh, bak);
  body.add(arm);
  const cilinders = [1, -1].map((s) => {
    const m = new THREE.Mesh(stangGeo(), mats);
    body.add(m);
    return { m, s };
  });
  const y = new THREE.Vector3(0, 1, 0),
    richting = new THREE.Vector3();
  let vorige = '';
  ud.zetArm = (hoek, kantel) => {
    const sleutel = `${hoek}|${kantel}`;
    if (sleutel === vorige) return;
    vorige = sleutel;
    arm.rotation.z = hoek;
    bak.rotation.z = kantel - hoek;
    const c = Math.cos(hoek),
      sn = Math.sin(hoek),
      dx = OOG[0] - SCHARNIER[0],
      dy = OOG[1] - SCHARNIER[1];
    const ox = SCHARNIER[0] + dx * c - dy * sn,
      oy = SCHARNIER[1] + dx * sn + dy * c;
    for (const { m, s } of cilinders) {
      richting.set(ox - VOET[0], oy - VOET[1], s * (OOG[2] - VOET[2]));
      m.scale.set(1, richting.length(), 1);
      m.position.set((ox + VOET[0]) / 2, (oy + VOET[1]) / 2, (s * (OOG[2] + VOET[2])) / 2);
      m.quaternion.setFromUnitVectors(y, richting.normalize());
    }
  };
  ud.zetArm(0, 0);
}
