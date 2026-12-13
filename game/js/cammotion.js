// De beweging van de volgcamera als pure functies (#1553: de camera verspringt soms bij tegelijk kijken en lopen). Geen DOM, geen three.
// Drie oorzaken, elk met een demper:
//   1. een muisdelta die in één frame te groot is (een pointer lock die terugkomt, een hapering waarna alle events in één frame
//      landen, een foute movementX van de browser): `lookTurn` kapt de draai per frame af en `lookEventPx` laat een onmogelijke
//      gebeurtenis vallen;
//   2. de camerapositie wordt lineair naar de nieuwe volgplek geschoven. Bij een snelle draai (bijna 180 graden in een frame) loopt
//      die lijn dwars door het oog van de speler: de camera zit in zijn hoofd en schiet er weer uit. `followLerpStep` houdt een
//      minimale armlengte aan en begrenst de snelheid van de camera;
//   3. een harde snee (cameraSnapNeeded) blijft alleen voor teleports en filmpjes (cameraplan.js), niet voor een gewone draai.
import { normalizeAngle } from './util.js';

export const MAX_LOOK_TURN_RAD = 0.5; // een draai per frame boven deze hoek (ruim 28 graden) is een glitch, geen hand
export const MAX_EVENT_PX = 1500; // een enkele muisbeweging groter dan dit bestaat niet (1500 px in een event = foutieve movementX)
export const MIN_ARM_M = 1.3; // de camera blijft minstens zo ver van het oog (gelijk aan CAM_MIN_DIST in scene3d.js)
export const MAX_CAM_SPEED = 30; // m/s: sneller beweegt de volgcamera op de grond niet door de lerp (een snee is iets anders)

/** Een enkele muisbeweging (px): onmogelijke waarden worden 0 (NaN, oneindig, of groter dan MAX_EVENT_PX). */
export function lookEventPx(px) {
  return Number.isFinite(px) && Math.abs(px) <= MAX_EVENT_PX ? px : 0;
}

/** De draai (rad) van de muisbeweging van één frame: px x rad per px x gevoeligheid, afgekapt op MAX_LOOK_TURN_RAD. */
export function lookTurn(px, perPx, sens = 1, scale = 1) {
  const v = lookEventPx(px) * perPx * (Number.isFinite(sens) ? sens : 1) * scale;
  return Math.max(-MAX_LOOK_TURN_RAD, Math.min(MAX_LOOK_TURN_RAD, v));
}

/** De nieuwe hoek na een draai, via de kortste kant (nooit een wrap van +pi naar -pi die als sprong de lange kant op gaat). */
export function turnAngle(angle, turn) {
  return normalizeAngle(angle + turn);
}

/**
 * Eén lerpstap van de camerabasis naar de gewenste plek. base en want zijn {x, y, z}; eye het oog. Geeft een nieuwe {x, y, z}:
 *  - de stap is `lerpT` van het verschil, maar hoogstens `maxSpeed * dt` meter;
 *  - de uitkomst blijft minstens `minArm` van het oog: loopt de rechte lijn naar de nieuwe plek door het hoofd van de speler, dan
 *    glijdt hij eromheen (op de armlengte langs de richting van de gewenste plek).
 */
export function followLerpStep(base, want, eye, lerpT, dt, { maxSpeed = MAX_CAM_SPEED, minArm = MIN_ARM_M } = {}) {
  let sx = (want.x - base.x) * lerpT, sy = (want.y - base.y) * lerpT, sz = (want.z - base.z) * lerpT;
  const step = Math.hypot(sx, sy, sz), cap = Math.max(0, maxSpeed * dt);
  if (lerpT < 1 && step > cap && step > 0) { const k = cap / step; sx *= k; sy *= k; sz *= k; }
  let x = base.x + sx, y = base.y + sy, z = base.z + sz;
  const rx = x - eye.x, ry = y - eye.y, rz = z - eye.z;
  const r = Math.hypot(rx, ry, rz);
  const arm = Math.min(minArm, Math.hypot(want.x - eye.x, want.y - eye.y, want.z - eye.z) * 0.9); // een korte gewenste arm (een kamer) blijft toegestaan
  if (r < arm) {
    // naar buiten op de armlengte, in de richting van de gewenste plek (of de huidige, als die op het oog valt)
    let dx = want.x - eye.x, dy = want.y - eye.y, dz = want.z - eye.z, dl = Math.hypot(dx, dy, dz);
    if (!(dl > 1e-6)) { dx = rx; dy = ry; dz = rz; dl = r; }
    if (dl > 1e-6) { x = eye.x + dx / dl * arm; y = eye.y + dy / dl * arm; z = eye.z + dz / dl * arm; }
  }
  return { x, y, z };
}
