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
// #1460 laag 2: portaalculling in een interieur. Camera in de hal van een woning (interior_fixtures.mjs, deur op z = 0, hal in +z),
// kijkend naar de deur: veel meer weg dan buiten, niets weg dat in de hal ligt of door een opening te zien is, en geen allocaties erbij.
const { planInterior } = await import('../game/js/interiorrules.js');
const { building } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');
const PC = await import('../game/js/portalcull.js');
const IP = await import('../game/js/interiorportals.js');
const plan = planInterior(building('woning', null, 12, 12, mulberry32(7)).b, {});
assert.ok(plan.ok, 'een woning met een hal');
const inside = { plan, b: null, kind: plan.kind, sub: plan.sub };
const hallMid = () => { const h = plan.hall; return [(h.u0 + h.u1) / 2, (h.v0 + h.v1) / 2]; };
function portalFrame(t, on) {
  const [u, v] = hallMid();
  cam.position.set(plan.frame.ox + u + Math.sin(t * 0.05) * 0.8, 1.6, plan.frame.oy + v);
  cam.lookAt(plan.frame.ox + Math.sin(t * 0.013) * 30, 1.4, plan.frame.oy - 50);
  cam.updateMatrixWorld();
  C.setPortalSource(on ? () => inside : null);
  off.delete('cullbvh');
  C.cullOffscreenActors(null, 0);
  const hidden = new Set(C.culledGroups.slice(0, C.culledGroupCount()));
  C.restoreCulledActors();
  return hidden;
}
// a group in the hall and one just outside the door
const near = [addGroup('building', plan.frame.ox + hallMid()[0], plan.frame.oy + hallMid()[1] + 1, 1, true), addGroup('', plan.frame.ox, plan.frame.oy - 3, 1, false)];
let pOut = 0, pIn = 0, pWrong = 0;
const quads = IP.interiorPortals(plan, 0), vp = new THREE.Matrix4(), b6 = new Float64Array(6);
for (let t = 0; t < 400; t++) {
  const a = portalFrame(t, false), b = portalFrame(t, true);
  if (t < 350) continue;
  pOut += a.size; pIn += b.size;
  // only what the portals cut (cullWhy 'occlusie'; frustum and size differ between two calls by the measuring budget of the flat loop)
  for (const g of near) if (b.has(g) && g.userData.cullWhy === 'occlusie') pWrong++;
  vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const rects = PC.portalRects(vp.elements, quads, 0.05);
  for (const g of b) {
    if (a.has(g) || g.userData.cullWhy !== 'occlusie') continue;
    box.setFromObject(g);
    b6[0] = box.min.x; b6[1] = box.min.y; b6[2] = box.min.z; b6[3] = box.max.x; b6[4] = box.max.y; b6[5] = box.max.z;
    if (PC.boxThroughPortalsAt(vp.elements, rects, b6, 0, 0.05)) pWrong++;
  }
}
const pst = C.renderStreamStats();
assert.ok(pst.portalFrames > 0 && pst.portalHidden > 0, `de portaalculling loopt (${pst.portalFrames} beelden, ${pst.portalHidden} weg)`);
assert.ok(pIn > pOut, `binnen valt meer weg dan zonder portalen (${pIn} tegen ${pOut})`);
assert.equal(pWrong, 0, 'niets in de hal of door de deur of een raam te zien valt weg');
for (let t = 0; t < 300; t++) portalFrame(400 + t, true);
const p0 = v8.getHeapStatistics().total_allocated_bytes;
for (let t = 0; t < 300; t++) { portalFrame(700 + t, true); }
const p1 = v8.getHeapStatistics().total_allocated_bytes;
C.setPortalSource(() => inside);
const p2 = v8.getHeapStatistics().total_allocated_bytes;
for (let t = 0; t < 300; t++) { cam.position.x += Math.sin(t) * 0.001; cam.updateMatrixWorld(); C.cullOffscreenActors(null, 0); C.restoreCulledActors(); }
const pPer = (v8.getHeapStatistics().total_allocated_bytes - p2) / 300;
assert.ok(pPer < 6144, `portaalculling: weinig allocaties per beeld, vergelijkbaar met buiten (${pPer.toFixed(0)} bytes)`);
void p0; void p1;
off.add('portaal');
const offHidden = portalFrame(1000, true).size;
off.delete('portaal');
C.setPortalSource(null);
assert.ok(offHidden <= pOut / 50 + 5, `?perfoff=portaal zet hem uit (${offHidden})`);
console.log(`portaalculling: ${(pOut / 50).toFixed(0)} -> ${(pIn / 50).toFixed(0)} groepen weg per beeld binnen, ${pPer.toFixed(0)} bytes per beeld`);
console.log(`cull3d_bvh_test: OK (${compared} beelden, ${(culledTree / compared).toFixed(0)} groepen weg per beeld, ${keptMore} keer iets meer gehouden, ${per.toFixed(0)} bytes per beeld, vlaktoetsen boom ${st.bvhPlaneTests})`);
