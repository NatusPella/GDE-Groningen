// Het uiterlijk-zaad van bestuurder en rijder (perf 21-12, lookseed.js): weinig varianten, vast per voertuig, nooit NaN,
// en de mens die uitstapt (pedestrians.js) en de figuur in het voertuig (scene3d.js, models3d_vehicles.js) delen hetzelfde zaad.
import fs from 'node:fs';
import { DRIVER_LOOKS, RIDER_LOOKS, driverLookSeed, riderLookSeed } from '../game/js/lookseed.js';

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL ' + name + (info !== '' ? ' (' + info + ')' : '')); } };

const ids = Array.from({ length: 500 }, (_, i) => i);
ok(new Set(ids.map(driverLookSeed)).size === DRIVER_LOOKS, 'bestuurders: precies DRIVER_LOOKS varianten', new Set(ids.map(driverLookSeed)).size);
ok(new Set(ids.map(riderLookSeed)).size === RIDER_LOOKS, 'rijders: precies RIDER_LOOKS varianten');
ok(driverLookSeed(7) === driverLookSeed(7 + DRIVER_LOOKS) && riderLookSeed(3) === riderLookSeed(3 + RIDER_LOOKS), 'zelfde variant per id modulo het aantal');
for (const id of [undefined, null, NaN, 'x', -5, 2.7, 1e9]) ok(Number.isFinite(driverLookSeed(id)) && Number.isFinite(riderLookSeed(id)), 'eindig zaad voor id ' + String(id));
ok(driverLookSeed(0) === 11 && riderLookSeed(0) === 1, 'variant 0 houdt de oude vaste zaden (11 en 1)');

const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
ok(/riderLookSeed\(v\.id\)/.test(lees('models3d_vehicles.js')), 'de rijder in het model gebruikt riderLookSeed');
ok(/driverLookSeed\(v\.id\)/.test(lees('scene3d.js')), 'de bestuurder in de scène gebruikt driverLookSeed');
const ped = lees('pedestrians.js');
ok(/two \? riderLookSeed\(v\.id\) : driverLookSeed\(v\.id\)/.test(ped) && /riderLookSeed\(b\.id\)/.test(ped), 'wie uitstapt of van de fiets valt heeft hetzelfde zaad');
console.log(`${n - bad}/${n} lookseed`);
process.exit(bad ? 1 : 0);
