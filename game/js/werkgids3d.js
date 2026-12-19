// Gidslijn in beeld (#1633, meetkunde in werkgids.js): één plat lint op de grond, hergebruikt, dus geen nieuwe objecten per beeld.
// De toon wisselt van kleur en ook van breedte (goed is smal, ernaast breed), zodat het niet alleen aan kleur hangt (ui-taal, kleurenblind).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { gidsToon } from './werkgids.js';

const KLEUR = { goed: 0x7fd36b, bijna: 0xf0d24a, ernaast: 0xe8644a };
const BREEDTE = { goed: 0.18, bijna: 0.32, ernaast: 0.5 };
let lint = null;

function maak() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: KLEUR.goed, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.name = 'werkgids';
  m.rotation.order = 'YXZ';
  m.renderOrder = 3;
  m.frustumCulled = false;
  return m;
}

// scene: de THREE-scene; gids: de uitkomst van gidsLijn of null (verbergen); hoogte(x, y): de grondhoogte; tol: de tolerantie van de taak.
export function zetGids(scene, gids, hoogte, tol) {
  if (!scene) return;
  if (!gids) { if (lint) lint.visible = false; return; }
  if (!lint) { lint = maak(); scene.add(lint); }
  const toon = gidsToon(gids.across, tol);
  lint.material.color.setHex(KLEUR[toon]);
  const dx = gids.naar.x - gids.van.x, dy = gids.naar.y - gids.van.y;
  const len = Math.hypot(dx, dy) || 1;
  const mx = gids.van.x + dx / 2, my = gids.van.y + dy / 2;
  lint.rotation.set(-Math.PI / 2, Math.atan2(-dx, -dy), 0);   // plat, met de lange kant (lokaal Y) langs de rij; volgorde YXZ
  lint.position.set(mx, (hoogte ? hoogte(mx, my) : 0) + 0.12, my);
  lint.scale.set(BREEDTE[toon], len, 1);
  lint.visible = true;
}
