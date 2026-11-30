// Het rangmoment aan het eind van een dienst (story.js, GOALS.dienst; H6, H7, H8, H10): de scene speelt precies één keer, en alleen als het kalm is.
// Is er op het moment dat het laatste rondje klaar is een missie, film, verhaal of respawn bezig, dan wacht de stap tot het kalm is in plaats van de scene
// voorgoed over te slaan (AI-review 30-11). `speel(id)` start de scene; `b` is de stapstaat (b.rangGespeeld wordt bewaard met de stap).
// Geeft true zodra de stap af mag: de scene is gespeeld (of er is er geen) en het is weer kalm.
export function dienstRang(b, g, busy, speel) {
  if (g && g.rang && !b.rangGespeeld) {
    if (busy) return false;
    b.rangGespeeld = true;
    speel(g.rang);
    return false;
  }
  return !busy;
}
