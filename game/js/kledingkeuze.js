// Vermomming als keuze (#1639): in de outfitlijst van de kast staat per bewaarde outfit wat hij aan de politie verandert, zodat de speler zelf kiest
// welke outfit een goede vermomming is. Werkkleding (werkkleding.js) en de reacties op je kleren (outfitreact.js) bestonden al; dit is het stuk
// ertussen. Puur: geen DOM, geen klok (scripts/kledingkeuze_test.mjs). Samen spelen: de kast is van de speler zelf (#1639, ADR 0069); de ster
// die eraf gaat volgt de gewone regel van disguise.js (de host verwerkt het sterrengetal zoals altijd, geen hostrecht).
import { disguiseStars } from './disguise.js';

// De opties (de bewaarde outfits) met hoeveel sterren ze je kosten aan de politie, van veel naar weinig. presets: [{ name, worn } of null].
export function vermommingKeuzes(huidig, presets = [], { ch = null, stealth = 0 } = {}) {
  const out = [];
  (presets || []).forEach((p, i) => {
    if (!p || !p.worn) return;
    out.push({ index: i, naam: p.name || `Outfit ${i + 1}`, sterren: disguiseStars(huidig, p.worn, { ch, stealth }) });
  });
  return out.sort((a, b) => b.sterren - a.sterren || a.index - b.index);
}

// De korte zin onder een outfit: wat hij met de politie doet. Leeg als hij niets verandert (een polsbandje is geen vermomming).
export function vermommingTekst(sterren) {
  if (!(sterren > 0)) return '';
  return sterren === 1 ? 'Vermomming: de politie raakt een ster kwijt' : `Vermomming: de politie raakt ${sterren} sterren kwijt`;
}

// Welke outfit is de beste vermomming nu? De index, of -1 als er geen is die iets verandert.
export function besteVermomming(huidig, presets, opties) {
  const k = vermommingKeuzes(huidig, presets, opties);
  return k.length && k[0].sterren > 0 ? k[0].index : -1;
}
