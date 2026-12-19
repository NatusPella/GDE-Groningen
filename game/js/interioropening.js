// Openingstijden van de panden die je kunt betreden (opdracht eigenaar 19-12, "winkels, horeca, publiek: openingstijden"; epic #1150).
// Puur: soort, variant en uur in, open of dicht uit. interiorrules.js doorState vraagt het hier; de deur-cue toont dan GESLOTEN en de
// deur blijft dicht. Wie binnen is komt er altijd uit (interiors.js), een eigen pand (Bezit) en een pand van een scène of missie zijn
// altijd open (eigenaarsbesluit 21-11 blijft voor het eigen pand gelden). Ruime zomertijden; nachtzaken lopen over middernacht (sluit > 24).
// Samen spelen: de zonnetijd is voor iedereen gelijk, dus elke speler ziet dezelfde deur open of dicht; er gaat niets over het net.

export const ALWAYS = [0, 24];
// [open, sluit] in uren; sluit boven 24 is na middernacht
export const OPENING = {
  winkel: { _: [9, 21], supermarkt: [8, 22], bakker: [7, 18], slager: [8, 18], snackbar: [11, 25], kiosk: [7, 22], bloemist: [9, 18], kapper: [9, 18] },
  horeca: { _: [10, 25], cafe: [8, 24], kroeg: [14, 27], restaurant: [11, 23] },
  kantoor: { _: [8, 19] },
  publiek: { _: [8, 20], politie: ALWAYS, ziekenhuis: ALWAYS, hotel: ALWAYS, brandweer: ALWAYS, bioscoop: [12, 25], sportschool: [7, 23], museum: [10, 18], gemeente: [8, 18], raadhuis: [9, 18], borg: [10, 18], school: [7, 18], aula: [8, 22], apotheek: [8, 20] },
  kerk: { _: [8, 22] },
  station: { _: [5, 25] },
  bibliotheek: { _: [9, 21] },
  garage: { _: [7, 19], schuur: ALWAYS, box: ALWAYS, stal: ALWAYS, kas: ALWAYS, molen: [9, 18], magazijn: [6, 20] },
};

export function openingOf(kind, sub = null) {
  const t = OPENING[kind];
  if (!t) return ALWAYS;
  return (sub && t[sub]) || t._ || ALWAYS;
}
const hourOk = (h) => (Number.isFinite(h) ? ((h % 24) + 24) % 24 : 12);
// is the business open at this hour (sun time 0..24)?
export function isOpenAt(kind, sub, hour) {
  const [a, b] = openingOf(kind, sub);
  if (b - a >= 24) return true;
  const h = hourOk(hour);
  return (h >= a && h < b) || (b > 24 && h < b - 24);
}
const hh = (x) => `${String(Math.floor(x % 24)).padStart(2, '0')}:${String(Math.round((x % 1) * 60)).padStart(2, '0')}`;
// the line on a closed door: "Gesloten. Open van 09:00 tot 21:00."
export function closedLine(kind, sub) {
  const [a, b] = openingOf(kind, sub);
  return `Gesloten. Open van ${hh(a)} tot ${hh(b)}.`;
}
