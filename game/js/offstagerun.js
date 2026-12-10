// F3v (#1460): a mission opponent that has to reach a goal (the racer of M14, a fleeing car) keeps going when nobody can see it.
// The traffic AI only knows the roads of the loaded tiles. Far from every player its road ends at the edge of what is loaded, and
// the M14 racer drove back and forth over 50 m there, 2.4 km from the player and 6.35 km before the sluis: a player who did
// nothing never lost. Now such a vehicle, once it is further than OFFSTAGE.leaveM from every player, leaves the road AI and moves
// "on paper" along the province road net (roadgraph.js, the net of the GPS) towards its goal, at the pace it drives in the world:
// its cruise, slower in bends, with real acceleration and braking. Within OFFSTAGE.backM of a player it gets back on a loaded road
// at its paper position and the AI takes over again. Vehicles are only drawn within ~185 m (viewdist.js DETAIL_DIST plus the
// hysteresis of scene3d.js), so nobody sees the switch.
//
// Opt-in per vehicle: aiOpts.offstage (with aiOpts.goal). The pure part (buildRun, stepRun, runPose, runTop, projectOnRun) has no
// world; offstageTick gets the world and its helpers passed in (traffic.js updateTrafficAI), so scripts/offstagerun_test.mjs
// checks it without a browser.

export const OFFSTAGE = {
  leaveM: 400,     // further than this from every player: off the road AI, on paper
  backM: 300,      // closer than this to a player: back on a loaded road (if there is one under it)
  landM: 25,       // the loaded road must lie this close to the paper position
  snapM: 80,       // the province net must lie this close to the vehicle when it leaves
  goalSnapM: 600,  // and this close to the goal
  goalTailM: 80,   // the last bit from the end of the road to the goal itself, straight on (the goal lies beside the road)
  pace: 0.9,       // of its cruise on a straight road (the AI drives the M14 limo at 21.7 of its 24 m/s in the world)
  latA: 5,         // m/s² sideways in a bend (a car cuts a corner; M14 on paper 619 s against 569 s for the AI on loaded tiles)
  minCorner: 6,    // m/s: the slowest corner (a right angle in a village)
  cornerD: 25,     // m of a segment a car uses to round a vertex
  accel: 2.2,      // m/s²
  brake: 4,        // m/s²
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// pts [[x, y], ...] along the roads, goal {x, y}: the run with lengths and a corner speed per vertex.
export function buildRun(pts, goal = null, C = OFFSTAGE) {
  if (!pts || pts.length < 2) return null;
  const P = pts.map((p) => [p[0], p[1]]);
  if (goal) {
    const e = P[P.length - 1], d = Math.hypot(goal.x - e[0], goal.y - e[1]);
    if (d > 0.5 && d <= C.goalTailM) P.push([goal.x, goal.y]);
  }
  // drop zero-length steps (a snap that falls on a node)
  const Q = [P[0]];
  for (let i = 1; i < P.length; i++) if (Math.hypot(P[i][0] - Q[Q.length - 1][0], P[i][1] - Q[Q.length - 1][1]) > 0.05) Q.push(P[i]);
  if (Q.length < 2) return null;
  const cum = [0];
  for (let i = 1; i < Q.length; i++) cum.push(cum[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const corner = Q.map(() => Infinity), arc = Q.map(() => 0);
  for (let i = 1; i < Q.length - 1; i++) {
    const a1 = Math.atan2(Q[i][1] - Q[i - 1][1], Q[i][0] - Q[i - 1][0]), a2 = Math.atan2(Q[i + 1][1] - Q[i][1], Q[i + 1][0] - Q[i][0]);
    let th = Math.abs(a2 - a1);
    if (th > Math.PI) th = 2 * Math.PI - th;
    if (th < 0.02) continue;
    // a car rounds the vertex on the arc that touches both segments `d` before and after it: r = d / tan(th / 2)
    const d = Math.min(cum[i] - cum[i - 1], cum[i + 1] - cum[i], C.cornerD * 2) / 2;
    const r = d / Math.tan(Math.min(th, 3.1) / 2);
    corner[i] = Math.max(C.minCorner, Math.sqrt(C.latA * r));
    arc[i] = d;
  }
  return { pts: Q, cum, corner, arc, total: cum[cum.length - 1], s: 0, v: 0, done: false, goal: goal ? { x: goal.x, y: goal.y } : null, at: 0 };
}

// the speed on a straight road: its cruise (or its top), at OFFSTAGE.pace
export function runTop(cruise, maxSpeed, C = OFFSTAGE) {
  const c = Number.isFinite(cruise) && cruise > 0 ? cruise : 14;
  return Math.min(c, Number.isFinite(maxSpeed) && maxSpeed > 0 ? maxSpeed : Infinity) * C.pace;
}

// the s on the run nearest (x, y)
export function projectOnRun(run, x, y) {
  let best = 0, bd = Infinity;
  const P = run.pts;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], ay = P[i][1], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (d < bd) { bd = d; best = run.cum[i] + t * (run.cum[i + 1] - run.cum[i]); }
  }
  return best;
}

// position and heading at run.s
export function runPose(run) {
  const P = run.pts, s = clamp(run.s, 0, run.total);
  let i = 0;
  while (i < P.length - 2 && run.cum[i + 1] < s) i++;
  const L = run.cum[i + 1] - run.cum[i] || 1, t = (s - run.cum[i]) / L;
  return {
    x: P[i][0] + (P[i + 1][0] - P[i][0]) * t,
    y: P[i][1] + (P[i + 1][1] - P[i][1]) * t,
    angle: Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]),
  };
}

// One step: up to `top`, braking in time for every corner ahead (and for the end). Returns the run.
export function stepRun(run, top, dt, C = OFFSTAGE) {
  if (run.done || !(dt > 0)) return run;
  // how far ahead a corner matters: the braking distance from top plus a margin
  const look = (top * top) / (2 * C.brake) + 20;
  let want = top;
  const last = run.pts.length - 1;
  for (let i = 1; i <= last; i++) {
    // the bend of vertex i runs from arc[i] before it to arc[i] after it (the end: a stop on the point itself)
    const vc = i === last ? 0 : run.corner[i];
    if (!(vc < want)) continue;
    const a0 = run.cum[i] - run.arc[i], a1 = run.cum[i] + run.arc[i];
    if (a0 - run.s > look) break;
    if (run.s > a1) continue;
    want = run.s >= a0 ? vc : Math.min(want, Math.sqrt(vc * vc + 2 * C.brake * (a0 - run.s)));
  }
  // the last metres to the goal at a crawl rather than not at all
  if (run.total - run.s < 3) want = Math.max(want, 1);
  run.v = run.v < want ? Math.min(want, run.v + C.accel * dt) : Math.max(want, run.v - C.brake * dt);
  run.s += Math.max(0, run.v) * dt;
  if (run.s >= run.total - 0.5) { run.s = run.total; run.v = 0; run.done = true; }
  return run;
}

// The world side, called by the traffic AI every frame for a vehicle with aiOpts.offstage. Returns true when the vehicle is (still)
// on paper this frame (the caller does not drive it), false when the AI drives it.
// h: { nearestPlayer(x, y) -> m, snap(x, y, maxD), path(from, to) -> pts|null, netReady() -> bool, land(v) -> bool, now }
export function offstageTick(v, dt, h, C = OFFSTAGE) {
  const o = v.aiOpts;
  const goal = o && o.offstage && o.goal;
  const run = v.offstage;
  if (!run) {
    if (!goal || v.driver === 'player' || v.wrecked || v.disabled || v.parkedRoad || !v.road) return false;
    if (h.nearestPlayer(v.x, v.y) < C.leaveM || !h.netReady()) return false;
    const r = startRun(v, goal, h, C);
    if (!r) return false;
    r.v = Math.abs(v.speed || 0);
    v.offstage = r;
    v.road = null; v.plan = []; v._path = null; v.routeEnd = null; v._far = null;
  } else if (!goal || v.wrecked || v.disabled || v.driver === 'player') {
    v.offstage = null;
    return false;
  } else if (run.goal && (run.goal.x !== goal.x || run.goal.y !== goal.y)) {
    // the goal moved (the next point of a chase route): a new run from here
    const r = startRun(v, goal, h, C);
    if (r) { r.v = run.v; v.offstage = r; } else run.goal = { x: goal.x, y: goal.y };
  }
  const R = v.offstage;
  stepRun(R, runTop(o.cruise, v.model && v.model.maxSpeed, C), dt, C);
  const pose = runPose(R);
  v.x = pose.x; v.y = pose.y; v.angle = pose.angle;
  v.speed = R.v; v.throttle = 0; v.steer = 0;
  if (v.driftX) v.driftX = 0;
  if (v.driftY) v.driftY = 0;
  if (v.yawVel) v.yawVel = 0;
  // near a player again: back on a loaded road under its paper position, the AI drives from here
  if (h.nearestPlayer(v.x, v.y) < C.backM && h.land(v)) {
    v.offstage = null;
    v.speed = R.v;
    v.planAt = -99;
    return false;
  }
  return true;
}

function startRun(v, goal, h, C) {
  const from = h.snap(v.x, v.y, C.snapM), to = h.snap(goal.x, goal.y, C.goalSnapM);
  if (!from || !to) return null;
  const run = buildRun(h.path(from, to), goal, C);
  if (!run) return null;
  run.s = projectOnRun(run, v.x, v.y);
  return run;
}
