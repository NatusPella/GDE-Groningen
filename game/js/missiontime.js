// #985 punt 15: waarschuwen als de missietijd bijna op is. Puur, zodat de missielus en de
// test dezelfde regel gebruiken; de missielus roept dit per frame aan en toont de tekst.
export const TIME_WARN_STEPS = [30, 10];

// Het aantal seconden dat nu gehaald is, of null als er niets te waarschuwen valt. `vorige` is
// de kleinste grens die al gemeld is (Infinity bij de start van een missie), zodat elke grens
// precies één keer klinkt, ook als een frame van 40 naar 5 seconden springt.
export function timeWarning(left, vorige = Infinity, stappen = TIME_WARN_STEPS) {
  if (!Number.isFinite(left) || left <= 0) return null;
  const geraakt = stappen.filter((g) => left <= g).sort((a, b) => a - b);
  const volgende = geraakt[0];
  return volgende == null || volgende >= vorige ? null : volgende;
}
