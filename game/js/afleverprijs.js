// Een auto laten brengen kost iets naar afstand (#1626): vlakbij is gratis (het voordeel van een eigen huis), verderop betaal je voor het rijden
// van de bezorger, zodat de afstand tot je auto weer iets betekent. Pure functie, zonder wereld. Samen spelen: de prijs rekent elke speler voor
// zijn eigen auto uit zijn eigen geld; een gast laat zijn kopie via de host neerzetten (koopBezorg) en blijft gratis tot dat pad de prijs kent.
// Test: scripts/afleverprijs_test.mjs.
export const GRATIS_TOT_M = 250;
export const PER_100M = 3;
export const MAX_AFLEVERPRIJS = 150;

export function afleverPrijs(afstandM) {
  if (!Number.isFinite(afstandM) || afstandM <= GRATIS_TOT_M) return 0;
  return Math.min(MAX_AFLEVERPRIJS, Math.max(1, Math.round(((afstandM - GRATIS_TOT_M) / 100) * PER_100M)));
}
export const afleverTekst = (prijs) => (prijs > 0 ? 'Staat ver weg: de bezorger rekent de rit' : 'Wordt gratis voor de deur gezet');
