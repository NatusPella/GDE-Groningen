// Kwaliteitsronde 0.70 (S11b, #1478): bij remmen in het donker brandden achter twee felle witte lampen naast de remlichten
// (scorekaart voertuigen, beeld 07). Oorzaak: de achteruitrijlichten zaten in de lampgroep van de mesh, en die groep gloeit in het
// donker mee met de koplampen (nightlights3d.js updateVehicleLights). Nu zijn het heldere lenzen in de romp. Alleen de kleine
// kentekenlamp (6 cm) mag wit in de lampgroep achter zitten. Bronscan, geen THREE.
//   node scripts/reverselamp_test.mjs
import fs from 'node:fs';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
for (const f of ['vehicle_van.js', 'vehicle_truck.js', 'models3d_vehicles.js', 'vehicle_kit.js']) {
  const src = fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  for (const line of src.split('\n')) {
    // een wit blokje achter (x begint bij -hl) in de lampgroep
    const m = /B\.box\(-hl[^,]*,\s*[^,]+,\s*[^,]+,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*(?:K\.)?HEADLAMP,\s*G[._]LAMP\)/.exec(line);
    if (!m) continue;
    const groot = Math.max(+m[2], +m[3]);
    ok(groot <= 0.06, `${f}: een wit achterlicht van ${groot} m in de lampgroep (gloeit in het donker): ${line.trim().slice(0, 90)}`);
  }
}
const van = fs.readFileSync(new URL('../game/js/vehicle_van.js', import.meta.url), 'utf8');
ok(/REVERSE_LENS, G\.BODY\)/.test(van), 'de bestelbus heeft een achteruitrijlens in de romp');
ok(/REVERSE_LENS, G\.BODY\)/.test(fs.readFileSync(new URL('../game/js/vehicle_truck.js', import.meta.url), 'utf8')), 'de bakwagen ook');
ok(/REVERSE_LENS, G_BODY\)/.test(fs.readFileSync(new URL('../game/js/models3d_vehicles.js', import.meta.url), 'utf8')), 'de tankwagen ook');
console.log(`reverselamp_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
