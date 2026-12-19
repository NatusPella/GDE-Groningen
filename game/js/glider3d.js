// Het zweefvliegtuig als model (#1693): een slank laagpoly toestel met lange vleugels, een glaskap en één wiel, in de stijl van de Kist (plane3d.js).
// Geen motor en geen propeller. Nog niet in beeld bekeken: maten zijn blind gekozen (spanwijdte 15 m, romp 7,4 m, neus naar +x).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { dsWereld } from './worldpalette.js';

export function buildGliderMesh(v) {
  const wrecked = !!v.wrecked;
  const paint = new THREE.Color((v.model && v.model.color) || '#f3f0e6');
  if (wrecked) paint.set(0x2a2a2a);
  const body = new THREE.MeshLambertMaterial({ color: paint });
  const accent = new THREE.MeshLambertMaterial({ color: wrecked ? 0x1a1a1a : 0xe0662c });
  const glass = wrecked ? new THREE.MeshLambertMaterial({ color: dsWereld(0x1c1d20) }) : new THREE.MeshLambertMaterial({ color: dsWereld(0x9fbed2), transparent: true, opacity: 0.45, depthWrite: false });
  const dark = new THREE.MeshLambertMaterial({ color: dsWereld(0x1c1d20) });
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  // romp: een conisch buis die naar de staart dunner wordt, met een afgeronde neus
  add(new THREE.CylinderGeometry(0.42, 0.14, 5.4, 10), body, -0.9, 0.78, 0, 0, 0, Math.PI / 2);          // voor dik (x+), achter dun (x-): de cilinder staat langs y, na rotz -90 graden wijst de brede kant naar +x
  add(new THREE.SphereGeometry(0.42, 10, 8), body, 1.78, 0.78, 0);                                            // neus
  add(new THREE.SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0.55, 0.98, 0).scale.set(2.0, 1.15, 0.95);   // de glaskap
  add(new THREE.BoxGeometry(0.12, 0.2, 0.62), dark, 1.35, 1.1, 0);                                            // instrumentenpaneel onder de kap
  // vleugels: lang en smal, licht omhoog gebogen (twee delen per kant) met gekleurde tippen
  for (const s of [1, -1]) {
    const binnen = add(new THREE.BoxGeometry(1.15, 0.09, 4.2), body, 0.15, 0.82, s * 2.1);
    binnen.rotation.x = s * 0.03;
    const buiten = add(new THREE.BoxGeometry(0.8, 0.07, 3.4), body, 0.2, 0.95, s * 5.4);
    buiten.rotation.x = s * 0.07;
    add(new THREE.BoxGeometry(0.62, 0.075, 0.6), accent, 0.25, 1.02, s * 7.2);
  }
  // staart: een T-staart met een hoge vin en een stabilo erbovenop
  add(new THREE.BoxGeometry(1.0, 1.35, 0.07), body, -3.45, 1.35, 0).rotation.z = 0.28;
  add(new THREE.BoxGeometry(0.75, 0.05, 2.6), body, -3.75, 2.0, 0);
  add(new THREE.BoxGeometry(0.4, 0.06, 0.4), accent, -3.6, 2.03, 1.2);
  // het ene wiel onder de romp en een staartskid
  const wiel = add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), dark, 0.25, 0.22, 0, Math.PI / 2, 0, 0);
  wiel.name = 'monowiel';
  add(new THREE.BoxGeometry(0.5, 0.06, 0.1), dark, -3.0, 0.62, 0);
  // zonder userData.parts: aircraftfx3d.js (schade-onderdelen van de Kist) slaat dit model over; er is geen gestel dat inklapt
  g.userData.gearUnits = [];
  g.userData.bodyMat = body; g.userData.paintMat = body;
  return g;
}
