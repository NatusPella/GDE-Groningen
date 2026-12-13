// Geen losse delen buiten de busdoos (#1527): de bestelbus van 'Even pinnen' (en de andere personenauto's) heeft, met dichte deuren
// en op elke schadetoestand zonder losse deur, alle meshes binnen de doos van het model plus een kleine marge (spiegels, uitlaat).
// Een mesh ver buiten die doos zou als los vlak naast het voertuig zweven. Een losse of openstaande deur telt niet mee.
//   node scripts/vehicle_loose_parts_test.mjs
import './node3d.mjs';
const THREE = await import('three');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };

const MODELS = [
  { name: 'van', len: 5.0, wid: 2.0 },        // Even pinnen (missions_defs.js)
  { name: 'sedan', len: 4.3, wid: 1.8 },
  { name: 'hatch', len: 3.9, wid: 1.75 },
  { name: 'wagon', len: 4.6, wid: 1.8 },
];
let id = 100;
// ook de bestelbus van Even pinnen met een zware klap en een hangende bumper: niets zweeft los
const VOOR = [[2.5, 0, 1.2]];
for (const m of MODELS) {
  for (const [label, dentLog] of [['heel', []], ['gedeukt voor', [[m.len / 2, 0, 1.2]]], ['gedeukt achter', [[-m.len / 2, 0, 1.2]]]]) {
    const v = { id: id++, x: 0, y: 0, z: 0, angle: 0, speed: 0, health: 100, model: { ...m, maxSpeed: 38, color: '#e8e4d8' }, dentLog };
    const g = buildVehicleMesh(v);
    const scene = new THREE.Scene();
    scene.add(g);
    scene.updateMatrixWorld(true);
    const hl = m.len / 2, hw = m.wid / 2;
    const lim = { x: hl + 0.35, z: hw + 0.35, y: 3.2 };
    let stray = 0, worst = '';
    scene.traverse((o) => {
      if (!o.isMesh) return;
      for (let p = o; p; p = p.parent) if (p.visible === false) return;
      const b = new THREE.Box3().setFromObject(o);
      if (b.isEmpty()) return;
      if (b.min.x < -lim.x || b.max.x > lim.x || b.min.z < -lim.z || b.max.z > lim.z || b.max.y > lim.y || b.min.y < -0.3) {
        stray++;
        worst = `${o.name || '-'} ${b.min.toArray().map((q) => q.toFixed(2))} | ${b.max.toArray().map((q) => q.toFixed(2))}`;
      }
    });
    check(`${m.name} ${label}: geen mesh buiten de doos van het voertuig`, stray === 0, `${stray} los, bv. ${worst}`);
    // de bumperbereiken (userData.parts, die bij schade hangen of vallen) dekken de bumpers en niets anders: voor in de neus, achter in de kont
    const geo = g.userData.body && g.userData.body.geometry, parts = geo && geo.userData.parts;
    if (parts) {
      const pos = geo.attributes.position.array, base = geo.userData.base || pos;
      for (const [end, sgn] of [['front', 1], ['rear', -1]]) {
        const q = parts[end];
        let ver = 0, n = 0;
        for (let i = q.start; i < q.end; i++) { n++; if (base[i * 3] * sgn < hl - 0.7 || base[i * 3 + 1] > 1.0) ver++; }
        check(`${m.name} ${label}: ${end}bumper-bereik bevat alleen bumpers`, n > 0 && ver === 0, `${ver} van ${n} hoekpunten ver van de bumper`);
      }
    }
  }
}
console.log(bad ? `${bad} mislukt` : 'vehicle_loose_parts_test: alles goed');
process.exit(bad ? 1 : 0);
