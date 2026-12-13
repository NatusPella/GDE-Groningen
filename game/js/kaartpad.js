// De kaart met een controller (#1545): twee standen, zuiver en zonder DOM.
//   pannen: de stick en de D-pad schuiven de kaart (zoals in de genrevoorbeelden); de focus loopt niet door de knoppen erboven.
//   focus:  de stick en de D-pad lopen door de knoppen, tabs en lagen boven de kaart (de bestaande menu-terugval in gamepad.js).
// Standaard is de kaart in pannen. L3 (de stickknop, in het menu Tab) wisselt naar focus en terug; B of Escape gaat vanuit focus
// eerst terug naar pannen en sluit de kaart pas in de pannenstand. Een open reispopup, uitleg, plekkaart met focus of een zoekveld
// vraagt altijd de focusstand: daar wint de bestaande bediening. Zonder controller verandert er niets (toetsenbord en muis).
// Samen spelen: lokaal per speler, geen netwerkstand.

export const KAART_PAD_PANNEN = 'pannen';
export const KAART_PAD_FOCUS = 'focus';

/**
 * De stand van de padinvoer op de kaart.
 * f: { open, popup, kaartFocus, zoekveld, handmatig } (alles booleans; handmatig = de speler koos de focusstand met L3).
 * Geeft null als de kaart niet openstaat.
 */
export function kaartPadStand(f = {}) {
  if (!f.open) return null;
  if (f.popup || f.kaartFocus || f.zoekveld || f.handmatig) return KAART_PAD_FOCUS;
  return KAART_PAD_PANNEN;
}

/** Moet een pijl (stick of D-pad) de focus verplaatsen? Alleen in de focusstand of buiten de kaart. */
export const pijlVerplaatstFocus = (stand) => stand !== KAART_PAD_PANNEN;

/**
 * Een knop op de kaart: wat gebeurt er? knop: 'wissel' (L3), 'terug' (B of Escape). f zoals bij kaartPadStand.
 * Geeft { handmatig, afgehandeld }: de nieuwe handmatige stand en of de knop hier is opgegaan (anders gaat hij door naar de kaart).
 */
export function kaartPadKnop(knop, f = {}) {
  const stand = kaartPadStand(f);
  if (stand === null) return { handmatig: false, afgehandeld: false };
  const gebonden = !!(f.popup || f.kaartFocus || f.zoekveld); // die laag heeft zijn eigen bediening
  if (knop === 'wissel' && !gebonden) return { handmatig: !f.handmatig, afgehandeld: true };
  if (knop === 'terug' && f.handmatig && !gebonden) return { handmatig: false, afgehandeld: true };
  return { handmatig: !!f.handmatig, afgehandeld: false };
}
