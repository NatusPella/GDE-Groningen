// Zwevende plekbadges als één InstancedMesh (v077, #1460): een vierkant dat als een sprite naar de camera kijkt en in de vertexshader op en
// neer deint (aPhase per instantie). Eerst alleen voor de horecaplekken (horeca.js); nu gedeeld met de kaartautomaten van de stations
// (stationprops3d.js). Eén shader en één programmasleutel ('horeca-badge') voor allebei: elke laag heeft zijn eigen map (een eigen
// materiaal), het programma is hetzelfde. De badge staat 2,3 m boven de oorsprong van zijn instantie; wie hoger wil, legt de instantie hoger.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export const BADGE_Y = 2.3;
export const badgeTime = { value: 0 };
// de klok van de deining: sin(now / 650 + fase), zoals de oude sprites (modulo houdt de float klein)
export function tickBadgeTime() { badgeTime.value = (performance.now() / 650) % (Math.PI * 2000); }

function bobCompile(sh) {
  sh.uniforms.uBadgeTime = badgeTime;
  sh.vertexShader = 'uniform float uBadgeTime;\nattribute float aPhase;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 2.3 + sin(uBadgeTime + aPhase) * 0.06, 0.0, 1.0);
      mvPosition.xy += position.xy;
      gl_Position = projectionMatrix * mvPosition;`);
}
// Een badgemateriaal met deze map; alle badgematerialen delen hetzelfde programma.
export function bobBadgeMaterial(map) {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: true });
  m.onBeforeCompile = bobCompile;
  m.customProgramCacheKey = () => 'horeca-badge';
  return m;
}
