// Bloedspatten op een voertuig (gore3d.js splatVehicle, 3-12): een voertuigmesh met een Sprite liet raycaster.intersectObject crashen ("Raycaster.camera needs
// to be set", ruim 35.000 keer in een spelbot-run bij M16, met de foutmelding in beeld). De raycaster in gore3d.js krijgt nu een camera.
//   node scripts/gore_sprite_raycast_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const src = fs.readFileSync(new URL('../game/js/gore3d.js', import.meta.url), 'utf8');
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };
const groep = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), new THREE.MeshBasicMaterial())); g.add(new THREE.Sprite(new THREE.SpriteMaterial())); g.updateMatrixWorld(true); return g; };
t('zonder camera crasht een raycast over een groep met een Sprite (de oorzaak)', () => {
  const r = new THREE.Raycaster(); r.set(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0));
  assert.throws(() => r.intersectObject(groep(), true));
});
t('met een camera geeft dezelfde raycast treffers op het mesh en geen fout', () => {
  const r = new THREE.Raycaster(); r.camera = new THREE.PerspectiveCamera(); r.set(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0));
  const hits = r.intersectObject(groep(), true);
  assert.ok(hits.some((h) => h.object.isMesh && h.face));
});
t('gore3d.js zet een camera op zijn raycaster', () => assert.match(src, /raycaster\.camera = new THREE\.PerspectiveCamera\(\);/));
console.log(`gore_sprite_raycast_test: ${n - fails}/${n} ok`);
