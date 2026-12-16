// Bouwtijd van een voertuigmesh (3d:vehicles-pieken op route a7): per model de eerste bouw (koud) en de
// volgende (warm, geometrie uit de cache), in Node. Gebruik: node scripts/perf/vehiclebuild_bench.mjs [--n=40]
import '../node3d.mjs';
await import('../../game/js/player.js');
const { buildVehicleMesh } = await import('../../game/js/models3d_vehicles.js');
const { Vehicle, TRAFFIC_MODELS } = await import('../../game/js/vehicle.js');
const N = Number((process.argv.find((a) => a.startsWith('--n=')) || '--n=40').slice(4));
const models = new Map();
for (const m of TRAFFIC_MODELS()) if (!models.has(m.name)) models.set(m.name, m);
const rows = []; let all = [];
for (const [name, m] of models) {
  const t = [];
  for (let i = 0; i < N; i++) {
    const v = new Vehicle(0, 0, 0, { ...m });
    const a = performance.now();
    const g = buildVehicleMesh(v);
    t.push(performance.now() - a);
    g.userData.builtAt = 0;
  }
  const warm = t.slice(2).sort((a, b) => a - b);
  all = all.concat(warm);
  rows.push([name, t[0].toFixed(2), warm[warm.length >> 1].toFixed(2), warm[Math.floor(warm.length * 0.95)].toFixed(2)]);
}
console.log('model cold(ms) warm-median warm-p95');
for (const r of rows) console.log(r.join('  '));
all.sort((a, b) => a - b);
console.log('alles warm: mediaan', all[all.length >> 1].toFixed(2), 'p95', all[Math.floor(all.length * 0.95)].toFixed(2), 'totaal', all.reduce((a, b) => a + b, 0).toFixed(0), 'ms');
