// M09 "Heel aankomen" (#955): de zestig eieren staan zichtbaar in kratten achter het voertuig. Alleen beeld: de eiermeter in
// missions.js blijft de regel. Eén mesh (één tekenaanroep): een bakje op de trekhaak met drie kratten eierdozen.
// Samen spelen: lokaal bij wie de stap draait; niets over het net en niets in voortgang of beloning.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder } from './pixelart3d.js';
import { getScene } from './scene3d.js';

const WOOD = 0x8a6a48, WOOD_DARK = 0x4a3e30, CARTON = 0xb8ad98, EGG = 0xf0e2c8;
let mat = null;

// lokale assen: x vooruit (het voertuig staat op +x), y omhoog, z opzij
export function eggCrateGeometry() {
  const B = new GeoBuilder(1);
  B.box(0, 0.62, 0, 0.8, 0.08, 1.5, WOOD_DARK);          // de bak
  B.box(0.5, 0.62, 0, 0.3, 0.07, 0.12, WOOD_DARK);       // de arm naar de trekhaak
  for (const [z, y] of [[-0.38, 0.66], [0.38, 0.66], [0, 0.99]]) {
    B.box(0, y + 0.02, z, 0.66, 0.04, 0.68, WOOD);
    for (const s of [-1, 1]) { B.box(s * 0.31, y + 0.15, z, 0.04, 0.22, 0.68, WOOD); B.box(0, y + 0.15, z + s * 0.32, 0.58, 0.22, 0.04, WOOD); }
    B.box(0, y + 0.13, z, 0.56, 0.18, 0.58, CARTON);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) B.box(-0.2 + i * 0.133, y + 0.25, z - 0.2 + j * 0.133, 0.08, 0.08, 0.08, EGG);
  }
  return B.build();
}

// Zet de kratten achter voertuig v; maakt ze de eerste keer. Geeft de mesh terug (of null zonder scene).
export function showEggCrates(mesh, v, groundZ, scene = getScene()) {
  if (!scene || !v) return mesh;
  if (!mesh) {
    mat = mat || new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    mesh = new THREE.Mesh(eggCrateGeometry(), mat);
    mesh.name = 'eierkratten';
    mesh.castShadow = true;
    scene.add(mesh);
  }
  const back = ((v.model && v.model.len) || 4) / 2 + 0.4;
  mesh.position.set(v.x - Math.cos(v.angle) * back, groundZ, v.y - Math.sin(v.angle) * back);
  mesh.rotation.y = -v.angle;
  return mesh;
}

export function removeEggCrates(mesh) {
  if (!mesh) return null;
  if (mesh.parent) mesh.parent.remove(mesh);
  mesh.geometry.dispose();
  return null;
}
