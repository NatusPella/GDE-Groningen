// #102: "where is the road" has one kernel (util.nearestOnRoadList); the point
// helpers of tileplace/padel/cityprops read it instead of looping over segments.
//   node scripts/nearestroad_test.mjs
import fs from 'node:fs';
import { nearestOnRoadList, segDist } from '../game/js/util.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
const roads = [
  { name: 'A', cat: 'normal', pts: [[0, 0], [100, 0]], width: 6 },
  { name: 'B', cat: 'foot', pts: [[0, 10], [100, 10]], width: 2 },
];
const q = nearestOnRoadList(roads, 30, 4);
ok(q.road.name === 'A' && Math.abs(q.d - 4) < 1e-9 && Math.abs(q.x - 30) < 1e-9 && q.ux === 1 && q.uy === 0, 'nearest road, direction');
ok(nearestOnRoadList(roads, 30, 4, (r) => r.cat === 'foot').road.name === 'B', 'filter');
ok(nearestOnRoadList(roads, 30, 4, () => false) === null, 'none');
ok(Math.abs(segDist(30, 4, 0, 0, 100, 0) - 4) < 1e-9, 'segDist agrees');

// no new private nearest-road loops in the game: every file that finds the nearest road
// by looping over segments must be on this list of known ones
const KNOWN = new Set(['util.js', 'tileplace.js', 'mapdata.js', 'routing.js', 'vehicle.js', 'pedroutes.js', 'countrylife.js', 'simambient.js', 'roadgraph.js', 'roadsurface.js']);
const dir = new URL('../game/js/', import.meta.url);
const loops = [];
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js') || KNOWN.has(f)) continue;
  const s = fs.readFileSync(new URL(f, dir), 'utf8');
  if (/function\s+(nearestRoad|nearestStreet|roadAt|onRoad|nearestStreetPoint|nearestRoadAngle)\b[^{]*\{[^}]*?for\s*\(\s*let\s+i\s*=\s*0[^)]*pts\.length\s*-\s*1/s.test(s)) loops.push(f);
}
ok(loops.length === 0, 'no private nearest-road loops outside the known files: ' + loops.join(','));
// F4k (#1460): GameMap.nearestRoadPoint met een zoekstraal onder de 30 m vond niets (de eerste ring was altijd 30 m, de lus liep dan
// niet): de limo van M14 kwam daardoor nooit terug op een geladen weg (offstagerun.js, landM 25), de overdracht aan de stadsrand
// (countrylife.js, 25 m), de GPS-kaart (hud_panel.js, 25 m) en de parkeerstrook (parkinglots.js, 6 m) kregen altijd null
{
  const { GameMap } = await import('../game/js/mapdata.js');
  const road = { name: 'Bredeweg', cat: 'normal', pts: [[0, 0], [100, 0]], width: 6 };
  const fake = { roadsNear: (x, y, r) => (Math.abs(y) <= r + 3 ? [road] : []) };
  const near = (x, y, r) => GameMap.prototype.nearestRoadPoint.call(fake, x, y, r, true);
  const a = near(40, 2, 25);
  ok(a && a.road === road && Math.abs(a.y) < 1e-9, 'nearestRoadPoint: binnen 25 m gevonden (was null)');
  ok(near(40, 5, 6) && near(40, 2, 6).road === road, 'nearestRoadPoint: ook met 6 m');
  ok(near(40, 2, 400) && near(40, 2, 400).road === road, 'nearestRoadPoint: de gewone straal blijft werken');
  ok(near(40, 2, 0) === null, 'nearestRoadPoint: straal 0 geeft null (geen eindeloze lus)');
}

console.log(`nearestroad_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
