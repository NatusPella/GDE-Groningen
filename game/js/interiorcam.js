// De volgcamera in een binnenruimte (#1517): een kortere arm en meubels in de camerastraal. Puur en node-veilig (geen DOM, geen three).
// In het appartement van Tammo en Tessa hing de camera laag in of achter een meubel: de camera-arm van buiten (orbitRadius) is voor een kamer
// te lang, en bij een smalle hal telt alleen de schil (interiors.js camOccluder), zodat meubels de straal niet raakten.
// world.camInterior = { arm, boxes } (interiors.js zet het in een pand met een binnenruimte; boxes in wereldassen, y is omhoog):
//   arm      factor op de camerastraal (kleiner dan 1: dichterbij)
//   boxes    [{ x0, y0, z0, x1, y1, z1 }] de meubels en wanden waar de camera niet in of door mag
// scene3d.js past `clearCamera` toe op de gewenste camerapositie, vlak voor de vloer- en plafondgrenzen.
export const INTERIOR_ARM = 0.62; // de arm in een kamer: ruim een derde korter dan buiten
const INTERIOR_ARM_MIN_M = 2.4; // nooit korter dan dit in meters (anders zit de camera op het hoofd van de speler)
const CAM_BOX_PAD = 0.3; // de marge rond een meubel (m)
const MIN_PULL = 0.3; // de camera blijft minstens zo ver van het oog (deel van de oorspronkelijke arm)

/** De armfactor voor een straal (m): INTERIOR_ARM, maar de arm blijft minstens INTERIOR_ARM_MIN_M. */
export function interiorArmFactor(radius, arm = INTERIOR_ARM) {
  if (!(radius > 0)) return 1;
  return Math.min(1, Math.max(arm, Math.min(1, INTERIOR_ARM_MIN_M / radius)));
}

// Eerste snijpunt (0..1) van het lijnstuk a -> b met de doos, of null (de slab-methode).
function segmentBox(ax, ay, az, bx, by, bz, B) {
  let t0 = 0, t1 = 1;
  const axes = [[ax, bx, B.x0, B.x1], [ay, by, B.y0, B.y1], [az, bz, B.z0, B.z1]];
  for (const [a, b, lo, hi] of axes) {
    const d = b - a;
    if (Math.abs(d) < 1e-9) { if (a < lo || a > hi) return null; continue; }
    let s0 = (lo - a) / d, s1 = (hi - a) / d;
    if (s0 > s1) { const t = s0; s0 = s1; s1 = t; }
    t0 = Math.max(t0, s0); t1 = Math.min(t1, s1);
    if (t0 > t1) return null;
  }
  return t0;
}

const grow = (b, p) => ({ x0: b.x0 - p, y0: b.y0, z0: b.z0 - p, x1: b.x1 + p, y1: b.y1 + p, z1: b.z1 + p });
const inside = (x, y, z, B) => x > B.x0 && x < B.x1 && y > B.y0 && y < B.y1 && z > B.z0 && z < B.z1;

/**
 * Houdt de camera uit de meubels: trekt hem langs de straal oog -> camera in tot vlak voor het eerste meubel, maar niet dichter dan
 * MIN_PULL van het oog; lukt dat niet (of staat de camera zelf in een meubel), dan gaat hij omhoog tot boven de bovenkant (met marge).
 * Geeft [x, y, z] (een nieuwe waarde, de invoer blijft heel).
 */
export function clearCamera(eye, cam, boxes, { pad = CAM_BOX_PAD, minPull = MIN_PULL, maxY = Infinity, minY = -Infinity } = {}) {
  let [cx, cy, cz] = cam;
  if (!boxes || !boxes.length) return [cx, Math.max(minY, Math.min(maxY, cy)), cz];
  const [ex, ey, ez] = eye;
  const padded = boxes.map((b) => grow(b, pad));
  // 1. de straal: het eerste meubel dat tussen het oog en de camera staat
  let hit = null, hitBox = null;
  for (const B of padded) {
    if (inside(ex, ey, ez, B)) continue; // het oog staat al in de marge van dit meubel (naast een bank): dit meubel telt niet als scherm
    const t = segmentBox(ex, ey, ez, cx, cy, cz, B);
    if (t !== null && (hit === null || t < hit)) { hit = t; hitBox = B; }
  }
  if (hit !== null) {
    const t = Math.max(minPull, hit - 0.04);
    if (hit - 0.04 >= minPull) { cx = ex + (cx - ex) * t; cy = ey + (cy - ey) * t; cz = ez + (cz - ez) * t; }
    else {
      // te weinig plek voor een kortere arm: houd de plek, maar boven het meubel uit
      cx = ex + (cx - ex) * minPull; cy = Math.max(ey + (cy - ey) * minPull, hitBox.y1 + 0.1); cz = ez + (cz - ez) * minPull;
    }
  }
  // 2. de camera zelf mag in geen enkel meubel staan: omhoog tot erboven
  for (let i = 0; i < 4; i++) {
    let moved = false;
    for (const B of padded) if (inside(cx, cy, cz, B)) { cy = B.y1 + 0.05; moved = true; }
    if (!moved) break;
  }
  cy = Math.max(Math.min(cy, maxY), minY); // nooit door het plafond (liever dicht bij het meubel dan erboven) en nooit onder de vloer
  // 3. (#1517) lukt het niet (een kamer vol meubels, een laag plafond): een veilige plek dicht bij de speler in plaats van in of achter een meubel
  if (!camFree(eye, [cx, cy, cz], padded)) return safeCameraSpot(eye, cam, boxes, { pad, maxY, minY });
  return [cx, cy, cz];
}

// Staat de camera vrij: niet in een meubel en geen meubel op het lijnstuk oog -> camera (een meubel waar het oog zelf in staat telt niet).
function camFree(eye, c, padded) {
  for (const B of padded) {
    if (inside(c[0], c[1], c[2], B)) return false;
    if (inside(eye[0], eye[1], eye[2], B)) continue;
    if (segmentBox(eye[0], eye[1], eye[2], c[0], c[1], c[2], B) !== null) return false;
  }
  return true;
}

const SAFE_RADII = [2.4, 1.8, 1.3, 0.9];
const SAFE_LIFT = [1.5, 1.0, 0.6];

/**
 * De terugval (#1517): de eerste vrije plek rond het oog, op afnemende afstand en rond de gewenste richting (eerst die richting,
 * dan steeds verder opzij), omhoog bij een kleine armlengte. Vrij = niet in een meubel en geen meubel tussen oog en camera.
 * Is er nergens plek, dan blijft de camera vlak boven het hoofd (altijd binnen minY..maxY): een kleine eerstepersoonsterugval.
 */
export function safeCameraSpot(eye, cam, boxes, { pad = CAM_BOX_PAD, maxY = Infinity, minY = -Infinity } = {}) {
  const [ex, ey, ez] = eye;
  const padded = (boxes || []).map((b) => grow(b, pad));
  const base = Math.atan2(cam[2] - ez, cam[0] - ex);
  const turns = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]; // stappen van 30 graden: 0, +-30, ... 180
  for (const r of SAFE_RADII) {
    for (const lift of SAFE_LIFT) {
      for (const k of turns) {
        const a = base + k * Math.PI / 6;
        const c = [ex + Math.cos(a) * r, Math.max(minY, Math.min(maxY, ey + lift)), ez + Math.sin(a) * r];
        if (camFree(eye, c, padded)) return c;
      }
    }
  }
  return [ex, Math.max(minY, Math.min(maxY, ey + 0.5)), ez]; // vlak boven het oog: de kleine eerstepersoonsterugval
}

/** De camera uit de meubels van een binnenruimte (world.camInterior): de eigen guard van de ruimte (de flat rekent in zijn gedraaide assen), anders de dozen. */
export function guardInterior(ci, eye, cam) {
  return ci.guard ? ci.guard(eye, cam) : clearCamera(eye, cam, ci.boxes, { maxY: ci.maxY, minY: ci.minY });
}

/** De tussenwanden van een indeling (`walls` met u0, u1, v0, v1, h) als camerakist (#1556): in de gang en de kamers van een verdieping. */
export function wallBoxes(walls, toWorld, ground = 0) {
  return (walls || []).map((r) => {
    const pts = [toWorld(r.u0, r.v0), toWorld(r.u1, r.v0), toWorld(r.u0, r.v1), toWorld(r.u1, r.v1)];
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0: ground, y1: ground + (r.h || 2.4) };
  });
}

/** De dozen van de meubels van een indeling (`items` met u, v, w, d, h, y0, solid), in wereldassen: toWorld(u, v) -> [x, z]. */
export function furnitureBoxes(items, rectOfItem, toWorld, ground = 0, lift = 0) {
  const out = [];
  for (const it of items || []) {
    if (!it || !it.solid) continue;
    const r = rectOfItem(it);
    const pts = [toWorld(r.u0, r.v0), toWorld(r.u1, r.v0), toWorld(r.u0, r.v1), toWorld(r.u1, r.v1)];
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const y0 = ground + lift + (it.y0 || 0);
    out.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0, y1: y0 + (it.h || 1) });
  }
  return out;
}
