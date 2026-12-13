// Idle-guard voor syncParkedLayer (#1590): staat de speler stil, is de lijst slapende auto's even groot en staat er
// niets te bakken, dan hoeft de lus over alle slapende auto's niet elk beeld. Een vaste verversing houdt het eerlijk
// voor het geval er in dezelfde beeld een auto in slaap valt en een andere wakker wordt (zelfde aantal).
export const PARKED_IDLE_MOVE_M = 1.5;   // zo ver mag de speler bewegen zonder dat de lijst opnieuw wordt doorlopen
export const PARKED_IDLE_MAX_FRAMES = 20; // en nooit langer dan dit aantal beelden overslaan

// last: { x, y, size, frames } van de vorige echte doorloop (of null); cur: { x, y, size, open }.
// Geeft true als de lus moet draaien.
export function parkedSyncNeeded(last, cur) {
  if (!last) return true;
  if (cur.open > 0) return true; // er staat nog een brok te bakken: de werklijst moet door
  if (cur.size !== last.size) return true;
  if (!(Math.hypot(cur.x - last.x, cur.y - last.y) < PARKED_IDLE_MOVE_M)) return true; // ook NaN: veilig doorlopen
  return last.frames >= PARKED_IDLE_MAX_FRAMES;
}
