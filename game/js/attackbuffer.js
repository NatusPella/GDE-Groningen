// Aanvalsbuffer (A023): een klik die net vóór het einde van de afkoeltijd valt, gaat niet verloren maar wordt uitgevoerd zodra het wapen
// weer kan. Zonder buffer telt alleen een knop die op dat moment nog ingedrukt is; wie in het ritme van de slagen tikt, miste slagen en brak
// de reeks (combat.js). De tik wordt BUFFER_S onthouden, de knop vasthouden werkt zoals altijd. Pure rekenkern: geen DOM.
// Samen spelen: lokaal bij elke speler, het is zijn eigen invoer; de uitslag van een slag of schot loopt zoals altijd.
export const BUFFER_S = 0.15;

export function maakAanvalsbuffer() {
  let was = false;
  let tot = -Infinity;
  return {
    // down: is de knop nu ingedrukt, nu: speltijd in seconden. True als er een aanval gewenst is (vast of net getikt).
    wil(down, nu) {
      if (down && !was) tot = nu + BUFFER_S;
      was = !!down;
      return !!down || nu <= tot;
    },
    verbruik() { tot = -Infinity; },
    wis() { tot = -Infinity; was = false; },
  };
}
