// P28 (B23): de laatste terugvallen van het plaatsen laten een regel achter en gebruiken thuis.   node scripts/laatste_terugval_test.mjs
import { readFileSync } from 'node:fs';
const r = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const md = r('mapdata.js'), sf = r('safety.js');
ok(/\[plaatsing\] geen open plek gevonden/.test(md) && /\[plaatsing\] openSpotNear/.test(md), 'mapdata: de twee laatste terugvallen waarschuwen');
ok(/world\.spawnPoint \|\| \(map\.meta\.landmarks/.test(sf) && /\[safety\] safeSpot: geen open plek/.test(sf), 'safeSpot: thuis voor het herkenningspunt, met een regel');
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
