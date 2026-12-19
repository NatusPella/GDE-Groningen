// Padel: de clubavond (#1665): drie paren spelen in een halve competitie, jij met je maatje tegen elk paar van de club, daarna borrel in de kantine.
// Puur, zonder DOM en zonder THREE (scripts/padelclubavond_test.mjs). Een wedstrijd zelf is padelmatch.js; hier zit alleen de avond: wie speelt tegen wie, de stand
// (2 punten voor winst, 1 punt voor elke game verschil als tweede sleutel), de prijs en de kantineregel.
// Samen spelen: de avond is van wie hem start (lokaal, per speler: voortgang en prijs staan in de eigen opslag, #429). Een gast die meedoet speelt als maatje in de
// wedstrijden zelf (padelmatch kent al gasten); valt hij weg, dan neemt het maatje van de computer zijn plek (verlaatPadel). De avond loopt dus per speler door.
import { PADEL_PAREN } from './padelprofielen.js';

export const AVOND_TEGENSTANDERS = 3;
const AVOND_PRIJZEN = Object.freeze([240, 140, 60, 0]);   // geld per plek (index 0 = eerste), in de eigen portemonnee; de kantine is gratis
const KANTINE_REGEL = 'De eerste ronde van de kantine is van de club.';

// De drie tegenstanders van deze avond: een vaste volgorde uit het id van de plek (zelfde plek, zelfde avond), zonder het paar van de vaste gasten dubbel.
export function avondParen(plekId) {
  const s = String(plekId == null ? '' : plekId);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h >>>= 0;
  const pool = PADEL_PAREN.slice();
  const uit = [];
  for (let i = 0; i < AVOND_TEGENSTANDERS; i++) { const k = (h >>> (i * 3)) % pool.length; uit.push(pool.splice(k, 1)[0]); }
  return uit;
}
export const avondNieuw = (plekId) => ({ plek: String(plekId), paren: avondParen(plekId).map((p) => p.id), uitslagen: [], klaar: false });
// De volgende tegenstander (de index in `paren`), of -1 als de avond klaar is.
export const avondVolgende = (a) => (a && a.uitslagen.length < a.paren.length ? a.uitslagen.length : -1);
// Een uitslag boeken: games voor en tegen van jouw team. Dubbel boeken van dezelfde wedstrijd kan niet (de index telt).
export function avondBoek(a, { voor, tegen }) {
  if (!a || a.klaar || !Number.isFinite(voor) || !Number.isFinite(tegen)) return a;
  const uitslagen = a.uitslagen.concat([{ voor: Math.max(0, voor | 0), tegen: Math.max(0, tegen | 0) }]);
  return { ...a, uitslagen, klaar: uitslagen.length >= a.paren.length };
}
// De stand: jij en elk paar uit de wedstrijden tegen jou; de paren spelen onderling niet (de avond gaat om jou), dus hun punten komen uit jouw uitslag. Rang van jou: 1..4.
export function avondStand(a) {
  const rijen = [{ id: 'jij', punten: 0, saldo: 0, gespeeld: 0 }, ...a.paren.map((id) => ({ id, punten: 0, saldo: 0, gespeeld: 0 }))];
  a.uitslagen.forEach((u, i) => {
    const jij = rijen[0], zij = rijen[i + 1];
    jij.gespeeld++; zij.gespeeld++;
    jij.saldo += u.voor - u.tegen; zij.saldo += u.tegen - u.voor;
    if (u.voor > u.tegen) jij.punten += 2; else zij.punten += 2;
  });
  rijen.sort((x, y) => (y.punten - x.punten) || (y.saldo - x.saldo) || (x.id === 'jij' ? -1 : y.id === 'jij' ? 1 : x.id.localeCompare(y.id)));
  return rijen;
}
export const avondRang = (a) => avondStand(a).findIndex((r) => r.id === 'jij') + 1;
export const avondPrijs = (a) => (a && a.klaar ? AVOND_PRIJZEN[avondRang(a) - 1] || 0 : 0);
export function avondTekst(a) {
  if (!a) return '';
  const v = avondVolgende(a);
  if (v < 0) return `De avond is klaar: je staat ${avondRang(a)}e. ${KANTINE_REGEL}`;
  const p = PADEL_PAREN.find((x) => x.id === a.paren[v]);
  return `Wedstrijd ${v + 1} van ${a.paren.length}: tegen ${p.namen[0]} en ${p.namen[1]}`;
}

// Het scherm van de avond: een regel per deelnemer (rang, naam, punten en saldo), voor de kaart na elke wedstrijd. Jij heet "Jij"; de paren dragen hun titel.
export function avondStandRegels(a) {
  return avondStand(a).map((r, i) => {
    const naam = r.id === 'jij' ? 'Jij en je maatje' : (PADEL_PAREN.find((p) => p.id === r.id) || { titel: r.id }).titel;
    return `${i + 1}. ${naam}: ${r.punten} pt, saldo ${r.saldo > 0 ? '+' : ''}${r.saldo}`;
  });
}
// Het volgende paar van de avond (het hele paar-object uit PADEL_PAREN), of null als de avond klaar is.
export function avondPaar(a) {
  const v = avondVolgende(a);
  return v < 0 ? null : PADEL_PAREN.find((p) => p.id === a.paren[v]) || null;
}
// De kaart na een wedstrijd: titel, tekst en (alleen na de laatste) de prijs.
export function avondKaart(a, prijs = 0) {
  const titel = a.klaar ? `De avond is klaar: je staat ${avondRang(a)}e` : `Clubavond: stand na wedstrijd ${a.uitslagen.length} van ${a.paren.length}`;
  const staart = a.klaar ? (prijs > 0 ? `Prijs: €${prijs}. ${KANTINE_REGEL}` : KANTINE_REGEL) : avondTekst(a);
  return { titel, body: avondStandRegels(a).join('\n') + '\n' + staart };
}
