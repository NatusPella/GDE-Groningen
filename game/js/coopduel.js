// Samen spelen (golf2 p22b, #1583, #1585): de duels van Jelle na het verhaal (fierljeppen, de koe van Ome Jan, het skûtsje) doet elke speler
// zelf. Elke client is een eigen proces: de hub (postgame.js) met zijn plekken, zijn Jelle, zijn eigen voertuig met physics en zijn eigen
// medailles en prijzengeld draait dus per speler, ook bij een gast. Wat dit bestand regelt is pure logica (geen three.js, geen DOM):
//   - welke duels een gast zelf speelt en onder welke naam de anderen hem zien (via het bestaande 'bezig'-bericht, coopbezig.js);
//   - de vlag "ik speel lokaal een duel": zolang die staat blijft het lichaam van de gast op zijn eigen scherm (coopclient.js) en gaat zijn
//     invoer niet naar de host (coopnet.js): zijn stuur is voor zijn eigen boot of brommer, niet voor zijn lichaam bij de host;
//   - het bericht 'brug': een brug is van de wereld (de host draait de brugcyclus), dus de gast vraagt hem te openen voor zijn eigen boot.
// Test: scripts/coop/duelgast_test.mjs.

export const DUEL_IDS = ['fierljep', 'koe', 'skutsje'];
export const isDuel = (id) => DUEL_IDS.includes(id);
// De naam in GAST_ACTIVITEITEN, BEZIG_NAAM en het register (coopstatus.js MINIGAME)
export const duelBezigId = (id) => 'pg_' + id;
export const duelVanBezigId = (a) => (typeof a === 'string' && a.startsWith('pg_') && isDuel(a.slice(3)) ? a.slice(3) : null);

// Is de hub open voor deze speler? De duels horen bij het eigen verhaal en spel (zoals de Fjord, #675): wie het slotbeeld zelf zag, of de
// ontwikkelaarsschakelaar. Elke speler beslist dit voor zichzelf; de host heeft hier geen extra recht.
export function hubOpenVoorSpeler({ forced = false, finale = false } = {}) { return !!(forced || finale); }

// ---- de lokale-duelvlag
export const DUEL_HOUD_S = 0.5;
export const duelLokaal = (world) => !!world && Number.isFinite(world.coopLokaalDuel) && world.coopLokaalDuel > (world.time || 0);
// Elk beeld zolang het duel loopt: lichaam lokaal (coopclient.js eigenLichaamLokaal) en invoer naar de host stil (coopnet.js).
export function zetLokaalDuel(world) {
  if (!world) return false;
  const tot = (world.time || 0) + DUEL_HOUD_S;
  world.coopLokaalDuel = tot;
  world.coopLichaamLokaal = tot;
  return true;
}
export function wisLokaalDuel(world) {
  if (!world) return false;
  world.coopLokaalDuel = null;
  world.coopLichaamLokaal = null;
  return true;
}

// ---- een brug laten openen voor een lokale boot (het skûtsje): gast -> host
export const BRUG_REACH_M = 12;   // hoe ver de gevraagde plek van het midden van de brug mag liggen
export const BRUG_MIN_S = 2.5;    // een gast vraagt hoogstens eens per zoveel seconden
const rond = (n) => Math.round(n * 10) / 10;
export const brugVraagEvent = (x, y) => ({ k: 'brug', x: rond(x), y: rond(y) });
export function leesBrugVraag(b) {
  if (!b || b.k !== 'brug' || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return null;
  if (Math.abs(b.x) > 1e6 || Math.abs(b.y) > 1e6) return null;
  return { x: b.x, y: b.y };
}
// De dichtstbijzijnde brug (middelpunt b.x, b.y) binnen `reach` (plus de halve lengte van het dek), of null. Pure: de aanroeper geeft de lijst.
export function kiesBrug(bruggen, x, y, reach = BRUG_REACH_M) {
  let best = null, bd = Infinity;
  for (const b of bruggen || []) {
    if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    const mag = reach + (Number.isFinite(b.len) ? b.len / 2 : 0);
    if (d <= mag && d < bd) { best = b; bd = d; }
  }
  return best;
}
// Per plek hoogstens eens per BRUG_MIN_S: een gast kan de brugcyclus van de wereld niet bestoken.
export function brugVraagMag(stand, slot, nu) {
  if (!stand || !Number.isInteger(slot) || slot < 1) return false;
  const laatst = stand[slot];
  if (Number.isFinite(laatst) && nu - laatst < BRUG_MIN_S) return false;
  stand[slot] = nu;
  return true;
}

// ---- de eigen snackwagen van een gast (#1564, fjordgast.js): zijn lichaam blijft bij de host (hij staat bij het luik), alleen zijn wagen is van zijn eigen scherm
export const WAGEN_HOUD_S = 0.5;
export const eigenWagen = (world) => !!world && Number.isFinite(world.coopEigenWagen) && world.coopEigenWagen > (world.time || 0);
export function zetEigenWagen(world) { if (!world) return false; world.coopEigenWagen = (world.time || 0) + WAGEN_HOUD_S; return true; }
export function wisEigenWagen(world) { if (!world) return false; world.coopEigenWagen = null; return true; }
