// Blokken op de rijbaan (melding 29-11, Delfzijl): de voetafdruk van een stadsrekwisiet, de kerbplek en het kleine gebouw op het asfalt.
//   node scripts/road_blocks_test.mjs
// Puur deel (altijd) en het echte deel over de gebouwde tegels van Delfzijl en de provincie (SKIP zonder wereld).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROP_FOOTPRINT, footprintPoints, footprintClear, kerbSpot, roadside } from '../game/js/stadsplan.js';
import { misplacedBuilding } from '../game/js/propfilter.js';
import { findWorld } from './lib/worldlocator.mjs';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };

// een rechte weg langs de x-as, 6 m breed
const road = { pts: [[-200, 0], [200, 0]], width: 6, type: 'residential', cat: 'normal' };
const map = { roadsNear: () => [road], buildingsNear: () => [], waterNear: () => [] };
const dep = { roadKind: () => 7, openGround: () => true, waterGap: () => -99 };

// 1. de container (6,1 m lang) staat nooit op de weg, uit welke hoek en van welke kant ook
for (const [px, py] of [[0, 20], [37, -15], [-80, 8], [120, -3]]) {
  const q = kerbSpot(map, px, py, { kind: 'container' }, dep);
  ok(!!q, `kerbplek voor container bij ${px},${py}`);
  if (!q) continue;
  for (const [x, y] of footprintPoints(q, PROP_FOOTPRINT.container)) ok(Math.abs(y) >= 3 + 0.2, `container-punt ${x.toFixed(1)},${y.toFixed(1)} ligt op de rijbaan`);
}
// 2. de oude stand (lange kant naar de weg) wordt afgekeurd
const along = PROP_FOOTPRINT.container;
ok(along[1] > along[0], 'de container ligt met zijn lengte (lokaal z) langs de weg');
ok(footprintClear({ x: 0, y: 4.6, a: -Math.PI / 2 }, 'container', [road]), 'op 1,6 m van de rand past de container naast de weg');
const oldHalf = [3.05, 1.2];
const spot = { x: 0, y: 4.6, a: -Math.PI / 2 };
ok(footprintPoints(spot, oldHalf).some(([, y]) => Math.abs(y) < 3), 'de oude voetafdruk (lange kant naar de weg) stak de rijbaan op');
// 3. een tweede weg vlak naast de plek telt ook (voorheen alleen de dichtstbijzijnde weg)
const cross = { pts: [[0, -50], [0, 50]], width: 5, cat: 'normal' };
ok(!footprintClear({ x: 0, y: 4.6, a: -Math.PI / 2 }, 'bolder', [road, cross]), 'een bolder op een dwarsweg valt af');
ok(footprintClear({ x: 30, y: 4.6, a: -Math.PI / 2 }, 'bolder', [road, cross]), 'een bolder ver van de dwarsweg mag');
// 4. een voetpad telt niet als rijbaan
ok(footprintClear({ x: 0, y: 4.6, a: -Math.PI / 2 }, 'bolder', [{ pts: [[-5, 4.6], [5, 4.6]], width: 2, cat: 'foot' }]), 'een voetpad is geen rijbaan');
// 5. roadside geeft de kijkhoek door aan de toets
let seen = null; roadside(10, 20, [road], (x, y, a) => { seen = a; return true; });
ok(seen !== null && Math.abs(Math.abs(seen) - Math.PI / 2) < 1e-6, 'roadside geeft de hoek naar de weg door');

// 6. een klein gebouw met een kwart van de omtrek op de rijbaan vervalt; een groot gebouw of een benoemd gebouw niet
const sq = (cx, cy, w, h) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2], [cx - w / 2, cy - h / 2]];
const bm = { roadsNear: () => [{ ...road, bounds: [-200, -3, 200, 3] }], buildingsNear: () => [], waterNear: () => [] };
ok(misplacedBuilding(bm, { pts: sq(0, 3.4, 4, 2.4), type: 'yes' }) === 'weg', 'klein gebouw half op de weg vervalt');
ok(misplacedBuilding(bm, { pts: sq(0, 6.5, 4, 3), type: 'yes' }) === null, 'klein gebouw naast de weg blijft');
ok(misplacedBuilding(bm, { pts: sq(0, 6.3, 12, 8), type: 'house' }) === null, 'een huis van 96 m2 met een hoek op de weg blijft');
ok(misplacedBuilding(bm, { pts: sq(0, 3.4, 4, 2.4), type: 'yes', name: 'Pomphuis' }) === null, 'een benoemd gebouw blijft');
// 6b. een huis (tot 150 m2) met een vijfde of meer van zijn grondvlak op de rijbaan vervalt (Stadskanaal 29-11: vierkant huis midden op de weg); met doorgang of naam blijft het
ok(misplacedBuilding(bm, { pts: sq(0, 3.5, 8, 8), type: 'house' }) === 'weg', 'een huis van 64 m2 half op de weg vervalt');
ok(misplacedBuilding(bm, { pts: sq(0, 3.5, 8, 8), type: 'house', passages: [{}] }) === null, 'een huis met een doorgang blijft');
ok(misplacedBuilding(bm, { pts: sq(0, 3.5, 8, 8), type: 'house', name: 'Dorpshuis' }) === null, 'een benoemd huis blijft');
ok(misplacedBuilding(bm, { pts: sq(0, 6, 10, 8), type: 'house' }) === null, 'een rijtjeshuis met zijn voorgevel op de rand van de straat (12% van het vlak) blijft');
ok(misplacedBuilding(bm, { pts: sq(0, 7.8, 20, 12), type: 'retail' }) === null, 'een pand boven 150 m2 met 10% op de weg blijft');
ok(misplacedBuilding(bm, { pts: sq(0, 2, 20, 12), type: 'industrial' }) === 'weg', 'een pand boven 150 m2 met de helft op de weg vervalt');
ok(misplacedBuilding(bm, { pts: sq(0, 2, 20, 12), type: 'industrial', passages: [{}] }) === null, 'een groot pand met een doorgang blijft');

// 7. de echte wereld: geen rekwisiet, kitonderdeel, landmark of klein gebouw op de rijbaan (Delfzijl en de provincie)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = findWorld(ROOT);
if (!out) console.log('SKIP wereldcontrole: geen game/world met de provinciegegevens');
else {
  const B = await import('./world/road_blocks_audit.mjs');
  const R = await B.runBlocks(out);
  for (const k of B.ZERO) ok((R.counts[k] || 0) === 0, `${k}: ${R.counts[k] || 0} (moet 0 zijn) ${JSON.stringify((R.rows[k] || []).slice(0, 3))}`);
  ok((R.total.townProps || 0) >= 100, `er zijn rekwisieten opgelost (${R.total.townProps})`);
  const delfzijl = (R.rows.townPropsOnRoad || []).filter((r) => B.inWindow(r.x, r.y));
  ok(delfzijl.length === 0, 'Delfzijl: geen container op de weg');
  // elk gebouw van elke grootte: niets zonder naam of doorgang met meer dan 30% van het grondvlak op de rijbaan (provincie en Stadskanaal)
  const G = await import('./world/building_road_overlap_audit.mjs');
  const O = G.runOverlap(out);
  const dik = O.rows.filter((r) => !r.allowed && r.share > G.SEVERE_SHARE);
  ok(dik.length === 0, `gebouwen met > 30% op de rijbaan: ${dik.length} ${JSON.stringify(dik.slice(0, 3))}`);
  const sk = O.rows.filter((r) => r.x >= G.STADSKANAAL_WINDOW[0] && r.x <= G.STADSKANAAL_WINDOW[2] && r.y >= G.STADSKANAAL_WINDOW[1] && r.y <= G.STADSKANAAL_WINDOW[3] && !r.allowed && r.area <= 150 && r.share >= 0.2);
  ok(sk.length === 0, `Stadskanaal: geen huis of schuur (tot 150 m2) met 20% of meer op de rijbaan: ${JSON.stringify(sk.slice(0, 3))}`);
  // 10-12 (F3o): de 206 van het oude plafond (150, ook al op de wereld van 22-11) waren drie soorten. 34 hadden in het spel een
  // doorgang of deur (een straat met tunnel=building_passage of covered=yes, een galerij op layer 1, een inrit die in de gevel eindigt):
  // de audit las de passages uit de tegel, waar ze niet in staan; nu rekent hij ze zoals het spel (passages.js). Vijf daarvan waren
  // dozen uit de oude Ommeland-data in Hoogkerk (de oude suikerfabriek over De Losplaats en de nieuwe straten): die laat de bouw nu
  // weg (derive_tiles.mjs dropStaleBoxes). De overige 172 zijn gevels over de rand van de rijbaan: de hartlijn blijft 1,5 m vrij
  // (building_clearance.mjs) en 166 liggen aan een straat zonder breedtetag (klassebreedte 6,5 m voor een woonstraat).
  ok(O.blocks.length === 0, `gebouwen die de rijbaan blokkeren (> 30%, of dichter dan 1,5 m bij de hartlijn) zonder naam, doorgang of deur: ${O.blocks.length} ${JSON.stringify(O.blocks.slice(0, 3))}`);
  ok(O.staleBoxes.length === 0, `dozen uit de oude data op een autoweg: ${O.staleBoxes.length} (een wereld van voor 10-12: opnieuw bouwen, build_province.mjs) ${JSON.stringify(O.staleBoxes.slice(0, 3).map((r) => r.gid))}`);
  // 10-12 (F4a): de bouw smalt een weg van geschatte breedte waar een gevel erop staat (road_facades.mjs); 171 op de wereld van
  // 10-12. De rest van 8 lag aan een weg over de rand van een pak van 8 km (in twee pakken met elk andere gevels ernaast); F4h:
  // de bouw verzamelt die gevels eerst over alle pakken en knipt elke kopie gelijk (build_province.mjs). Gemeten 0.
  // Een wereld van voor die bouw: opnieuw bouwen.
  ok(O.edges.length === 0, `gevels over de rand van de rijbaan (> 15 m2, hartlijn vrij; moet 0 zijn): ${O.edges.length} (een wereld van voor 10-12: opnieuw bouwen) ${JSON.stringify(O.edges.slice(0, 3))}`);
}
if (fails) { console.log(fails + ' mislukt'); process.exit(1); }
console.log('road_blocks_test: ok');
