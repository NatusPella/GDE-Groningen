// Kwaliteitsronde 0.70 (S11b, #1478): de markering van het voertuig dat E (of Y op de controller) pakt.
// Vier hoekhaken op de grond rond de romp, in de kleur van de E-hint, zacht pulserend. Zo zie je bij twee
// voertuigen naast elkaar welke je instapt, ook als de hint bij de deur half achter de ander valt.
// Eén mesh met één geometrie (acht platte balkjes), opnieuw gevuld als het voertuig wisselt: één draw call.
// Samen spelen: lokaal per speler; elke speler ziet alleen zijn eigen markering (geen netwerkbericht).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { WATER_Y } from '../util.js';

const COLOR = 0xffd24a;
const BAR = 0.09;    // m breed
const LIFT = 0.05;   // m boven de grond, tegen z-fighting
const MARGIN = 0.25; // m buiten de romp

// De acht balkjes van de haken in het vlak van het voertuig (x langs, z dwars): [cx, cz, breedte langs, breedte dwars].
export function markerBars(v) {
  const hl = (v.halfLen || 1) + MARGIN, hw = (v.halfWid || 0.5) + MARGIN;
  const armL = Math.min(1.2, hl * 0.45), armW = Math.min(0.9, hw * 0.6);
  const out = [];
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    out.push([sx * (hl - armL / 2), sz * hw, armL, BAR]);
    out.push([sx * hl, sz * (hw - armW / 2), BAR, armW]);
  }
  return out;
}

// De hoogte van de grond onder het voertuig in de scène (zelfde regel als de voertuigmesh in scene3d.js).
export function markerY(v) {
  return (v.isBoat ? WATER_Y + (v._lift || 0) + 0.35 : (v.z || 0)) + LIFT;
}

let mesh = null, mat = null, pos = null, shownFor = null, shownLen = 0, t = 0;

function build(scene) {
  mat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const geo = new THREE.BufferGeometry();
  pos = new Float32Array(8 * 6 * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'instapmarkering';
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
}

function layout(v) {
  let i = 0;
  const put = (x, z) => { pos[i++] = x; pos[i++] = 0; pos[i++] = z; };
  for (const [cx, cz, lx, lz] of markerBars(v)) {
    const x0 = cx - lx / 2, x1 = cx + lx / 2, z0 = cz - lz / 2, z1 = cz + lz / 2;
    put(x0, z0); put(x1, z0); put(x1, z1);
    put(x0, z0); put(x1, z1); put(x0, z1);
  }
  mesh.geometry.attributes.position.needsUpdate = true;
}

// v: het voertuig dat de E-hint nu aanwijst, of null. scene: de THREE-scene (scene3d.js getScene).
export function updateEnterMarker(scene, v, dt) {
  if (!v) { if (mesh) mesh.visible = false; shownFor = null; return; }
  if (!scene) return;
  if (!mesh) build(scene);
  if (mesh.parent !== scene) scene.add(mesh);
  if (shownFor !== v || shownLen !== v.halfLen) { if (shownFor !== v) t = 0; layout(v); shownFor = v; shownLen = v.halfLen; }
  t += dt || 0;
  mesh.position.set(v.x, markerY(v), v.y);
  mesh.rotation.y = -v.angle;
  // even groter bij het verschijnen, daarna zacht pulseren
  const pop = t < 0.18 ? 1.12 - (t / 0.18) * 0.12 : 1;
  mesh.scale.set(pop, 1, pop);
  mat.opacity = 0.65 + 0.25 * Math.sin(t * 5);
  mesh.visible = true;
}
