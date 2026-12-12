// Voertuigglas blijft doorzichtig op elk schadeniveau (#1536): ook een wrak heeft transparante ruiten
// (donker en dichter, maar nooit ondoorzichtig), zodat je er nog doorheen kijkt.
//   node scripts/vehicle_glass_test.mjs
import './node3d.mjs';
const { vehicleMaterials, WRECK_GLASS_OPACITY } = await import('../game/js/models3d_vehicles.js');

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };

for (const wrecked of [false, true]) {
  const g = vehicleMaterials(wrecked)[1];
  const w = wrecked ? 'wrak' : 'heel';
  check(`${w}: glas is transparant`, g.transparent === true);
  check(`${w}: glas heeft dekking onder 0,9`, g.opacity > 0 && g.opacity < 0.9, String(g.opacity));
  check(`${w}: glas schrijft geen diepte`, g.depthWrite === false);
  check(`${w}: glas heeft geen alphaTest`, !(g.alphaTest > 0));
}
check('wrakglas blijft onder 0,9', WRECK_GLASS_OPACITY < 0.9);
console.log(bad ? `${bad} mislukt` : 'vehicle_glass_test: alles goed');
process.exit(bad ? 1 : 0);
