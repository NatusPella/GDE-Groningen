// Plaatsing van de wereldprompts (prompts.js), puur zodat een test hem zonder DOM kan narekenen.

// #1442 (S7): hoeveel een chip omlaag moet om onder de HUD-kaarten bovenin te staan (doel, routekaart, plaatsnaam): alleen kaarten in de
// bovenste helft tellen (de stapel rechtsonder en de minikaart wijken op een andere manier), en nooit verder dan de onderrand.
export function belowTopCards(chip, cards, vh, margin = 8) {
  let dy = 0;
  // een paar rondes: wie onder het doel schuift, kan op de routekaart eronder landen (in welke volgorde de kaarten ook komen)
  for (let ronde = 0, verschoven = true; verschoven && ronde < 4; ronde++) {
    verschoven = false;
    for (const c of cards || []) {
      if (c.bottom > vh / 2) continue;
      if (chip.right <= c.left || chip.left >= c.right || chip.bottom + dy <= c.top || chip.top + dy >= c.bottom + margin) continue;
      dy = c.bottom + margin - chip.top; verschoven = true;
    }
  }
  return Math.max(0, Math.min(dy, vh - 4 - chip.bottom));
}
