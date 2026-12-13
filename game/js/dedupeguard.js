// Wanneer dedupeVehicles echt moet draaien (#1591): een kopie ontstaat alleen door een toevoeging, dus alleen als de lijst groter
// is dan na de vorige doorloop; een toevoeging die samenvalt met een verwijdering vangt de vaste verversing op.
export const DEDUPE_MAX_SKIPS = 60;
export function dedupeDue(st, len) {
  if (len > st.len || ++st.skips >= DEDUPE_MAX_SKIPS) { st.skips = 0; return true; }
  if (len < st.len) st.len = len; // de lijst kromp: volgende toename telt vanaf hier
  return false;
}
