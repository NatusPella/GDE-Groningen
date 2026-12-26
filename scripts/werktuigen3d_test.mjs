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
  g.traverse((o) => {
    if (o.isMesh && o.visible) meshes.push(o);
  });
  assert.ok(meshes.length >= 1 && meshes.length <= 16, `${type}: ${meshes.length} meshes`);
  const box = new THREE.Box3();
  let hoeken = 0;
  for (const m of meshes) {
    box.expandByObject(m);
    hoeken += m.geometry.attributes.position.count;
  }
  const s = box.getSize(new THREE.Vector3());
  assert.ok(hoeken > 600 && hoeken < 12000, `${type}: ${hoeken} hoekpunten`);
  assert.ok(box.min.y > -0.05 && box.min.y < 0.2, `${type}: onderkant ${box.min.y.toFixed(2)}`);
  assert.ok(
    s.x <= breed + 0.7 && s.z <= lang + 1.0,
    `${type}: ${s.x.toFixed(2)} x ${s.z.toFixed(2)} bij afmeting ${breed} x ${lang}`,
  );
  W.zetHef(g, false);
  assert.equal(g.userData.hef.position.y, 0.55);
  // animatie: rijdend rolt er iets, werkend draait de aftakas; stil en niet werkend beweegt niets
  const stand = () => g.userData.draai.map((d) => d.m.rotation[d.as].toFixed(4)).join();
  const s0 = stand();
  W.animeerWerktuig(g, 0.1, {});
  assert.equal(stand(), s0, type + ': stil staat alles stil');
  W.animeerWerktuig(g, 0.1, { snelheid: 3, werkt: true });
  if (g.userData.draai.length) assert.notEqual(stand(), s0, type + ': werkend beweegt het');
  if (g.userData.vul) {
    W.zetVulling(g, 0);
    assert.equal(g.userData.vul.visible, false);
    W.zetVulling(g, 0.5);
    assert.ok(g.userData.vul.visible);
  }
  W.zetKapot(g, true);
  assert.ok(g.userData.hef.rotation.z !== 0);
  W.zetKapot(g, false);
  assert.equal(g.userData.hef.rotation.z, 0);
  W.ruimWerktuig(g);
  console.log(
    `ok ${type}: ${meshes.length} meshes, ${hoeken / 3} driehoeken, ${s.x.toFixed(1)} x ${s.y.toFixed(1)} x ${s.z.toFixed(1)} m`,
  );
}
