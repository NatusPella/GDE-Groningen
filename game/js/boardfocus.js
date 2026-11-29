// 29-11 (instappen): welke E-actie wint als een voertuig en iets anders (praten, oppakken, winkel,
// straatleven) tegelijk binnen bereik zijn? Puur, zonder DOM en zonder THREE (scripts/boardfocus_test.mjs).
// Regel: staat de speler vlak naast de romp, of kijkt hij naar het voertuig en staat hij er dichtbij,
// dan wint instappen. Anders blijft de volgorde van de andere handlers zoals ze was.
// Samen spelen: lokaal per speler; een gast stapt in via dezelfde vindregel (coopbestuur.js), de
// bestaande netwerkberichten blijven ongewijzigd.
export const FOCUS_ADJACENT = 1.0;   // m vanaf de romp: altijd het voertuig
export const FOCUS_FACING = 1.7;     // m vanaf de romp: het voertuig als de speler ernaar kijkt
export const FOCUS_ANGLE = 1.0;      // rad: "kijkt ernaar" (ruim 57 graden)

// Voertuigen met een eigen instapverhaal (trein, tram, heli, vliegtuig) doen niet mee.
export function vehicleCanTakeFocus(v) {
  return !!v && !v.isTrain && !v.isTram && !v.isHeli && !v.isPlane;
}

// dist: afstand tot de romp (distToVehicleBody); angleOff: hoek tussen kijkrichting en voertuig (0..PI).
export function vehicleWinsFocus(dist, angleOff) {
  if (!(dist >= 0)) return false;
  if (dist <= FOCUS_ADJACENT) return true;
  return dist <= FOCUS_FACING && angleOff <= FOCUS_ANGLE;
}
