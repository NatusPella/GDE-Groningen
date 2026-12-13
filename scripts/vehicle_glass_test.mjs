// Voertuigglas blijft doorzichtig op elk schadeniveau (#1536): ook een wrak heeft transparante ruiten
// (de wrakruit opent cabin3d.js, zie cabin_test.mjs), zodat je er nog doorheen kijkt.
//   node scripts/vehicle_glass_test.mjs
import './node3d.mjs';
const { vehicleMaterials, damagedGlassOpacity, DAMAGED_GLASS_MAX_OPACITY } = await import('../game/js/models3d_vehicles.js');

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };

// een wrak: cabin3d.js zet het glas open zodra de wrakcabine bestaat (cabin_test.mjs); hier alleen het heel gebleven glas
for (const wrecked of [false]) {
  const g = vehicleMaterials(wrecked)[1];
  const w = wrecked ? 'wrak' : 'heel';
  check(`${w}: glas is transparant`, g.transparent === true);
  check(`${w}: glas heeft dekking onder 0,9`, g.opacity > 0 && g.opacity < 0.9, String(g.opacity));
  check(`${w}: glas schrijft geen diepte`, g.depthWrite === false);
  check(`${w}: glas heeft geen alphaTest`, !(g.alphaTest > 0));
}
// Op elk schadeniveau blijft het glas doorzichtig: de dekking stijgt met de schade maar blijft onder de grens
let prev = 0;
for (let k = 0; k <= 3; k += 0.25) {
  const o = damagedGlassOpacity(k);
  check(`schade ${k}: dekking onder 1`, o < 1 && o >= prev - 1e-9, String(o));
  prev = o;
}
check('de grens ligt onder 0,9', DAMAGED_GLASS_MAX_OPACITY < 0.9);
check('NaN-schade geeft gewoon glas', damagedGlassOpacity(NaN) === damagedGlassOpacity(0));

// De bron zet de dekking nooit meer op 1 bij schade
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../game/js/models3d_vehicles.js', import.meta.url), 'utf8');
check('syncDamageMaterials gebruikt damagedGlassOpacity', /opacity = damagedGlassOpacity\(k\)/.test(src) && !/opacity = Math\.min\(1, GLASS_OPACITY/.test(src));

console.log(bad ? `${bad} mislukt` : 'vehicle_glass_test: alles goed');
process.exit(bad ? 1 : 0);
