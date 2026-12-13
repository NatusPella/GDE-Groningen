// Het slotje wijst de weg (golf5-h3-racen): "Alleen bij een grote garage" noemt voortaan de dichtstbijzijnde garage van niveau 3 en
// hoe ver die is, en zet er (op een klik op het slotje) een waypoint op. Puur: de lijst met garages en de plek van de speler komen binnen.
// Samen spelen: lokaal; elke speler zoekt vanaf zijn eigen plek en zet zijn eigen waypoint.
import { garageLevel, MAX_LEVEL } from './tuningoffer.js';

// De lijst met garages komt van garages.js (dat de werkplaats importeert; andersom zou een kring geven): het meldt zijn lijst hier aan.
let bron = () => [];
export function zetGaragesBron(fn) { bron = typeof fn === 'function' ? fn : () => []; }
export const alleGarages = () => { try { return bron() || []; } catch (e) { return []; } };

// De dichtstbijzijnde garage van het hoogste niveau (een pomp haalt dat nooit). { site, afstand } of null.
export function dichtstbijGroteGarage(sites, x, y, niveauVan = garageLevel) {
  if (!Array.isArray(sites) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  let best = null;
  for (const s of sites) {
    if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.y) || s.kind === 'pomp' || niveauVan(s) < MAX_LEVEL) continue;
    const afstand = Math.hypot(s.x - x, s.y - y);
    if (!best || afstand < best.afstand) best = { site: s, afstand };
  }
  return best;
}

// 450 m, 2,3 km, 12 km
export function afstandTekst(m) {
  const d = Math.max(0, Number(m) || 0);
  if (d < 1000) return `${Math.max(10, Math.round(d / 10) * 10)} m`;
  const km = d / 1000;
  return `${km < 10 ? String(Math.round(km * 10) / 10).replace('.', ',') : Math.round(km)} km`;
}

// Is dit het slot van "een grote garage" (en niet een ander slot)?
export const isGroteGarageSlot = (reden) => typeof reden === 'string' && /grote garage/i.test(reden);

// De regel onder het slot. Zonder gevonden garage blijft de oude tekst staan.
export function groteGarageRegel(reden, hit) {
  if (!hit || !hit.site) return reden;
  const naam = hit.site.name || 'een grote garage';
  return `${reden}: ${naam}, ${afstandTekst(hit.afstand)} van hier. Klik nog eens op het slotje voor de route.`;
}
