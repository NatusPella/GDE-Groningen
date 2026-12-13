// PAPI (#1635): vier lampen naast de baan laten zien of je te hoog of te laag aanvliegt. Zuivere functies; de lampen in beeld volgen later.
// Een lamp is wit als je boven zijn hoek zit en rood als je eronder zit. Op de juiste glijhoek zijn er twee wit en twee rood.
export const PAPI_GLIDE_DEG = 3;
export const PAPI_SPREAD_DEG = 0.33;

// hoek (graden) van het vliegtuig boven de drempel: hoogte boven de baan en horizontale afstand tot de drempel
export function approachAngleDeg(height, dist) {
  if (!(dist > 0)) return null;
  return Math.atan2(height, dist) * 180 / Math.PI;
}

// vier waarden, true is wit: [w, w, w, w] te hoog, [r, r, r, r] te laag
export function papiLights(angleDeg, glide = PAPI_GLIDE_DEG, spread = PAPI_SPREAD_DEG) {
  if (typeof angleDeg !== 'number' || !isFinite(angleDeg)) return [false, false, false, false];
  const a = [glide - 1.5 * spread, glide - 0.5 * spread, glide + 0.5 * spread, glide + 1.5 * spread];
  return a.map((t) => angleDeg > t).reverse();
}

// aantal witte lampen als tekst voor de speler
export function papiAdvice(lights) {
  const n = lights.filter(Boolean).length;
  return n === 4 ? 'Te hoog: zak wat' : n === 3 ? 'Een beetje hoog' : n === 2 ? 'Precies goed' : n === 1 ? 'Een beetje laag' : 'Te laag: pas op';
}
