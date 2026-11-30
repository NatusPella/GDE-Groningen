// Fietswielen worden getekend (melding van een tester, 29-11: "de wielen van de fiets renderen niet"): elke tweewieler heeft op elke
// LOD-afstand en bij sturen, lekke band en instancing twee wielen met zichtbare geometrie.
//   node scripts/bike_wheels_test.mjs
// Per model: positieve schaal en draairichting (geen negatieve determinant: dat draait de windingsvolgorde en dan verdwijnen wielen bij
// FrontSide), een omhullende die het wiel bevat, één niet-transparant materiaal, laag 0 na het bouwen, en op elke afstand (3 tot 300 m)
// tekent het wiel zichzelf (instance) of het LOD-niveau met driehoeken, nooit niets.
import './node3d.mjs';
const THREE = await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh, updateVehicleWheelSpin, applyFlatTire } = await import('../game/js/models3d_vehicles.js');
const { beginWheels, addVehicleWheels, endWheels } = await import('../game/js/wheelinstances3d.js');
const { updateLodObjects } = await import('../game/js/lodkit3d.js');
const { Vehicle } = await import('../game/js/vehicle.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const M = (o) => ({ len: 1.75, wid: 0.5, color: '#1c1c1c', rider: '#2f5c8a', ...o });
const modellen = {
  fiets: [M({ name: 'bike' }), { isBike: true }], fiets2: [M({ name: 'bike', color: '#7a2e2e', len: 1.9 }), { isBike: true }],
  fatbike: [M({ name: 'bike', fat: true, len: 1.95, wid: 0.62 }), { isBike: true }], race: [M({ name: 'bike', stijl: 'race' }), { isBike: true }],
  mtb: [M({ name: 'bike', stijl: 'mtb' }), { isBike: true }], ebike: [M({ name: 'bike', stijl: 'ebike' }), { isBike: true }],
  bakfiets: [M({ name: 'bike', cargo: true, len: 2.55, wid: 0.9 }), { isBike: true }], bezorg: [M({ name: 'bike', delivery: true }), { isBike: true }],
  deel: [M({ name: 'bike', share: true }), { isBike: true }], oud: [M({ name: 'bike', old: true }), { isBike: true }],
  step: [M({ name: 'scooter', len: 1.1, wid: 0.4 }), { isScooter: true }], brom: [M({ name: 'scooter', moped: true, len: 1.7, wid: 0.62 }), { isScooter: true }],
};
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000);
const frustum = new THREE.Frustum(), pm = new THREE.Matrix4();
const getekend = () => { let c = 0; scene.traverse((o) => { if (o.isInstancedMesh && o.name === 'wheel-instances' && o.visible && o.material.visible) c += o.count; }); return c; };
const ronde = (m) => { // de omgeving van het spel: de camera kijkt naar de oorsprong
  cam.position.set(6, 2, 0); cam.lookAt(0, 0.5, 0); cam.updateMatrixWorld(true); // vaste camera: een voertuig ver weg valt buiten beeld
  pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
  beginWheels(scene); addVehicleWheels(m, frustum); endWheels();
};

let id = 0;
for (const [naam, [model, vlag]] of Object.entries(modellen)) {
  const v = Object.assign(new Vehicle(0, 0, 0, model), vlag, { id: 'bw-' + naam + '-' + id++, health: 100 });
  const m = buildVehicleMesh(v);
  scene.add(m);
  const wl = m.userData.wheels || [];
  ok(wl.length === 2, `${naam}: twee wielen`, String(wl.length));
  m.updateMatrixWorld(true);
  const r = m.userData.wheelRadius;
  for (const w of wl) {
    ok(w.scale.x > 0 && w.scale.y > 0 && w.scale.z > 0, `${naam}: positieve schaal`);
    ok(w.matrixWorld.determinant() > 0, `${naam}: positieve determinant (windingsvolgorde)`);
    ok(!Array.isArray(w.material) && !w.material.transparent && w.material.visible !== false, `${naam}: één opaak, zichtbaar materiaal`);
    ok(w.layers.mask === 1, `${naam}: laag 0 na het bouwen`, String(w.layers.mask));
    ok(w.visible && w.geometry.attributes.position.count > 100 && tris(w.geometry) > 100, `${naam}: wiel heeft geometrie`, String(tris(w.geometry)));
    ok(!!w.geometry.attributes.color, `${naam}: wiel heeft kleur per hoekpunt`);
    w.geometry.computeBoundingSphere();
    const bs = w.geometry.boundingSphere;
    ok(bs.radius >= r * 0.7 && bs.radius <= r * 1.2 && bs.center.length() < 0.05, `${naam}: omhullende bevat het wiel`, `${bs.radius.toFixed(2)} vs ${r}`);
    ok(Math.abs(w.position.y - bs.radius) < 0.07, `${naam}: wiel staat op de grond`, String(w.position.y));
  }
  // sturen, rollen en een lekke band: de wielen blijven bestaan en zichtbaar
  updateVehicleWheelSpin(m, 5, 0.016, 1);
  v.flat = true; applyFlatTire(m, v);
  m.updateMatrixWorld(true);
  for (const w of wl) ok(w.scale.x > 0 && w.matrixWorld.determinant() > 0 && Number.isFinite(w.matrixWorld.elements[12]), `${naam}: na sturen en lekke band nog een geldig wiel`);
  v.flat = false; applyFlatTire(m, v);
  // elke afstand: de wielen zelf (instances) of hun LOD-niveau met driehoeken
  for (const d of [3, 10, 20, 35, 45, 60, 90, 120, 170, 250, 300]) {
    m.position.x = 0; cam.position.set(d, 2, 0); cam.updateMatrixWorld(true);
    m.updateMatrixWorld(true);
    updateLodObjects(cam);
    const eigen = wl.filter((w) => w.visible);
    const sib = m.children.filter((c) => c.isMesh && c.name.startsWith('lod:') && c.visible && c.geometry.attributes.position.count > 0);
    // het LOD-niveau van een wiel staat op zijn plek: een niveau met driehoeken en een positie dicht bij een van de twee wielen
    const lodWielen = sib.filter((s) => wl.some((w) => Math.abs(s.position.x - w.position.x) < 0.01 && Math.abs(s.position.y - w.position.y) < 0.01) && tris(s.geometry) >= 30);
    const bedekt = new Set();
    for (const w of wl) {
      if (w.visible) bedekt.add(w);
      else if (lodWielen.some((s) => Math.abs(s.position.x - w.position.x) < 0.01 && Math.abs(s.position.y - w.position.y) < 0.01)) bedekt.add(w);
    }
    ok(bedekt.size === wl.length, `${naam} op ${d} m: beide wielen zichtbaar (wiel of LOD-niveau)`, `${eigen.length} eigen, ${lodWielen.length} LOD`);
    // instancing: alleen de wielen van niveau 0 komen in de pool, en precies zoveel als zichtbaar zijn
    ronde(m);
    ok(getekend() === eigen.length, `${naam} op ${d} m: instances = zichtbare wielen`, `${getekend()} vs ${eigen.length}`);
  }
  // dichtbij en in beeld: beide wielen en hun laag 31; buiten beeld: niets, en weer in beeld: weer wel
  m.position.x = 0; cam.position.set(6, 2, 0); cam.lookAt(0, 0.5, 0); updateLodObjects(cam); ronde(m);
  ok(getekend() === 2, `${naam}: dichtbij in beeld twee instances`, String(getekend()));
  m.position.x = 400; m.updateMatrixWorld(true); ronde(m);
  ok(getekend() === 0, `${naam}: ver buiten beeld geen instances`, String(getekend()));
  m.position.x = 0; m.updateMatrixWorld(true); ronde(m);
  ok(getekend() === 2, `${naam}: terug in beeld weer twee instances`, String(getekend()));
  scene.remove(m);
}
console.log(bad ? `bike_wheels_test: ${bad} van ${n} mislukt` : `bike_wheels_test: alles goed (${n} controles)`);
process.exit(bad ? 1 : 0);
