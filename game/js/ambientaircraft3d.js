// Ambient luchtverkeer, de THREE-kant (29-11): de modellen van de bestaande vliegtuigen (plane3d.js) in andere kleurstellingen en maten, het gestel
// (planegear.js), de lichten (aircraftlights3d.js, sprites, geen PointLights) en een condensspoor achter de jets op grote hoogte. Eén groep in de
// scène; een model wordt gebouwd als het toestel er is en afgebroken als het weg is. Geen schaduw, geen botsing.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildPlaneMesh } from './plane3d.js';
import { updatePlaneGear } from './planegear.js';
import { updateAircraftLights } from './aircraftlights3d.js';

let root = null;

// elk model heeft eigen geometrie en materialen (buildPlaneMesh); de lichtsprites delen één vlak, het condensspoor een gedeelde geometrie
function disposeMesh(m) {
  m.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const x of mats) { x.dispose(); }
  });
}
const meshes = new Map();   // rec.id -> { mesh, trail }

const ACCENT_OLD = 0xd2552b;
const TRAIL_LEN = 3200, TRAIL_W = 16;

// een condensspoor: twee kruisende linten (plat en staand) langs -x, dichtbij het toestel nog dun, midden het dikst, aan het eind weg
let trailGeo = null;
function trailGeometry() {
  if (trailGeo) return trailGeo;
  const N = 14, pos = [], col = [], idx = [];
  const alphaAt = (f) => 0.62 * Math.min(1, f / 0.08) * (1 - f) ** 1.3;
  for (let i = 0; i <= N; i++) {
    const f = i / N, x = -60 - f * TRAIL_LEN, w = TRAIL_W * (0.5 + f * 1.6) * 0.5, a = alphaAt(f);
    pos.push(x, 0, -w, x, 0, w, x, -w, 0, x, w, 0);
    for (let k = 0; k < 4; k++) col.push(1, 1, 1, a);
    if (i < N) {
      const b = i * 4, n = b + 4;
      idx.push(b, b + 1, n + 1, b, n + 1, n, b + 2, b + 3, n + 3, b + 2, n + 3, n + 2);
    }
  }
  trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  trailGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  trailGeo.setIndex(idx);
  trailGeo.userData.shared = true;
  return trailGeo;
}
let trailMat = null;
const trailMaterial = () => trailMat || (trailMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));

function buildOne(rec) {
  const mesh = buildPlaneMesh({ model: rec.model });
  mesh.traverse((o) => {
    if (o.material && o.material.color && o.material.color.getHex() === ACCENT_OLD) {
      o.material = o.material.clone();
      o.material.color.set(rec.model.accent);
    }
  });
  mesh.scale.set(rec.scale, rec.scale, rec.scale * rec.wingStretch);
  if (rec.craft === 'jet' || rec.craft === 'glider') { if (mesh.userData.prop) mesh.userData.prop.visible = false; }
  let trail = null;
  if (rec.contrail) {
    trail = new THREE.Mesh(trailGeometry(), trailMaterial());
    trail.frustumCulled = false;
    trail.renderOrder = 2;
    root.add(trail);
  }
  root.add(mesh);
  return { mesh, trail };
}

// Elk beeld (main.js, na de wereldupdate).
export function updateAmbientAircraft3D(world, dt, scene, cam) {
  const list = world.ambientAircraft || [];
  if (!scene || (!list.length && !meshes.size)) return;
  if (!root) { root = new THREE.Group(); root.name = 'ambientaircraft'; scene.add(root); }
  const live = new Set();
  const groundAt = (x, y, z) => (world.map && world.map.groundHeightAt ? world.map.groundHeightAt(x, y, z) : null);
  for (const rec of list) {
    live.add(rec.id);
    let e = meshes.get(rec.id);
    if (!e) { e = buildOne(rec); meshes.set(rec.id, e); }
    const m = e.mesh;
    m.position.set(rec.x, rec.z, rec.y);
    m.rotation.order = 'YZX';
    m.rotation.y = -rec.angle;
    m.rotation.z = rec.pitch;
    m.rotation.x = rec.roll;
    if (rec.craft === 'prop' || rec.craft === 'regional') {
      if (m.userData.prop) m.userData.prop.rotation.x += dt * (8 + 60 * rec.throttle);
      updatePlaneGear(m, rec, dt);
    } else if (m.userData.gearUnits) {
      updatePlaneGear(m, rec, 1);   // jet en zweefvlieger: gear is false, de poten zijn dus ingetrokken
    }
    if (!rec.noLights) updateAircraftLights(m, rec, world, cam, groundAt);
    if (e.trail) {
      e.trail.position.set(rec.x, rec.z, rec.y);
      e.trail.rotation.y = -rec.angle;
      e.trail.scale.set(1, rec.scale, rec.scale);
    }
  }
  for (const [id, e] of meshes) {
    if (live.has(id)) continue;
    root.remove(e.mesh); disposeMesh(e.mesh);
    if (e.trail) root.remove(e.trail);
    meshes.delete(id);
  }
}
