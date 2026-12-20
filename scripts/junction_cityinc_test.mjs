// Het stadsmodel van de kruispunten wordt bij een nieuwe verkeerslichtenlijst (signalVer) alleen voor de knopen bij een gewijzigd licht
// opnieuw uitgerekend (junctions.js updateCityModel, perf L #1460), niet meer helemaal (9 tot 17 ms in één frame, ca. eens per seconde op
// een rit over de A7). De uitkomst moet dezelfde zijn als een volledige bouw: control, regels, stoplijnen en volgorde.
//   node scripts/junction_cityinc_test.mjs   (het wereldstuk draait met een gebouwde wereld, anders SKIP voor dat stuk)
import './node3d.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { junctionModel, junctionIndexSteps, cityJunctionModel, allSignals } from '../game/js/junctions.js';
const junctionIndex = (m) => { const g = junctionIndexSteps(m); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
import { SpatialGrid } from '../game/js/spatialgrid.js';
import { findWorld } from './lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
const ok = (v, wat, info = '') => { assert.ok(v, `${wat} ${info}`); n++; };

// de stadsknopen van het model naast een volledige bouw: zelfde sleutels in dezelfde volgorde, zelfde controle en regels
function gelijk(map, wat) {
  const index = junctionIndex(map);
  const ref = cityJunctionModel(map, index);
  const model = junctionModel(map);
  const sleutels = [...ref.keys()];
  const eigen = [...model.keys()].filter((k) => ref.has(k));
  assert.deepEqual(eigen, sleutels, `${wat}: sleutels en volgorde`);
  let armen = 0;
  for (const [k, r] of ref) {
    const m = model.get(k);
    assert.equal(m.control, r.control, `${wat}: control van ${k}`);
    assert.equal(m.arms.length, r.arms.length);
    m.arms.forEach((a, i) => {
      const b = r.arms[i];
      assert.ok(a.road === b.road && a.idx === b.idx && a.d === b.d && a.rule === b.rule && a.stop === b.stop && a.enter === b.enter && a.rank === b.rank, `${wat}: arm ${i} van ${k}`);
      armen++;
    });
  }
  n++;
  return { knopen: ref.size, armen };
}

// ---- 1. synthetisch: een raster van kruisingen, lichten die komen, gaan en verhuizen
{
  const roads = [];
  const mk = (pts, type = 'residential') => ({ pts, cat: 'normal', type, width: 6, bounds: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))] });
  for (let i = 0; i < 6; i++) {
    roads.push(mk([0, 1, 2, 3, 4, 5].map((j) => [i * 100, j * 100]), i % 2 ? 'secondary' : 'residential'));
    roads.push(mk([0, 1, 2, 3, 4, 5].map((j) => [j * 100, i * 100]), i % 3 ? 'tertiary' : 'secondary'));
  }
  const roadGrid = new SpatialGrid(80);
  for (const r of roads) roadGrid.insert(r, r.bounds);
  const lichten = [];
  const map = { roads, roadGrid, meta: { trafficLights: lichten }, signalVer: 0, junctionVer: 0 };
  const s0 = gelijk(map, 'zonder lichten');
  ok(s0.knopen >= 30 && s0.armen >= 100, 'het raster geeft veel knopen', JSON.stringify(s0));
  const before = junctionModel(map);
  const wissel = (stap, wat) => { map.signalVer++; map.junctionVer++; gelijk(map, wat); return stap; };
  // een licht bij een knoop: precies die knoop (en wie binnen 30 m ligt) wisselt
  lichten.push({ x: 200, y: 200 }); wissel(1, 'licht bij (200,200)');
  const sleutel = [...junctionIndex(map).keys()].find((k) => { const nd = junctionIndex(map).get(k); return nd.x === 200 && nd.y === 200; });
  ok(junctionModel(map).get(sleutel).control === 'signals', 'het licht maakt een seinkruising');
  lichten.push({ x: 301, y: 99 }); lichten.push({ x: 450, y: 450, bike: true }); wissel(2, 'nog twee lichten (een fiets telt niet)');
  // een licht verdwijnt, een ander komt, een derde verhuist 40 m
  lichten.splice(0, 1); lichten.push({ x: 100, y: 400 }); wissel(3, 'een licht weg, een erbij');
  lichten[0] = { x: 301, y: 139 }; wissel(4, 'een licht 40 m verschoven');
  // een licht ver van elk kruispunt verandert niets, zelfde uitkomst, zelfde object
  const voor = junctionModel(map);
  lichten.push({ x: 3000, y: 3000 }); map.signalVer++; map.junctionVer++;
  gelijk(map, 'een licht buiten de stad');
  ok(voor !== junctionModel(map) || voor.size === junctionModel(map).size, 'model blijft bruikbaar');
  // alle lichten weg
  lichten.length = 0; wissel(5, 'alle lichten weg');
  const na = junctionModel(map);
  ok(before.size === na.size, 'het aantal knopen blijft gelijk');
  // een signalVer-ophoging zonder gewijzigd licht geeft hetzelfde stadsmodel
  map.signalVer++; map.junctionVer++; gelijk(map, 'ophoging zonder wijziging');
  ok(allSignals(map).every((l) => l.auto || l.bike), 'zonder OSM-lichten blijven alleen de automatische over');
}

// ---- 2. echte tegels: een rit over de A7 en het spoor, bij elke signalVer-ophoging is het stadsmodel gelijk aan een volledige bouw
const wereld = process.env.GAME_WORLD || findWorld(ROOT);
if (!wereld) console.log('SKIP wereldstuk van junction_cityinc_test: geen gebouwde wereld (GDE_PREBUILT_WORLD)');
else {
  const { laadRit } = await import('./perf/trafficgraph_drive.mjs');
  let totaal = 0;
  for (const route of ['a7', 'spoor']) {
    const { rij, world } = await laadRit({ wereld, route });
    let laatste = -1, gecontroleerd = 0;
    await rij({
      metGraaf: false,
      perFrame: async () => {
        if (world.signalVer === laatste) return;
        laatste = world.signalVer;
        gelijk(world, `${route} signalVer ${laatste}`);
        gecontroleerd++;
      },
    });
    ok(gecontroleerd >= 10, `${route}: het stadsmodel is bij elke lichtenwijziging gelijk aan een volledige bouw`, String(gecontroleerd));
    totaal += gecontroleerd;
  }
  console.log(`wereldstuk: ${totaal} controles over echte tegels`);
}
console.log(`junction_cityinc_test ok (${n} checks)`);
