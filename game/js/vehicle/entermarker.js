// Kwaliteitsronde 0.70 (S11b, #1478): de markering van het voertuig dat E (of Y op de controller) pakt.
// Vier hoekhaken op de grond rond de romp, in de kleur van de E-hint, zacht pulserend. Zo zie je bij twee
// auto's naast elkaar welke je instapt, ook als de hint bij de deur half achter de ander valt.
// Samen spelen: lokaal per speler; elke speler ziet alleen zijn eigen markering (geen netwerkbericht).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { WATER_Y } from '../util.js';

const COLOR = 0xffd24a;
const BAR = 0.09;    // m breed
const LIFT = 0.05;   // m boven de grond, tegen z-fighting
const MARGIN = 0.25; // m buiten de romp

// Pure maat van de haken (scripts/entermarker_test.mjs): hoek-armlengtes passend bij de romp.
export function markerArms(v) {
  const hl = (v.halfLen || 1) + MARGIN, hw = (v.halfWid || 0.5) + MARGIN;
  return { hl, hw, armL: Math.min(1.2, hl * 0.45), armW: Math.min(0.9, hw * 0.6) };
}

// De hoogte van de grond onder het voertuig in de scène (zelfde regel als de voertuigmesh in scene3d.js).
export function markerY(v) {
  return (v.isBoat ? WATER_Y + (v._lift || 0) + 0.35 : (v.z || 0)) + LIFT;
}

let group = null, mat = null, bars = null, shownFor = null, shownLen = 0, t = 0;

function build(scene) {
  mat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.85, depthWrite: false, depthTest: true });
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  group = new THREE.Group();
  group.name = 'instapmarkering';
  group.renderOrder = 5;
  bars = [];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; m.frustumCulled = false; group.add(m); bars.push(m); }
  group.visible = false;
  scene.add(group);
}

function layout(v) {
  const { hl, hw, armL, armW } = markerArms(v);
  let i = 0;
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const along = bars[i++], across = bars[i++];
    along.scale.set(armL, 1, BAR); along.position.set(sx * (hl - armL / 2), 0, sy * hw);
    across.scale.set(BAR, 1, armW); across.position.set(sx * hl, 0, sy * (hw - armW / 2));
  }
}

// v: het voertuig dat de E-hint nu aanwijst, of null. scene: de THREE-scene (scene3d.js getScene).
export function updateEnterMarker(scene, v, dt) {
  if (!v) { if (group) group.visible = false; shownFor = null; return; }
  if (!scene) return;
  if (!group) build(scene);
  if (group.parent !== scene) scene.add(group);
  if (shownFor !== v || shownLen !== v.halfLen) { if (shownFor !== v) t = 0; layout(v); shownFor = v; shownLen = v.halfLen; }
  t += dt || 0;
  group.position.set(v.x, markerY(v), v.y);
  group.rotation.y = -v.angle;
  // even groter bij het verschijnen, daarna zacht pulseren
  const pop = t < 0.18 ? 1.12 - (t / 0.18) * 0.12 : 1;
  group.scale.set(pop, 1, pop);
  mat.opacity = 0.65 + 0.25 * Math.sin(t * 5);
  group.visible = true;
}
