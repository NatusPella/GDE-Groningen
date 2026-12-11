// Het loon van één rit van de lijndienst (sidejob_lijn.js, kwaliteitsronde 0.70 S4b, #1481). Puur: geen THREE, geen wereld.
// Eerst was het 30 plus de kaartjes (busservice.js tripScore: 1,40 per reiziger), los van de lengte van de rit: een korte stadsrit
// van 6 minuten betaalde hetzelfde als een streekrit van een kwartier over de dijk (S1-norm €1.500-2.500 per uur bij goed spel,
// plafond €3.000; zie scripts/lijnloon_test.mjs over alle echte lijnen). Nu krijgt de chauffeur een dienstloon per geplande
// minuut van de dienstregeling (niet per echte minuut: stilstaan levert niets op), keer hoe netjes hij reed (op tijd en zonder
// harde remmen, dezelfde factoren als tripScore), plus een vijfde van de kaartjes. Over alle 1.354 ritten van de echte lijnen
// komt een goede rit zo uit op €1.760-2.500 per uur (mediaan ~€2.000); eerst €630 (lange streekrit) tot €4.200 (korte stadsrit).
const LIJN_START = 0;        // euro per rit (een vast bedrag maakte de korte stadsritten te duur)
const LIJN_PER_S = 0.2;      // euro per geplande seconde dienstregeling, bij een perfecte rit
const LIJN_KAARTJES = 0.2;   // deel van de kaartjes (tripScore.pay) dat in het loon zit

// De prestatie van de lijndienst (sj_lijn): een perfecte rit (busride tripScore.perfect: op tijd bij elke halte). Geeft het id of null.
export const lijnPrestatie = (score) => (score && score.perfect === true ? 'sj_lijn' : null);

// De geplande duur van een rit in seconden: van de eerste tot de laatste halte volgens de dienstregeling.
export function geplandeDuur(table) {
  if (!Array.isArray(table) || table.length < 2) return 0;
  return Math.max(0, (table[table.length - 1].arrive || 0) - (table[0].arrive || 0));
}

// De basis van het loon (sidejobs.js past de bijbaanfactor en het niveau erop toe). score = tripScore (share, smooth, pay).
export function lijnBasis(score, table) {
  const s = score || {};
  const share = Number.isFinite(s.share) ? Math.max(0, Math.min(1, s.share)) : 1;
  const smooth = Number.isFinite(s.smooth) ? Math.max(0, Math.min(1, s.smooth)) : 1;
  const netjes = (0.4 + 0.6 * share) * (0.7 + 0.3 * smooth);
  const kaartjes = Number.isFinite(s.pay) ? Math.max(0, s.pay) : 0;
  return Math.round(LIJN_START + geplandeDuur(table) * LIJN_PER_S * netjes + kaartjes * LIJN_KAARTJES);
}
