// De camera-raycast op de chunks van scene3d.js (#497), eruit gehaald om scene3d.js onder de regelgrens te houden.
// Zelfde gedrag als voorheen: de treffers komen in de lijst `hits` van de beller.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RAY_CHUNK_TRIS, rayChunks, segmentHitsChunk } from './raychunks.js';

const _camSphere = new THREE.Sphere();
const _camRay = new THREE.Ray();
const _camSphereHit = new THREE.Vector3();
const _camInv = new THREE.Matrix4();
const _segA = new THREE.Vector3();
const _segB = new THREE.Vector3();

// Exact equivalent of camRaycaster.intersectObjects(targets, true)[0].distance
// that only hands three.js the triangle runs whose (lazily cached, local)
// bounding box the ray segment actually crosses, instead of every triangle of
// every building part whose bounding sphere it touches.
function camRaycastMesh(m, rc, hits) {
  const g = m.geometry;
  if (m.material === undefined) return;
  if (m.isInstancedMesh || m.isSkinnedMesh || g.morphAttributes.position) { m.raycast(rc, hits); return; }
  // three.js's own bounding-sphere rejection, done once instead of per chunk
  if (g.boundingSphere === null) g.computeBoundingSphere();
  _camSphere.copy(g.boundingSphere).applyMatrix4(m.matrixWorld);
  _camRay.copy(rc.ray).recast(rc.near);
  if (_camSphere.containsPoint(_camRay.origin) === false) {
    if (_camRay.intersectSphere(_camSphere, _camSphereHit) === null) return;
    if (_camRay.origin.distanceToSquared(_camSphereHit) > (rc.far - rc.near) ** 2) return;
  }
  const c = rayChunks(g);
  if (c.n < 3) { m.raycast(rc, hits); return; }
  _camInv.copy(m.matrixWorld).invert();
  _segA.copy(rc.ray.origin).addScaledVector(rc.ray.direction, rc.near).applyMatrix4(_camInv);
  _segB.copy(rc.ray.origin).addScaledVector(rc.ray.direction, rc.far).applyMatrix4(_camInv);
  const dr = g.drawRange, start = dr.start, count = dr.count;
  try {
    for (let k = 0; k < c.n; k++) {
      if (!segmentHitsChunk(c.boxes, k * 6, _segA.x, _segA.y, _segA.z, _segB.x, _segB.y, _segB.z)) continue;
      const lo = Math.max(k * RAY_CHUNK_TRIS * 3, start);
      const hi = Math.min(Math.min(c.triCount, (k + 1) * RAY_CHUNK_TRIS) * 3, start + count);
      if (hi <= lo) continue;
      dr.start = lo;
      dr.count = hi - lo;
      m.raycast(rc, hits);
    }
  } finally {
    dr.start = start;
    dr.count = count;
  }
}

export function camRaycastObject(o, rc, hits) {
  if (o.layers.test(rc.layers)) {
    if (o.isMesh) camRaycastMesh(o, rc, hits);
    else o.raycast(rc, hits);
  }
  const ch = o.children;
  for (let i = 0; i < ch.length; i++) camRaycastObject(ch[i], rc, hits);
}
