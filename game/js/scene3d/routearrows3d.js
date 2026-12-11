// Routepijlen bij afslagen in de wereld (G41, besluit eigenaar 11-12): een klein low-poly pijlbord dat bij de volgende afslag van je
// route zweeft, in de routekleur, naar de kant waar je heen moet (DESIGN_SYSTEM.md: platte kleur, geen textuur, weinig vlakken).
// Waar de bochten liggen zegt routearrows.js (puur, dezelfde regel als de GPS-kaart); dit bestand zet alleen de pijlen neer.
//
// Prestaties (eis: geen meetbaar fps-verlies): één InstancedMesh voor alle pijlen (één draw call, ca. 40 driehoeken per pijl),
// gemaakt bij de eerste route en daarna hergebruikt. De route wordt hoogstens vier keer per seconde gelezen; een nieuwe pijlpositie
// alleen als er een andere bocht in beeld komt (arrowsKey). Per frame alleen de zweefbeweging van hoogstens twee matrices, zonder
// nieuwe objecten. Instellingen > Interface > Routepijlen bij afslagen zet ze uit (settings.routeArrows).
// Samen spelen: lokaal; ieder ziet de pijlen van zijn eigen route.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { turnsAhead, arrowsKey, ARROW_AHEAD_M, ARROW_MAX, ARROW_HEIGHT_M } from '../routearrows.js';

const READ_EVERY_S = 0.25;
const BOB_M = 0.08;
const ARROW_LEN = 1.7, ARROW_HIGH = 0.85, ARROW_THICK = 0.14;

let mesh = null;
let arrows = [];
let key = '';
let readT = READ_EVERY_S;
let bobT = 0;
const dummy = new THREE.Object3D();

// Een pijl die naar +x wijst, staand in het xy-vlak (y omhoog), met dikte langs z: van achter de bocht gezien wijst hij opzij.
function arrowGeometry() {
  const L = ARROW_LEN, H = ARROW_HIGH, sh = H * 0.42, head = L * 0.45;
  const s = new THREE.Shape();
  s.moveTo(-L / 2, -sh / 2);
  s.lineTo(L / 2 - head, -sh / 2);
  s.lineTo(L / 2 - head, -H / 2);
  s.lineTo(L / 2, 0);
  s.lineTo(L / 2 - head, H / 2);
  s.lineTo(L / 2 - head, sh / 2);
  s.lineTo(-L / 2, sh / 2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: ARROW_THICK, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -ARROW_THICK / 2);
  return g;
}

function ensureMesh(scene) {
  if (mesh) { if (!mesh.parent) scene.add(mesh); return mesh; }
  const mat = new THREE.MeshBasicMaterial({ color: 0xf9c80e, transparent: true, opacity: 0.82, depthWrite: false });
  mesh = new THREE.InstancedMesh(arrowGeometry(), mat, ARROW_MAX);
  mesh.name = 'routepijlen';
  mesh.count = 0;
  mesh.frustumCulled = false; // twee kleine pijlen; de bounding sphere van een InstancedMesh volgt de instanties niet
  mesh.renderOrder = 2;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

export function hideRouteArrows3D() {
  if (mesh) { mesh.visible = false; mesh.count = 0; }
  arrows = [];
  key = '';
}

function groundZ(map, x, y, z0) {
  if (!map || !map.surfaceAt || !(map.elev && map.elev.has)) return 0;
  try {
    const z = map.surfaceAt(x, y, { z: z0, ribbon: map.ribbonAt ? map.ribbonAt(x, y, z0) : null }).z;
    return Number.isFinite(z) ? z : 0;
  } catch (e) { return 0; }
}

// on: de instelling staat aan en er is een grondroute (geen lucht, water of film); getAhead(m) = routing.js getRouteAhead
export function updateRouteArrows3D(scene, dt, on, route, getAhead, world, z0, color) {
  if (!scene) return;
  if (!on || !route || route.remaining <= 10) { if (mesh && mesh.visible) hideRouteArrows3D(); return; }
  ensureMesh(scene);
  readT += dt;
  if (readT >= READ_EVERY_S) {
    readT = 0;
    const ahead = getAhead(ARROW_AHEAD_M + 40);
    const next = ahead && ahead.length > 2 ? turnsAhead(ahead) : [];
    const k = arrowsKey(next);
    if (k !== key) {
      key = k;
      arrows = next.map((a) => ({ ...a, z: groundZ(world && world.map, a.x, a.y, z0) + ARROW_HEIGHT_M }));
    }
    if (color != null) mesh.material.color.set(color);
  }
  mesh.count = arrows.length;
  mesh.visible = arrows.length > 0;
  if (!arrows.length) return;
  bobT += dt;
  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    dummy.position.set(a.x, a.z + Math.sin(bobT * 2.2 + i) * BOB_M, a.y);
    dummy.rotation.set(0, -a.heading, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}
