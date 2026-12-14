// De beginfase van een verkeerslicht (#1605 bevinding 23): afgeleid van de speeltijd en een hash van de plek, niet van Math.random.
// Een tegel met lichten die laadt of verdwijnt geeft dus niet elke keer een nieuwe, willekeurige fase, en host en gast zien
// dezelfde stand. Pure functie, node-veilig (scripts/lightphase_test.mjs).
export function plekHash(x, y) {
  let h = 2166136261 ^ (Math.round(x * 2) | 0);
  h = Math.imul(h, 16777619) ^ (Math.round(y * 2) | 0);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296; // 0 tot 1
}

// De tijd in de cyclus (0 tot cycle) voor een regelaar op (x, y) op speeltijd `tijd` (seconden).
export function startFase(x, y, cycle, tijd) {
  if (!(cycle > 0)) return 0;
  const t = Number.isFinite(tijd) && tijd > 0 ? tijd : 0;
  return (plekHash(x, y) * cycle + t) % cycle;
}
