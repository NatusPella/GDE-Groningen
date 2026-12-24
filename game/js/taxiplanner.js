// De planner van de taxi (#1622, #1676): de centrale biedt drie klanten aan en jij kiest. Pure keuzelogica zonder DOM, THREE of klok (scripts/taxiplanner_test.mjs).
//  - het aanbod: de dichtstbijzijnde klanten vooraan (de vorige klant en dubbelen nooit), een stamgast die terugbelt staat altijd bovenaan;
//  - elk aanbod heeft een label (Stamgast, Dichtbij, Haast, Verder weg) en de afstand tot de ophaalplek, zodat je ziet wat je kiest;
//  - de keuze loopt met één knop door het aanbod heen (X: andere klant), zolang de klant nog niet is opgehaald.
// Geen extra loon: het loon blijft dat van de rit (geldnorm #1648); kiezen is plezier en overzicht, geen geldkraan.
// Samen spelen: elke speler heeft zijn eigen aanbod en keuze bij zijn eigen dienst, lokaal; niets in de snapshot, geen hostrecht.
import { DICHTBIJ_M } from './taxiklanten.js';

export const AANBOD_AANTAL = 3;

// fares: alle klanten ({ who, from, rush }); afstandVan(klant): m naar de ophaalplek of null; stamgast: de sleutel (who) van een klant die terugbelt of null;
// laatste: de klant van de vorige rit; rng() is 0..1 (alleen om gelijke afstanden te schudden). Geeft hoogstens AANBOD_AANTAL regels { fare, ophaalM, label, stamgast }.
export function plannerAanbod(fares, { afstandVan = null, stamgast = null, laatste = null, rng = Math.random } = {}) {
  const lijst = (fares || []).filter((f) => f && f !== laatste);
  const pool = lijst.length ? lijst : (fares || []).filter(Boolean);
  const metAfstand = pool.map((fare) => {
    const d = typeof afstandVan === 'function' ? afstandVan(fare) : null;
    return { fare, ophaalM: Number.isFinite(d) ? Math.round(d) : null, ruis: rng() };
  });
  metAfstand.sort((a, b) => (a.ophaalM ?? 1e9) - (b.ophaalM ?? 1e9) || a.ruis - b.ruis);
  const uit = [];
  const eerst = stamgast ? metAfstand.find((x) => x.fare.who === stamgast) : null;
  if (eerst) uit.push(eerst);
  for (const x of metAfstand) { if (uit.length >= AANBOD_AANTAL) break; if (!uit.includes(x)) uit.push(x); }
  return uit.map((x) => ({ fare: x.fare, ophaalM: x.ophaalM, stamgast: !!eerst && x === eerst, label: labelVan(x, !!eerst && x === eerst) }));
}
function labelVan(x, stam) {
  if (stam) return 'Stamgast';
  if (x.fare.rush) return 'Haast';
  return x.ophaalM != null && x.ophaalM <= DICHTBIJ_M ? 'Dichtbij' : 'Verder weg';
}

// De volgende keuze in het aanbod (rond), of 0 als er niets te kiezen valt.
export const volgendeKeuze = (i, aantal) => (aantal > 1 ? ((i | 0) + 1) % aantal : 0);

// De regel van de centrale: "Centrale: Dichtbij: Oma Aaltje (240 m). Andere klant? Druk op {X} (2 andere)."
export function aanbodTekst(aanbod, keuze = 0) {
  const a = aanbod && aanbod[keuze];
  if (!a) return '';
  const afstand = a.ophaalM != null ? ` (${a.ophaalM >= 1000 ? `${Math.round(a.ophaalM / 100) / 10} km` : `${Math.round(a.ophaalM / 10) * 10} m`})` : '';
  const rest = aanbod.length - 1;
  return `${a.label}: ${a.fare.who}${afstand}.${rest > 0 ? ` Andere klant? Druk op {X} (nog ${rest}).` : ''}`;
}
