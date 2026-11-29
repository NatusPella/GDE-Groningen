// De shots c2-raam ("door het zolderraam": de man in het blauwe colbert plakt VERKOCHT op de kiosk) en c2-kom (Tessa's telefoon trilt) van de
// openingsfilm: de regie als zuivere functies zonder Three.js, zodat een test de camera, het kader en het licht kan nameten (29-11).
// Wereldcoördinaten zoals in intromontage.js: x, y over de grond, z omhoog. hf loopt langs de straat, hn staat dwars erop, naar de huizen van het zolderraam.

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (u) => u * u * (3 - 2 * u);

export const RAAM_FOV = 34;
export const RAAM_CAM_HEIGHT = 7; // m boven de straat: de hoogte van het zolderraam
export const RAAM_EYE_OFFSET = 6.6; // m uit het midden van de straat naar de huizen toe: boven de weg, nooit boven een gebouw (scene3d.js guardCinematicCamera tilt een camera boven een pand over het dak)
export const KIOSK_HATCH = 1.3; // m van het midden van de kiosk tot de luikkant
export const RAAM_SWAY = 0.8; // m langs de straat in het hele shot (de dolly; de raamrand beweegt mee met de camera)
export const RAAM_FRAME_DIST = 0.9; // m voor de camera (het cameravlak staat op 0,5 m: nooit dichterbij)
// het kader van het beeld: de zwarte balken van de film laten 78 % van de hoogte over
export const LETTERBOX_VISIBLE = 0.78;

// De plek van de kiosk, de man en de camera. `o` = het midden van de kiosk, `gz` = de grondhoogte daar.
export function raamLayout({ attic, hf, hn, o, gz }) {
  // de man staat naast de kiosk, op armlengte van de stikker, en kijkt ernaar: het bordje en de stikker blijven vrij
  // de kiosk staat met zijn luik naar de straat (storyprops.js kiosk: het luik zit op de +x-kant; de scène draait +x naar hn); de stikker zit op het luik
  const sticker = { x: o.x + hn.x * (KIOSK_HATCH + 0.03), y: o.y + hn.y * (KIOSK_HATCH + 0.03), z: gz + 1.12 };
  const man = { x: o.x + hn.x * 1.75 - hf.x * 1.2, y: o.y + hn.y * 1.75 - hf.y * 1.2 };
  man.a = Math.atan2(sticker.y - man.y, sticker.x - man.x); // van achteren gezien: hij kijkt naar de kiosk
  const look = { x: o.x + hn.x * 1.3 - hf.x * 0.5, y: o.y + hn.y * 1.3 - hf.y * 0.5, z: gz + 1.3 };
  const camAt = (u) => {
    const k = smooth(Math.min(1, Math.max(0, u)));
    const s = lerp(-RAAM_SWAY / 2, RAAM_SWAY / 2, k);
    return {
      position: { x: attic.x + hf.x * s, y: attic.y + hf.y * s, z: gz + RAAM_CAM_HEIGHT },
      lookAt: { x: look.x + hf.x * s * 0.2, y: look.y + hf.y * s * 0.2, z: look.z },
      fov: RAAM_FOV,
    };
  };
  // de raamrand zit aan de camera vast: hij zit RAAM_FRAME_DIST recht voor de lens (een wereldvaste rand schuift bij elke camerabeweging uit beeld)
  const frame = frameAt(camAt(0.5));
  return { sticker, man, look, camAt, frame, kiosk: { x: o.x, y: o.y, z: gz }, ground: gz };
}

// De plek van de raamrand voor een camerapositie: RAAM_FRAME_DIST recht voor de lens; eye = de camera zelf.
export function frameAt(cam, dist = RAAM_FRAME_DIST) {
  const dx = cam.lookAt.x - cam.position.x, dy = cam.lookAt.y - cam.position.y, dz = cam.lookAt.z - cam.position.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { x: cam.position.x + (dx / len) * dist, y: cam.position.y + (dy / len) * dist, z: cam.position.z + (dz / len) * dist, eye: cam.position };
}

// Een punt (x, y, z) in het beeld: { x, y } in -1..1 (y omhoog) of null als het achter de camera ligt. aspect = breedte / hoogte van het beeld.
export function project(cam, p, aspect = 16 / 9) {
  const f = { x: cam.lookAt.x - cam.position.x, y: cam.lookAt.y - cam.position.y, z: cam.lookAt.z - cam.position.z };
  const fl = Math.hypot(f.x, f.y, f.z);
  f.x /= fl; f.y /= fl; f.z /= fl;
  // rechts = f x omhoog, omhoog = rechts x f
  let r = { x: f.y, y: -f.x, z: 0 };
  const rl = Math.hypot(r.x, r.y) || 1;
  r = { x: r.x / rl, y: r.y / rl, z: 0 };
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const d = { x: p.x - cam.position.x, y: p.y - cam.position.y, z: p.z - cam.position.z };
  const depth = d.x * f.x + d.y * f.y + d.z * f.z;
  if (depth <= 0.5) return null;
  const th = Math.tan((cam.fov * Math.PI) / 360);
  const X = (d.x * r.x + d.y * r.y + d.z * r.z) / (depth * th * aspect);
  const Y = (d.x * u.x + d.y * u.y + d.z * u.z) / (depth * th);
  return { x: X, y: Y, depth };
}

// Zit het punt in het zichtbare deel (tussen de balken) met een rand van `margin` (0..1 van de halve maat)?
export function inFrame(cam, p, { aspect = 16 / 9, margin = 0.08, letterbox = LETTERBOX_VISIBLE } = {}) {
  const q = project(cam, p, aspect);
  return !!q && Math.abs(q.x) <= 1 - margin && Math.abs(q.y) <= letterbox * (1 - margin);
}

// De opening van de raamrand voor een camera: een rand rond het zichtbare kader, op afstand `dist`. Maten in m.
export function frameOpening(fov, dist = RAAM_FRAME_DIST, aspect = 16 / 9) {
  const th = Math.tan((fov * Math.PI) / 360) * dist;
  return { halfW: th * aspect * 0.95, halfH: th * LETTERBOX_VISIBLE * 0.92, visW: th * aspect, visH: th * LETTERBOX_VISIBLE };
}

// Het ochtendlicht van het shot: de opening heeft de dageraadstemming, maar de gevel tegenover het raam ligt in de schaduw van de zon. Een
// invulling uit de hemel houdt de ramen en het metselwerk leesbaar (voorheen zwarte ruiten en een zwarte lucht). `L` is het licht van scene3d.
export const MORNING_FILL = { hemiI: 1.9, sunI: 1.0, floor: 0.9 };
export function morningMood(base) {
  return (L) => {
    base(L);
    L.hemiI = Math.max(L.hemiI * MORNING_FILL.hemiI, MORNING_FILL.floor);
    L.sat = Math.max(L.sat || 0, 0.98);
  };
}

// --- c2-kom: Tessa's telefoon trilt -------------------------------------------------------------------------------------------------------
// Plattegrondcoördinaten van de keuken (u, v, h). De camera staat aan Tammo's kant van de tafel, boven de tafel, en kijkt over de tafel naar de
// telefoon en Tessa (het raam achter haar): beide in beeld, geen camera in de tafel of in een hoofd.
export const KOM_WIDE = { pos: { u: 0.9, v: -1.25, h: 1.5 }, look: { u: -0.55, v: -0.2, h: 1.08 }, fov: 34 };
// Als Tessa "Kom. Werk." zegt: haar hoofd (de camera volgt het) vanaf dezelfde kant, wat dichterbij.
export const KOM_SPEAK = { pos: { u: 0.95, v: -1.15, h: 1.5 }, fov: 34, headLift: -0.08 };
