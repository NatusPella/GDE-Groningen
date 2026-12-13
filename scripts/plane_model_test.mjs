// Het vliegtuig Kist Kees opnieuw gebouwd (#1419, game/js/plane3d.js): afgeronde romp, glaskap die op de cabinerand staat,
// vleugel met profiel, kiel, propeller met neuskegel en schijf; ruim 1.500 driehoeken (was 264), alles eindig en heel.
//   node scripts/plane_model_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
const THREE = await import('three');
const { buildPlaneMesh } = await import('../game/js/plane3d.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

const m = buildPlaneMesh({ model: { color: '#e9e4d3' } });
m.updateMatrixWorld(true);
const tris = (o) => { let t = 0; o.traverse((c) => { if (c.isMesh && c.geometry && c.visible !== false) { const g = c.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return t; };
const heel = (() => { // wat een heel toestel tekent: zonder de gesplitste delen (alleen zichtbaar bij schade)
  const P = m.userData.parts; let t = 0;
  for (const c of m.children) if (!P.split.includes(c) && c.visible !== false) t += tris(c);
  return t;
})();
ok(heel >= 1200 && heel <= 2400, 'driehoeken van het heel toestel', String(heel));

// alles eindig
let finite = true;
m.traverse((c) => { if (c.isMesh) for (const x of c.geometry.attributes.position.array) if (!Number.isFinite(x)) finite = false; });
ok(finite, 'alle punten zijn eindig');

// de onderdelen die de rest van het spel verwacht
const P = m.userData.parts;
ok(P && P.whole.length >= 2 && P.split.length >= 5, 'heel en gesplitst');
ok(P.tipL && P.tipR && P.stabL && P.stabR && P.fin && P.prop && P.gearL && P.gearR && P.tail, 'alle losse delen bestaan');
ok(m.userData.prop === P.prop && P.prop.children.length >= 3, 'propeller: bladen, neuskegel en schijf');
ok(P.prop.children[0].children.length >= 4, 'child 0 zijn de bladen (aircraftfx3d verbergt die bij verlies)');
ok(m.userData.gearUnits.length === 6 && m.userData.bodyMat === m.userData.paintMat, 'gestel en lakmateriaal');

// de romp wijst naar buiten: gemiddeld loopt de normaal van het middelpunt af
{
  const fus = m.children.find((c) => c.isMesh && c.geometry.attributes.position.count > 200 && c.material === m.userData.bodyMat);
  const pos = fus.geometry.attributes.position, nor = fus.geometry.attributes.normal;
  let uit = 0, tot = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    if (x < -1.2 || x > 3.0) continue;
    const cy = 1.5; // de romp ligt rond y 1,4 tot 1,9
    const dz = pos.getZ(i), dy = pos.getY(i) - cy;
    if (Math.hypot(dz, dy) < 0.3) continue;
    tot++; if (nor.getZ(i) * dz + nor.getY(i) * dy > 0) uit++;
  }
  ok(tot > 30 && uit / tot > 0.9, 'romp: normalen wijzen naar buiten', `${uit}/${tot}`);
}

// de glaskap staat op de cabinerand (geen zwevende kap): zijn onderkant ligt op de bovenkant van de rand, en de cockpit is open
const kap = m.children.find((c) => c.isMesh && c.material.transparent && c.material.opacity > 0.3);
const kb = new THREE.Box3().setFromObject(kap);
const rand = m.children.filter((c) => c.isMesh && c.geometry.type === 'BoxGeometry' && Math.abs(Math.abs(c.position.z) - 0.61) < 1e-6);
const randTop = Math.max(...rand.map((c) => new THREE.Box3().setFromObject(c).max.y));
ok(Math.abs(kb.min.y - randTop) < 0.03, 'de kap staat op de rand', `${kb.min.y} vs ${randTop}`);
ok(kb.min.x < -1 && kb.max.x > 1.4 && kb.max.y > 2.4 && kb.max.y < 2.58, 'de kap overspant de cockpit en blijft onder de vleugel', JSON.stringify(kb));
{
  // geen romp-, rand- of kapdeel in de cockpit zelf (x -1 tot 1,4, |z| < 0,55, y 1,7 tot 2,0)
  const doos = new THREE.Box3(new THREE.Vector3(-1.0, 1.7, -0.5), new THREE.Vector3(1.4, 2.0, 0.5));
  let storend = 0;
  for (const c of m.children) {
    if (!c.isMesh || c === kap || P.split.includes(c)) continue;
    const g = c.geometry, p = g.attributes.position, q = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      const cen = new THREE.Vector3();
      for (let k = 0; k < 3; k++) cen.add(q.fromBufferAttribute(p, i + k).applyMatrix4(c.matrixWorld)); // alleen losse driehoeken tellen
      cen.divideScalar(3);
      if (g.type !== 'BoxGeometry' && doos.containsPoint(cen) && c.geometry.index == null) storend++;
    }
  }
  ok(storend === 0, 'de cockpit is open', String(storend));
}

// de vleugel ligt boven de kap en is breed (10,6 m), de tips sluiten aan op het midden
const wb = new THREE.Box3(); for (const c of P.whole.slice(0, 2)) wb.expandByObject(c);
ok(wb.min.y > kb.max.y - 0.001 && Math.abs(wb.max.z - 5.3) < 0.01 && Math.abs(wb.min.z + 5.3) < 0.01, 'vleugel: boven de kap en 10,6 m', JSON.stringify(wb));
const tb = new THREE.Box3().setFromObject(P.tipL), tb2 = new THREE.Box3().setFromObject(P.tipR);
ok(Math.abs(tb.max.z - 5.3) < 0.01 && Math.abs(tb2.min.z + 5.3) < 0.01, 'vleugeltippen sluiten op de heel-vleugel aan');

// de vleugel en de staart wijzen naar buiten: bovenvlak omhoog (normaal y > 0)
for (const [naam, mesh] of [['vleugel', P.whole[0]], ['vleugel rechts', P.whole[1]], ['stabilo', P.whole[2]], ['tip links', P.tipL.children[0]], ['tip rechts', P.tipR.children[0]]]) {
  const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal; let omhoog = 0, tot = 0;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.03 && Math.abs(nor.getY(i)) > 0.5) { tot++; if (nor.getY(i) > 0) omhoog++; }
  ok(tot > 4 && omhoog / tot > 0.9, naam + ': bovenvlak wijst omhoog', `${omhoog}/${tot}`);
}
// het toestel staat op zijn wielen
ok(Math.abs(new THREE.Box3().setFromObject(m).min.y) < 1e-6, 'wielen op y = 0');
// een wrak is donker
const wr = buildPlaneMesh({ wrecked: true, model: { color: '#e9e4d3' } });
ok(wr.userData.bodyMat.color.getHex() === 0x2a2a2a, 'een wrak is zwart');

console.log(`plane_model_test: ${n - fails}/${n} ok (${heel} driehoeken heel toestel)`);
process.exit(fails ? 1 : 0);
