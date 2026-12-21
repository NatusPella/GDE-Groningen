// Incrementele gebouwsync (#1759, #1758): rijdend liep syncBuildingsPass elke frame opnieuw over ~2000 gebouwen (afstand, Set, gevellus,
// een query die een lijst vult), terwijl er niets te bouwen was. Puur: geen three.js, geen DOM, zodat scripts/buildsyncband_test.mjs
// de regel zonder browser keurt.
//
// De regel: een pass die niets meer te bouwen vond (en niets voor te bouwen) bouwt en toont ook de gebouwen in een rand van BAND_M
// BUITEN de tekenafstand. Daarna mag de volgende pass wachten zolang de focus minder dan DRIFT_M is verschoven (en hoogstens
// IDLE_FRAMES frames): elk gebouw dat in die tijd binnen de tekenafstand komt, ligt dan al in de rand en heeft zijn detail-mesh al.
// Er ontstaat dus geen gat (de verre laag verbergt zijn kopie op de exacte straal, het detail staat er al), en wat wegloopt blijft
// hoogstens BAND_M te lang staan. DRIFT_M < BAND_M is de enige voorwaarde (driehoeksongelijkheid).
export const BAND_M = 2;            // zoveel m voorbij de tekenafstand worden gebouwen al gebouwd en getoond
export const DRIFT_M = 1.5;         // zo ver mag de focus sinds de laatste volledige pass zijn, zonder dat die opnieuw loopt
export const IDLE_FRAMES = 12;      // en nooit langer dan zoveel frames wachten (ook bij stilstand: gevels, verborgen gebouwen, kaartwissels)
export const LEGACY_MOVE_M = 0.15;  // zonder rand (?perfoff=bouwband): de oude, strakke drempel

export const bandFor = (on = true) => (on ? BAND_M : 0);
export const driftFor = (band) => (band > 0 ? Math.min(DRIFT_M, band * 0.75) : LEGACY_MOVE_M);

// idle: wat de laatste volledige pass onthield ({ x, y, frame, band, ...tekens }), cur: de huidige stand (zelfde tekens)
// Waar als de pass overgeslagen mag worden. `signs` zijn de sleutels die gelijk moeten blijven (afstanden, aantallen, kaartversie).
export function canSkipPass(idle, cur, signs) {
  if (!idle) return false;
  if (cur.frame - idle.frame >= IDLE_FRAMES) return false;
  if (Math.hypot(cur.x - idle.x, cur.y - idle.y) >= driftFor(idle.band)) return false;
  for (const k of signs) if (idle[k] !== cur[k]) return false;
  return true;
}
