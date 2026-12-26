// The road gets its turn at a busy bridge (s27): after an opening it stays closed for a while, whatever lies or keeps coming on the
// water, and the parts of one bridge (two carriageways and two cycle bridges, the Europaweg) run one cycle. Deterministic.
// Before the fix this scenario gave: booms down 100% of the time (1794 of 1800 s in one stretch), the road never got the bridge back,
// and the parts in different states for 405 s. After: 65%, at most 127 s, at least 69 s for the road, never apart.
//   node scripts/bridge_road_turn_test.mjs
import * as MB from '../game/js/movablebridges.js';

let n = 0,
  fails = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    fails++;
    console.log('FAIL ' + m);
  }
};
const T = MB.BRIDGE_TIMING,
  A = MB.AUTO;

// four parts side by side over a channel running north-south (the spans along x, 7 m apart)
const roads = [0, 7, 14, 21].map((y, i) => ({
  movable: 'bascule',
  bridge: true,
  pts: [
    [0, y],
    [20, y],
  ],
  width: i < 2 ? 8 : 2.5,
  cat: i < 2 ? 'major' : 'cycle',
}));
const mk = () => {
  MB.buildMovableBridges({}, roads);
  MB.resetMovableBridges();
  return MB.getMovableBridges();
};
const boat = (y, speed, angle = Math.PI / 2) => ({
  isBoat: true,
  model: { kind: 'binnenvaart', len: 38, brake: 0.5 },
  x: 10,
  y,
  halfLen: 19,
  speed,
  angle,
});

let parts = mk();
ok(parts.length === 4, 'four parts of one bridge');

// 30 minutes of traffic on the water: a barge sets out every 25 s (from either side), and two lie still close by
const world = {
  vehicles: [boat(-30, 0), boat(55, 0, -Math.PI / 2)],
  pedestrians: [],
  player: { x: 900, y: 900 },
  time: 0,
};
const DT = 0.1,
  DUR = 1800;
let down = 0,
  run = 0,
  longest = 0,
  gap = 0,
  shortest = Infinity,
  seen = false,
  apart = 0;
for (let i = 0; i < DUR / DT; i++) {
  if (i % 250 === 0) {
    const north = (i / 250) % 2;
    world.vehicles.push(boat(north ? 220 : -200, 3, north ? -Math.PI / 2 : Math.PI / 2));
  }
  for (const v of world.vehicles)
    if (v.speed) {
      const ny = v.y + Math.sin(v.angle) * v.speed * DT,
        bow = ny + Math.sin(v.angle) * v.halfLen;
      if (!MB.deckShutFor(v, v.x, bow)) v.y = ny; // a shut leaf is a quay to it (vehicle/boatwater.js)
    }
  world.vehicles = world.vehicles.filter((v) => v.y > -260 && v.y < 280);
  MB.updateMovableBridges(DT, world);
  const booms = parts.map((b) => b.boom >= 0.6);
  if (booms.some(Boolean)) {
    down += DT;
    run += DT;
    longest = Math.max(longest, run);
    if (seen && gap > 0) shortest = Math.min(shortest, gap);
    gap = 0;
    seen = true;
  } else {
    run = 0;
    gap += DT;
  }
  if (new Set(parts.map((b) => b.state)).size > 1) apart += DT;
}
console.log(
  `booms down ${((100 * down) / DUR).toFixed(0)}%, longest ${longest.toFixed(0)} s, shortest turn of the road ${shortest.toFixed(0)} s, parts apart ${apart.toFixed(0)} s`,
);
const CAP = T.BOOMS_S + T.CLEAR_ABORT_S + 2 * T.MOVE_S + A.MAX_OPEN_S + A.HULL_GRACE_S + T.BOOMS_S;
ok(longest <= CAP, `the booms are never down longer than one capped opening (${longest.toFixed(0)} s <= ${CAP})`);
ok(
  shortest >= A.MIN_CLOSED_S,
  `between two openings the road has the bridge at least ${A.MIN_CLOSED_S} s (${shortest.toFixed(0)} s)`,
);
ok(down / DUR <= 0.7, `the booms are up at least 30% of the time (down ${((100 * down) / DUR).toFixed(0)}%)`);
ok(apart === 0, `the parts run one cycle (${apart.toFixed(1)} s apart)`);

// a horn during the road's turn is remembered and answered after HORN_CLOSED_S
parts = mk();
const b = parts[0],
  w = { vehicles: [], pedestrians: [], player: { x: 900, y: 900 }, time: 0 };
const step = (s) => {
  for (let t = 0; t < s - 1e-9; t += DT) MB.updateMovableBridges(DT, w);
};
MB.requestOpening(b);
step(T.WARN_S + T.BOOMS_S + T.MOVE_S + T.HOLD_S + T.MOVE_S + T.BOOMS_S + 2);
ok(
  parts.every((q) => q.state === 'closed'),
  'opened and closed again',
);
MB.hornAt(10, -20, null);
step(5);
ok(
  parts.every((q) => q.state === 'closed'),
  'a horn just after does not take the road its turn',
);
const skipper = boat(-25, 0);
ok(MB.deckShutFor(skipper, 10, 0) && MB.waitsForRoad(b), 'and the leaf stands in the way of a boat that does not fit');
ok(!MB.deckShutFor({ isBoat: true, model: { kind: 'kano' } }, 10, 0), 'not of one that does');
step(A.HORN_CLOSED_S);
ok(
  parts.every((q) => q.state === 'warn' || q.state === 'booms'),
  `it is answered after ${A.HORN_CLOSED_S} s (${b.state})`,
);

// somebody on one part: none of them rises
parts = mk();
w.vehicles = [{ x: 10, y: 21, halfLen: 1 }];
MB.requestOpening(parts[0]);
step(T.WARN_S + T.BOOMS_S + 5);
ok(
  parts.every((q) => q.state === 'clear'),
  'all parts wait for the one that is busy',
);
w.vehicles = [];
step(0.5);
ok(
  parts.every((q) => q.state === 'opening'),
  'and rise together',
);

// s27 in the game: while the barriers run the leaf is still down, a boat waits; and a car on the span drives off (it used to stop
// before the far barrier, on the leaf, so the span never emptied and the bridge never opened)
parts = mk();
w.vehicles = [];
MB.requestOpening(parts[0]);
step(T.WARN_S + 1);
ok(MB.deckShutFor(boat(-25, 0), 10, 0), 'a leaf that is still down stands in the way while the barriers run');
const path = (x, y) => ({ s: x, lat: Math.abs(y) });
const project = (p, x, y) => p(x, y);
const car = (x) => ({ x, y: 0, halfLen: 2, speed: 5, model: { brake: 8 } });
ok(MB.bridgeSpeedLimit(car(10), path, project) === Infinity, 'a car on the span is not stopped at the far barrier');
ok(MB.bridgeSpeedLimit(car(-30), path, project) < Infinity, 'a car in front of the barrier still is');

console.log(`${n - fails} of ${n} checks passed`);
if (fails) process.exit(1);
