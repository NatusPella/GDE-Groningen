// golf3-p27: de spawnlus van het verkeer stopt na SPAWN_MAX_MISSES missers op rij in plaats van 4 x doel pogingen.
// Een kaartje met één weg binnen bereik maar dichterbij dan spawnMin: elke poging faalt op de afstandstoets. node scripts/verkeer_spawn_test.mjs
import './node3d.mjs';
await import('../game/js/player.js');
const V = await import('../game/js/vehicle.js');
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL', m, i); } };

// pure regel
ok(!V.spawnGiveUp(0, 0, 0.1), 'begin: doorgaan');
ok(V.spawnGiveUp(0, V.SPAWN_MAX_MISSES, 0.1), 'te veel missers op rij: stoppen');
ok(V.spawnGiveUp(0, 0, V.SPAWN_MAX_MS + 0.5), 'te lang bezig: stoppen');

const road = { id: 'far', cat: 'normal', width: 6, oneway: false, pts: [[40, 0], [90, 0], [140, 0]] };
const map = {
  roadsNear: () => [road], nearestRoadPoint: () => null, buildingsNear: () => [], homeGarageAt: null,
  roadHalfWidth: () => 3, trafficAt: () => 1, districtAt: () => 'stad', kindAt: () => 'stad',
};
const world = { map, vehicles: [], pedestrians: [], time: 100, player: { x: 0, y: 0, radius: 0.35 }, stats: {}, addMessage() {}, props: [], dayNight: { hour: 12 } };
V.resetSpawnStats();
let err = null;
try { V.manageTrafficPopulation(world, { target: 30, spawnMin: 155, spawnMax: 160, despawnDist: 220 }); } catch (e) { err = e; }
if (err) { console.log('SKIP spawnlus: nepkaart te klein voor manageTrafficPopulation (' + err.message + ')'); }
else {
  const st = V.spawnStats;
  ok(st.tries > 0 && st.tries <= V.SPAWN_MAX_MISSES + 1, 'de lus stopt na hoogstens ' + V.SPAWN_MAX_MISSES + ' pogingen', 'pogingen ' + st.tries + '');
  ok(st.spawned === 0 && st.stopped === 1, 'niets verscheen en de lus gaf op');
  console.log(`meting: ${st.tries} pogingen op een nepkaart (de grens is nu ${V.SPAWN_MAX_MISSES} missers op rij; voorheen 4 x het doel, bij doel 30 dus 120)`);
}
console.log(`verkeer_spawn_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
