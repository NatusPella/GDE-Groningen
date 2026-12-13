// Signals count in the street (golf4-g1, audit voertuigen B8). The turn signals and the hazard lights used to be decoration: they
// ticked and went out by themselves and nothing in the world read them. Two small consequences, both without a fine:
//  - an agent who sees you take a sharp turn without a signal says so (a warning, no money, no star);
//  - traffic keeps more room behind a vehicle with its hazard lights on (HAZARD_ROOM, used by vehicle/traffic.js).
// Pure: a driver's state in, a verdict out; no world, no DOM. The state is the driver's own (host and every guest at the wheel).
export const TURN_WINDOW_S = 2.5;   // the turn is measured over this stretch (an exponential window)
export const TURN_RAD = 0.9;        // about 50 degrees, over the window: a junction turn, not a bend in the road
export const SIGNAL_GRACE_S = 4;    // a signal that went out less than this long ago still counts for the turn
export const MIN_SPEED_MS = 2.5;
export const HAZARD_ROOM = 1.6;     // the following gap behind a vehicle with its hazard lights on is 60% wider

const turnOf = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// Every frame per driver. s is kept by the caller; v: { angle, speed, indicator }; now: world.time.
// Returns true once per turn that was taken without any signal.
export function signalTick(s, dt, v, now) {
  if (!s || !v || !(dt > 0)) return false;
  if (v.indicator) s.signalAt = now;
  const prev = s.angle;
  s.angle = v.angle || 0;
  if (prev === undefined || Math.abs(v.speed || 0) < MIN_SPEED_MS) { s.turn = 0; return false; }
  s.turn = (s.turn || 0) * Math.exp(-dt / TURN_WINDOW_S) + Math.abs(turnOf(prev, s.angle));
  if (s.turn < TURN_RAD) return false;
  s.turn = 0;
  return !(s.signalAt !== undefined && now - s.signalAt <= SIGNAL_GRACE_S);
}
// the room traffic keeps behind a leader
export const hazardRoom = (leader) => (leader && leader.indicator === 'hazard' ? HAZARD_ROOM : 1);
