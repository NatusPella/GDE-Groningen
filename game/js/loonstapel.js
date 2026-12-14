// De loonstapel (#1648, audit2-economie-onboarding 2): zes bonussen op één bijbaanronde vermenigvuldigen (niveau, reeks, beleid en
// nachttoeslag, reputatie, loopbaanvak en bij Samen spelen de groepsbonus). Zonder rem verdient het eindspel 3 tot 9,5 keer de norm.
// Hier staat de rem als pure regel: de bonussen buiten de groepsbonus samen komen nooit boven LOON_STAPEL_MAX keer de ruwe klus.
// De groepsbonus (groepsbonus.js) blijft erbuiten: die is bewust boven de norm (besluit 11, 13-12; moneynorm.js normVoorGroep).
// De hoogte is een voorstel in afwachting van de eigenaar; wijzig alleen deze constante. Puur: geen DOM, geen klok, geen opslag.

export const LOON_STAPEL_MAX = 3;

// De gecombineerde factor van een rij losse factoren (elk > 0; ongeldig telt als 1), met de ruwe uitkomst en of de rem werkte.
export function stapelFactor(factoren, max = LOON_STAPEL_MAX) {
  let ruw = 1;
  for (const f of Array.isArray(factoren) ? factoren : Object.values(factoren || {})) {
    const x = Number(f);
    if (Number.isFinite(x) && x > 0) ruw *= x;
  }
  const factor = Math.min(ruw, Math.max(1, Number(max) || LOON_STAPEL_MAX));
  return { ruw, factor, begrensd: ruw > factor };
}

// Een bedrag (de ruwe klus) met de gecombineerde factor van deze rij; nooit boven klus x max.
export function begrensLoon(klus, loon, max = LOON_STAPEL_MAX) {
  const k = Math.max(0, Number(klus) || 0), l = Math.max(0, Number(loon) || 0);
  return Math.min(l, Math.round(k * Math.max(1, Number(max) || LOON_STAPEL_MAX)));
}
