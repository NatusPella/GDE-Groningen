// The high beam (golf4-g1, audit voertuigen B6 + B14). L in a vehicle without a siren used to say "Dit voertuig heeft geen
// zwaailicht"; now the same button does something in every vehicle: a car, van or bike flashes its high beam (longer and stronger
// cone, nightlights3d.js), a police car or ambulance keeps its siren. Pure: a vehicle in, a flag or a factor out; no world, no DOM.
export const HIGH_BEAM_REACH = 1.7;  // the cone and the spot reach 70% further
export const HIGH_BEAM_LIGHT = 1.45; // and shine a bit stronger

// Which vehicles have headlights to switch: the ones on a road, not a boat, a train, an aircraft or a wreck.
export function canHighBeam(v) {
  return !!v && !v.isBoat && !v.isHeli && !v.isPlane && !v.isTrain && !v.wrecked && !v.sinking && !v.disabled;
}
// L: returns the new state, or null when this vehicle has no lamps to switch
export function toggleHighBeam(v) {
  if (!canHighBeam(v)) return null;
  v.highBeam = !v.highBeam;
  return v.highBeam;
}
export const highBeamReach = (v) => (v && v.highBeam ? HIGH_BEAM_REACH : 1);
export const highBeamLight = (v) => (v && v.highBeam ? HIGH_BEAM_LIGHT : 1);
// The high beam ends with the ride: whoever steps out leaves the lamps on dipped (the next driver starts clean)
export function clearHighBeam(v) { if (v) v.highBeam = false; }
export const HIGH_BEAM_TEXT = { aan: 'Grootlicht aan', uit: 'Grootlicht uit' };
