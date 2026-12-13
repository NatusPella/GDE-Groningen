// Eén houder per camerastand (P28, robuustheidsaudit B3): wie world.cameraOverride zet, noemt zich (bron) en laat alleen los wat hij zelf
// zette. Zo haalt de ene minigame niet de camera van de andere weg, en zegt safety.js (hangendeCamera) wie hem ophoudt. Puur.
// Een stand is geldig als hij eindig is (NaN of Infinity geeft een leeg beeld): camPoseOk is de eindtoets van scene3d.js applyCameraOverride.
const eindig = (v) => v === undefined || (typeof v === 'number' && Number.isFinite(v));
const puntOk = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && eindig(p.z);

export function camPoseOk(o) {
  return !!o && puntOk(o.position) && puntOk(o.lookAt) && (o.fov === undefined || (Number.isFinite(o.fov) && o.fov > 5 && o.fov < 150));
}

// Zet de stand voor `bron`. Een ongeldige stand wordt niet gezet (de vorige blijft) en geeft false terug.
export function claimCamera(w, bron, pose) {
  if (!w || !camPoseOk(pose)) return false;
  w.cameraOverride = { ...pose, bron };
  return true;
}

// Laat los als `bron` de houder is (of er geen houder genoemd is: oude aanroepers zonder bron). Geeft terug of er iets losging.
export function releaseCamera(w, bron) {
  const o = w && w.cameraOverride;
  if (!o) return false;
  if (o.bron && bron && o.bron !== bron) return false;
  w.cameraOverride = null;
  return true;
}

export const cameraHouder = (w) => (w && w.cameraOverride && w.cameraOverride.bron) || null;
