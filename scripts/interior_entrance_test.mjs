// De ingangsregels (game/js/entrancecheck.js, #1554): het bordje/de plek mag niet ver van de deur staan, de voorkant moet vrij zijn, de deur
// kijkt naar de straat en niets overlapt. Plus de voetafdruk van de House of Groningen (homefootprint.js): flat en garage overlappen niet.
// Draai: node scripts/interior_entrance_test.mjs     (de echte wereld: node scripts/interior_entrance_audit.mjs --strict)
import * as EC from '../game/js/entrancecheck.js';
import { edgeNearSpot, distToEdge } from '../game/js/facadefront.js';
import { setShopSpots, spotsFrom, placePointFor, clearShopSpots } from '../game/js/shopspots.js';
import { HOME_TOWER, HOME_PLINTH, overlapArea, reshapeHomeTowerRow } from '../game/js/homefootprint.js';

let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.error('FAIL', m); } };
const codes = (f) => f.map((x) => x.code).sort().join(',');

// een pand van 10 x 8 m, deur in het midden van de zuidgevel (y = 0), normaal naar het zuiden (-y)
const ring = [[0, 0], [10, 0], [10, 8], [0, 8]];
const inRing = (x, y) => x > 0 && x < 10 && y > 0 && y < 8;
const base = () => ({ id: 'a', door: { x: 5, y: 0 }, n: { x: 0, y: -1 }, marker: { x: 5, y: -1 }, own: inRing });
void ring;

ok(codes(EC.checkEntrance(base(), {})) === '', 'een gezonde ingang geeft niets');
ok(codes(EC.checkEntrance({ ...base(), marker: { x: 5, y: -EC.MARKER_DOOR_MAX - 1 } }, {})) === 'marker-ver', 'een plek ver van de deur wordt gemeld');
ok(codes(EC.checkEntrance({ ...base(), marker: { x: 5, y: -EC.MARKER_DOOR_MAX + 0.5 } }, {})) === '', 'net binnen de grens is goed');
ok(codes(EC.checkEntrance({ ...base(), t: { x: 1, y: 0 }, marker: { x: 5.5, y: 5 } }, {})) === '', 'een plek diep in het eigen pand telt alleen langs de gevel');
ok(codes(EC.checkEntrance({ ...base(), t: { x: 1, y: 0 }, marker: { x: 5 + EC.MARKER_DOOR_MAX + 1, y: 5 } }, {})) === 'marker-ver', 'een plek ver langs de gevel blijft een bevinding');
ok(codes(EC.checkEntrance({ ...base(), n: { x: 0, y: 1 } }, {})) === 'deur-binnenwaarts', 'een normaal naar binnen wordt gemeld');
ok(codes(EC.checkEntrance(base(), { blocked: (x, y) => (y < -0.5 ? 'een ander pand' : null) })) === 'voorkant-geblokkeerd', 'een pand voor de deur wordt gemeld');
ok(codes(EC.checkEntrance(base(), { blocked: () => null })) === '', 'een vrije voorkant is goed');
// de straat: aan de voorkant 5 m, aan de achterkant 40 m is goed; andersom is de achterzijde
const back = { x: 5, y: 20 };
ok(codes(EC.checkEntrance(base(), { roadDist: (x, y) => (y < 0 ? 5 : 40), back })) === '', 'een deur aan de straatkant is goed');
ok(codes(EC.checkEntrance(base(), { roadDist: (x, y) => (y < 0 ? 40 : 3), back })) === 'achterzijde', 'een deur aan de achterkant wordt gemeld');
ok(codes(EC.checkEntrance(base(), { roadDist: (x, y) => (y < 0 ? 12 : 6), back })) === '', 'een kleine voorsprong van de achterkant telt niet');
// overlap
ok(codes(EC.checkEntrance(base(), { others: [{ id: 'b', x: 6, y: 0, what: 'de deur' }] })) === 'overlap', 'twee deuren op 1 m overlappen');
ok(codes(EC.checkEntrance(base(), { others: [{ id: 'b', x: 9, y: 0, what: 'de deur' }] })) === '', 'twee deuren op 4 m zijn goed');
const by = EC.nearOthers([{ id: 'a', door: { x: 0, y: 0 } }, { id: 'b', door: { x: 1, y: 0 } }, { id: 'c', door: { x: 30, y: 0 } }]);
ok(by.get('a').length === 1 && by.get('b').length === 1 && by.get('c').length === 0, 'nearOthers koppelt alleen wie dicht bij elkaar staat');
// props in de deurzone
ok(codes(EC.checkEntrance(base(), { props: [{ x: 5.2, y: -1, r: 0.3, kind: 'bin' }] })) === 'prop-in-deurzone', 'een prop op de looplijn wordt gemeld');
ok(codes(EC.checkEntrance(base(), { props: [{ x: 8, y: -1, r: 0.3, kind: 'bin' }] })) === '', 'een prop opzij is goed');

// de deur bij de plek (#1554): de gevel het dichtst bij de winkel of het café, op een gevel die naar een straat kijkt
const E = (ax, ay, tx, ty, nx, ny, len) => ({ ax, ay, tx, ty, nx, ny, len });
const south = E(0, 0, 1, 0, 0, -1, 40), north = E(40, 12, -1, 0, 0, 1, 40), west = E(0, 12, 0, -1, -1, 0, 12);
const streetMap = (roads) => ({ roadsNear: () => roads, buildingsNear: () => [] });
const roadSouth = { cat: 'normal', type: 'residential', pts: [[-50, -10], [90, -10]] }; // een straat vóór de zuidgevel
const roadNorth = { cat: 'normal', type: 'residential', pts: [[-50, 22], [90, 22]] };
ok(distToEdge(south, 10, 5) === 5, 'afstand tot een gevel');
ok(edgeNearSpot(streetMap([roadSouth]), null, [south, north], south, { x: 20, y: 3 }) === south, 'een plek vlak bij de huidige gevel laat de deur staan');
ok(edgeNearSpot(streetMap([roadSouth, roadNorth]), null, [south, north], south, { x: 20, y: 11 }) === north, 'een plek bij de andere straatgevel zet de deur daar');
ok(edgeNearSpot(streetMap([roadSouth]), null, [south, north], south, { x: 20, y: 11 }) === south, 'de deur blijft op de straatgevel als de plek diep in het pand ligt en de andere gevel geen straat ziet');
ok(edgeNearSpot(streetMap([]), null, [south, north], south, { x: 20, y: 11 }) === north, 'zonder straat in zicht volgt de deur de plek');
ok(edgeNearSpot(streetMap([]), null, [south, north], south, null) === south, 'zonder plek verandert er niets');
clearShopSpots();
setShopSpots(spotsFrom([{ x: 5, y: 5, kind: 'bakery' }, { x: 100, y: 100, kind: 'cafe', name: 'x' }]));
ok(placePointFor([[0, 0], [10, 0], [10, 10], [0, 10]]) && placePointFor([[0, 0], [10, 0], [10, 10], [0, 10]]).x === 5, 'een winkel in het pand is de plek van de deur');
ok(placePointFor([[200, 200], [210, 200], [210, 210], [200, 210]]) === null, 'zonder plek in of vlak bij het pand is er geen plek');
clearShopSpots();

// de House of Groningen: de OSM-rij (toren plus plint) overlapt de garage, na de reshape niet meer, en twee keer reshapen verandert niets
const osm = { pts: [...HOME_PLINTH.slice(0, 2), ...HOME_TOWER.slice(1, 4), ...HOME_PLINTH.slice(2)].map((p) => [...p]), h: 23 };
ok(overlapArea(osm.pts, HOME_PLINTH) > 100, 'de OSM-rij overlapt de plint (de oorzaak van het clippen)');
ok(reshapeHomeTowerRow(osm) === true, 'de rij wordt de toren');
ok(overlapArea(osm.pts, HOME_PLINTH) < 0.5, 'toren en garage overlappen daarna niet');
ok(reshapeHomeTowerRow(osm) === false, 'een tweede reshape is een no-op (idempotent)');
ok(reshapeHomeTowerRow({ pts: [[0, 0], [5, 0], [5, 5]], h: 30 }) === false, 'een ander gebouw blijft zoals het is');

console.log(bad ? `${bad} van ${n} controles faalden` : `OK: ${n} controles`);
process.exit(bad ? 1 : 0);
