// Verkeer waar het hoort (G44, #1499, besluit eigenaar 11-12): druk op de ring en de uitvalswegen, in de binnenstad vooral fietsers,
// 's nachts rustig. Puur en node-veilig (scripts/trafficrhythm_test.mjs); vehicle.js kiest er de spawnweg mee, main.js het doelaantal.
//
// Twee regels:
// 1. Waar een auto verschijnt: een weg weegt naar zijn soort (een hoofdweg vier keer een gewone straat) en zijn lengte binnen het
//    zoekgebied (een lange ringweg trekt meer dan een kort steegje). Tot nu toe was elk wegstuk even zwaar: een stratengrid van korte
//    straatjes kreeg net zoveel auto's als de ring. In de binnenstad wegen gewone straten de helft.
// 2. Hoeveel: het uur (simlagen.js tijdFactor: spits, avond, nacht) en de binnenstad (minder auto's, meer fietsers). Het doel komt
//    NOOIT boven het oude doel (factor hooguit 1): drukte is herverdeeld, niet bijgemaakt. Lage fps schaalt alles verder terug
//    (simload.js scaledTarget, cpuLevel van gfxprofile.js); dat blijft de aanroeper doen.
//
// Samen spelen: het verkeer is van de wereld van wie het spel opende; een gast ziet het via de snapshot.
import { tijdFactor, streekVanProfiel, autoStreekFactor } from './simlagen.js';
import { perfOff } from './devflags.js'; // ?perfoff=levendig: het oude verkeer (uniform, het volle doel), voor de A/B-meting
import { drukteAan, autoFactor, fietsFactor, voetFactor, segmentVan } from './drukte.js'; // echte drukte (?perfoff=drukte: het oude uurverloop)

export const ROAD_CLASS_WEIGHT = { major: 4, normal: 1.6, minor: 0.6, service: 0.25 };
const CENTRE_STREET_WEIGHT = 0.5;   // een gewone straat in de binnenstad: de helft (de ring rond het centrum houdt zijn gewicht)
export const CENTRE_CAR_FACTOR = 0.6;      // minder auto's in de binnenstad
export const CENTRE_BIKE_EXTRA = 14;       // en meer fietsers (was 8)
export const NIGHT_BIKE_FLOOR = 0.35;      // 's nachts fietst er altijd nog wat (de kroeg uit, naar huis)
const LEN_MIN = 10, LEN_MAX = 400;

// De lengte van een weg (m), één keer uitgerekend en op de weg bewaard.
export function roadLength(r) {
  if (r && Number.isFinite(r._len)) return r._len;
  let L = 0;
  const p = r && r.pts;
  if (Array.isArray(p)) for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  if (r && typeof r === 'object' && Object.isExtensible(r)) r._len = L; // een bevroren weg: niet bewaren
  return L;
}

// De echte drukte-index van een bekende weg (de A7, de ring, een telpunt van de gemeente): een drukke weg trekt meer auto's, een rustige minder
// (0,6 tot 1,2 maal het gewicht van zijn soort; een onbekende weg blijft 1). Zonder profielen of met ?perfoff=drukte: 1.
export function roadDrukteIndex(r) {
  if (!r || !r.name || !drukteAan()) return 1;
  const s = segmentVan(r);
  return Number.isFinite(s.index) ? 0.6 + 0.6 * s.index : 1;
}

// Het gewicht van een weg als spawnplek voor een auto.
export function roadSpawnWeight(r, inCentre = false) {
  if (perfOff('levendig')) return 1;
  const w = (ROAD_CLASS_WEIGHT[r && r.cat] ?? 1) * roadDrukteIndex(r);
  const len = Math.max(LEN_MIN, Math.min(LEN_MAX, roadLength(r)));
  return w * len * (inCentre && r.cat !== 'major' ? CENTRE_STREET_WEIGHT : 1);
}

// Een gewogen keuze: roll 0..1 -> een index. weights mag een getypte array zijn; total is de som (of wordt uitgerekend).
export function pickWeighted(weights, roll, total) {
  const n = weights.length;
  if (!n) return -1;
  let sum = total;
  if (!(sum > 0)) { sum = 0; for (let i = 0; i < n; i++) sum += weights[i]; }
  if (!(sum > 0)) return Math.min(n - 1, Math.floor((Number(roll) || 0) * n));
  let t = Math.max(0, Math.min(0.999999, Number(roll) || 0)) * sum;
  for (let i = 0; i < n; i++) { t -= weights[i]; if (t < 0) return i; }
  return n - 1;
}

// De factor op het oude autodoel: het uur van de streek, nooit boven 1, minder in de binnenstad en (G46) in een dorp of op het platteland
// de dichtheid van simlagen.js. streek: die van de plek (streekat.js), anders die van het wijkprofiel.
export function carTargetFactor(hour, profileKey, wet = 0, inCentre = false, streek = null, echt = null) {
  if (perfOff('levendig')) return 1;
  const s = streek || streekVanProfiel(profileKey);
  // echte drukte (drukte.js): het uurverloop van de telgegevens per weekdag; echt = { weekdag, vakantie }, nooit boven 1
  const echtF = echt && drukteAan() ? autoFactor(hour, echt.weekdag, { klasse: s === 'dorp' || s === 'platteland' ? 'dorp' : s === 'centrum' ? 'ring' : 'straat', vakantie: !!echt.vakantie }) : null;
  const f = echtF !== null ? Math.min(1, echtF * (1 - 0.15 * Math.max(0, Math.min(1, wet || 0)))) : Math.min(1, tijdFactor('auto', hour, s, wet) / 1.3 * 1.15);
  return Math.max(0.15, f) * (inCentre ? CENTRE_CAR_FACTOR : 1) * autoStreekFactor(s);
}
// En op de fietsers: het uur, met een bodem voor de nacht.
export function bikeTargetFactor(hour, profileKey, wet = 0, echt = null) {
  if (perfOff('levendig')) return 1;
  if (echt && drukteAan()) { const e = fietsFactor(hour, echt.weekdag, { vakantie: !!echt.vakantie }); if (e !== null) return Math.max(NIGHT_BIKE_FLOOR, Math.min(1, e * (1 - 0.15 * Math.max(0, Math.min(1, wet || 0))))); }
  return Math.max(NIGHT_BIKE_FLOOR, Math.min(1, tijdFactor('auto', hour, streekVanProfiel(profileKey), wet) / 1.3 * 1.15));
}

// En op de voetgangers (streetpopulation.js maintainPedestrians): 1 zonder echte drukte, anders het verloop van drukte.js (nooit boven 1).
export function pedTargetFactor(hour, wet = 0, echt = null) {
  if (perfOff('levendig') || !echt || !drukteAan()) return 1;
  const v = voetFactor(hour, echt.weekdag, { vakantie: !!echt.vakantie });
  return v === null ? 1 : Math.min(1, v * (1 - 0.3 * Math.max(0, Math.min(1, wet || 0))));
}
