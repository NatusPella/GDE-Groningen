// Schadevrije kilometers (#1628, audit voertuigen B11): wie zijn eigen voertuig heel houdt krijgt er iets voor terug. Elke vijf kilometer
// zonder dat de gezondheid van het voertuig daalt geeft een klein bedrag van de verzekering (Verzekering Zonder Kras, verzonnen);
// de teller begint opnieuw zodra het voertuig schade oploopt, en een voertuig dat in de garage of de sloop belandt telt niet mee. Geen
// straf: wie schade rijdt, mist de bonus en dat is het. Per speler: de teller hoort bij de bestuurder van zijn eigen voertuig.
// Puur: de aanroeper geeft de snelheid, de gezondheid en de tijdstap; er is geen wereld of klok nodig.
export const SCHADEVRIJ_KM = 5;       // zoveel km zonder schade voor een uitkering
export const SCHADEVRIJ_EURO = 5;     // een uitkering
export const SCHADEVRIJ_MAX_S = 2;    // een tijdstap boven deze waarde (laden, pauze) telt niet als gereden afstand
export const SCHADE_MARGE = 0.5;      // zoveel gezondheid weg is schade (afrondingsruis niet)

export const SCHADEVRIJ_TEKST = 'Verzekering Zonder Kras: vijf kilometer zonder schade';

// st is de eigen staat van de bestuurder: { m (meters sinds de laatste schade), gezond (laatst geziene gezondheid), totaalKm }.
// Geeft het bedrag dat nu wordt uitgekeerd (0 meestal).
export function stapSchadevrij(st, dt, { speed = 0, health = 100 } = {}) {
  if (!st || !(dt > 0)) return 0;
  const h = Number.isFinite(health) ? health : 100;
  if (Number.isFinite(st.gezond) && h < st.gezond - SCHADE_MARGE) st.m = 0; // schade: de teller begint opnieuw
  st.gezond = h;
  if (dt > SCHADEVRIJ_MAX_S) return 0;
  const v = Math.abs(Number(speed) || 0);
  if (!Number.isFinite(v)) return 0;
  st.m = (st.m || 0) + v * dt;
  if (st.m >= SCHADEVRIJ_KM * 1000) {
    st.m -= SCHADEVRIJ_KM * 1000;
    st.totaalKm = (st.totaalKm || 0) + SCHADEVRIJ_KM;
    return SCHADEVRIJ_EURO;
  }
  return 0;
}
// De staat verdwijnt als de speler uitstapt of een ander voertuig neemt: dit is wat de aanroeper bij het wisselen doet.
export const resetSchadevrij = (st) => { if (st) { st.m = 0; st.gezond = undefined; } };

// De preek bij een rokende auto (#1628, audit voertuigen B17): de politie merkte alleen een opgevoerde brommer op. Rijd je in je eigen
// voertuig dat al rookt langs een agent, dan houdt die een korte preek: een woord, geen boete en geen ster (satire, geen straf).
// Eén keer per voertuig, daarna pas weer na PREEK_PAUZE_S. Puur, de aanroeper weet of een agent kijkt.
export const ROOK_GEZONDHEID = 40;   // dezelfde grens als de rook uit de motorkap (fx3d.js)
export const PREEK_PAUZE_S = 240;
export const PREEK_TEKST = [
  'Agent: Meneer, uw auto rookt. Dat is geen sfeerrook. Naar de garage ermee.',
  'Agent: Uw motor staat in de fik van schaamte. Laat er eens naar kijken.',
  'Agent: Ik schrijf niets op, maar die rook hoort er niet bij. Garage, nu.',
];
// st is de staat per bestuurder: { tot (de tijd waarvoor het stil blijft), n (hoeveel preken al) }. Geeft de tekst of null.
export function preekStap(st, nu, { health = 100, agentKijkt = false, kapot = false } = {}) {
  if (!st || kapot || !agentKijkt || !(health > 0) || health > ROOK_GEZONDHEID) return null;
  if (nu < (st.tot || 0)) return null;
  st.tot = nu + PREEK_PAUZE_S;
  const t = PREEK_TEKST[(st.n || 0) % PREEK_TEKST.length];
  st.n = (st.n || 0) + 1;
  return t;
}
