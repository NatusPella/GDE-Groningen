// Route and rules for the companion boarding a vehicle: walk to the passenger door AROUND the body (never through it),
// brake, open the door, then sit. Pure (no THREE, no world): scripts/companion_board_sim_test.mjs runs it with the real
// steering in companion.js. The sit-down itself is drawn by seating3d.js trackSeat (the enter animation).
import { closestPointOnSegment } from './util.js';

export const BOARD = {
  TIMEOUT: 4,        // s: after this (plus the running time from where he started) he gets in without more walking
  DOOR_OPEN: 0.2,    // s standing still at the door while it swings open
  CLEAR: 0.05,        // m extra between the walking circle and the body on the way to the door
  END_PAD: 0.8,      // m beyond the nose/tail the route turns the corner
  SIDE_PAD: 0.95,    // m beside the body on that corner
  DOOR_ZONE: 1.3,    // m before the door where the body is allowed to be close
  NEAR_MOVING: 4,    // m: a vehicle that is already driving off takes him in from this close
};

// The body as the collision code sees it (vehicle.js vehicleCapsule).
export function bodyCapsule(v) {
  const seg = Math.max(0, v.halfLen - v.halfWid);
  const dx = Math.cos(v.angle) * seg, dy = Math.sin(v.angle) * seg;
  return { ax: v.x - dx, ay: v.y - dy, bx: v.x + dx, by: v.y + dy, r: v.halfWid + 0.05 };
}

function bodyDist(cap, x, y) {
  return Math.sqrt(closestPointOnSegment(x, y, cap.ax, cap.ay, cap.bx, cap.by).dist2);
}

// Does the straight walk p -> q stay outside the body (the last DOOR_ZONE metres before q excepted)?
export function walkIsClear(v, radius, px, py, qx, qy) {
  const cap = bodyCapsule(v), min = cap.r + radius + BOARD.CLEAR;
  const len = Math.hypot(qx - px, qy - py);
  const n = Math.max(1, Math.ceil(len / 0.2));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if ((1 - t) * len < BOARD.DOOR_ZONE) break;
    if (bodyDist(cap, px + (qx - px) * t, py + (qy - py) * t) < min) return false;
  }
  return true;
}

// The next point to walk to: the door itself when the way is clear, otherwise the first corner of the shortest
// way round the nose or the tail. state.end remembers the chosen end so the route does not flip every frame.
export function boardTarget(c, v, door, state = {}) {
  const radius = c.radius || 0.35;
  if (walkIsClear(v, radius, c.x, c.y, door.x, door.y)) { state.end = 0; return { x: door.x, y: door.y, direct: true }; }
  const ca = Math.cos(v.angle), sa = Math.sin(v.angle);
  const toW = (lx, lz) => ({ x: v.x + ca * lx - sa * lz, y: v.y + sa * lx + ca * lz });
  const lz = -(door.x - v.x) * sa + (door.y - v.y) * ca;
  const s = lz >= 0 ? 1 : -1;
  const L = v.halfLen + BOARD.END_PAD, W = v.halfWid + BOARD.SIDE_PAD;
  let best = null;
  for (const e of [1, -1]) {
    const chains = [[toW(e * L, s * W)], [toW(e * L, -s * W), toW(e * L, s * W)]];
    for (const ch of chains) {
      const pts = [{ x: c.x, y: c.y }, ...ch, { x: door.x, y: door.y }];
      let ok = true, len = 0;
      for (let i = 0; i < pts.length - 1 && ok; i++) {
        ok = walkIsClear(v, radius, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      }
      if (!ok) continue;
      if (state.end === e) len -= 1.5;
      if (!best || len < best.len) best = { len, e, first: ch[0] };
    }
  }
  if (!best) return { x: door.x, y: door.y, direct: false };
  state.end = best.e;
  return { x: best.first.x, y: best.first.y, direct: false };
}

// Phase after the walk: 'walk' until close to the door, then 'door' (standing, door opens), then 'in'.
export function boardPhase(st, { atDoor, dt, moving, nearVehicle }) {
  st.t = (st.t || 0) + dt;
  if (st.t > BOARD.TIMEOUT + (st.run || 0) || (moving && nearVehicle)) return 'in';
  if (!atDoor) { st.door = 0; return 'walk'; }
  st.door = (st.door || 0) + dt;
  return st.door >= BOARD.DOOR_OPEN ? 'in' : 'door';
}
