// #653: de actoren-index geeft dezelfde buren als een volledige scan, maar kost
// veel minder checks. node scripts/vehicleindex_test.mjs  (puur)
import './node3d.mjs';
import fs from 'node:fs';
import { beginVehicleFrame, vehiclesNear, vehicleSweepList, vehicleIndexStats } from '../game/js/vehicleindex.js';
import { vehicleHooks } from '../game/js/vehiclehooks.js';
const { Vehicle, resolveVehicleVehicleCollisions, vehicleContacts } = await import('../game/js/vehicle.js');
const { knockOffRiders } = await import('../game/js/pedestrians.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// 120 voertuigen over 1200 x 1200 m, een paar dicht op elkaar
const vehicles = Array.from({ length: 120 }, (_, i) => ({ id: i, x: (i * 137) % 1200, y: (i * 89) % 1200, halfLen: 2 + (i % 5), halfWid: 1 }));
const world = { vehicles, _vehStamp: 0 };
const out = [];
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// pariteit: dezelfde set en dezelfde volgorde als filteren op afstand
let parity = 0, order = 0;
for (let q = 0; q < 200; q++) {
  beginVehicleFrame(world);
  const x = rnd() * 1400 - 100, y = rnd() * 1400 - 100, r = 8 + rnd() * 20;
  const got = vehiclesNear(world, x, y, r, out).map((v) => v.id);
  const want = vehicles.filter((v) => Math.hypot(v.x - x, v.y - y) <= r).map((v) => v.id);
  const a = [...got].sort((p, q2) => p - q2), b = [...want].sort((p, q2) => p - q2);
  if (a.join() === b.join()) parity++;
  if (got.join() === want.join()) order++;
}
ok(parity === 200, 'elke query geeft dezelfde buren als een volledige scan', parity);
ok(order === 200, 'en in dezelfde volgorde als world.vehicles', order);

// meting: checks per query tegenover de volledige scan
vehicleIndexStats.candidates = 0; vehicleIndexStats.queries = 0;
beginVehicleFrame(world);
for (let q = 0; q < 200; q++) vehiclesNear(world, rnd() * 1200, rnd() * 1200, 16, out);
const candidates = vehicleIndexStats.candidates;
const scan = 200 * vehicles.length;
ok(candidates < scan / 5, 'veel minder kandidaten dan een volledige scan', `${candidates} vs ${scan}`);
console.log(`#653 meting: 200 queries op 120 voertuigen -> ${candidates} kandidaten (volledige scan: ${scan} checks, -${(100 - candidates / scan * 100).toFixed(0)}%)`);

// één rebuild per frame, niet per query
const before = vehicleIndexStats.builds;
for (let f = 0; f < 50; f++) { beginVehicleFrame(world); for (let q = 0; q < 3; q++) vehiclesNear(world, rnd() * 1200, rnd() * 1200, 16, out); }
ok(vehicleIndexStats.builds - before === 50, 'één indexopbouw per frame (3 queries)', vehicleIndexStats.builds - before);

// de drie lezers gebruiken de index echt
for (const [file, loop] of [['game/js/vehicle/traffic.js', /vehiclesNear\(world, v\.x, v\.y, PATH_LEN \+ 5/],
  ['game/js/pedestrians.js', /for \(const v of vehiclesNear\(world, ped\.x, ped\.y, 16/],
  ['game/js/wildlife.js', /for \(const v of vehiclesNear\(world, a\.x, a\.y, 16/]]) {
  const src = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  ok(loop.test(src) && /vehicleindex\.js/.test(src), file + ' leest de buren uit de index');
}

// #752: de spellus zelf moet de index elk frame verversen. Alleen de menu-tick deed het,
// dus in het spel bouwde elke query de index opnieuw op en in de menuroute bevroor hij.
{
  const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  const frameBody = main.slice(main.indexOf('function frameBody('));
  const call = frameBody.indexOf('beginVehicleFrame(world)');
  const loop = frameBody.indexOf("frameGuard.run('updateGameplay'");
  ok(call !== -1 && loop !== -1 && call < loop, 'main.js frameBody ververst de index één keer per spel-frame', call);
  const ug = main.slice(main.indexOf('function updateGameplay(dt) {'), main.indexOf('function updateGameplay(dt) {') + 200);
  ok(/beginVehicleFrame\(world\)/.test(ug), 'main.js updateGameplay ververst de index ook bij extra reps-stappen');
}

// Collision, trailer contact, and rider knock-off parity: sweep-and-prune & hybrid grid vs full scans
{
  const vehicleSrc = fs.readFileSync(new URL('../game/js/vehicle.js', import.meta.url), 'utf8');
  const pedSrc = fs.readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8');
  ok(/vehicleindex\.js/.test(vehicleSrc) && /vehicleSweepList\(vehicles\)/.test(vehicleSrc), 'vehicle.js gebruikt vehicleSweepList voor voertuigbotsingen');
  ok(/useSweep && b\._minX > limit/.test(vehicleSrc), 'vehicle.js stopt vroeg op de gesorteerde x-grens bij botsingen en aanhangers');
  ok(/world\.vehicles\.length > 48 \? vehiclesNear\(world, b\.x, b\.y, FAR_REACH \+ 2, _nearVeh\) : world\.vehicles/.test(pedSrc), 'pedestrians.js knockOffRiders gebruikt vehiclesNear bij grotere aantallen');

  const carModel = { name: 'hatch', len: 4.3, wid: 1.8, maxSpeed: 50, accel: 10, brake: 24, turnRate: 2.6 };
  const busModel = { name: 'bus', len: 11.2, wid: 2.55, trailer: 6.8, maxSpeed: 20, accel: 4.5, brake: 12, turnRate: 1.1 };
  const bargeModel = { name: 'barge', len: 20, wid: 4.5, maxSpeed: 10, accel: 2, brake: 4, turnRate: 0.6 };
  const shipModel = { name: 'ship60', len: 60, wid: 8, maxSpeed: 8, accel: 1, brake: 2, turnRate: 0.3 };
  const bikeModel = { name: 'bike', len: 1.8, wid: 0.6, maxSpeed: 14, accel: 6, brake: 12, turnRate: 3.5, rider: '#e0473c' };

  function makeWorld(list) {
    const player = { x: 500, y: 500, inVehicle: null, angle: 0, health: 100 };
    return {
      time: 10, _vehStamp: 0, vehicles: list, pedestrians: [], particles: [], props: [], audioEvents: [],
      stats: { kills: 0, copKills: 0, pedKills: 0 }, wanted: 0, map: {}, player, players: [player],
      lastImpact: null, addMessage() {},
    };
  }

  function makeCollisionScene(fillerCount = 40) {
    // Mix of standard cars, large articulated bus, large barges, a 60 m ship, and distant filler vehicles
    const list = [
      Object.assign(new Vehicle(14.5, 16.0, 0, carModel), { id: 1, speed: 12 }),
      Object.assign(new Vehicle(18.0, 16.0, Math.PI, carModel), { id: 2, speed: 12 }),
      // Articulated bus near a cell boundary with a car overlapping its rear trailer
      Object.assign(new Vehicle(48.0, 16.0, 0, busModel), { id: 3, isBus: true, speed: 0, trailerAngle: 0 }),
      Object.assign(new Vehicle(48.0 - 12.4 - 2.15 + 0.2, 16.0, 0, carModel), { id: 4, speed: 10 }),
      // Large barges colliding across a cell boundary
      Object.assign(new Vehicle(96.0, 32.0, 0, bargeModel), { id: 5, isBoat: true, speed: 5 }),
      Object.assign(new Vehicle(114.5, 32.0, Math.PI, bargeModel), { id: 6, isBoat: true, speed: 5 }),
      // 60 m ship colliding with a smaller boat at its bow
      Object.assign(new Vehicle(260.0, 80.0, 0, shipModel), { id: 7, isBoat: true, speed: 4 }),
      Object.assign(new Vehicle(298.5, 80.0, Math.PI, bargeModel), { id: 8, isBoat: true, speed: 4 }),
    ];
    for (let k = 0; k < fillerCount; k++) {
      list.push(Object.assign(new Vehicle(400 + (k * 37) % 600, 200 + (k * 53) % 600, 0, carModel), { id: 100 + k, speed: 0 }));
    }
    return list;
  }

  function snapshot(list) {
    return list.map((v) => ({
      id: v.id,
      x: +v.x.toFixed(6),
      y: +v.y.toFixed(6),
      speed: +v.speed.toFixed(6),
      driftX: +(v.driftX || 0).toFixed(6),
      driftY: +(v.driftY || 0).toFixed(6),
      yawVel: +(v.yawVel || 0).toFixed(6),
      health: +v.health.toFixed(6),
      hit: !!v.hitThisFrame,
    }));
  }

  // 1. Vehicle-vehicle & trailer parity (sweep-and-prune > 24 vehicles vs direct <= 24 vehicles)
  const sweepList = makeCollisionScene(40); // 48 vehicles (> 24 -> sweep-and-prune)
  const directList = makeCollisionScene(0); // 8 vehicles (<= 24 -> direct O(N^2) loop)
  const sweepWorld = makeWorld(sweepList);
  const directWorld = makeWorld(directList);

  // Prime the coherent sweep cache, then move vehicles across cell boundaries before resolving
  vehicleSweepList(sweepList);
  for (const list of [sweepList, directList]) {
    list[0].x += 1.6;
    list[1].x -= 1.6;
    list[2].x += 1.5;
    list[3].x += 1.5;
    list[4].x += 1.2;
    list[5].x -= 1.2;
  }

  function readContactKeys(head0) {
    const out = [];
    for (let h = head0; h < vehicleContacts.head; h++) {
      const c = vehicleContacts.list[h % vehicleContacts.cap];
      const aId = c.a ? c.a.id : -1, bId = c.b ? c.b.id : -1;
      out.push(`${Math.min(aId, bId)}-${Math.max(aId, bId)}:${c.impact.toFixed(4)}`);
    }
    return out.sort();
  }

  let head0 = vehicleContacts.head;
  resolveVehicleVehicleCollisions(sweepList, sweepWorld);
  const sweepContacts = readContactKeys(head0);

  head0 = vehicleContacts.head;
  resolveVehicleVehicleCollisions(directList, directWorld);
  const directContacts = readContactKeys(head0);

  ok(JSON.stringify(snapshot(sweepList.slice(0, 8))) === JSON.stringify(snapshot(directList)), 'sweep-botsingen geven exact dezelfde uitkomst als directe scan (incl. 60 m schip, binnenvaart, aanhanger)');
  ok(JSON.stringify(sweepContacts) === JSON.stringify(directContacts) && sweepContacts.length >= 4, 'sweep-botsingen geven exact dezelfde contactparen', `${sweepContacts.length} vs ${directContacts.length}`);

  // 2. Same-frame vehicle removal & swap never causes self-collision or stale-vehicle collision (#1832)
  {
    const remList = [];
    for (let k = 0; k < 32; k++) {
      remList.push(Object.assign(new Vehicle(k * 20, 10, 0, carModel), { id: 200 + k, speed: 8 }));
    }
    const remWorld = makeWorld(remList);
    beginVehicleFrame(remWorld);
    vehiclesNear(remWorld, 0, 0, 50, []); // build spatial grid
    resolveVehicleVehicleCollisions(remList, remWorld); // prime coherent sweep list

    // Remove the first vehicle within the same frame (without calling beginVehicleFrame)
    const removed = remList.shift();
    const beforeSnap = JSON.stringify(snapshot(remList));
    head0 = vehicleContacts.head;
    resolveVehicleVehicleCollisions(remList, remWorld);
    const remContacts = readContactKeys(head0);
    ok(remContacts.length === 0 && JSON.stringify(snapshot(remList)) === beforeSnap, 'verwijderen van een voertuig binnen hetzelfde beeld veroorzaakt geen zelfbotsing (#1832)', `${remContacts.length} contacten`);
    ok(!vehiclesNear(remWorld, removed.x, removed.y, 10, []).includes(removed), 'vehiclesNear geeft een binnen hetzelfde beeld verwijderd voertuig niet terug');

    // Swap a vehicle in-place (same array length!) and ensure sweep list detects the replacement
    const replacement = Object.assign(new Vehicle(remList[0].x + 2.0, 10, Math.PI, carModel), { id: 299, speed: 12 });
    const oldX0 = remList[0].x;
    remList[remList.length - 1] = replacement;
    resolveVehicleVehicleCollisions(remList, remWorld);
    ok(remList[0].x < oldX0 && replacement.x > oldX0 + 2.0, 'vervangen van een voertuig bij gelijke lengte ververst de sweep-lijst direct');
  }

  // 3. Null world fallback (standalone callers without world)
  const nullList = [
    Object.assign(new Vehicle(10, 10, 0, carModel), { id: 11, speed: 12 }),
    Object.assign(new Vehicle(13.5, 10, Math.PI, carModel), { id: 12, speed: 12 }),
    Object.assign(new Vehicle(40, 10, 0, busModel), { id: 13, isBus: true, speed: 0, trailerAngle: 0 }),
    Object.assign(new Vehicle(40 - 12.4 - 2.15 + 0.2, 10, 0, carModel), { id: 14, speed: 10 }),
  ];
  resolveVehicleVehicleCollisions(nullList, null);
  ok(nullList[0].x < 10 && nullList[1].x > 13.5 && nullList[3].speed < 2, 'null-world fallback lost voertuig- en aanhangerbotsingen op');

  // 4. Parked car spawn during tickParkedCars is immediately reflected in collisions
  const origTickParked = vehicleHooks.tickParkedCars;
  try {
    const mover = Object.assign(new Vehicle(30, 30, 0, carModel), { id: 21, speed: 12 });
    const parked = Object.assign(new Vehicle(33.2, 30, 0, carModel), { id: 22, speed: 0, parked: true });
    const pList = [mover];
    for (let k = 0; k < 28; k++) pList.push(Object.assign(new Vehicle(200 + k * 20, 200, 0, carModel), { id: 300 + k, speed: 0 }));
    const pWorld = makeWorld(pList);
    vehicleSweepList(pList); // prime sweep cache before parked car spawns
    vehicleHooks.tickParkedCars = (w) => { w.vehicles.push(parked); };
    resolveVehicleVehicleCollisions(pWorld.vehicles, pWorld);
    ok(mover.x < 30 && parked.x > 33.2, 'nieuw gespawnde geparkeerde auto wordt direct meegenomen in botsingen');
  } finally {
    vehicleHooks.tickParkedCars = origTickParked;
  }

  // 5. Rider knock-off parity (knockOffRiders) above the grid threshold (> 48 vehicles), across large bus and cross-cell motion
  function makeRiderScene(fillerCount = 50) {
    const bike1 = Object.assign(new Vehicle(14.8, 16.0, 0, bikeModel), { id: 31, isBike: true, speed: 0, road: {}, riderOff: false, _riderAway: false });
    const car1 = Object.assign(new Vehicle(20.2, 16.0, Math.PI, carModel), { id: 32, speed: 12 });
    const bike2 = Object.assign(new Vehicle(60.0, 16.0, 0, bikeModel), { id: 33, isScooter: true, speed: 0, road: {}, riderOff: false, _riderAway: false });
    const bus1 = Object.assign(new Vehicle(67.2, 16.0, Math.PI, busModel), { id: 34, isBus: true, speed: 10 });
    const bikeFar = Object.assign(new Vehicle(200.0, 200.0, 0, bikeModel), { id: 35, isBike: true, speed: 4, road: {}, riderOff: false, _riderAway: false });
    const list = [bike1, car1, bike2, bus1, bikeFar];
    for (let k = 0; k < fillerCount; k++) {
      list.push(Object.assign(new Vehicle(400 + (k * 29) % 500, 400 + (k * 41) % 500, 0, carModel), { id: 400 + k, speed: 0 }));
    }
    return list;
  }

  const rGridList = makeRiderScene(50); // 55 vehicles (> 48 -> vehiclesNear)
  const rRefList = makeRiderScene(0);   // 5 vehicles (<= 48 -> direct scan)
  const rGridWorld = makeWorld(rGridList);
  const rRefWorld = makeWorld(rRefList);

  // Build grid at pre-motion positions, then move vehicles across 16 m cell boundary before knockOffRiders
  beginVehicleFrame(rGridWorld);
  vehiclesNear(rGridWorld, 0, 0, 1, []);
  for (const list of [rGridList, rRefList]) {
    list[0].x += 1.4; // bike1 -> 16.2
    list[1].x -= 1.4; // car1 -> 17.2 (overlapping bike1 across x = 16)
    list[2].x += 1.0; // bike2 -> 61.0
    list[3].x -= 1.0; // bus1 -> 66.2 (overlapping bike2)
  }

  knockOffRiders(rGridWorld);
  knockOffRiders(rRefWorld);

  const riderState = (list, w) => ({
    bikes: list.filter((v) => v.isBike || v.isScooter).map((v) => ({ id: v.id, off: !!v.riderOff, side: v.riderOffSide || 0 })),
    peds: w.pedestrians.map((p) => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4) })),
  });
  const gotRider = riderState(rGridList, rGridWorld);
  const wantRider = riderState(rRefList, rRefWorld);
  ok(JSON.stringify(gotRider) === JSON.stringify(wantRider) && gotRider.peds.length === 2, 'knockOffRiders geeft met ruimtelijke index exact dezelfde worpen over celgrenzen en bij grote bussen', JSON.stringify(gotRider));
}

console.log(`${n - fails}/${n} vehicleindex`);
process.exit(fails ? 1 : 0);
