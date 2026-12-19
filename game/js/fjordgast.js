// Samen spelen (#1564, v077-s-host2): de snackwagen van de Fjord voor elke speler. Elke client is een eigen proces met een eigen
// opslag, dus de wagen, de upgrades, de omzet en de medailles zijn per speler (zoals de duels van Jelle, coopduel.js). Een gast zet
// zijn wagen op de plek van de Fjord en doet zijn eigen dienst op zijn eigen scherm: de klanten zijn van zijn eigen scherm (de
// voetgangers zijn van de wereld van wie het spel opende en worden niet voor een dienst geleend), de kassa gaat naar zijn eigen geld,
// en de anderen zien zijn wagen als volger (coopduelvoertuig.js, soort 'snackwagen'). Dit bestand is pure logica, zonder three.js.
// Test: scripts/coop/fjordgast_test.mjs en scripts/coop/fjordgast_hub_test.mjs.

export const FJORD_ID = 'fjord';
export const FJORD_BEZIG = 'pg_foodtruck'; // de naam in GAST_ACTIVITEITEN, BEZIG_NAAM en het register
export const FJORD_GAST_REACH_M = 9; // verder dan dit van zijn wagen: het luik gaat dicht (te voet, zonder rijden)
export const KLANT_AANKOMST_S = [2.5, 5.5]; // hoelang een klant van het scherm van de gast erover doet om bij het luik te staan

// Mag een gast zijn dienst starten? Een tekst met de reden, of null. Pure: de aanroeper geeft de feiten van zijn eigen spel.
export function gastFjordReden({ wagen = false, kwijt = false, wanted = 0, inVoertuig = false, bezig = false } = {}) {
  if (!wagen) return 'Je hebt nog geen snackwagen: die komt na het verhaal';
  if (kwijt) return 'Je snackwagen is kwijt: bestel hem opnieuw via je telefoon';
  if (wanted > 0) return 'Niet nu: eerst de politie kwijt';
  if (inVoertuig) return 'Stap eerst uit';
  if (bezig) return 'Eerst je andere bezigheid afmaken';
  return null;
}

// Waar de eigen wagen van een gast komt te staan: op de plek, met de rijrichting van het dichtstbijzijnde wegstuk (pts = [[x, y], ...]).
export function segmentHoek(pts, x, y) {
  if (!Array.isArray(pts) || pts.length < 2) return 0;
  let best = Infinity, hoek = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const abx = b[0] - a[0], aby = b[1] - a[1], l2 = abx * abx + aby * aby;
    if (!(l2 > 1e-9)) continue;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / l2));
    const d2 = (x - (a[0] + abx * t)) ** 2 + (y - (a[1] + aby * t)) ** 2;
    if (d2 < best) { best = d2; hoek = Math.atan2(aby, abx); }
  }
  return hoek;
}

// Een klant van het scherm van de gast: geen voetganger in de wereld, alleen een bestelling en een wachttijd. Hij is er na `aankomstIn` seconden.
export const maakVirtueleKlant = (aankomstIn, rnd = Math.random) => ({
  virtueel: true, state: 'guard', x: 0, y: 0, angle: 0, aankomstIn: Math.max(0.5, aankomstIn != null ? aankomstIn : KLANT_AANKOMST_S[0] + rnd() * (KLANT_AANKOMST_S[1] - KLANT_AANKOMST_S[0])),
});
export const isVirtueleKlant = (p) => !!(p && p.virtueel === true);
// Een stap: true zodra hij bij het luik staat.
export function virtueleKlantStap(klant, dt) {
  if (!isVirtueleKlant(klant)) return false;
  if (klant.aankomstIn > 0) klant.aankomstIn = Math.max(0, klant.aankomstIn - dt);
  return klant.aankomstIn <= 0;
}

// Het luik sluit voor een gast die te ver van zijn wagen staat (hij liep weg) of wiens wagen weg is.
export function gastLuikDicht(spelerX, spelerY, wagenX, wagenY, reach = FJORD_GAST_REACH_M) {
  return !(Math.hypot(spelerX - wagenX, spelerY - wagenY) <= reach);
}

// De dagomzet (passief) van een gast: zijn eigen wagen, zijn eigen kalenderdag. De dag van de gastheer geldt voor de wereld (coopDag).
export function gastKalenderDag(w) {
  if (w && Number.isInteger(w.coopDag)) return w.coopDag;
  const d = w && w.calendar && w.calendar.day;
  return Number.isFinite(d) ? d : null;
}
