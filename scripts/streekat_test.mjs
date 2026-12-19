// De streek van een plek (G46, #1499): de dorps- en plattelandsdichtheid van simlagen.js wordt nu echt toegepast. Voorheen gaf het
// wijkprofiel buiten de stad 'standaard' en dus de stadsdichtheid: in een polder evenveel wandelaars als in een woonwijk.
//   node scripts/streekat_test.mjs
// Met game/world (index-provincie.json) ook op de echte plaatsen: Warffum is een dorp, de polder ertussen platteland, de stad blijft stad.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { worldDir } from './lib/worldlocator.mjs';
import { wgsToWorld } from '../game/js/rdnew.js';

const S = await import('../game/js/simlagen.js');
const { setWorldPlaces, komSoortAt } = await import('../game/js/worldplaces.js');
const { simStreekAt } = await import('../game/js/streekat.js');
const R = await import('../game/js/trafficrhythm.js');

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

// 1. streekVoor: zonder provinciedata het wijkprofiel (stad en tests ongewijzigd), anders de kom
{
  ok(S.streekVoor('centrum', null) === 'centrum' && S.streekVoor('standaard', null) === 'stad', 'zonder plaatsen: het wijkprofiel');
  ok(S.streekVoor('centrum', 'city') === 'centrum' && S.streekVoor('industrie', 'city') === 'industrie', 'in de stad: het wijkprofiel');
  ok(S.streekVoor('standaard', '', true) === 'stad', 'een stadswijk buiten de kom (Zernike): stad');
  ok(S.streekVoor('standaard', 'village') === 'dorp' && S.streekVoor('standaard', 'hamlet') === 'dorp', 'dorp en gehucht: dorp');
  ok(S.streekVoor('standaard', 'town') === 'stad' && S.streekVoor('standaard', 'industrial') === 'industrie', 'een stadje en een industriegebied');
  ok(S.streekVoor('standaard', '') === 'platteland', 'open land: platteland');
}

// 2. de dichtheid werkt door: minder wandelaars en auto's in het dorp en op het platteland, nooit meer dan in de stad
{
  const st = S.voetgangerOpties('standaard', 14, 0).target, dorp = S.voetgangerOpties('standaard', 14, 0, 'dorp').target, land = S.voetgangerOpties('standaard', 14, 0, 'platteland').target;
  ok(st > dorp && dorp > land, `wandelaars stad ${st} > dorp ${dorp} > platteland ${land}`);
  ok(dorp >= 4, `een dorp is niet leeg: ${dorp}`);
  ok(S.voetgangerOpties('standaard', 14, 0).target === S.voetgangerOpties('standaard', 14, 0, null).target, 'zonder streek: zoals vroeger');
  ok(S.autoStreekFactor('stad') === 1 && S.autoStreekFactor('centrum') === 1 && S.autoStreekFactor('industrie') === 1, 'stad, centrum en industrie houden hun autodoel');
  ok(S.autoStreekFactor('dorp') < 1 && S.autoStreekFactor('platteland') < S.autoStreekFactor('dorp'), 'dorp en platteland minder auto\'s');
  ok(S.autoStreekFactor('platteland') >= S.AUTO_BODEM, 'een bodem: de provinciale weg is niet leeg');
  for (const h of [3, 8, 12, 17, 23]) {
    const stad = R.carTargetFactor(h, 'standaard', 0, false), dorp = R.carTargetFactor(h, 'standaard', 0, false, 'dorp'), land = R.carTargetFactor(h, 'standaard', 0, false, 'platteland');
    ok(stad <= 1 && dorp <= stad && land <= dorp && land > 0, `${h} uur: stad ${stad.toFixed(2)} >= dorp ${dorp.toFixed(2)} >= platteland ${land.toFixed(2)} > 0`);
  }
  ok(R.carTargetFactor(12, 'standaard', 0, false) === R.carTargetFactor(12, 'standaard', 0, false, null), 'zonder streek: zoals vroeger');
}

// 3. komSoortAt en simStreekAt met een kleine provincie; de cache gaat leeg als de plaatsen binnenkomen
{
  const map = { meta: { neighbourhoodPoints: [{ name: 'Binnenstad', x: 0, y: 0 }] } };
  setWorldPlaces([]);
  ok(komSoortAt(9000, 0) === null, 'zonder plaatsen: null');
  ok(simStreekAt(map, 9000, 0).streek === 'stad', 'zonder plaatsen: het wijkprofiel (standaard = stad)');
  setWorldPlaces([
    { name: 'Stad', kind: 'city', x: 0, y: 0, pop: 200000 },
    { name: 'Dorp', kind: 'village', x: 9000, y: 0, pop: 1500 },
    { name: 'Gehucht', kind: 'hamlet', x: 12000, y: 0, pop: 200 },
    { name: 'Haven', kind: 'industrial', x: 20000, y: 0 },
    { name: 'Randdorp', kind: 'village', x: 2900, y: 0, pop: 1500 },
  ]);
  ok(komSoortAt(9000, 50) === 'village' && komSoortAt(12000, 0) === 'hamlet', 'in de kom van een dorp en een gehucht');
  ok(komSoortAt(2900, 0) === 'village', 'een dorp tegen de stad aan: de kleinste kom wint');
  ok(komSoortAt(15500, 0) === '' && komSoortAt(20500, 0) === 'industrial', 'open land en een industriegebied');
  ok(simStreekAt(map, 9000, 0).streek === 'dorp', 'de cache ging leeg toen de plaatsen kwamen');
  ok(simStreekAt(map, 15500, 0).streek === 'platteland' && simStreekAt(map, 100, 100).streek === 'centrum', 'polder, en in de stad het wijkprofiel');
  ok(simStreekAt(map, 15500, 0) === simStreekAt(map, 15510, 10), 'één antwoord per cel (bewaard)');
}

// 4. de bedrading: voetgangers en auto's vragen de streek van de plek
{
  const ped = fs.readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  ok(/simStreekAt\(world\.map, player\.x, player\.y\)/.test(ped) && /voetgangerOpties\(sa\.key, [^;]*sa\.streek\)/.test(ped), 'pedestrians.js: de streek van de plek');
  ok((main.match(/carTargetFactor\([^;]*sa0?\.streek[,)]/g) || []).length === 2, 'main.js: beide autodoelen (speler en losse groep) met de streek');
  ok(/scaledTarget\(30\) \* MODS\.cars \* trafficFactor\(\) \* fa \* rf/.test(main), 'het autodoel blijft via scaledTarget (lage fps schaalt terug)');
  // in beeld gezien (G46): na een sprong naar de polder vulde vehicle.js het verkeer met de stadsdichtheid (16 auto's binnen 260 m)
  const veh = fs.readFileSync(new URL('../game/js/vehicle.js', import.meta.url), 'utf8');
  ok(/simStreekAt\(map, player\.x, player\.y\)/.test(veh) && /verkeerOpties\(sa\.key, [^;]*sa\.streek\)/.test(veh), 'vehicle.js: het vullen na een sprong met de streek van de plek');
}

// 5. de echte provincie (als de wereld er is)
{
  const file = path.join(worldDir(), 'index-provincie.json');
  if (!fs.existsSync(file)) console.log('streekat_test: geen game/world, echte plaatsen overgeslagen');
  else {
    setWorldPlaces(JSON.parse(fs.readFileSync(file, 'utf8')).global.places);
    const at = (lat, lon) => { const [x, y] = wgsToWorld(lat, lon); return komSoortAt(x, y); };
    ok(at(53.2185, 6.5672) === 'city', `Grote Markt: stad (${at(53.2185, 6.5672)})`);
    ok(['village', 'hamlet'].includes(at(53.3925, 6.5606)), `Warffum: dorp (${at(53.3925, 6.5606)})`);
    ok(at(53.37, 6.53) === '', `de polder tussen Warffum en Winsum: open land (${at(53.37, 6.53)})`);
  }
}

console.log(`streekat_test: ${n} controles ok`);
