// #1683 (vervolg van #1623): de dagstaat bij het bed en het safehouse als spaardoel. Puur, geen DOM, geen wereld, geen klok (scripts/dagstaatbed_test.mjs).
//  - dagMeting: een momentopname van de tellers die al bestaan (geld, afgeronde verhaalstappen, prestaties, gereden kilometers);
//  - bedStaat: wat je vandaag deed, het verschil tussen de meting van de ochtend en die van het slapen, als één korte kaart (dagStaat uit ochtendkaart.js);
//  - safehuisDoelen: de woning die je nog niet hebt, als `extra` voor kiesSpaardoel (spaardoel.js): sparen voor een eigen dak.
// Samen spelen: per speler en lokaal. Elke speler heeft zijn eigen meting (de teller is zijn eigen geld en zijn eigen voortgang, ADR 0069);
// de dag zelf is gezamenlijk, het overzicht niet.
import { dagStaat } from './ochtendkaart.js';

const getal = (v) => (Number.isFinite(v) ? v : null);
export function dagMeting({ geld, missies, prestaties, km } = {}) {
  const m = { geld: getal(geld), missies: getal(missies), prestaties: getal(prestaties), km: getal(km) };
  return Object.fromEntries(Object.entries(m).filter(([, v]) => v !== null));
}

// De kaart bij het bed: { titel, regels, tekst } of null (geen eerdere meting, of niets bijzonders gedaan: dan zegt het bed niets).
export function bedStaat({ begin, nu } = {}) {
  if (!begin || !nu) return null;
  const s = dagStaat({ nu, eerder: begin });
  if (!s) return null;
  return { titel: s.titel, regels: s.regels, tekst: `${s.titel}: ${s.regels.join(' ')}` };
}

// De woning die je nog niet hebt, als spaardoel. huizen: [{ id, naam, prijs, adres }] (de te koop staande safehuizen); eigen: de id's van je eigen huizen.
// Het goedkoopste dat je nog niet kunt betalen kiest kiesSpaardoel zelf; hier alleen de kandidaten.
export function safehuisDoelen({ huizen = [], eigen = [] } = {}) {
  const heb = new Set(eigen);
  return (huizen || []).filter((h) => h && h.id && !heb.has(h.id) && Number.isFinite(h.prijs) && h.prijs > 0)
    .map((h) => ({ id: 'safehuis:' + h.id, naam: h.naam || 'een safehouse', prijs: h.prijs, waar: `Safehouse${h.adres ? ' aan ' + h.adres : ''}: slapen, kleren, garage en onderduiken. Koop het bij de deur.` }));
}

// De haken (geen vaste imports: een cyclus tussen safehuizen, todo en de kalender voorkomen, zoals eigenTaxiHook in taxistatus.js).
// safehuizen.js vult safehuisDoelHook.haal met de woningen die te koop staan; andere systemen kunnen tellers aan de dagmeting hangen.
export const safehuisDoelHook = { haal: () => [] };
export const dagMetingHook = { extra: () => ({}) };
// De meting van dit moment: het geld van de wereld plus wat de haak aanlevert (verhaalstappen, prestaties, kilometers).
export function meetDag(w) {
  let extra = {};
  try { extra = dagMetingHook.extra(w) || {}; } catch (e) { extra = {}; }
  return dagMeting({ geld: w && w.money, ...extra });
}
// Eén nacht: geeft de kaart voor het bed en zet de meting van de nieuwe ochtend op w.dagBegin (per wereld, dus per speler en per apparaat).
export function slaapDagStaat(w) {
  const nu = meetDag(w), staat = bedStaat({ begin: w && w.dagBegin, nu });
  if (w) w.dagBegin = nu;
  return staat;
}
