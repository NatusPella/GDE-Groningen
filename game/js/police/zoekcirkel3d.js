// De zoekcirkel van de politiehelikopter overdag in beeld (#1624, maten in zoekcirkel.js): één plat ring-mesh op de grond, hergebruikt, geen nieuwe objecten per beeld.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { zoekcirkel } from './zoekcirkel.js';
import { reducedMotion } from '../motion.js';

let ring = null;

// scene: de THREE-scene; heli: world.policeHeli of null; nacht: 0..1; cam: de camera; hoogte(x, y): de grondhoogte; t: de spelklok.
export function zetZoekcirkel(scene, heli, nacht, cam, hoogte, t) {
  if (!scene) return;
  const c = heli ? zoekcirkel({ heli, nacht, camera: cam ? { x: cam.position.x, y: cam.position.z } : null, stil: reducedMotion(), t }) : null;
  if (!c) { if (ring) ring.visible = false; return; }
  if (!ring) {
    ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xf0d24a, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    ring.name = 'zoekcirkel'; ring.rotation.x = -Math.PI / 2; ring.renderOrder = 3; ring.frustumCulled = false;
    scene.add(ring);
  }
  ring.material.color.setHex(c.kleur);
  ring.material.opacity = c.alpha;
  ring.position.set(c.x, (hoogte ? hoogte(c.x, c.y) : 0) + 0.2, c.y);
  ring.scale.set(c.r, c.r, 1);
  ring.visible = true;
}
