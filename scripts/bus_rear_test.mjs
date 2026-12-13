// De achterkant van de bus (#1422): lijnnummer boven de achterruit, motorklepnaden, een groene band en reflectoren.
//   node scripts/bus_rear_test.mjs
import './node3d.mjs';
const THREE = await import('three');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const v = new THREE.Vector3();
for (const [naam, model] of [['gelede bus', { name: 'bus', len: 11.5, wid: 2.5, color: '#2e5f9e' }]]) {
  const m = buildVehicleMesh({ id: 5, isBus: true, model, health: 100 });
  m.updateMatrixWorld(true);
  const pts = [];
  m.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const p = o.geometry.attributes.position, c = o.geometry.attributes.color;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pts.push([v.x, v.y, v.z, c ? c.getX(i) : 0, c ? c.getY(i) : 0, c ? c.getZ(i) : 0]); }
  });
  const minX = Math.min(...pts.map((q) => q[0]));
  const rear = pts.filter((q) => q[0] < minX + 0.9);
  ok(rear.some((q) => q[1] > 2.3 && q[1] < 2.7 && Math.abs(q[2]) < 0.35 && q[3] > 0.5 && q[5] < 0.25), naam + ': lijnnummer (amber) boven de achterruit', String(rear.length));
  ok(rear.filter((q) => q[1] > 0.6 && q[1] < 0.85 && q[4] > q[3] * 1.2 && q[4] > q[5]).length > 8, naam + ': groene band over de achterwand');
  ok(rear.some((q) => q[1] > 1.55 && q[1] < 1.65 && Math.abs(q[2]) < 0.8), naam + ': naden van de motorklep');
}
console.log(`bus_rear_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
