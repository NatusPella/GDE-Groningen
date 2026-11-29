// Knipperlichten (melding eigenaar 29-11, #1349): voor elk voertuigtype en elke uitvoering (scripts/lib/indicator_specimens.mjs, met de echte
// modelgeometrie) zitten de lampen op de romp: niet zwevend, niet erin, op de juiste hoek (voor en achter), links-rechts symmetrisch,
// op een redelijke hoogte, oranje, en het juiste licht knippert bij de juiste richting (links = z < 0, ook na de draai van het spel);
// de alarmlichten laten alle lampen knipperen.
//   node scripts/indicator_geometry_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
await import('../game/js/player.js');
const THREE = await import('three');
const { indicatorSpecimens } = await import('./lib/indicator_specimens.mjs');
const { buildVehicleMesh, updateIndicatorLamps } = await import('../game/js/models3d_vehicles.js');
const { bodyTriangles, hitX, indicatorClass } = await import('../game/js/vehicle/indicatoranchors.js');

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };
const f = (n) => n.toFixed(2);

for (const { id, v } of indicatorSpecimens()) {
  const cls = indicatorClass(v);
  const two = cls === 'bicycle' || cls === 'scooter' || cls === 'motorbike';
  v.indicator = 'hazard';
  const mesh = buildVehicleMesh(v);
  updateIndicatorLamps(mesh, v, 0);
  const lamps = mesh.userData.indLamps || [];
  const naam = `${id} (${cls})`;
  check(`${naam}: aantal lampen`, lamps.length === (cls === 'bicycle' ? 2 : 4), `${lamps.length}`);

  // de romp (zonder wielen, lampen, LOD's en berijder), in de assen van het voertuig
  const wheels = mesh.userData.wheels || [];
  const rear = mesh.userData.busRear;
  const skip = (o) => wheels.includes(o) || lamps.includes(o) || (o.name || '').startsWith('lod') || o === mesh.userData.riderMesh || (two && o.isGroup);
  const tris = bodyTriangles(mesh, (o) => skip(o) || o === rear);
  const rearTris = rear ? bodyTriangles(rear, skip) : tris;
  const box = (t) => { const b = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }; for (let i = 0; i < t.length; i++) { const k = i % 3; b.min[k] = Math.min(b.min[k], t[i]); b.max[k] = Math.max(b.max[k], t[i]); } return b; };
  const bf = box(tris), br = box(rearTris);

  const per = new Map();
  for (const l of lamps) {
    const end = l.userData.end;
    const lb = rear && end < 0 ? br : bf;
    const [px, py, pz] = [l.position.x, l.position.y, l.position.z];
    const hw = Math.max(lb.max[2], -lb.min[2]);
    // juiste kant: links is z < 0
    check(`${naam}: kant en teken van z kloppen`, (l.userData.side < 0) === (pz < 0), `side ${l.userData.side} z ${f(pz)}`);
    // juiste hoek: voor aan de voorkant, achter aan de achterkant
    check(`${naam}: ${end > 0 ? 'voor' : 'achter'}lamp aan het juiste eind`, end > 0 ? px > 0 : px < -0.1 || (rear && px < lb.min[0] + 1), `x ${f(px)}`);
    // binnen de romp, niet verder dan de rand van het eind, en niet buiten de breedte
    const eind = end > 0 ? bf.max[0] : lb.min[0];
    check(`${naam}: lamp niet voorbij het eind van de romp`, end > 0 ? px <= eind + 0.06 : px >= eind - 0.06, `x ${f(px)} eind ${f(eind)}`);
    check(`${naam}: lamp binnen de breedte`, Math.abs(pz) <= hw + 0.06, `z ${f(pz)} breedte ${f(hw)}`);
    check(`${naam}: lamp op redelijke hoogte`, py >= (two ? 0.15 : 0.3) && py <= (cls === 'bus' ? 2.2 : lb.max[1]), `y ${f(py)} hoog ${f(lb.max[1])}`);
    // niet zwevend: er ligt romp onder het lampvlak (binnen 0,1 m van de achterkant van de lamp)
    if (!two) {
      const t = end < 0 && rear ? rearTris : tris;
      const dep = l.geometry.parameters.width;
      const inner = px - end * (dep / 2);
      const hit = hitX(t, py, pz, end);
      check(`${naam}: lamp zit op de romp (niet zwevend)`, hit !== null && Math.abs(hit - inner) <= 0.12, `hit ${hit === null ? "geen" : f(hit)} binnenvlak ${f(inner)} z ${f(pz)} y ${f(py)}`);
    }
    // kleur oranje
    const c = l.material.color;
    check(`${naam}: lamp is oranje`, c.r > 0.8 && c.g > 0.25 && c.g < 0.75 && c.b < 0.25, `${c.r.toFixed(2)} ${c.g.toFixed(2)} ${c.b.toFixed(2)}`);
    const key = end;
    if (!per.has(key)) per.set(key, []);
    per.get(key).push(l);
  }
  // symmetrisch: links en rechts op hetzelfde eind hebben dezelfde x en y en tegengestelde z
  for (const [end, ls] of per) {
    const L = ls.filter((l) => l.userData.side < 0), R = ls.filter((l) => l.userData.side > 0);
    check(`${naam}: ${end > 0 ? 'voor' : 'achter'} heeft links en rechts`, L.length === 1 && R.length === 1, `${L.length}/${R.length}`);
    if (L.length === 1 && R.length === 1) {
      const a = L[0].position, b = R[0].position;
      check(`${naam}: ${end > 0 ? 'voor' : 'achter'} symmetrisch`, Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.z + b.z) < 1e-6, `${f(a.x)},${f(a.y)},${f(a.z)} tegen ${f(b.x)},${f(b.y)},${f(b.z)}`);
    }
  }
  // gedrag: wie knippert er bij welke richting
  const zichtbaar = (ind, t) => { v.indicator = ind; updateIndicatorLamps(mesh, v, t); return lamps.filter((l) => l.visible); };
  const half = lamps.length / 2;
  const links = zichtbaar('left', 0), rechts = zichtbaar('right', 0), alarm = zichtbaar('hazard', 0), uit = zichtbaar(null, 0), pauze = zichtbaar('left', 0.62);
  check(`${naam}: links knippert alleen links`, links.length === half && links.every((l) => l.position.z < 0), `${links.length} lampen`);
  check(`${naam}: rechts knippert alleen rechts`, rechts.length === half && rechts.every((l) => l.position.z > 0), `${rechts.length} lampen`);
  check(`${naam}: alarmlichten laten alles knipperen`, alarm.length === lamps.length, `${alarm.length}/${lamps.length}`);
  check(`${naam}: zonder richting geen licht`, uit.length === 0);
  check(`${naam}: in de donkere helft van de periode brandt er niets`, pauze.length === 0);

  // links is links in de wereld: scene3d draait het model met rotation.y = -angle (x voor, z = wereld-z); rechtsaf is een toenemende hoek
  mesh.rotation.y = -0.7; mesh.updateMatrixWorld(true);
  const linksW = new THREE.Vector3(); const rechtsW = new THREE.Vector3();
  const lamp = lamps.find((l) => l.userData.side < 0 && l.userData.end > 0) || lamps.find((l) => l.userData.side < 0);
  const lampR = lamps.find((l) => l.userData.side > 0 && l.userData.end > 0) || lamps.find((l) => l.userData.side > 0);
  if (lamp && lampR) {
    lamp.getWorldPosition(linksW); lampR.getWorldPosition(rechtsW);
    const vooruit = new THREE.Vector3(Math.cos(0.7), 0, Math.sin(0.7)); // de rijrichting in de wereld bij hoek 0.7
    const rechts2 = new THREE.Vector3(-Math.sin(0.7), 0, Math.cos(0.7)); // rechts van de rijrichting (de hoek neemt toe bij rechtsaf)
    void vooruit;
    check(`${naam}: het linkerlicht zit links van de rijrichting`, linksW.clone().sub(rechtsW).dot(rechts2) < 0);
  }
}
if (bad) { console.log(`${bad} fout(en)`); process.exit(1); }
console.log('indicator_geometry_test: ok');
