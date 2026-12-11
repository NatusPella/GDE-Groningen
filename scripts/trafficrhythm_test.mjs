// Verkeer waar het hoort (G44, #1499): node scripts/trafficrhythm_test.mjs
import fs from 'node:fs';
import { ROAD_CLASS_WEIGHT, roadLength, roadSpawnWeight, pickWeighted, carTargetFactor, bikeTargetFactor, CENTRE_CAR_FACTOR, NIGHT_BIKE_FLOOR } from '../game/js/trafficrhythm.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const road = (cat, len) => ({ cat, pts: [[0, 0], [len, 0]] });

ok(roadLength(road('minor', 120)) === 120, 'lengte van een weg');
const r = road('major', 50); roadLength(r); ok(r._len === 50, 'de lengte wordt bewaard');
ok(ROAD_CLASS_WEIGHT.major > ROAD_CLASS_WEIGHT.normal && ROAD_CLASS_WEIGHT.normal > ROAD_CLASS_WEIGHT.minor && ROAD_CLASS_WEIGHT.minor > ROAD_CLASS_WEIGHT.service, 'hoofdweg > straat > woonstraat > erf');
ok(roadSpawnWeight(road('major', 200)) > 5 * roadSpawnWeight(road('minor', 120)), 'een stuk ring trekt veel meer dan een woonstraat');
ok(roadSpawnWeight(road('minor', 5)) > 0, 'een kort stukje weegt nog iets');
ok(roadSpawnWeight(road('normal', 100), true) === roadSpawnWeight(road('normal', 100)) / 2, 'in de binnenstad weegt een straat de helft');
ok(roadSpawnWeight(road('major', 100), true) === roadSpawnWeight(road('major', 100)), 'de ring rond het centrum niet');

// gewogen keuze
{
  const w = new Float64Array([1, 0, 3]);
  const tel = [0, 0, 0];
  for (let i = 0; i < 4000; i++) tel[pickWeighted(w, i / 4000)]++;
  ok(tel[1] === 0 && Math.abs(tel[2] / tel[0] - 3) < 0.05, 'naar gewicht', tel.join());
  ok(pickWeighted([], 0.5) === -1 && pickWeighted([0, 0], 0.7) === 1, 'leeg of zonder gewicht: geen fout');
  ok(pickWeighted([1, 1], 1) === 1 && pickWeighted([1, 1], 0) === 0, 'randen');
}
// een stratengrid van tien korte woonstraten tegen één stuk ring: de ring krijgt de meeste auto's
{
  const roads = [...Array.from({ length: 10 }, () => road('minor', 60)), road('major', 300)];
  const w = roads.map((x) => roadSpawnWeight(x));
  let ring = 0;
  for (let i = 0; i < 1000; i++) if (pickWeighted(w, i / 1000) === 10) ring++;
  ok(ring > 600, 'de ring krijgt het meeste verkeer (was 1 op 11)', ring);
}

// hoeveel: nooit boven het oude doel, 's nachts rustig, de binnenstad minder auto's
for (let h = 0; h < 24; h += 0.5) {
  ok(carTargetFactor(h, 'standaard') <= 1 && carTargetFactor(h, 'standaard') > 0, 'nooit meer auto\'s dan vroeger', h);
  ok(bikeTargetFactor(h, 'standaard') <= 1 && bikeTargetFactor(h, 'standaard') >= NIGHT_BIKE_FLOOR, 'fietsers tussen de bodem en het oude doel', h);
}
ok(carTargetFactor(3, 'standaard') < 0.3, 'om drie uur \'s nachts weinig auto\'s', carTargetFactor(3, 'standaard'));
ok(carTargetFactor(8, 'standaard') === 1, 'in de spits het volle doel');
ok(carTargetFactor(23, 'standaard') < carTargetFactor(20, 'standaard'), 'de avond loopt af');
ok(Math.abs(carTargetFactor(13, 'centrum', 0, true) - carTargetFactor(13, 'centrum') * CENTRE_CAR_FACTOR) < 1e-9, 'binnenstad: minder auto\'s');
ok(carTargetFactor(13, 'standaard', 1) < carTargetFactor(13, 'standaard', 0), 'regen haalt wat verkeer weg');

// de aanroepers: vehicle.js kiest gewogen, main.js zet het doel met het uur en schaalt via scaledTarget (lage fps)
const veh = fs.readFileSync(new URL('../game/js/vehicle.js', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(veh.includes('candidates[pickWeighted(spawnWeightView, Math.random(), weightSum)]'), 'vehicle.js kiest de spawnweg gewogen');
const carsFn = veh.slice(veh.indexOf('export function manageTrafficPopulation'), veh.indexOf('\n}\n', veh.indexOf('export function manageTrafficPopulation')));
ok(carsFn.length > 500 && !carsFn.includes('candidates[Math.floor(Math.random() * candidates.length)]'), 'auto\'s niet meer uniform per wegstuk');
ok(main.includes('scaledTarget(30) * MODS.cars * trafficFactor() * fa * rf'), 'main.js: autodoel met het uur, via scaledTarget');
ok(main.includes('scaledTarget(CENTRE_BIKE_EXTRA) * bf'), 'main.js: meer fietsers in de binnenstad, via scaledTarget');

console.log(fails ? `trafficrhythm_test: ${fails} van ${n} FOUT` : `trafficrhythm_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
