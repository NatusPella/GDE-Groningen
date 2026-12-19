// De groepculling van cull3d.js door de hiërarchie van cullbvh.js (#1460, ADR 0081, docs/RENDER-STREAMING.md laag 1) tegen de
// vlakke lus (?perfoff=cullbvh) op een scène met 1500 gebouwgroepen en 600 losse groepen en een rijdende camera: wat de boom weglaat
// ligt buiten beeld, hij wijkt weinig af (de doos om de bol is iets ruimer), wat weg is ligt echt buiten beeld (exacte
// doos), groepen die uit de scène gaan verdwijnen uit de boom, en de actoren (voertuigen, mensen) kosten geen allocaties per frame.
import './node3d.mjs';
import assert from 'node:assert/strict';
import v8 from 'node:v8';

const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const C = await import('../game/js/scene3d/cull3d.js');

let seed = 21;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const scene = new THREE.Scene();
const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshBasicMaterial();
const groups = [];
function addGroup(name, x, z, s, frozen) {
  const g = new THREE.Group();
  g.name = name;
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(s, s * (0.5 + rnd()), s);
  m.position.set(0, s / 2, 0);
  g.add(m);
  g.position.set(x, 0, z);
  g.updateMatrixWorld(true);
  if (frozen) g.traverse((o) => { o.matrixAutoUpdate = false; });
  scene.add(g);
  groups.push(g);
  return g;
}
for (let i = 0; i < 1500; i++) addGroup('building', (rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000, 6 + rnd() * 14, true);
for (let i = 0; i < 600; i++) addGroup('', (rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000, 0.4 + rnd() * 1.5, false);
const vehicles = new Map(), peds = new Map();
for (let i = 0; i < 120; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat)); g.position.set((rnd() - 0.5) * 800, 0, (rnd() - 0.5) * 800); scene.add(g); vehicles.set(i, g); }
for (let i = 0; i < 200; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat)); g.position.set((rnd() - 0.5) * 800, 0, (rnd() - 0.5) * 800); scene.add(g); peds.set(i, g); }
const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 2000);
C.bindCullHost({ scene, cam, vehicleMeshes: vehicles, pedMeshes: peds, wildlifeMeshes: new Map(), sunDir: new THREE.Vector3(0.3, -1, 0.2).normalize(), renderer: null });
const off = (window.__perfOffDyn = new Set());
function place(t) {
  const a = t * 0.004;
  cam.position.set(Math.cos(a) * 900, 2 + (t % 50) * 0.3, Math.sin(a) * 900);
  cam.lookAt(Math.cos(a + 0.6) * 900, 1, Math.sin(a + 0.6) * 900);
  cam.updateMatrixWorld();
}
function frame(t, flat) {
  place(t);
  if (flat) off.add('cullbvh'); else off.delete('cullbvh');
  C.cullOffscreenActors(null, 0);
  const hidden = new Set(C.culledGroups.slice(0, C.culledGroupCount()));
  C.restoreCulledActors();
  return hidden;
}
const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), box = new THREE.Box3();
let compared = 0, extraTree = 0, keptMore = 0, wrong = 0, culledTree = 0;
for (let t = 0; t < 1400; t++) {
  const tree = frame(t, false);
  const flat = frame(t, true);
  if (t < 700) continue; // the loose groups need two still measurements 300 frames apart, the named ones a few frames of budget
  compared++;
  culledTree += tree.size;
  for (const g of tree) if (!flat.has(g)) extraTree++;
  for (const g of flat) if (!tree.has(g)) keptMore++;
  place(t);
  pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  frustum.setFromProjectionMatrix(pm);
  for (const g of tree) { if (g.userData.cullWhy) continue; box.setFromObject(g); if (frustum.intersectsBox(box)) wrong++; }
}
assert.ok(culledTree > compared * 500, `de boom laat veel weg (${(culledTree / compared).toFixed(0)} groepen per beeld)`);
// what the tree cuts and the flat loop not: groups whose sphere the flat loop had not (re)measured yet in its 1 ms budget that frame;
// they must lie out of view like everything else (the exact check below)
assert.ok(extraTree < culledTree * 0.01, `de boom laat zelden iets weg dat de vlakke lus toont (${extraTree}, door het meetbudget)`);
assert.equal(wrong, 0, 'wat de boom weglaat ligt buiten beeld (exacte doos)');
assert.ok(keptMore < culledTree * 0.05, `de boom houdt hoogstens 5% meer over (${keptMore} van ${culledTree})`);
const st = C.renderStreamStats();
assert.ok(st.bvhGroups > 0 && st.bvhPlaneTests > 0, 'de tellers lopen');
// groups that leave the scene leave the tree
for (const g of groups.slice(0, 300)) scene.remove(g);
frame(1500, false);
const hiddenGone = [...frame(1501, false)].filter((g) => !g.parent).length;
assert.equal(hiddenGone, 0, 'een groep die uit de scène is, wordt niet meer verborgen of getoond');
// no allocations per frame for the actors and the tree (after warm-up)
for (let t = 0; t < 800; t++) frame(2000 + t, false);
const a0 = v8.getHeapStatistics().total_allocated_bytes;
for (let t = 0; t < 600; t++) { place(2800 + t); off.delete('cullbvh'); C.cullOffscreenActors(null, 0); C.restoreCulledActors(); }
const per = (v8.getHeapStatistics().total_allocated_bytes - a0) / 600;
assert.ok(per < 4096, `hoogstens 4 kB per beeld voor 320 actoren en 1800 groepen (${per.toFixed(0)} bytes)`);
console.log(`cull3d_bvh_test: OK (${compared} beelden, ${(culledTree / compared).toFixed(0)} groepen weg per beeld, ${keptMore} keer iets meer gehouden, ${per.toFixed(0)} bytes per beeld, vlaktoetsen boom ${st.bvhPlaneTests})`);
