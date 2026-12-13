// P28: schuiven die het menu zelf verschalen (Grootte interface) passen pas toe bij het loslaten. Tijdens het slepen groeit
// of krimpt het menu anders onder de muis, schuift de duim onder de aanwijzer vandaan en springt de waarde. Puur: geen DOM.
export const TOEPASSEN_BIJ_LOSLATEN = Object.freeze(['uiScale']);

// 'input' (tijdens het slepen of een pijltjestap) en 'change' (loslaten of na een toetsstap) komen beide binnen.
// Geeft wat er gedaan wordt: 'toon' (alleen het getal), 'pas toe' (opslaan en toepassen) of 'negeer'.
export function schuifActie(sleutel, gebeurtenis) {
  if (!TOEPASSEN_BIJ_LOSLATEN.includes(sleutel)) return gebeurtenis === 'input' ? 'pas toe' : 'negeer';
  return gebeurtenis === 'change' ? 'pas toe' : 'toon';
}
