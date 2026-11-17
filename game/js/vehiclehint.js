// #985 punt 46: een voertuig dat klem zit tussen muren of op een helling had alleen "Vastgelopen?
// Zet me vrij" in het pauzemenu. Wie blijft gas geven zonder te bewegen, kreeg geen enkele hint en
// zat te duwen tegen een muur zonder te weten dat er een uitweg is.
//
// Puur: de speler geeft per frame door of er gas is en hoe snel het voertuig gaat; deze module
// beslist of de hint moet komen. Eén keer per vastloop-situatie, en opnieuw zodra je weer rijdt.
export const STUCK_AFTER_S = 4;      // seconden gas zonder bewegen voordat we het zeggen
export const STUCK_MIN_KMH = 2;      // hieronder telt het voertuig als stilstaand
const KMH = 3.6;

export function maakStuckStand() { return { t: 0, hinted: false }; }

// Geeft `true` op het moment dat de hint moet verschijnen. `gas` is de echte gasinvoer van de
// speler (niet de throttle van een automaat of een agent), `speed` de snelheid in m/s.
export function stepStuck(stand, { gas = false, speed = 0, dt = 0 } = {}) {
  if (!stand || !(dt > 0)) return false;
  const stil = Math.abs(Number(speed) || 0) * KMH < STUCK_MIN_KMH;
  const duwt = !!gas && stil;
  stand.t = duwt ? stand.t + dt : 0;
  if (!duwt) { stand.hinted = false; return false; }
  if (stand.t >= STUCK_AFTER_S && !stand.hinted) { stand.hinted = true; return true; }
  return false;
}

// De regel die de speler leest: zegt wat er aan de hand is en waar de uitweg zit.
export const STUCK_TEKST = 'Blijf je steken? {ESC} › Spel › Overzicht heeft "Vastgelopen? Zet me vrij".';
