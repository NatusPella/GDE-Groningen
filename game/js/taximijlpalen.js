// Mijlpalen van de taxi (#1622): een blijvende beloning als je een vast aantal ritten hebt gereden, plus de binnendoor-bonus. Pure regels zonder DOM, THREE of klok.
//  - MIJLPALEN: het aantal ritten (de rondeteller van de baan, per speler) en een eenmalig bedrag. Het bedrag is nieuw geld (niemand legt in) en blijft klein:
//    ongeveer anderhalf tot twee gewone ritten per mijlpaal, dus de geldnorm (#1648) verschuift niet.
//  - Opslag: één getal per speler in de voortgang van de baan (`mijl`: hoeveel mijlpalen al zijn uitbetaald). Een oude save zonder dat getal telt de al
//    behaalde mijlpalen als betaald (migratie: geen terugbetaling van geld dat er toen niet was, dus geen kans om geld te kopiëren door te laden).
//  - Binnendoor-bonus: een rit van minstens BINNENDOOR_MIN_M waarvan het grootste deel over rustige wegen (geen hoofdweg) ging, geeft BINNENDOOR_BONUS extra.
// Samen spelen: alles per speler. De mijlpaal wordt uitbetaald aan wie de rit reed (ook een gast, in zijn eigen voortgang en portemonnee); niets in de snapshot.
export const MIJLPALEN = Object.freeze([
  { ritten: 10, bedrag: 30, naam: 'Vaste chauffeur' },
  { ritten: 25, bedrag: 60, naam: 'Bekende stem op de centrale' },
  { ritten: 50, bedrag: 100, naam: 'Halve duizend kilometer Grunn' },
  { ritten: 100, bedrag: 200, naam: 'Honderd ritten, nul klachten' },
  { ritten: 250, bedrag: 400, naam: 'De taxi kent de weg zelf' },
  { ritten: 500, bedrag: 750, naam: 'Taxikoning van de stad' },
]);
export const BINNENDOOR_MIN_M = 400;
export const BINNENDOOR_AANDEEL = 0.6;
export const BINNENDOOR_BONUS = 4;

const heel = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

// Hoeveel mijlpalen horen bij dit aantal ritten (ook voor de migratie).
export const behaald = (ritten) => MIJLPALEN.filter((m) => heel(ritten) >= m.ritten).length;

// De waarde van `mijl` in een voortgangsregel; ontbreekt hij (oude save) dan zijn de al behaalde mijlpalen betaald.
export function betaaldAantal(rec) {
  if (!rec) return 0;
  return Number.isFinite(rec.mijl) ? Math.min(MIJLPALEN.length, heel(rec.mijl)) : behaald(rec.rounds);
}

// Na een rit: welke mijlpalen komen er nu bij? Geeft { betaald (nieuw aantal), nieuw: [mijlpaal...], bedrag }.
export function mijlpaalNaRit(ritten, betaald) {
  const al = Math.min(MIJLPALEN.length, heel(betaald));
  const nu = behaald(ritten);
  const nieuw = MIJLPALEN.slice(al, Math.max(al, nu));
  return { betaald: Math.max(al, nu), nieuw, bedrag: nieuw.reduce((s, m) => s + m.bedrag, 0) };
}

export const mijlpaalTekst = (m) => `Mijlpaal: ${m.naam}! ${m.ritten} ritten, +€${m.bedrag} van de centrale.`;
export const volgendeMijlpaal = (ritten, betaald) => MIJLPALEN[Math.min(MIJLPALEN.length, heel(betaald))] || null;

// De meters van een rit, verdeeld over hoofdwegen en rustige wegen (de aanroeper telt per beeld: cat 'major' is hoofdweg, de rest binnendoor).
export const nieuweRoute = () => ({ hoofd: 0, binnendoor: 0 });
export function routeStap(r, meters, hoofdweg) {
  if (!r || !(meters > 0) || meters > 100) return r;   // een sprong (teleport) telt niet mee
  if (hoofdweg) r.hoofd += meters; else r.binnendoor += meters;
  return r;
}
// Binnendoor genomen? Geeft het bonusbedrag (0 als de rit te kort was of vooral over de hoofdweg ging).
export function binnendoorBonus(r) {
  if (!r) return 0;
  const tot = r.hoofd + r.binnendoor;
  return tot >= BINNENDOOR_MIN_M && r.binnendoor / tot >= BINNENDOOR_AANDEEL ? BINNENDOOR_BONUS : 0;
}
export const binnendoorTekst = () => `Binnendoor gereden: +€${BINNENDOOR_BONUS} van de centrale (de klant bleef uit de file).`;
