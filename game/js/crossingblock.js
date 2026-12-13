// Who blocks the level crossing in front of the train (mission stage 'train', fjordtrain.js). Pure, Node-safe.
// Samen spelen: any participant of the mission can stop the train, on foot or in a vehicle that stands still, and any participant
// who climbs into the Fjord on the wagon takes it back; the train paces itself on the nearest participant, so it never runs
// away from a group that is on its way. Alone, the list holds the one player and the stage does exactly what it did.
export const BLOCK_RADIUS = 10;
export const STILL_SPEED = 3; // m/s: slower than this, a vehicle stands on the crossing

const dist = (a, c) => Math.hypot(a.x - c.x, a.y - c.y);
const still = (a) => { const v = a.inVehicle; return v ? Math.abs(v.speed || 0) < STILL_SPEED : true; };

// actors: bodies with x, y and inVehicle (stagegroep.js groepsActeurs). Returns { nearest, blocker }: the distance of the nearest
// participant to the crossing (Infinity without one) and the participant who stands on it (or null).
export function crossingBlock(actors, cross, out = { nearest: Infinity, blocker: null }) {
  out.nearest = Infinity; out.blocker = null;
  let bd = Infinity;
  for (const a of actors || []) {
    if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y)) continue;
    const d = dist(a, cross);
    if (d < out.nearest) out.nearest = d;
    if (d < BLOCK_RADIUS && d < bd && still(a)) { bd = d; out.blocker = a; }
  }
  return out;
}

// The participant who sits in the given vehicle (the Fjord up on the wagon), or null.
export function riderOf(actors, vehicle) {
  if (!vehicle) return null;
  for (const a of actors || []) if (a && a.inVehicle === vehicle) return a;
  return null;
}
