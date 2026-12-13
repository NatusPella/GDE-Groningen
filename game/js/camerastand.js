// C in a vehicle walks through the camera distances (golf4-g1, audit voertuigen B7): normal, far (for the ring road), close
// (for an alley), first person, and back to normal. Before, the distance was a slider in Instellingen and C only switched the
// first person on or off. The stand multiplies the slider (Camera-afstand), so the slider stays the player's own taste.
// On foot C stays the first-person switch. Per player on his own screen; a guest has the same key and nothing is shared.
// Pure apart from one module variable for the multiplier scene3d reads.
export const CAMERA_STANDEN = Object.freeze([
  { id: 'normaal', k: 1, tekst: 'Camera: normaal' },
  { id: 'ver', k: 1.45, tekst: 'Camera: ver weg' },
  { id: 'dichtbij', k: 0.68, tekst: 'Camera: dichtbij' },
]);
let stand = 0;
export const cameraStandIndex = () => stand;
export const cameraStandFactor = () => CAMERA_STANDEN[stand].k;
export function resetCameraStand() { stand = 0; }

// from the current state to the next one: { stand, firstPerson }
export function nextCameraStand({ stand: s = 0, firstPerson = false } = {}) {
  if (firstPerson) return { stand: 0, firstPerson: false };
  if (s + 1 < CAMERA_STANDEN.length) return { stand: s + 1, firstPerson: false };
  return { stand: 0, firstPerson: true };
}
// C in a vehicle: applies the next stand through the two setters; returns the text for the message
export function cycleCameraStand(firstPerson, setFirstPerson) {
  const nx = nextCameraStand({ stand, firstPerson });
  stand = nx.stand;
  setFirstPerson(nx.firstPerson);
  return nx.firstPerson ? 'Eerste persoon aan' : (firstPerson ? 'Eerste persoon uit' : CAMERA_STANDEN[stand].tekst);
}
