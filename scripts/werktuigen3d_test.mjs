// De 3D-werktuigen (werktuigen3d.js): elk type heeft vorm, past bij zijn afmeting, staat op de grond en kost hooguit drie tekenopdrachten.
import assert from 'node:assert/strict';
import './node3d.mjs';

const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const W = await import('../game/js/werktuigen3d.js');
for (const [type, [breed, lang]] of Object.entries(W.AFMETING)) {
  const g = W.bouwWerktuig(type);
  W.zetHef(g, true);
  g.updateMatrixWorld(true);
  const meshes = [];
  g.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o); });
  assert.ok(meshes.length >= 1 && meshes.length <= 3, `${type}: ${meshes.length} meshes`);
  const box = new THREE.Box3();
  let hoeken = 0;
  for (const m of meshes) { box.expandByObject(m); hoeken += m.geometry.attributes.position.count; }
  const s = box.getSize(new THREE.Vector3());
  assert.ok(hoeken > 600 && hoeken < 12000, `${type}: ${hoeken} hoekpunten`);
  assert.ok(box.min.y > -0.05 && box.min.y < 0.2, `${type}: onderkant ${box.min.y.toFixed(2)}`);
  assert.ok(s.x <= breed + 0.7 && s.z <= lang + 1.0, `${type}: ${s.x.toFixed(2)} x ${s.z.toFixed(2)} bij afmeting ${breed} x ${lang}`);
  W.zetHef(g, false);
  assert.equal(g.userData.hef.position.y, 0.55);
  W.ruimWerktuig(g);
  console.log(`ok ${type}: ${meshes.length} meshes, ${hoeken / 3} driehoeken, ${s.x.toFixed(1)} x ${s.y.toFixed(1)} x ${s.z.toFixed(1)} m`);
}
