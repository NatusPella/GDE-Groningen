// Gebouw op de weg (bug 29-11, Dierenriemstraat): de meetfunctie en, met een gebouwde wereld, de stad zelf.
//   node scripts/building_on_road_test.mjs      (zonder wereld: alleen de pure regels, de wereldstap SKIPt)
// Pure regels: een gebouw op de as telt, een rand die minder dan 2 m in de rijbaan steekt is geen "zwaar",
// een doorgang (opening) of een brug/tunnel is legitiem. Op de echte stad: niets staat op de Dierenriemstraat,
// elke autoweg die door het Huis van Groningen loopt heeft een doorgang (de overkluizing is bedoeld), en alle
// "zware" gevallen van de stad staan in KNOWN (docs/GEBOUW-OP-WEG-29-11.md).
import { findBuildingsOnRoad } from './lib/building_road_overlap.mjs';
import { findWorld } from './lib/worldlocator.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info !== '' ? ' (' + JSON.stringify(info) + ')' : ''}`); } };
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const road = (extra = {}) => ({ pts: [[-50, 0], [50, 0]], cat: 'normal', type: 'residential', width: 6.5, name: 'Teststraat', gid: 1, ...extra });

// --- pure regels -----------------------------------------------------------------------------
{
  const over = findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5), gid: 7 }], roads: [road()] });
  ok(over.length === 1 && over[0].severe && over[0].axis >= 15, 'een gebouw op de as is zwaar', over[0]);
  const rand = findBuildingsOnRoad({ buildings: [{ pts: box(-5, 1.6, 5, 9), gid: 8 }], roads: [road()], minArea: 6 });
  ok(rand.length === 1 && !rand[0].severe && rand[0].depth < 2, 'een rand die 1,6 m naast de as begint is geen zwaar geval', rand[0]);
  ok(findBuildingsOnRoad({ buildings: [{ pts: box(-5, 3.3, 5, 9), gid: 9 }], roads: [road()] }).length === 0, 'een gebouw naast de rijbaan telt niet');
  ok(findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5) }], roads: [road({ bridge: true })] }).length === 0, 'een weg op een brug telt niet');
  ok(findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5) }], roads: [road({ tunnel: true })] }).length === 0, 'een weg in een tunnel telt niet');
  ok(findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5) }], roads: [road({ cat: 'foot', type: 'footway', width: 1.8 })] }).length === 0, 'een voetpad is geen rijbaan');
  ok(findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5), canopy: true }], roads: [road()] }).length === 0, 'een luifel telt niet');
  ok(findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5) }], roads: [road()], opening: () => true }).length === 0, 'een doorgang (opening) is een legitieme overkluizing');
  ok(findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5) }], roads: [road()], passages: [{ pts: [[-6, 0], [6, 0]], kind: 'building_passage' }] }).length === 0, 'een gemapte doorgang is legitiem');
  const half = findBuildingsOnRoad({ buildings: [{ pts: box(-5, -5, 5, 5) }], roads: [road()], opening: (b, x) => x < 0 });
  ok(half.length === 1 && half[0].onRoad > 20 && half[0].onRoad < 40, 'alleen het deel zonder opening telt', half[0]);
}

// --- de echte stad ---------------------------------------------------------------------------
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const world = findWorld(ROOT);
if (!world) { console.log('SKIP wereldstap: geen gebouwde wereld (GAME_WORLD of desktop/build/game/world)'); }
else {
  const A = await import('./world/building_on_road_audit.mjs');
  const r = await A.auditWorld(world, { minArea: 6 });
  // 1. de Dierenriemstraat: geen enkel gebouw raakt de rijbaan
  const dr = r.roads.filter((x) => /^Dierenriemstraat$/.test(x.name || '') && x.cat !== 'foot' && x.cat !== 'cycle');
  ok(dr.length >= 6, 'de Dierenriemstraat staat in de kaart (autowegen)', dr.length);
  const onDr = findBuildingsOnRoad({ buildings: r.buildings, roads: dr, opening: r.opening, minArea: 0.5 });
  ok(onDr.length === 0, 'geen gebouw staat op de Dierenriemstraat', onDr.map((h) => `${h.x},${h.y} ${h.onRoad} m2`));
  // 2. het Huis van Groningen: de dienstwegen door de parkeergarage hebben een doorgang, niets blijft dicht op de weg
  const hog = r.buildings.find((b) => b.name === 'House of Groningen');
  ok(!!hog, 'het Huis van Groningen staat in de kaart');
  if (hog) {
    const PS = await import('../game/js/passages.js');
    ok(PS.passagesOf(r.map, hog).length >= 2, 'de garage van het Huis van Groningen heeft doorgangen voor de dienstwegen', PS.passagesOf(r.map, hog).length);
    const own = findBuildingsOnRoad({ buildings: [hog], roads: r.roads, opening: r.opening, minArea: 3 });
    ok(own.length === 0, 'het Huis van Groningen staat nergens dicht op een weg', own);
  }
  // 3. de hele stad: het aantal zware gevallen is bekend
  const KNOWN = new Set([220623674]); // Boumaboulevard: een hoek van 12 m2 (docs/GEBOUW-OP-WEG-29-11.md)
  const severe = r.hits.filter((h) => h.severe && !KNOWN.has(h.osm));
  ok(severe.length === 0, 'er zijn geen nieuwe zware gebouw-op-weg-gevallen in de stad', severe.map((h) => `${h.x},${h.y} ${h.roadName}`));
}

console.log(`building_on_road_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
