// Twee focusniveaus in het hoofdmenu en het escape-menu (#1547, voorstel eigenaar 11-12). Zuiver, zonder DOM.
//   sidebar: de focus staat op een onderdeel van het menu (Spel, Instellingen, ...); pijlen omhoog en omlaag kiezen een onderdeel,
//            rechts of A gaat het scherm in, B of Escape sluit het menu.
//   scherm:  de focus staat op een optie in het scherm van het gekozen onderdeel; de markering van de sidebar wordt gedempt (blijft
//            zichtbaar, niet actief), B, Escape of links aan de rand gaat terug naar de sidebar en sluit het menu NOOIT direct.
// Een open vraag of popup, het zoekvenster en een tab binnen het scherm gaan eerst zelf een laag terug (pausemenu.js goBack).
// Samen spelen: het menu is lokaal per speler; dit raakt geen netwerkstand.

export const NIVEAU_SIDEBAR = 'sidebar';
export const NIVEAU_SCHERM = 'scherm';

/** Op welk niveau staat de focus? inSidebar, inScherm: waar het gefocuste element zit; geen van beide: null (nergens). */
export function focusNiveau({ inSidebar = false, inScherm = false } = {}) {
  if (inSidebar) return NIVEAU_SIDEBAR;
  if (inScherm) return NIVEAU_SCHERM;
  return null;
}

/**
 * Wat doet Escape of B, nadat de lagen (vraag, popup, zoeken, subtab) eerst terug zijn gegaan?
 * Geeft 'naar-sidebar' (de focus gaat naar het onderdeel in de sidebar), 'sluit' (het menu gaat dicht) of 'standaard'
 * (de bestaande terugweg van het menu, bijvoorbeeld uit een kind-onderdeel naar de ouder).
 */
export function escapeActie({ niveau, direct = false, kind = false } = {}) {
  if (kind) return 'standaard';          // Visboek, Boerderij, toetsen en knoppen: Terug gaat naar het onderdeel erboven
  if (direct) return 'sluit';            // het menu is rechtstreeks in een onderdeel geopend (kaart, telefoon): Escape sluit
  if (niveau === NIVEAU_SCHERM) return 'naar-sidebar';
  return 'sluit';
}

/** De hint onderin (het B-label) volgt het niveau: in het scherm terug naar de lijst, in de sidebar sluiten of terug naar het hoofdmenu. */
export function terugLabel({ niveau, prestart = false, direct = false } = {}) {
  if (niveau === NIVEAU_SCHERM && !direct) return 'terug naar de lijst';
  if (prestart) return 'terug naar het hoofdmenu';
  return direct ? 'doorgaan' : 'sluiten';
}
