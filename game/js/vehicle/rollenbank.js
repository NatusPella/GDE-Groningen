// De rollenbank van Henk (golf5-h3-racen): drie gemeten cijfers uit de echte afstelling van de speler, zonder testbaan:
// 0-100 km/u, topsnelheid en de remweg van 100 km/u naar stilstand. Rekent met dezelfde playerTune als de rijfysica
// (vehicle/tuning.js) en dezelfde optrekformule als Vehicle.applyControls (droog wegdek, geen versnellingsbak); dus een onderdeel dat
// het rijden verandert, verandert ook zijn cijfers. Puur: geen DOM, geen wereld.
import { playerTune } from './tuning.js';
import { tuningEffects } from '../tuningplan.js';

const KMH100 = 100 / 3.6; // m/s
const STAP = 0.01;        // s: integratiestap
const MAX_T = 60;         // s: wie er na een minuut nog niet is, haalt de 100 niet
const r1 = (x) => Math.round(x * 10) / 10;

// Dezelfde vorm als de optrekregel in vehicle.js: personenauto's trekken gelijk door de versnellingen en lopen pas bij de topsnelheid
// leeg (wortel, ondergrens 0,2); de rest loopt lineair af met zijn eigen ondergrens.
function optrekFactor(v, headroom) {
  const auto = !v.isBike && !v.isScooter && !v.isBoat && !v.isBus;
  const floor = auto ? 0.2 : v.isBus ? 0.12 : 0.3;
  return floor + (1 - floor) * (auto ? Math.sqrt(headroom) : headroom);
}

// v = een voertuig (of iets met model en tuning). Geeft { top (km/u), t0100 (s of null), remweg (m), remVan (km/u) }.
export function rollenbank(v) {
  const t = playerTune(v);
  const top = Number.isFinite(t.top) && t.top > 0 ? t.top : 0;
  const accel = Number.isFinite(t.accel) && t.accel > 0 ? t.accel : 0;
  const brake = Number.isFinite(t.brake) && t.brake > 0 ? t.brake : 0;
  let t0100 = null;
  if (top >= KMH100 && accel > 0) {
    let s = 0, tijd = 0;
    while (tijd < MAX_T) {
      s += accel * optrekFactor(v, Math.max(0, Math.min(1, 1 - s / top))) * STAP;
      tijd += STAP;
      if (s >= KMH100) { t0100 = r1(tijd); break; }
    }
  }
  const vRem = Math.min(KMH100, top);
  return { top: Math.round(top * 3.6), t0100, remweg: brake > 0 ? Math.round((vRem * vRem) / (2 * brake)) : null, remVan: Math.round(vRem * 3.6) };
}

// De cijfers van een voertuig met een bepaalde set onderdelen (de huidige stand of het concept in de werkplaats).
export function rollenbankMet(v, parts) {
  const p = Object.create(v);
  p.tuning = tuningEffects(parts || {});
  return rollenbank(p);
}

// Voor en na naast elkaar, als rijen voor het paneel. beter: 1 = na is beter, -1 = slechter, 0 = gelijk of niet te vergelijken.
export function rollenbankRijen(voor, na) {
  const rij = (label, a, b, eenheid, kleinerBeter, tekst = (x) => String(x)) => {
    const ok = a != null && b != null;
    const verschil = ok ? (kleinerBeter ? a - b : b - a) : 0;
    return { label, voor: a == null ? '-' : tekst(a), na: b == null ? '-' : tekst(b), eenheid, beter: verschil > 0 ? 1 : verschil < 0 ? -1 : 0 };
  };
  return [
    rij('0-100', voor.t0100, na.t0100, 's', true, (x) => x.toFixed(1).replace('.', ',')),
    rij('Topsnelheid', voor.top, na.top, 'km/u', false),
    rij('Remweg', voor.remweg, na.remweg, 'm', true),
  ];
}
