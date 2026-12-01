// Vangnet voor de volgcamera (#1449): staat de camera laag in de voetafdruk van een gebouw terwijl de speler buiten staat, dan zit
// hij in de gevel (het scherm is dan één kleur, de speler onzichtbaar; gezien bij een kerk zonder interieur). De camera schuift
// langs de lijn naar de speler tot hij buiten het gebouw staat. Zuiver: `inside(x, y)` is de voetafdruktoets (buildinghit.js insideBuilding).
// cam en eye in kaartcoördinaten van de scene: x, z = wereld x, y; y = hoogte. Geeft de nieuwe stand of null als er niets te doen is.
export const CAM_WALL_LOW_M = 3.5; // een camera hoger dan dit boven de speler kijkt over het dak, geen wand

export function pullOutOfFacade(inside, cam, eye, baseH, { steps = 16, lowM = CAM_WALL_LOW_M } = {}) {
  if (typeof inside !== 'function' || !cam || !eye) return null;
  if (!(cam.y - baseH < lowM)) return null;
  if (!inside(cam.x, cam.z)) return null;
  if (inside(eye.x, eye.z)) return null; // de speler staat zelf in een pand (een interieur): daar regelt het interieur de camera
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    const x = cam.x + (eye.x - cam.x) * t, z = cam.z + (eye.z - cam.z) * t;
    if (!inside(x, z)) return { x, y: cam.y + (eye.y - cam.y) * t, z };
  }
  return { x: eye.x, y: eye.y, z: eye.z };
}
