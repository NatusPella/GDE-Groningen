// "Begin hier" in Te doen (#813): welke drie dingen zijn het dichtstbij en nog niet gedaan?
// Puur, zodat de UI en een Node-test dezelfde regel gebruiken. Geen DOM, geen opslag.
//
// Een ding telt mee als het een doel heeft (je kunt erheen of het start), een afstand heeft en
// niet al klaar, later of op slot is. De verhaalstap zelf telt niet mee: die staat al bovenaan.
export function beginHierItems(items, speler, aantal = 3) {
  if (!Array.isArray(items) || !speler) return [];
  const n = Math.max(1, Math.floor(Number(aantal) || 3));
  return items
    .filter((it) => it && it.goal && it.goal !== 'story' && Number.isFinite(it.dist) && !['klaar', 'later', 'slot'].includes(it.status))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, n);
}

// De telling en de eerste aanbeveling als één regel; leeg als er niets meer openstaat.
export function beginHierRegel(items, speler) {
  const open = beginHierItems(items, speler, 9999);
  if (!open.length) return '';
  const eerste = open[0].title || open[0].code || 'iets in de buurt';
  return `Er is hier ${open.length} te doen · eerstvolgende: ${eerste}`;
}
