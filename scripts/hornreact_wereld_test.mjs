// De straat reageert op de toeter, met de echte verkeers-AI op echte tegels (#1289): een mens (driver 'player') toetert vlak achter een rijdende
// AI-auto; voor de meeste karakters gaat die opzij (laneMode 'yield') en rijdt hij langzamer door, een ander toetert terug, een derde doet niets.
// Zonder toeter doet niemand iets. hornreact_test.mjs dekt de pure regels; dit is de bedrading in updateTrafficAI.
//   node scripts/hornreact_wereld_test.mjs        (slaat over zonder game/world)
import './node3d.mjs';
let virtueleMs = 0;
try { performance.now = () => virtueleMs; } catch (e) { /* oudere Node */ }
let seed = 4242;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
await import('../game/js/player.js');
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const T = await loadGameWorld();
if (!T) { console.log('SKIP hornreact_wereld_test: geen game/world'); process.exit(0); }
const map = T.world;
const V = await import('../game/js/vehicle.js');
const TL = await import('../game/js/trafficlights.js');
const H = await import('../game/js/hornreact.js');

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL', m, info); } else console.log('ok   ', m); };

const [sx, sy] = [191.86, 138.11];
await loadArea(T, [sx - 600, sy - 600, sx + 600, sy + 600]);
const q = map.nearestRoadPoint(sx, sy, 400, true);
const world = { map, vehicles: [], pedestrians: [], bullets: [], particles: [], time: 0, wanted: 0, player: { x: q.x, y: q.y, inVehicle: {}, radius: 0.35 }, addMessage() {}, stats: {}, props: [] };
TL.initTrafficLights(world);
const DT = 1 / 30;
const step = () => {
  virtueleMs = world.time * 1000;
  for (const v of world.vehicles) { if (v.isBoat || v.parked || v.driver === 'player') continue; V.updateTrafficAI(v, DT, map, world, Math.random); }
  world.time += DT;
};
// de stroom op gang brengen
for (let f = 0; f < 30 * 40; f++) { if (f % 30 === 0) V.manageTrafficPopulation(world, { target: 30, spawnMin: 30, spawnMax: 200, despawnDist: 260 }); step(); }

const eligible = (v) => !v.parked && !v.isBoat && !v.wrecked && !v.isBus && !v.isPolice && !v.isBike && !v.isScooter && !v.sirenOn && v.road && v.speed > 3 && !v._atLight && !(v.waitFor > 0);
const kandidaten = (temper) => world.vehicles.filter((v) => eligible(v) && H.hornTemper(v.id) === temper);
const honker = (v, horn) => ({ id: 900000 + (v.id | 0), driver: 'player', horn, x: v.x - Math.cos(v.angle) * 9, y: v.y - Math.sin(v.angle) * 9, z: v.z || 0, angle: v.angle, halfLen: 2.3, speed: v.speed, isBike: false });

// per karakter: een auto kiezen die rijdt, een toeter erachter zetten en 1,5 s laten rijden
const proef = (temper, horn) => {
  const v = kandidaten(temper)[0];
  if (!v) return null;
  const h = honker(v, horn);
  world.vehicles.push(h);
  const v0 = v.speed;
  let yielded = false, backAt = v.hornBackAt || 0;
  for (let f = 0; f < 45; f++) {
    h.x = v.x - Math.cos(v.angle) * 9; h.y = v.y - Math.sin(v.angle) * 9; h.angle = v.angle; h.horn = horn;
    step();
    if (v.laneMode === 'yield') yielded = true;
    if (v.hornBackAt && v.hornBackAt !== backAt) backAt = v.hornBackAt;
  }
  world.vehicles.splice(world.vehicles.indexOf(h), 1);
  return { v, yielded, backAt, v0 };
};
for (let k = 0; k < 8; k++) { world.time += 0; for (let f = 0; f < 30 * 6; f++) { if (f % 30 === 0) V.manageTrafficPopulation(world, { target: 30, spawnMin: 30, spawnMax: 200, despawnDist: 260 }); step(); } }

const zonder = proef('aside', false);
ok(zonder && !zonder.yielded, 'zonder toeter gaat een auto die daarachter rijdt niet opzij', zonder && JSON.stringify({ lane: zonder.v.laneMode }));
const opzij = proef('aside', true);
ok(opzij && opzij.yielded, 'een toeter vlak achter hem: de auto gaat opzij (laneMode yield)');
const terug = proef('honk', true);
ok(terug && terug.backAt > 0, 'een stuurs karakter toetert terug (hornBackAt gezet)');
const geen = proef(null, true);
if (!geen) console.log('(geen rijdende auto met dit karakter in deze stroom: niet getoetst)'); else ok(!geen.yielded, 'een auto die er niets mee doet blijft op zijn baan');

console.log(`hornreact_wereld_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
