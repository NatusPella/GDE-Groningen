// Een uitwedstrijd als reis (#1117): een uitwedstrijd ver van je eigen park (de reisdag van de agenda, voetbalcarriere.js nextMatch travelDays 2) zet je niet meer
// zomaar op het veld; je reist erheen met dezelfde rit als Reis erheen op de kaart (reiskaart.js, reisrit.js) en trapt af bij aankomst. Puur: geen DOM, geen wereld
// (scripts/voetbal_reis_test.mjs); voetbal.js haalt de opties op en start de rit.
//
// Samen spelen: alleen jij reist (zoals Reis erheen, G4); de anderen blijven waar ze zijn en de klok springt niet. Een gast reist via zijn eigen kaart, de carrière
// is van de speler zelf. Zonder geschikte rit (geen geld, geen verbinding) valt de wedstrijd terug op het oude gedrag: je staat meteen op het veld, nooit een vastloper.

export const ARRIVED_M = 400;          // zo dichtbij het park of stadion telt als ter plaatse: dan begint de wedstrijd meteen
export const EUROBORG = { x: 1797.54, y: 1457.51 };

// Het reisdoel van een wedstrijd: { x, y, name } of null (een wedstrijd zonder bekende plek). `m` is nextMatch/matchSetup().match.
export function reisDoel(m, clubName = '') {
  if (!m) return null;
  const naam = clubName ? `het sportpark van ${clubName}` : 'het sportpark';
  if (m.park && Number.isFinite(m.park.x) && Number.isFinite(m.park.y)) return { x: m.park.x, y: m.park.y, name: naam };
  if (m.stadium) return { ...EUROBORG, name: 'de Euroborg' };
  return null;
}

// Moet de speler eerst reizen? Alleen een uitwedstrijd met een reisdag (de agenda zegt ver weg) en een speler die er nog niet is.
export function moetReizen(m, speler, doel = reisDoel(m)) {
  if (!m || m.isHome || !(m.travelDays > 1) || !doel || !speler || !Number.isFinite(speler.x) || !Number.isFinite(speler.y)) return false;
  return Math.hypot(speler.x - doel.x, speler.y - doel.y) > ARRIVED_M;
}

// De rit voor de wedstrijd uit de opties van reiskaart.reisOptiesVoor: de aanbevolen rit, anders de goedkoopste die je kunt betalen en die echt meerijdt
// (niet jezelf rijden). null als er niets is: dan geen reis, het oude gedrag.
export function kiesRit(opties) {
  const lijst = (Array.isArray(opties) ? opties : []).filter((o) => o && o.ride && o.afford !== false && !o.blokkade);
  if (!lijst.length) return null;
  return lijst.find((o) => o.aanbevolen) || lijst.slice().sort((a, b) => (a.price || 0) - (b.price || 0) || (a.etaS || 0) - (b.etaS || 0))[0];
}

// De melding voor de speler: waar je heen gaat en wat het kost.
export const reisMelding = (doel, optie) => `Uitwedstrijd: je reist naar ${doel.name}${optie && optie.label ? ` (${String(optie.label).toLowerCase()}${optie.price ? `, € ${optie.price}` : ''})` : ''}`;
