// Eén J/N-druk beantwoordt hoogstens één vraag (audit 13-12, bevinding 5). Elke module met een open vraag (stemming, konvooi, handel,
// gezelschap, overname, opdracht) vroeg zelf wasPressed('j'), dus één toets beantwoordde alle vragen tegelijk (bij handel is J "kopen").
// Nu vraagt elke vraag de druk aan via jnAntwoord: de OUDSTE open vraag krijgt de toets, de druk wordt verbruikt (input.consume) en de
// volgende vraag is bij de volgende druk aan de beurt. Een vraag telt als open zolang zijn module hem blijft aanvragen (ververstijd
// VERS_MS); een vraag die sluit of verloopt valt zo vanzelf uit de rij. Geen host-recht: het is lokaal per speler. Pure logica, geen DOM.
export const VERS_MS = 600;
// B058: een vraag die plots in beeld komt, telt een J of N pas INLOOP_MS later (de pad-kant heeft dit al: controls.js VRAAG_INLOOP_MS). Wie net
// koppeling hield met J, of gewoon al een toets indrukte, beantwoordt een stemming over stoppen, cheats of kicken zo niet per ongeluk. De druk
// blijft dan staan en wordt niet verbruikt, dus een antwoord na de inlooptijd telt gewoon.
export const INLOOP_MS = 400;
let inloopNu = INLOOP_MS;
// Alleen voor tests die een vraag openen en meteen antwoorden: zetInloop(0). Het spel zelf gebruikt INLOOP_MS.
export const zetInloop = (ms) => { inloopNu = Number.isFinite(ms) && ms >= 0 ? ms : INLOOP_MS; };
const rijen = new WeakMap(); // wereld -> Map vraag-id -> { eerst, gezien }

// Geeft 'j', 'n' of null. id: vaste naam van de vraag. nu: ms (alleen voor tests).
// voorrang: lager gaat voor (de overname van het spel gaat voor een stemming, zoals de bestaande regel "een vraag om het spel over te nemen gaat voor").
export function jnAntwoord(w, id, nu = Date.now(), voorrang = 5, inloop = inloopNu) {
  const inp = w && w.input;
  if (!inp || typeof inp.wasPressed !== 'function') return null;
  let m = rijen.get(w); if (!m) rijen.set(w, (m = new Map()));
  for (const [k, e] of m) if (nu - e.gezien > VERS_MS) m.delete(k); // gesloten of verlopen
  const mij = m.get(id) || { eerst: nu, gezien: nu, voorrang };
  mij.gezien = nu; mij.voorrang = voorrang; m.set(id, mij);
  for (const [k, e] of m) if (k !== id && (e.voorrang < mij.voorrang || (e.voorrang === mij.voorrang && (e.eerst < mij.eerst || (e.eerst === mij.eerst && k < id))))) return null; // een oudere vraag gaat voor
  if (nu - mij.eerst < inloop) return null;
  for (const toets of ['j', 'n']) {
    if (inp.wasPressed(toets)) { if (typeof inp.consume === 'function') inp.consume(toets); m.delete(id); return toets; }
  }
  return null;
}
// Een vraag die zelf sluit (antwoord met de muis, een bericht van de ander) meldt zich af, zodat de volgende meteen aan de beurt is.
export function jnKlaar(w, id) { const m = w && rijen.get(w); if (m) m.delete(id); }

// Vaste volgorde voor de ene Samen-spelen-kaart onderin (.cp-meedoen): wat vanzelf verloopt gaat voor (stemming, verhaalgroep-uitnodiging),
// daarna de wachtkaart (geen J/N, anders verliep een stemming erachter ongezien) en als laatste Meedoen?, dat blijft staan tot de opdracht voorbij is.
export const COOP_PROMPT_PRIORITY = Object.freeze(['stem', 'nodig', 'wacht', 'meedoen']);

export function activeCoopPrompt(world) {
  if (!world) return null;
  if (world.coopStem) return 'stem';
  if (world.verhaalNodig) return 'nodig';
  if (world.coopWachtOp) return 'wacht';
  if (world.coopUitnodiging) return 'meedoen';
  return null;
}
