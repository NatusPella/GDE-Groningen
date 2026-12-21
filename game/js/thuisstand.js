// De thuisstand van de speler (#1372): welk thuis het is (flat, hoeve of museum) en of de speler het zelf vastpinde.
// Houdt de stand van homebase.js vast voor home.js (huidigThuis) en de save (veld thuisstand); thuiskeuze.js doet de keuze zelf (puur).
// Een save zonder veld, of een vreemd veld, leest als de flat in Paddepoel: bestaand bezit en bestaande saves veranderen niet.
// Samen spelen: per speler en lokaal (#429); een medespeler ziet je thuis niet als jouw bed of opslag, en geen thuis geeft geld, voortgang of hostrecht.
import { readHomeState, activeHome, homeOf, DEFAULT_HOME } from './homebase.js';
import { syncThuisKeuze, kiesThuis, laatVerhaalKiezen } from './thuiskeuze.js';
import { growthSnapNow } from './homegrowthlive.js';

let stand = readHomeState(null);

// Het thuis van nu (altijd een bestaand thuis; zonder pin of bij een vervallen pin de flat).
export function huidigThuisNu() {
  const h = activeHome(stand, null);
  return h || homeOf(DEFAULT_HOME);
}

// De save: alleen de pin en wat vrij is. Een niet-gepinde stand levert null (de flat is de standaard), zodat een gewone save niet groeit.
export function getThuisstandSave() {
  return stand.pinned && stand.active !== DEFAULT_HOME ? { v: stand.v, active: stand.active, unlocked: stand.unlocked.slice(0, 8), pinned: true } : null;
}

// Laden: eerst het register gelijkzetten (readHomeState kent alleen thuizen die erin staan), dan de stand lezen.
export function loadThuisstandSave(raw, snap = undefined) {
  try { syncThuisKeuze(snap === undefined ? growthSnapNow() : snap); } catch (e) { console.warn('thuiskeuze: verhaalbron ontbreekt, alleen de flat', e); }
  stand = readHomeState(raw);
}

// De speler kiest een thuis ('paddepoel', de hoeve of het museum) of laat het verhaal weer kiezen (null). Geeft { ok, reden? }.
export function kiesThuisNu(id, snap = undefined) {
  const s = snap === undefined ? growthSnapNow() : snap;
  if (id === null) { stand = laatVerhaalKiezen(stand); return { ok: true }; }
  const r = kiesThuis(stand, s, id);
  stand = r.state;
  return r.ok ? { ok: true } : { ok: false, reden: r.reden };
}

export function resetThuisstand() { stand = readHomeState(null); }
