// De ontspannen vliegmodus, de pure kant (29-11, melding eigenaar: "het vliegtuig is te verwarrend, de besturing is moeilijk"):
// welke moeilijkheidsstand welke vliegmodus geeft, de minimale cockpit (snelheid met een veilige band, hoogte, horizon, gas en
// een regel hint), de landingshulp (richting en glijpad naar de dichtstbijzijnde baan) en de korte uitleg van drie stappen bij
// de eerste vlucht. Zonder THREE of DOM; de natuurkunde zelf staat in arcadeplane.js (ASSIST) en de lijm in planeflight.js.
// Samen spelen: de kist wordt op het toestel van de host gesimuleerd (planeflight.js flyPlane); een gast stuurt zijn toetsen
// (coopgast.js bestuurInvoer) en vliegt dus met dezelfde regels als de host. De uitleg en het paneel zijn lokaal per speler.
// Tests: scripts/planeassist_test.mjs.

import { PLANE } from './arcadeplane.js';
import { startWenk } from './planecontrol.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Ontspannen en Standaard vliegen met hulp (een nieuwe speler begint op Standaard); Uitdagend is Pittig: het gevorderde model.
const FLIGHT_MODES = ['ontspannen', 'pittig'];
export function flightMode(level) {
  return level === 'uitdagend' ? 'pittig' : 'ontspannen';
}
export const hasAssist = (level) => flightMode(level) === 'ontspannen';

// Een eigen vlieginstelling los van de moeilijkheid (golf 4 g4): 'volg' houdt de moeilijkheid aan, 'ontspannen' en 'pittig' zijn een eigen keuze.
// Zo vlieg je Pittig terwijl de rest van het spel op Standaard staat, of andersom. De eerste vijf lessen van de vliegschool (opstijgen tot
// rondje) volgen een uitdrukkelijk gekozen Ontspannen; de rest van de lessen blijft op het gevorderde model afgesteld.
export const FLIGHT_SETTING = ['volg', 'ontspannen', 'pittig'];
export const EERSTE_LESSEN = ['vt-opstijgen', 'vt-recht', 'vt-hoogte', 'vt-bocht', 'vt-rondje'];
export const cleanFlightSetting = (s) => (FLIGHT_SETTING.includes(s) ? s : 'volg');
export function flightModeFor(level, setting = 'volg') {
  return setting === 'ontspannen' || setting === 'pittig' ? setting : flightMode(level);
}
// v: het toestel ({ schoolKist, schoolLes }), level: de moeilijkheid, setting: de vlieginstelling.
export function assistFor(v, level, setting = 'volg') {
  if (!v) return false;
  if (v.schoolKist) return setting === 'ontspannen' && EERSTE_LESSEN.includes(v.schoolLes);
  return flightModeFor(level, setting) === 'ontspannen';
}

// De veilige band van de snelheidsmeter, in km/u: rood onder de overtreksnelheid + 10%, oranje tot de hulp zelf gas bijgeeft,
// groen tot 62 m/s en daarboven weer oranje (te snel voor een rustige bocht).
export function speedBand(spec = PLANE) {
  const k = 3.6;
  return {
    max: Math.round(spec.vmax * k),
    rood: Math.round(spec.stall * 1.1 * k),
    oranje: Math.round(spec.stall * 1.35 * k),
    hoog: Math.round(62 * k),
  };
}
export function speedZone(kmh, band = speedBand()) {
  if (kmh < band.rood) return 'rood';
  if (kmh < band.oranje) return 'oranje';
  if (kmh <= band.hoog) return 'groen';
  return 'oranje';
}

// De dichtstbijzijnde baan bij het toestel: strips met x, y (begin), heading en length (planecontrol.js makeStrip).
export function nearestStrip(p, strips) {
  let best = null, bd = Infinity;
  for (const s of strips || []) {
    if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.length)) continue;
    const c = Math.cos(s.heading || 0), sn = Math.sin(s.heading || 0);
    const d = Math.hypot(s.x + c * s.length / 2 - p.x, s.y + sn * s.length / 2 - p.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

const GUIDE_RANGE = 3000;   // m: verder weg is er geen landingshulp
const FIX = 700;             // m: het nadringspunt ligt zo ver voor de drempel, op de verlengde middenlijn
const GLIDE = 0.075;        // helling van het glijpad (ca. 4 graden)

// De landingshulp: waar de baan ligt (bearing in rad, positief is rechts van de neus), het glijpad en wat de speler nu moet doen.
// Geeft null als er geen baan binnen bereik is of het toestel op de grond staat.
export function landingGuide(p, groundZ, strips, range = GUIDE_RANGE) {
  if (!p || p.onGround || p.crashed) return null;
  const s = nearestStrip(p, strips);
  if (!s) return null;
  // Aan welk eind van de baan landt hij: aan het eind waar hij vandaan komt. dir is de landingsrichting, T de drempel.
  const h0 = s.heading || 0;
  const c0 = Math.cos(h0), s0 = Math.sin(h0);
  const alongP = (p.x - s.x) * c0 + (p.y - s.y) * s0;
  const fwd = alongP < s.length / 2;
  const dir = fwd ? h0 : h0 + Math.PI;
  const c = Math.cos(dir), sn = Math.sin(dir);
  const Tx = fwd ? s.x : s.x + c0 * s.length, Ty = fwd ? s.y : s.y + s0 * s.length;
  const a = (p.x - Tx) * c + (p.y - Ty) * sn, cross = -(p.x - Tx) * sn + (p.y - Ty) * c;
  const aimX = Tx + c * s.length * 0.25, aimY = Ty + sn * s.length * 0.25;   // het aanvliegpunt: kwart baan
  const fixX = Tx - c * FIX, fixY = Ty - sn * FIX;                             // het punt waar de laatste nadering begint
  // op de laatste nadering (rechtuit en dicht bij de middenlijn) vlieg je naar het aanvliegpunt; anders eerst naar het nadringspunt
  const inTrechter = a < s.length * 0.5 && Math.abs(cross) < 60 + Math.max(0, -a) * 0.12 && Math.abs(wrap(p.heading - dir)) < 0.45;
  const naFix = Math.hypot(fixX - p.x, fixY - p.y) < 250;
  const [tx, ty] = inTrechter || naFix ? [aimX, aimY] : [fixX, fixY];
  const dx = tx - p.x, dy = ty - p.y;
  const dist = inTrechter || naFix ? Math.hypot(dx, dy) : Math.hypot(dx, dy) + FIX;   // de afstand tot de baan, via het nadringspunt
  if (dist > range) return null;
  const bearing = wrap(Math.atan2(dy, dx) - p.heading);
  const agl = Math.max(0, p.z - (Number.isFinite(groundZ) ? groundZ : 0));
  const ideal = clamp((inTrechter || naFix ? dist : Math.hypot(dx, dy) + FIX) * GLIDE, 0, 170);
  const dh = agl - ideal;
  // landt hij vanuit de verkeerde kant? de baan heeft geen voorkeur, dus de hulp vliegt gewoon naar het aanvliegpunt
  let hint, level = 'ok';
  if (Math.abs(bearing) > 0.35) { hint = bearing > 0 ? 'De baan ligt rechts: draai met {D}' : 'De baan ligt links: draai met {A}'; level = 'turn'; }
  else if (dist > 1200) { hint = `De baan ligt recht voor je (${Math.round(dist / 10) * 10} m)`; }
  else if (agl <= 25) { hint = 'Gas terug met {S}, neus iets omhoog'; level = 'flare'; }
  else if (dh > 30) { hint = 'Te hoog: neus omlaag met {CTRL}, gas terug'; level = 'high'; }
  else if (dh < -30) { hint = 'Te laag: gas erbij met {W}, neus omhoog'; level = 'low'; }
  else { hint = 'Mooi, zo blijven: gas rustig terug met {S}'; }
  return {
    dist: Math.round(dist), bearing, agl: Math.round(agl), ideal: Math.round(ideal), dh: Math.round(dh), hint, level,
    bar: clamp(bearing / 0.8, -1, 1),         // de richtingsbalk: -1 links, 1 rechts
    glide: clamp(dh / 60, -1, 1),             // het glijpad: positief is te hoog
    on: Math.abs(bearing) <= 0.12,
  };
}

// --- de uitleg van de eerste vlucht: drie stappen, één toets om over te slaan ----------------------------------------------
export const TUTORIAL_SKIP = 'backspace';       // op het pad: D-pad omlaag (controls.js, vliegtuig)
const TUTORIAL_SKIP_TOKEN = 'BACKSPACE';
export const TUTORIAL_ID = 'w-vliegles';          // staat in hintkit.js HINTS: eenmaal klaar, nooit meer
export function makeTutorial() {
  return { step: -1, done: false, skipped: false, turned: 0, last: null, doneT: 0 };
}

const STAP_TEKST = [
  () => 'Stap 1 van 3: gas geven. Houd {W} ingedrukt. Overslaan: {BACKSPACE}',
  (p) => `Stap 2 van 3: optrekken. Trek bij ${Math.ceil(PLANE.liftoff * 3.6)} km/u de neus omhoog met {SPACE}. Overslaan: {BACKSPACE}`,
  () => 'Stap 3 van 3: bochten. Houd {A} of {D} even vast; loslaten = vleugels weer recht. Overslaan: {BACKSPACE}',
];

// Eén beeld van de uitleg. Geeft { text, finished }; tu.done wordt waar na de laatste stap (of bij overslaan), dan is text leeg.
export function stepTutorial(tu, p, dt, { skip = false } = {}) {
  if (tu.done) return { text: '', finished: false };
  if (skip) { tu.done = true; tu.skipped = true; return { text: '', finished: true }; }
  if (!p) return { text: '', finished: false };
  if (tu.step < 0) tu.step = p.onGround ? 0 : 2;   // al in de lucht (bijvoorbeeld in een missie): alleen de bocht
  if (tu.step === 0 && (p.speed * 3.6 >= 30 || !p.onGround)) tu.step = 1;
  if (tu.step === 1 && !p.onGround) { tu.step = 2; tu.last = p.heading; tu.turned = 0; }
  if (tu.step === 2) {
    if (tu.last == null) tu.last = p.heading;
    if (p.onGround) { tu.last = null; }
    else { tu.turned += Math.abs(wrap(p.heading - tu.last)); tu.last = p.heading; }
    if (tu.turned >= 0.6) { tu.step = 3; tu.doneT = 0; }
  }
  if (tu.step === 3) {
    tu.doneT += dt;
    if (tu.doneT > 6) { tu.done = true; return { text: '', finished: true }; }
    return { text: 'Goed zo! Landen: vlieg naar de baan, gas terug met {S}. De hulp doet de rest.', finished: false };
  }
  return { text: STAP_TEKST[tu.step](p), finished: false };
}

// --- de cockpit van de ontspannen modus ----------------------------------------------------------------------------------------
// Alles wat het minimale paneel nodig heeft: snelheid met zone, hoogte, horizon (neuspijl), gas en één regel hint.
// bump: de kist stuitte net terug (stuiter); guide: landingGuide(); uitleg: de tekst van de uitleg of ''.
export function cockpitData(v, { guide = null, uitleg = '', bump = false, wind = null } = {}) {
  const p = v && v.plane;
  if (!p) return null;
  const band = speedBand();
  const speedKmh = Math.round(p.speed * 3.6);
  const agl = Math.max(0, p.z - (v.groundZ ?? 0));
  let hint = '';
  if (p.crashed || v.wrecked) hint = 'Neergestort';
  else if (bump) hint = 'Oeps, stuiteren! Je vliegt weer: zoek de baan om te landen';
  else if (uitleg) hint = uitleg;
  else if (p.onGround) hint = p.speed < 1 ? startWenk(p) : p.speed * 3.6 < Math.ceil(PLANE.liftoff * 3.6) ? startWenk(p) : 'Nu optrekken met {SPACE}';
  else if (speedKmh < band.oranje) hint = 'Wat langzaam: de hulp geeft gas bij, neus iets omlaag';
  else if (guide) hint = guide.hint;
  else if (speedKmh > band.hoog) hint = 'Wat snel: haal het gas iets terug met {S}';
  return {
    speedKmh, zone: p.onGround ? 'groen' : speedZone(speedKmh, band), band,
    altM: Math.round(agl),
    pitch: p.pitch || 0, roll: p.roll || 0,
    throttle: Math.round((p.throttle || 0) * 100),
    onGround: !!p.onGround,
    hint, guide,
    windSpeed: wind ? Math.round(wind.speed * 10) / 10 : 0,
  };
}
