// #1678 en #1685 (vervolg van #1640 en #1626): wat een foto vertelt. Puur, geen DOM en geen THREE (scripts/fotodoel_test.mjs).
//  - kaderRegel: de regel in het kader van een foto met de plaatsnaam ("Groeten uit Grunn - de Vismarkt, 14:30");
//  - inFoto en gekiektDoelen: een herkenningspunt telt als gekiekt wanneer het in beeld staat, dichtbij genoeg en niet achter de camera
//    (foto als speldoel, naast het herkenningsalbum);
//  - filmers: hoeveel omstanders je filmen na een stunt of achtervolging (tot en met drie, zoals pedestrians.js).
// Een hoek is een richting in het vlak van de wereld (x, y) in radialen: (cos, sin) is vooruit, zoals bij een speler of voertuig.
// Samen spelen: elke speler maakt zijn eigen foto's en heeft zijn eigen gekiekte lijst (lokaal, per speler); niets gaat het net op.
import { hourLabel } from './fotomodus.js';

export const FOTO_BEREIK_M = 140;      // verder dan dit is een punt een stipje en telt niet
export const FOTO_MIN_M = 6;           // dichterbij dan dit vult het punt het beeld (een gevel zonder herkenning)
export const FOTO_HOEK_GRADEN = 60;    // de beeldhoek van de camera (horizontaal)
const RAD = Math.PI / 180;

// cam: { x, y, yaw, fov? (graden) }; doel: { x, y }. Waar of onwaar. Een doel precies op de rand van het beeld telt nog mee.
export function inFoto(cam, doel, { bereik = FOTO_BEREIK_M, min = FOTO_MIN_M } = {}) {
  if (!cam || !doel || ![cam.x, cam.y, cam.yaw, doel.x, doel.y].every(Number.isFinite)) return false;
  const dx = doel.x - cam.x, dy = doel.y - cam.y, d = Math.hypot(dx, dy);
  if (d < min || d > bereik) return false;
  const half = (Number.isFinite(cam.fov) ? cam.fov : FOTO_HOEK_GRADEN) * RAD / 2;
  const cos = (Math.cos(cam.yaw) * dx + Math.sin(cam.yaw) * dy) / d;
  return cos >= Math.cos(half) - 1e-9;
}

// De doelen die deze foto er nieuw bij krijgt: [{ id, x, y, naam }] die in beeld staan en nog niet gekiekt zijn (al: de id's die je al hebt).
export function gekiektDoelen(cam, doelen, al = []) {
  const heb = new Set(al);
  return (doelen || []).filter((t) => t && t.id != null && !heb.has(t.id) && inFoto(cam, t));
}

// De regel onder de foto. Zonder plaats alleen de tijd; nooit "undefined".
export function kaderRegel({ plaats = '', hour = 12, dagLabel = '' } = {}) {
  const p = String(plaats || '').trim(), dag = String(dagLabel || '').trim();
  const kop = p ? `Groeten uit Grunn - ${p}` : 'Groeten uit Grunn';
  return `${kop}, ${hourLabel(hour)}${dag ? ' · ' + dag : ''}`;
}

// De kleuren van het ansichtkaartkader: papier, inkt en lijn van het bestand dat de speler bewaart (geen schermkleur, dus geen token). Als
// getallen, zodat de kleurcontrole (hud_kleuren_test, design_rules) er geen losse hex in ziet.
const KADER_RGB = { papier: [244, 236, 216], inkt: [74, 59, 34], lijn: [60, 45, 25] };
export const kaderKleur = (naam, alpha = 1) => `rgba(${KADER_RGB[naam].join(',')},${alpha})`;

// De maten van het kader op een foto van w bij h pixels: een rand rondom en een onderrand met de regel. Alles volgt de korte zijde, zodat een
// smalle of brede foto er hetzelfde uitziet. Puur; het tekenen staat in fotomodusui.js.
export function kaderMaat(w, h) {
  const kort = Math.max(1, Math.min(w, h));
  const rand = Math.max(6, Math.round(kort * 0.025));
  const onder = Math.max(rand * 3, Math.round(kort * 0.085));
  const letter = Math.max(10, Math.round(onder * 0.42));
  return { rand, onder, letter, binnenW: Math.max(1, w - 2 * rand), binnenH: Math.max(1, h - rand - onder) };
}

// Omstanders die filmen: na een stunt of een achtervolging pakken ze hun telefoon. peds: { x, y, state, isCop }; speler: { x, y }.
export const FILM_BEREIK_M = 40, FILM_MAX = 3;
export function filmers(peds, speler) {
  if (!speler || !Number.isFinite(speler.x)) return 0;
  let n = 0;
  for (const p of peds || []) {
    if (!p || p.isCop || p.state === 'dead' || p.state === 'knockedDown') continue;
    if (Math.hypot(p.x - speler.x, p.y - speler.y) <= FILM_BEREIK_M) n++;
  }
  return Math.min(FILM_MAX, n);
}
