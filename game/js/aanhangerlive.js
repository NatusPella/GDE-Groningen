// De aanhanger in het spel (#1628, B15; regels in aanhangerkoppel.js): X op een trekker of quad buiten het boerenwerk koppelt of ontkoppelt hem, en elk beeld volgt
// de aanhanger zijn voertuig. Het beeld is een kale platte kar (vlonder, twee wielen, dissel) in één groep per voertuig; geen botsvorm.
// Samen spelen: koppelen doet wie het spel opende op zijn eigen voertuig; de kar gaat als stukje (coopextra.js MISC_KARREN) naar de gasten, die hem tekenen.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, disposeObject } from './scene3d.js';
import { hoofdspeler } from './spelersregister.js';
import { wisselAanhanger, stapAanhanger, kanAanhanger } from './aanhangerkoppel.js';
import { dsWereld } from './worldpalette.js';

const karren = new Map();   // voertuig -> THREE.Group

export function bouwKar() {
  const g = new THREE.Group();
  const hout = new THREE.MeshStandardMaterial({ color: dsWereld(0x8a6a3b), roughness: 0.9 }), staal = new THREE.MeshStandardMaterial({ color: dsWereld(0x3b4046), roughness: 0.7 });
  const vlonder = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.6), hout); vlonder.position.set(-0.1, 0.55, 0); g.add(vlonder);
  for (const z of [-0.8, 0.8]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 10), staal); w.rotation.x = Math.PI / 2; w.position.set(0, 0.4, z * 1.03); g.add(w); }
  const dissel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), staal); dissel.position.set(1.0, 0.5, 0); g.add(dissel);
  g.userData.own = true;
  return g;
}

// main.js, elk beeld.
export function updateAanhangers(dt, world) {
  const scene = getScene();
  const p = hoofdspeler(world);
  const v0 = p && p.inVehicle;
  if (v0 && kanAanhanger(v0) && world.input && world.input.wasPressed && world.input.wasPressed('x')) {
    world.input.consume('x');
    const r = wisselAanhanger(v0);
    if (r.msg) world.addMessage(r.msg, 3);
  }
  for (const v of world.vehicles || []) {
    if (!v.aanhanger && !karren.has(v)) continue;
    const r = v.aanhanger ? stapAanhanger(v, dt) : null;
    if (r && r.tip && v === v0) world.addMessage(r.tip, 3.5, { kind: 'tip', key: 'aanhanger' });
    let kar = karren.get(v);
    if (!v.aanhanger) { if (kar) { kar.removeFromParent(); disposeObject(kar); karren.delete(v); } continue; }
    if (!scene) continue;
    if (!kar) { kar = bouwKar(); karren.set(v, kar); scene.add(kar); }
    kar.position.set(v.aanhanger.x, v.z || 0, v.aanhanger.y);
    kar.rotation.y = -v.aanhanger.angle;
    kar.visible = !v.hideInScene;
  }
  for (const [v, kar] of karren) if (!(world.vehicles || []).includes(v)) { kar.removeFromParent(); disposeObject(kar); karren.delete(v); }
}
