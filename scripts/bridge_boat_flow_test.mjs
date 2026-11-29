// Movable bridges and boats, behaviour (29-11, owner: "de bruggen gaan niet altijd open als ik met een boot aan kom varen"):
// a boat that heads for a bridge gets it open in time (square, skew, from a bend, fast, big ship), sails through without the deck
// shut in front of its bow, and the bridge closes after it; a low boat needs nothing; two boats in a row; the road traffic stops; the
// horn on a skew course; the soft hints; and the map icons of the movable bridges follow the bridge list.
//   node scripts/bridge_boat_flow_test.mjs
import * as MB from '../game/js/movablebridges.js';
import { movableBridgeMarks } from '../game/js/boatahead.js';
import { buildMissionLayer, movableBridgeSub } from '../game/js/missionmap.js';
import { BOAT_KINDS } from '../game/js/boattypes.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const T = MB.BRIDGE_TIMING;

// a span of length len, turned by `rot` rad from the x axis, in the middle at (0, 0)
const mk = (rot = 0, len = 20, clear = null) => {
  const ux = Math.cos(rot), uy = Math.sin(rot);
  const road = { movable: 'bascule', bridge: true, pts: [[-ux * len / 2, -uy * len / 2], [ux * len / 2, uy * len / 2]], width: 6, cat: 'normal' };
  const b = MB.buildMovableBridges({}, [road])[0];
  if (clear !== null) b.clear = clear;
  return b;
};
const boat = (k, x, y, angle, speed) => ({ isBoat: true, model: { ...BOAT_KINDS[k] }, x, y, angle, speed });
const world = (...vs) => ({ vehicles: vs, pedestrians: [], player: { x: 1e7, y: 1e7 }, time: 0 });

// Sails boat v straight on its angle for up to maxS seconds; reports the deck at the moment the bow reaches the deck's edge, and whether
// the bridge shut again after the boat was through (run on, 60 s)
function sail(b, vs, maxS = 120) {
  const w = world(...vs);
  const arrive = new Map();
  for (let t = 0; t < maxS; t += 0.1) {
    for (const v of vs) { v.x += Math.cos(v.angle) * v.speed * 0.1; v.y += Math.sin(v.angle) * v.speed * 0.1; }
    MB.updateMovableBridges(0.1, w);
    for (const v of vs) {
      if (arrive.has(v)) continue;
      const c = MB.courseAtSpan(b, v);
      const nx = -b.uy, ny = b.ux;
      const dist = Math.abs((v.x - b.x) * nx + (v.y - b.y) * ny); // across the span line
      const bow = (v.model.len || 4) / 2;
      if (dist - bow <= Math.max(2, b.half) + 0.5 || !c) arrive.set(v, { gone: !!b.r._open, state: b.state, t });
    }
    if (arrive.size === vs.length) break;
  }
  // through and away: let it run on
  for (const v of vs) v.speed = 0;
  const w2 = world();
  for (let t = 0; t < 70; t += 0.1) MB.updateMovableBridges(0.1, w2);
  return { arrive, closedAfter: b.state === 'closed' && !b.r._open };
}

// 1. square, from 300 m out: every kind that needs the bridge finds it open, at its own top speed
for (const k of ['skutsje', 'spits', 'zeeVracht', 'zeeTanker', 'rondvaart']) {
  const b = mk(0, 20, 1.0); // a deck 1 m over the water: all of these need it open
  const sp = BOAT_KINDS[k].maxSpeed;
  const v = boat(k, 0, -300, Math.PI / 2, sp);
  const r = sail(b, [v]);
  ok(r.arrive.get(v) && r.arrive.get(v).gone, `${k} at ${sp} m/s: the deck is gone when the bow gets there (${JSON.stringify(r.arrive.get(v))})`);
  ok(r.closedAfter, `${k}: the bridge shuts again after it`);
}

// 2. a fast boat (a rubber boat at 16 m/s, as the player drives it), and the same from a skew crossing and a bend
{
  const b = mk(0, 20, 0.3);
  const v = boat('rubberboot', 0, -380, Math.PI / 2, 16);
  const r = sail(b, [v]);
  ok(r.arrive.get(v).gone, `a rubber boat at 16 m/s finds a 0.3 m bridge open (${JSON.stringify(r.arrive.get(v))})`);
}
for (const deg of [25, 45, 60]) {
  const rot = deg * Math.PI / 180; // the span turned: the water crosses it at an angle
  const b = mk(rot, 12, 1.0);
  const nx = -b.uy, ny = b.ux; // across the span line: the way the water runs
  const ang = Math.atan2(ny, nx) + (deg > 40 ? 0.35 : 0); // and a boat that is not quite square on it
  const v = boat('skutsje', -Math.cos(ang) * 300, -Math.sin(ang) * 300, ang, 7);
  const r = sail(b, [v]);
  ok(r.arrive.get(v).gone, `a skutsje on a span turned ${deg} degrees: open when it gets there (${JSON.stringify(r.arrive.get(v))})`);
}
// from the side: a boat that comes round a bend, its course crossing a short span (8 m): the heading rule sees it long before it is in line
{
  const b = mk(0, 8, 1.0);
  const v = boat('spits', -150, -200, Math.atan2(200, 150), 5.5);
  const r = sail(b, [v]);
  ok(r.arrive.get(v).gone, `a barge on a diagonal course to an 8 m span: open (${JSON.stringify(r.arrive.get(v))})`);
}

// 3. the boat that does not need it: a canoe under a 1.8 m deck never makes it open; with the measured 0.5 m it does; a high deck (5 m) lets a barge go under
{
  const b = mk(0, 20, 1.8);
  const v = boat('kano', 0, -200, Math.PI / 2, 2.6);
  const r = sail(b, [v], 90);
  ok(b.requests === 0 && r.arrive.get(v) && !r.arrive.get(v).gone, 'a canoe under a 1.8 m deck: the bridge stays shut and nothing is asked');
  const b2 = mk(0, 20, 0.5);
  const v2 = boat('kano', 0, -200, Math.PI / 2, 2.6);
  const r2 = sail(b2, [v2], 90);
  ok(r2.arrive.get(v2).gone, 'a canoe under a deck of only 0.5 m: it opens (the measured clearance counts)');
  const b3 = mk(0, 20, 5);
  ok(!MB.boatNeedsOpening(boat('spits', 0, 0, 0, 0), b3) && MB.boatNeedsOpening(boat('spits', 0, 0, 0, 0), mk(0, 20, 1.8)), 'a barge goes under a 5 m lift bridge, not under 1.8 m');
}

// 4. two boats in a row: both through, the deck never shut in front of the second
{
  const b = mk(0, 20, 1.0);
  const a = boat('skutsje', 0, -260, Math.PI / 2, 6), c = boat('skutsje', 0, -330, Math.PI / 2, 6);
  const r = sail(b, [a, c], 150);
  ok(r.arrive.get(a).gone && r.arrive.get(c).gone, `two boats in a row both find it open (${JSON.stringify([...r.arrive.values()])})`);
  ok(r.closedAfter, 'and it shuts after the second');
}

// 5. the road traffic: the barriers are down before the leaf rises (cars stop there), and the span is no bridge while open
{
  const b = mk(0, 20, 1.0);
  const v = boat('skutsje', 0, -200, Math.PI / 2, 7);
  const w = world(v);
  let sawWarn = false, boomsDownBeforeLeaf = false, limit = Infinity;
  for (let t = 0; t < 60; t += 0.1) {
    v.y += 0.7; MB.updateMovableBridges(0.1, w);
    if (b.warn) sawWarn = true;
    if (b.state === 'booms') limit = Math.min(limit, MB.bridgeSpeedLimit({ x: -60, y: 0, speed: 10, halfLen: 2, model: { brake: 8 } }, [], (path, x, y) => ({ s: Math.hypot(x + 60, y), lat: 0 })));
    if (b.r._open && b.boom >= 1) boomsDownBeforeLeaf = true;
  }
  ok(sawWarn && boomsDownBeforeLeaf, 'red lights, then barriers down, then the leaf rises');
  ok(Number.isFinite(limit), 'a car coming at the barriers of an opening bridge gets a speed limit (it stops)');
}

// 6. the horn, also on a skew course; the soft hints
{
  const b = mk(0.8, 14, 1.0);
  const nx = -b.uy, ny = b.ux;
  const ang = Math.atan2(ny, nx);
  const v = boat('sloep', -Math.cos(ang) * 120, -Math.sin(ang) * 120, ang, 3);
  ok(MB.hornAt(v.x, v.y, v) === b && b.state === 'warn', 'the horn from 120 m on a skew course opens the bridge');
  MB.resetMovableBridges();
  const h = MB.boatBridgeHint(b, v);
  ok(h === null, 'no hint while the bridge is not opening for you (and you do need it)');
  MB.requestOpening(b, v);
  const h2 = MB.boatBridgeHint(b, v);
  ok(h2 && /^Brug opent over \d+ s$/.test(h2.text) && MB.secondsToOpen(b) === T.WARN_S + T.BOOMS_S + T.MOVE_S, `the countdown is told: ${h2 && h2.text}`);
  const hi = mk(0, 20, 1.8);
  const low = boat('kano', 0, -100, Math.PI / 2, 2);
  const hh = MB.boatBridgeHint(hi, low);
  ok(hh && hh.text === 'Hoog genoeg: je kunt eronderdoor', 'a low boat is told it fits under');
  ok(MB.boatBridgeHint(hi, boat('kano', 0, 100, -Math.PI / 2 * -1, 2)) === null, 'a boat sailing away from the bridge is told nothing');
}

// 7. the map: the icons are the movable bridges on a route, nearest first, one per twin pair; fixed bridges have none
{
  const list = [
    { x: 100, y: 0, name: 'A', state: 'closed' }, { x: 110, y: 5, name: 'A fiets', state: 'closed' }, // twin: one icon
    { x: 300, y: 0, name: 'B', state: 'open' }, { x: 5000, y: 0, name: 'Ver', state: 'closed' }, { x: 200, y: 0, name: 'C', state: 'warn' },
  ];
  const marks = movableBridgeMarks(list, { x: 0, y: 0 }, { onRoute: (b) => b.name !== 'C', secondsToOpen: (b) => (b.state === 'warn' ? 8 : null) });
  ok(marks.map((m) => m.name).join() === 'A,B', `icons: the nearby movable bridges on a route, a twin once, none far away or off the route (${marks.map((m) => m.name)})`);
  const layer = buildMissionLayer({ player: { x: 0, y: 0, angle: 0, speed: 3 }, boat: { airDraught: 2, bridges: [{ x: 50, y: 0, clearance: 5, name: 'Vast' }], movable: marks } });
  const br = layer.items.filter((i) => i.role === 'bridge');
  ok(br.length === 2 && br[0].kind === 'mm-brug' && br[1].kind === 'mm-brug-open' && !layer.items.some((i) => i.label === 'Vast'), 'the layer has an icon per movable bridge (shut or open) and none for the fixed one');
  ok(movableBridgeSub({ state: 'warn', secs: 8 }) === 'Beweegbare brug: opent voor boten · opent over 8 s', 'the tooltip counts down');
}

console.log(fails ? `${fails} of ${n} FAILED` : `${n} bridge and boat flow checks passed`);
process.exit(fails ? 1 : 0);
