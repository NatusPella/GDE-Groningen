// Echte drukte (docs/ECHTE-DATA-VERKEER.md): het uurverloop van auto's, fietsers en voetgangers uit open telgegevens, per wegklasse en per
// weekdag, en een drukte-index per bekende weg. Puur en node-veilig: geen THREE, geen DOM, geen netwerk; het bestand
// game/data/drukte_profielen.json (gebouwd door scripts/data/drukte_build.mjs) komt als data binnen. Tests: scripts/drukte_test.mjs.
//
// Bronnen (alles tijdens de ontwikkeling opgehaald, nooit door het spel): Rijkswaterstaat INWEVA 2024 (uurverloop per wegvak van de A7, A28 en
// N-wegen, CC0), de telcijfers van de gemeente Groningen (CC-BY 4.0) en de fietstellingen van Utrecht 2016 (CC0, stand-in voor het fietsritme).
//
// Eén pure functie: drukte(segment, uur, weekdag, opties) -> 0..1. 1 is het drukste uur van een gewone werkdag op een segment met de hoogste
// drukte-index van zijn klasse; 's nachts is het bijna 0. De caps van het spel (scaledTarget, de budgetten) blijven leidend: drukte() geeft
// nooit meer dan 1, dus een doel wordt herverdeeld en niet opgehoogd (zie trafficrhythm.js).
//
// Samen spelen: alles is deterministisch uit de spelklok en de speldag (geen netwerkbericht); elke speler leest dezelfde profielen uit
// hetzelfde bestand en rekent met dezelfde klok. Het verkeer zelf blijft van de wereld van wie het spel opende, zoals voorheen.
import { perfOff } from './devflags.js'; // ?perfoff=drukte: het oude uurverloop (simlagen.js tijdFactor), voor de A/B-meting

export const KLASSEN_AUTO = ['snelweg', 'ring', 'regionaal', 'straat', 'dorp'];
export const INDEX_BODEM = 0.4;     // een rustig segment van een klasse krijgt nog 40% van de drukte van een druk segment
export const VOET_VLAK = 0.35;      // voetgangers: geen open uurdata; afgeleid van het fietsritme, voor een derde vlak (een model, geen meting)

// Schoolvakantie: de zomervakantie van regio noord 2026 loopt tot en met zondag 16 augustus (dag 1 tot en met 3 van het spel; dag 1 is vrijdag 14 augustus).
export const VAKANTIE_TOT_DAG = 3;
export const isVakantie = (dag) => Number.isFinite(dag) && dag <= VAKANTIE_TOT_DAG;

// de dagsoort van een weekdag (0 = zondag, zoals calendar.js weekdayOf): werk, za, zo
export const dagtypeVan = (weekdag) => (weekdag === 0 ? 'zo' : weekdag === 6 ? 'za' : 'werk');

export function validProfielen(p) {
  const uren = (a) => Array.isArray(a) && a.length === 24 && a.every(Number.isFinite);
  if (!p || p.v !== 1 || !p.auto || !p.fiets) return false;
  for (const k of ['snelweg', 'ring', 'regionaal', 'straat', 'dorp']) {
    const c = p.auto[k];
    if (!c || !uren(c.werk) || !uren(c.weekend) || !(c.weekendVol > 0)) return false;
  }
  return uren(p.fiets.werk) && uren(p.fiets.za) && uren(p.fiets.zo) && p.fiets.zaVol > 0 && p.fiets.zoVol > 0;
}

// Een uurwaarde uit 24 getallen, lineair tussen de middens van de uren (cyclisch; uur 0..24).
export function uurWaarde(profiel, uur) {
  const h = (((Number(uur) || 0) % 24) + 24) % 24;
  const i = Math.floor(h);
  const f = h - i;
  const a = profiel[(i + 23) % 24], b = profiel[i], c = profiel[(i + 1) % 24];
  return f < 0.5 ? a + (b - a) * (f + 0.5) : b + (c - b) * (f - 0.5);
}
const max = (l) => l.reduce((a, b) => (b > a ? b : a), 0);

// Het profiel van een klasse en dagtype als 24 getallen, geschaald zodat het drukste uur van een gewone werkdag 1 is.
// Gecachet per profielenobject (een WeakMap): de aanroeper betaalt de schaal één keer.
const CACHE = new WeakMap();
export function geschaald(p, klasse, dagtype) {
  let perP = CACHE.get(p);
  if (!perP) { perP = new Map(); CACHE.set(p, perP); }
  const sl = `${klasse}|${dagtype}`;
  let r = perP.get(sl);
  if (r) return r;
  if (klasse === 'fiets' || klasse === 'voet') {
    const f = p.fiets;
    const vol = dagtype === 'za' ? f.zaVol : dagtype === 'zo' ? f.zoVol : 1;
    const peak = max(f.werk);
    r = f[dagtype].map((v) => v * vol / peak);
    // voetgangers: voor twee derde het fietsritme, voor een derde een vlakke dagbasis (naar het dagtype geschaald)
    if (klasse === 'voet') r = r.map((v) => VOET_VLAK * vol + (1 - VOET_VLAK) * v);
  } else {
    const c = p.auto[klasse] || p.auto.straat;
    const peak = max(c.werk);
    r = dagtype === 'werk' ? c.werk.map((v) => v / peak) : c.weekend.map((v) => v * c.weekendVol / peak);
  }
  r = r.map((v) => Math.max(0, v));
  perP.set(sl, r);
  return r;
}

let P = null;
export const setProfielen = (p) => { P = validProfielen(p) ? p : null; return !!P; };
export const getProfielen = () => P;

// De drukte 0..1 op een segment { klasse, index? (0..1, drukte-index binnen de klasse) } op `uur` (0..24) van een dag met `weekdag` (0 = zondag).
// opties: { profielen, vakantie } (vakantie: een schoolvakantiedag; zie isVakantie). Zonder profielen: null (de aanroeper valt terug).
export function drukte(segment, uur, weekdag, { profielen = P, vakantie = false } = {}) {
  if (!profielen || !segment) return null;
  const klasse = segment.klasse || 'straat';
  const dagtype = dagtypeVan(weekdag);
  const basis = uurWaarde(geschaald(profielen, klasse, dagtype), uur);
  const idx = Number.isFinite(segment.index) ? Math.max(0, Math.min(1, segment.index)) : 1;
  let z = 1;
  if (vakantie) z = zomerFactor(profielen, klasse, dagtype);
  const v = basis * (INDEX_BODEM + (1 - INDEX_BODEM) * idx) * z;
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

// De index van juli en augustus ten opzichte van de gewone maanden: fietsers uit de data (Utrecht 2016), auto's volgens de aanname in het bestand.
// Op een zaterdag telt de zaterdagindex, op een zondag 1 (geen data).
export function zomerFactor(p, klasse, dagtype) {
  const z = p.zomer;
  if (!z) return 1;
  if (klasse === 'fiets') return dagtype === 'werk' ? z.fietsWerk : dagtype === 'za' && z.fietsZa ? z.fietsZa : 1;
  if (klasse === 'voet') return dagtype === 'werk' ? Math.min(1, (1 + z.fietsWerk) / 2) : 1;
  return dagtype === 'werk' && z.autoWerk && Number.isFinite(z.autoWerk[klasse]) ? z.autoWerk[klasse] : 1;
}

// --- het segment van een weg --------------------------------------------------------------------------------------------
// Een naam voor het zoeken: zonder hoofdletters, accenten, leestekens en dubbele spaties (dezelfde als in drukte_build.mjs).
export const sleutelNaam = (n) => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const STRATEN = new WeakMap();
const straatIndex = (p) => {
  let m = STRATEN.get(p);
  if (!m) { m = new Map((p.straten || []).map((s) => [s[0], s[3]])); STRATEN.set(p, m); }
  return m;
};
// De gemiddelde index van een hoofdweg (A7, A28, N7 ...) over zijn wegvakken.
const HOOFD = new WeakMap();
const hoofdIndex = (p) => {
  let m = HOOFD.get(p);
  if (!m) {
    const som = new Map();
    for (const [nr, , , , idx] of p.hoofdwegen || []) { const s = som.get(nr) || [0, 0]; s[0] += idx; s[1]++; som.set(nr, s); }
    m = new Map([...som].map(([nr, [s, n]]) => [nr, s / n]));
    HOOFD.set(p, m);
  }
  return m;
};

// Het segment van een weg van de wereld ({ cat, name, ref? }): de klasse en de index. inRing: de weg ligt op of bij de ring van de stad.
export function segmentVan(weg, { profielen = P, inRing = false, inDorp = false } = {}) {
  const cat = weg && weg.cat;
  const naam = weg && (weg.ref || weg.name);
  const nr = /\b([AN]\d{1,3})\b/i.exec(String(naam || ''));
  if (profielen && nr) {
    const k = nr[1].toUpperCase();
    const idx = hoofdIndex(profielen).get(k);
    if (idx !== undefined) return { klasse: k[0] === 'A' ? 'snelweg' : inRing ? 'ring' : 'regionaal', index: idx };
  }
  if (profielen && naam) {
    const idx = straatIndex(profielen).get(sleutelNaam(naam));
    if (idx !== undefined) return { klasse: 'straat', index: idx };
  }
  if (cat === 'major') return { klasse: inRing ? 'ring' : 'regionaal' };
  return { klasse: inDorp ? 'dorp' : 'straat' };
}

// --- de doelfactoren voor het spel ---------------------------------------------------------------------------------------
// Auto's: de factor op het doel (nooit boven 1, met een bodem), volgens de klasse van de omgeving van de speler.
export function autoFactor(uur, weekdag, { klasse = 'straat', vakantie = false, profielen = P, bodem = 0.15 } = {}) {
  const d = drukte({ klasse }, uur, weekdag, { profielen, vakantie });
  return d === null ? null : Math.max(bodem, d);
}
// Fietsers en voetgangers: idem, met hun eigen bodem (er fietst 's nachts altijd nog wat; zie trafficrhythm.js NIGHT_BIKE_FLOOR).
export function fietsFactor(uur, weekdag, { vakantie = false, profielen = P, bodem = 0.35 } = {}) {
  const d = drukte({ klasse: 'fiets' }, uur, weekdag, { profielen, vakantie });
  return d === null ? null : Math.max(bodem, d);
}
export function voetFactor(uur, weekdag, { vakantie = false, profielen = P, bodem = 0.3 } = {}) {
  const d = drukte({ klasse: 'voet' }, uur, weekdag, { profielen, vakantie });
  return d === null ? null : Math.max(bodem, d);
}

// Of de echte drukte aan staat: ?perfoff=drukte zet hem uit (A/B-meting).
export const drukteAan = () => !perfOff('drukte') && P !== null;

// Het bestand laden (eenmalig, zacht): via fetch naast index.html (zoals sportplekken.json). Mislukt het, dan blijft het oude uurverloop.
export async function laadDrukte(fetchFn = globalThis.fetch, basis = (typeof location !== 'undefined' ? location.href : '')) {
  try {
    if (typeof fetchFn !== 'function' || !basis) return false;
    const res = await fetchFn(new URL('data/drukte_profielen.json', basis).href);
    if (!res.ok) return false;
    return setProfielen(await res.json());
  } catch {
    return false;
  }
}
