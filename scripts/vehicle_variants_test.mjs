// De elektrische en de tokkie-auto op de Quaternius-romp van de hatchback (#1422): eigen kenmerken erop, heel, binnen het voertuig.
//   node scripts/vehicle_variants_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
const THREE = await import('three');
const { buildVehicleMesh, hybridKey, carBodyFit } = await import('../game/js/models3d_vehicles.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const car = (flag, extra = {}) => ({ id: 12, model: { name: 'hatch', len: 4.0, wid: 1.75, color: '#2e5f9e', maxSpeed: 30, accel: 8, brake: 20, [flag]: true }, health: 100, ...extra });

for (const [flag, naam] of [['electric', 'elektrisch'], ['tokkie', 'tokkie']]) {
  const v = car(flag);
  ok(hybridKey(v) === 'hatch', naam + ': hybride romp van de hatchback');
  const m = buildVehicleMesh(v);
  ok(m.userData.hybride === 'hatch', naam + ': gebouwd als hybride');
  const vm = m.userData.body.children.find((c) => c.name === 'variantOnderdelen');
  ok(!!vm, naam + ': eigen onderdelen', '');
  if (vm) {
    const p = vm.geometry.attributes.position.array;
    ok(Array.from(p).every(Number.isFinite), naam + ': eindig');
    vm.geometry.computeBoundingBox();
    const bb = vm.geometry.boundingBox, hl = (m.userData.deurLen || 4) / 2, hw = (m.userData.deurWid || 1.75) / 2;
    ok(bb.min.x > -hl - 0.3 && bb.max.x < hl + 0.1 && Math.abs(bb.max.z) < hw + 0.1 && bb.min.y > 0 && bb.max.y < 2.2, naam + ': binnen het voertuig', JSON.stringify(bb));
    ok(vm.geometry.attributes.position.count / 3 < 400, naam + ': klein budget', String(vm.geometry.attributes.position.count / 3));
  }
  ok(!!carBodyFit(v), naam + ': passing voor de tuning bestaat');
  // een wrak en een getunede variant behouden hun gewone gedrag
  const wr = buildVehicleMesh(car(flag, { wrecked: true }));
  ok(!wr.userData.body.children.some((c) => c.name === 'variantOnderdelen'), naam + ': een wrak draagt geen kenmerken');
}
// een gewone hatchback heeft ze niet
const gewoon = buildVehicleMesh({ id: 12, model: { name: 'hatch', len: 3.9, wid: 1.7, color: '#2e5f9e' }, health: 100 });
ok(!gewoon.userData.body.children.some((c) => c.name === 'variantOnderdelen'), 'een gewone hatchback heeft geen eigen kenmerken');
// de roestbak houdt zijn eigen bouwer
ok(hybridKey({ id: 1, model: { name: 'hatch', rusty: true, len: 3.9, wid: 1.7 } }) === null, 'de roestbak houdt zijn bouwer');

console.log(`vehicle_variants_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
