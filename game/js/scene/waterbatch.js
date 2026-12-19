// Waterbatch: the surface meshes of the water polygons merged per cell (v072-perf-f1, #1460).
//
// Every water polygon draws its own surface mesh with the ONE shared water material: on a route along the canals that is 20 to 30
// draw calls a frame (a7: 27 of ~500), and because the surfaces are transparent they sit in the back-to-front list, between other
// transparent draws, where each of them also costs a program switch. The generic static batcher (staticbatch3d.js) leaves
// transparent meshes alone and wants a normal attribute, which the water geometry does not have (position, aEdge, aFlow, aFacade).
// So the water gets its own small batcher: the surfaces of the polygons in a 400 m cell are concatenated into one geometry (the
// mesh's height is baked into the positions; the shader adds the waves to the world height, so the picture is the same) and the
// surface meshes themselves are hidden. Their groups (banks and quays, the shore batcher's items) stay as they are.
//
// A cell is merged once its set of surfaces has stayed the same for two scans; a change (a polygon streamed in or out) leaves the
// old merged mesh until the next merge replaces it (the polygons that left lie at the edge of the draw distance; one that came in
// draws on its own meanwhile). Big surfaces (lakes) stay on their own: a cell mesh would make the GPU draw their triangles when
// only a corner of the cell is in view. ?perfoff=waterbatch is the old behaviour.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { perfOff } from '../devflags.js';

const CELL = 400; // m
const MAX_VERTS = 6000; // a surface above this stays on its own
const MIN_MEMBERS = 2;
const SCAN_EVERY = 8; // frames between two scans
const STABLE_SCANS = 2; // scans with the same members before a cell is (re)merged

const ATTRS = ['position', 'aEdge', 'aFlow', 'aFacade'];

export function createWaterBatcher(scene) {
  const root = new THREE.Group();
  root.name = 'water-batches';
  root.matrixAutoUpdate = false;
  root.matrixWorldAutoUpdate = false;
  const cells = new Map(); // key -> { sig, seen, mesh, members: [surface] }
  let frame = 0, lastSize = -1, added = false;
  const stats = { cells: 0, merged: 0, surfaces: 0, builds: 0 };

  function surfaceOf(group, material) {
    if (group.userData && group.userData.zee) return null; // de zee gaat op en neer met het getij: eigen mesh (getijwater.js)
    const s = group.children[0];
    if (!s || !s.isMesh || s.material !== material || !s.geometry || !s.geometry.index) return null;
    const a = s.geometry.attributes;
    for (const k of ATTRS) if (!a[k]) return null;
    if (a.position.count > MAX_VERTS) return null;
    // a surface that is only shifted in height (the polygon's peil); anything else stays on its own
    const e = s.matrixWorld.elements;
    if (e[0] !== 1 || e[5] !== 1 || e[10] !== 1 || e[1] !== 0 || e[2] !== 0 || e[4] !== 0 || e[6] !== 0 || e[8] !== 0 || e[9] !== 0 || e[12] !== 0 || e[14] !== 0) return null;
    return s;
  }

  function merge(members) {
    let nv = 0, ni = 0;
    for (const s of members) { nv += s.geometry.attributes.position.count; ni += s.geometry.index.count; }
    const pos = new Float32Array(nv * 3), edge = new Float32Array(nv), flow = new Float32Array(nv * 2), facade = new Float32Array(nv);
    const index = new Uint32Array(ni);
    let v = 0, i = 0;
    for (const s of members) {
      const g = s.geometry, a = g.attributes, n = a.position.count, y = s.matrixWorld.elements[13];
      const p = a.position.array;
      for (let k = 0; k < n; k++) { pos[(v + k) * 3] = p[k * 3]; pos[(v + k) * 3 + 1] = p[k * 3 + 1] + y; pos[(v + k) * 3 + 2] = p[k * 3 + 2]; }
      edge.set(a.aEdge.array, v);
      flow.set(a.aFlow.array, v * 2);
      facade.set(a.aFacade.array, v);
      const ix = g.index.array;
      for (let k = 0; k < ix.length; k++) index[i + k] = ix[k] + v;
      v += n; i += ix.length;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
    geo.setAttribute('aFlow', new THREE.BufferAttribute(flow, 2));
    geo.setAttribute('aFacade', new THREE.BufferAttribute(facade, 1));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    return geo;
  }

  function release(c) {
    if (!c.mesh) return;
    for (const s of c.members) s.visible = true;
    root.remove(c.mesh);
    c.mesh.geometry.dispose();
    c.mesh = null;
    c.members = [];
  }

  // meshes: Map polygon -> water group (scene3d.js waterMeshes); material: the shared water material; ok(): true when the frame has room for a merge
  function update(meshes, material, ok) {
    frame++;
    if (perfOff('waterbatch')) { if (cells.size) clear(); return; }
    if (frame % SCAN_EVERY && meshes.size === lastSize) return;
    lastSize = meshes.size;
    if (!added) { scene.add(root); added = true; }
    const want = new Map();
    for (const group of meshes.values()) {
      if (!group.parent) continue;
      const s = surfaceOf(group, material);
      if (!s) continue;
      if (!s.geometry.boundingSphere) s.geometry.computeBoundingSphere();
      const c = s.geometry.boundingSphere.center;
      const key = Math.floor(c.x / CELL) * 65536 + Math.floor(c.z / CELL);
      let w = want.get(key);
      if (!w) want.set(key, w = []);
      w.push(s);
    }
    let built = 0;
    for (const [key, list] of want) {
      let c = cells.get(key);
      if (!c) cells.set(key, c = { sig: '', seen: 0, mesh: null, members: [] });
      list.sort((a, b) => a.id - b.id); // the order they were drawn in
      // the cell's identity: its surfaces (the group of a polygon is new each time it streams in) and their geometry
      let sig = '';
      for (const s of list) sig += s.id + ':' + s.geometry.id + ',';
      if (sig !== c.sig) { c.sig = sig; c.seen = 0; } else c.seen++;
      if (list.length < MIN_MEMBERS || c.seen < STABLE_SCANS) continue;
      if (c.mesh && c.members.length === list.length && c.members.every((s, i) => s === list[i])) continue;
      if (built || !ok()) continue; // one merge per scan, and only when the frame has the time
      release(c);
      const mesh = new THREE.Mesh(merge(list), material);
      mesh.name = 'water-batch';
      mesh.matrixAutoUpdate = false;
      mesh.matrixWorldAutoUpdate = false;
      mesh.userData.waterBatch = true;
      root.add(mesh);
      for (const s of list) s.visible = false;
      c.mesh = mesh;
      c.members = list;
      built++;
      stats.builds++;
    }
    // cells without a polygon left in the scene go
    for (const [key, c] of cells) if (!want.has(key)) { release(c); cells.delete(key); }
    stats.cells = want.size;
    stats.merged = 0; stats.surfaces = 0;
    for (const c of cells.values()) if (c.mesh) { stats.merged++; stats.surfaces += c.members.length; }
  }

  function clear() {
    for (const c of cells.values()) release(c);
    cells.clear();
    lastSize = -1;
    stats.cells = stats.merged = stats.surfaces = 0;
  }

  return { update, clear, info: () => ({ ...stats }) };
}
