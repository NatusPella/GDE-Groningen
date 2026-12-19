// Een aanhanger achter een trekker of quad in de vrije wereld (#1628, B15): de minimale, veilige invulling. Pure regels zonder THREE of DOM (scripts/aanhangerkoppel_test.mjs);
// de kinematica is die van de pinautomaat-aanhanger (towkinematics.js: een as die het koppelpunt langs de lijn volgt, met een grens aan de vouwhoek).
//  - wie: alleen een trekker of een quad buiten het boerenwerk (een boerderijtrekker heeft zijn eigen werktuigsysteem met X, boerderijwereld.js);
//  - koppelen en ontkoppelen met X, stilstaand (zoals het werktuig loskoppelen), dus geen tweede toetsenbord; zonder aanhanger koppelt X er een, met aanhanger haalt X hem eraf;
//  - gevolgen, klein en veilig: een aanhanger houdt het voertuig onder TOP_FACTOR van zijn topsnelheid (een zware kar), de aanhanger remt mee (geen eigen botsing, geen eigen schade),
//    en achteruit rijden met een gevouwen aanhanger geeft een tip in plaats van een straf (VOUW_TIP). Bij een te grote vouwhoek begrenst de kinematica de hoek (geen dubbelvouwen).
// De aanhanger is een kale platte kar zonder botsvorm (hij hindert verkeer en ruimte niet, zoals de pinautomaat-aanhanger) en gaat niet mee in de opslag: stap je uit en loop je ver weg, dan staat hij op de plek waar het voertuig staat.
// Samen spelen: de aanhanger is een lokaal beeld van het voertuig dat jij zelf bestuurt (per speler); een gast ziet hem nog niet (open: de snapshot), niemand krijgt er iets voor.
import { startTow, stepTow } from './towkinematics.js';

export const KOPPEL_STIL = 0.6;        // m/s: zo stil sta je om te koppelen
export const TOP_FACTOR = 0.82;        // met aanhanger hoogstens dit deel van de topsnelheid
export const VOUW_TIP = 0.9;           // rad: zo gevouwen en achteruit geeft een tip
export const TIP_PAUZE_S = 8;
const MODELLEN = new Set(['tractor', 'quad']);

export const kanAanhanger = (v) => !!v && !!v.model && MODELLEN.has(v.model.name) && !v.wrecked && v.farm == null;

// X op een trekker of quad. Geeft { ok, msg } en zet of haalt v.aanhanger.
export function wisselAanhanger(v) {
  if (!kanAanhanger(v)) return { ok: false, msg: '' };
  if (Math.abs(v.speed || 0) > KOPPEL_STIL) return { ok: false, msg: v.aanhanger ? 'Sta stil om de aanhanger los te koppelen.' : 'Sta stil om een aanhanger te koppelen.' };
  if (v.aanhanger) { v.aanhanger = null; return { ok: true, msg: 'Aanhanger losgekoppeld.', los: true }; }
  v.aanhanger = { ...startTow(v), tipT: 0 };
  return { ok: true, msg: 'Aanhanger gekoppeld. Rustig rijden, achteruit sturen is lastig.', los: false };
}

// Elk beeld voor een voertuig met aanhanger: de as volgt, de topsnelheid zakt, en eventueel een tip. Geeft { vouw, tip } (tip: tekst of null).
export function stapAanhanger(v, dt) {
  const a = v && v.aanhanger;
  if (!a) return null;
  if (!kanAanhanger(v)) { v.aanhanger = null; return null; }
  stepTow(a, v);
  const max = v.model && Number.isFinite(v.model.maxSpeed) ? v.model.maxSpeed * TOP_FACTOR : null;
  if (max != null && Math.abs(v.speed) > max) v.speed = Math.sign(v.speed) * max;
  const rel = Math.atan2(Math.sin(a.angle - v.angle), Math.cos(a.angle - v.angle));
  a.tipT = Math.max(0, (a.tipT || 0) - (dt || 0));
  let tip = null;
  if (v.speed < -0.5 && Math.abs(rel) > VOUW_TIP && a.tipT <= 0) { a.tipT = TIP_PAUZE_S; tip = 'De aanhanger vouwt weg: een stukje vooruit en stuur tegen.'; }
  return { vouw: rel, tip };
}
