// Waypoints on the water (29-11): the pure rules behind scripts/water_waypoints_audit.mjs.
//   1. a ring or beacon over open water stands on the water surface (not 2.3 m above it), on a bridge deck or on land at 0,
//      with its own z when it has one; a lake with a peil of its own at that peil
//   2. a goal's reach radius is one a boat can hit (its turning circle)
//   3. the trip planner: two points on different branches of one basin (the vaarnet is a tree) sail locally, not round the trunk;
//      a short net hop that the 6 m grid slips past still gives a route
//   node scripts/water_waypoints_test.mjs
import './node3d.mjs';

const W = await import('../game/js/watermarker.js');
const T = await import('../game/js/travelroute.js');
const L = await import('../game/js/waterlevels.js');

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// ---- 1. the base height of a marker
const poly = { pts: [[0, 0], [200, 0], [200, 40], [0, 40]], bounds: [0, 0, 200, 40], kind: 'diep', lv: -2.3, dp: 2.4, nav: 3, body: 1 };
const lake = { pts: [[300, 0], [500, 0], [500, 40], [300, 40]], bounds: [300, 0, 500, 40], kind: 'meer', name: 'Lauwersmeer', lv: -1.0, dp: 3, nav: 3, body: 2 };
const map = {
  waterNear: (x, y) => [poly, lake].filter((p) => x >= p.bounds[0] - 1 && x <= p.bounds[2] + 1 && y >= p.bounds[1] - 1 && y <= p.bounds[3] + 1),
  isOnBridge: (x, y) => x >= 90 && x <= 100,
};
ok(Math.abs(W.markerBaseY(map, 20, 20) - L.BOEZEM_Y) < 1e-9, 'over the city water the beacon stands on the surface', `${W.markerBaseY(map, 20, 20)}`);
ok(Math.abs(W.markerBaseY(map, 400, 20) - (L.BOEZEM_Y + 1.3)) < 1e-9, 'over the lake at its own peil', `${W.markerBaseY(map, 400, 20)}`);
ok(W.markerBaseY(map, 95, 20) === 0, 'on a bridge deck over water: street level');
ok(W.markerBaseY(map, -50, 20) === 0, 'on land: street level 0');
ok(W.markerBaseY(map, 20, 20, 12) === 12, 'a marker with its own z keeps it (a ring in the air)');
ok(W.markerBaseY(null, 20, 20) === 0 && W.markerBaseY(map, NaN, 3) === 0, 'no map or no position: 0');
ok(W.markerBaseY(map, 20, 20) === W.markerBaseY(map, 20, 20), 'the second ask (memo) gives the same');

// ---- 2. the reach radius
ok(W.reachProblem({ radius: 30, model: 'sloep' }) === null, 'a sloep reaches a 30 m ring');
ok(W.reachProblem({ radius: 14, model: 'rubberboot' }) === null, 'a rubber boat reaches the 14 m dock of the museum escape');
ok(W.reachProblem({ radius: 3, model: 'rondvaart' }) !== null, 'a tour boat cannot hit a 3 m ring (turning circle)', `${W.minReachRadius('rondvaart').toFixed(1)}`);
ok(W.reachProblem({ radius: 0, model: 'sloep' }) !== null && W.reachProblem({ radius: NaN, model: 'sloep' }) !== null, 'no radius is a problem');
ok(W.reachProblem({ radius: 120, model: 'sloep', dock: true }) !== null, 'a quay with a 120 m ring is too wide');
ok(W.minReachRadius('kano') >= 3 && W.minReachRadius(undefined) === 3, 'the least radius never drops under 3 m');

// ---- 3. the trip planner
const ctx = { isWater: (x, y) => x >= 0 && x <= 400 && Math.abs(y) <= 20, clearance: () => 10 };
const longNet = (sa, sb) => ({ pts: [sa, [sa[0], sa[1] - 10], [-1500, 0], [-1500, 3000], [sb[0], sb[1] + 10], sb], length: 3700, etaS: 700 });
let t = T.boatTrip(ctx, [100, 0], [160, 0], { net: longNet });
ok(t && !t.net && t.length < 120, 'two points 60 m apart on two branches: the local route, not 3.7 km round the trunk', t && `${Math.round(t.length)} m, net ${t.net}`);
// a real long trip over the net stays on the net
const farNet = (sa, sb) => ({ pts: [sa, [sb[0], sb[1]]], length: 2800, etaS: 500 });
t = T.boatTrip({ isWater: () => true, clearance: () => 10 }, [0, 0], [2600, 0], { net: farNet });
ok(t && t.net === true, 'a long trip along the net stays on the net');
// a thin canal (the 6 m grid finds no cell in it): the 6 m grid slips past, the 57 m net hop is the route
const thin = { isWater: (x, y) => x >= 0 && x <= 400 && Math.abs(y) <= 0.3, clearance: () => 2 };
const hop = () => ({ pts: [[10, 0], [67, 0]], length: 57, etaS: 12 });
t = T.boatTrip(thin, [10, 0], [67, 0], { net: hop });
ok(t && t.net === true && t.length > 50, 'a short hop in a thin canal falls back on the net route (was: no route)', t && `${Math.round(t.length)} m`);
// no net and no water: still null
ok(T.boatTrip({ isWater: () => false, clearance: () => 0 }, [0, 0], [50, 0], { net: null }) === null, 'no water at all: no trip');

console.log(`water_waypoints_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
