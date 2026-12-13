// Controller-combinaties (besluit 14, 13-12): LT + A herhaalt je laatste actie en LT + Y wisselt snel van voertuig. De D-pad en de
// knoppen zijn te voet en in een voertuig vol; LT vasthouden is de vrije plek (de eigenaar koos dit, 13-12).
//   LT + A  herhaal laatste actie: de laatste losse actietoets (E, F, K, N, O, R, H, L, T, G, I, V, X, P) van deze situatie gaat nog een keer.
//   LT + Y  snel van voertuig wisselen: uit je voertuig en in je dichtstbijzijnde andere eigen voertuig (hooguit WISSEL_AFSTAND meter van de romp). Alleen eigen
//           voertuigen: een geparkeerde auto van een ander zit op slot (morrelen met E) en een bezet voertuig is geen wissel maar een kaping.
// Alleen te voet en in een auto, bus of trekker. Rijd je nog (sneller dan STIL_TOT), dan zijn A (handrem) en Y (uitstappen) gewoon zoals
// ze waren: LT is dan de rem, en een combinatie hoort je niet tijdens het remmen te verrassen.
// Samen spelen: elke speler heeft dezelfde combinaties op zijn eigen controller. Het herhalen is lokaal (dezelfde toets als een gewone druk,
// dus ook bij een gast); wisselen loopt via de eigen instap- en uitstaphaken van de speler. Puur: geen DOM, geen wereld, geen klok.

export const COMBO_TRIGGER = 'lt';
export const COMBO_SLOTS = Object.freeze({ a: 'herhaal', y: 'wissel' });
export const COMBO_CTX = Object.freeze(['foot', 'vehicle', 'vehicleManual', 'bus', 'trekker']);
export const STIL_TOT = 1.5;          // m/s: tot deze snelheid telt een voertuig als stilstaand voor een combinatie
export const WISSEL_AFSTAND = 14;     // m van de romp van het huidige voertuig tot de romp van het volgende

// Losse actietoetsen die herhaald mogen worden. Geen beweging (spatie, shift, control), geen menu's (escape, tab, m), geen @-acties.
export const ACTIE_TOETSEN = Object.freeze(['e', 'f', 'h', 'i', 'k', 'l', 'n', 'o', 'p', 'r', 't', 'g', 'v', 'x']);
export const isActieToets = (key) => typeof key === 'string' && ACTIE_TOETSEN.includes(key.toLowerCase());

export const COMBO_TEKST = Object.freeze({
  geenActie: 'Nog geen actie om te herhalen.',
  geenVoertuig: 'Geen ander voertuig in de buurt.',
  nietHier: 'Hier kun je niet van voertuig wisselen.',
});

// Welke combinatie hoort bij deze druk? null: de druk is gewoon een druk. snelheid: die van het voertuig waar je in zit (0 te voet).
export function comboVoor({ ctx, slot, ltHeld, snelheid = 0 } = {}) {
  if (!ltHeld || !COMBO_CTX.includes(ctx)) return null;
  const soort = COMBO_SLOTS[slot];
  if (!soort) return null;
  if (ctx !== 'foot' && Math.abs(Number(snelheid) || 0) > STIL_TOT) return null;
  return soort;
}

// Het geheugen van de laatste actie, per situatie: een actie in een auto is niet dezelfde toets als te voet.
export function maakHerhaal() {
  const per = new Map();
  return {
    onthoud(ctx, key) { if (isActieToets(key)) per.set(ctx, String(key).toLowerCase()); },
    laatste(ctx) { return per.get(ctx) || null; },
    wis() { per.clear(); },
  };
}

// Is dit een voertuig van jezelf (gekocht, de hero-auto)? Alleen daar wissel je met LT + Y naartoe.
export const isEigenVoertuig = (v) => !!v && (v.playerOwned === true || v.isHeroCar === true) && !v.farm && !v.coopBezit;

// Het voertuig waar je naartoe wisselt: het dichtstbijzijnde vrije eigen voertuig binnen WISSEL_AFSTAND van het huidige (romp tot romp bij
// benadering: middelpunten min de halve lengtes), niet het huidige zelf, niet in de lucht of op het water, zonder bestuurder en niet kapot.
// canEnter: de instapregel van het spel (vehicle/enter.js canEnterVehicle).
// eigen: wat voor deze speler een eigen voertuig is (de host en solo: isEigenVoertuig; een gast in Samen spelen: wat hij meenam, zie coopbestuur.js bestuurWissel).
export function volgendVoertuig(vehicles, huidig, canEnter, maxAfstand = WISSEL_AFSTAND, eigen = isEigenVoertuig) {
  if (!huidig || !Array.isArray(vehicles) || typeof canEnter !== 'function') return null;
  const luchtOfWater = (v) => !!(v.isHeli || v.isPlane || v.isBoat || v.isBalloon || v.isTrain);
  if (luchtOfWater(huidig)) return null;
  let best = null, bestD = Infinity;
  for (const v of vehicles) {
    if (!v || v === huidig || !eigen(v) || v.driver || luchtOfWater(v) || !canEnter(v)) continue;
    if (Math.abs((v.z || 0) - (huidig.z || 0)) > 2) continue; // een viaduct erboven is een andere weg
    const d = Math.max(0, Math.hypot(v.x - huidig.x, v.y - huidig.y) - (v.halfLen || 0) - (huidig.halfLen || 0));
    if (d > maxAfstand || d >= bestD) continue;
    bestD = d; best = v;
  }
  return best;
}
