// P28 (robuustheidsaudit B2): de waakhond voor "de speler staat te voet in een voetafdruk zonder interieur".
//
// Wie door een plaatsing vóór de tegels (placenear.js) of een duw in een pand belandt, bleef daar tot hij zelf Vastgelopen koos:
// safety.js ving NaN, vallen en een verdwenen voertuig, maar niet dit. Puur genoeg om zonder wereld te testen: de kaart komt van buiten.
import { buildingAt, tilesIn } from './tileplace.js';
import { inPassage } from './passages.js';

export const PAND_SCANS = 2;   // zoveel opeenvolgende scans (safety.js scant elke 2 s) moet de speler erin staan voor er iets gebeurt

// Staat dit punt echt onder een gebouw (niet in een doorgang, hof of kamer)?
export function inVoetafdruk(map, x, y) {
  const b = buildingAt(map, x, y, 0);
  return !!b && !inPassage(map, b, x, y);
}

// Eén scan. staat: { n } wordt bijgehouden door de aanroeper. Geeft 'weg' (zet de speler naar buiten) of null.
// feiten: { voet (geen voertuig, niet in water), binnen (world.insideBuilding), gz (hoogte boven de grond), bezig (film, menu, ...) }
export function pandScan(staat, map, p, feiten) {
  const geldig = feiten.voet && !feiten.binnen && !feiten.bezig && Math.abs(feiten.gz || 0) < 0.3 && Number.isFinite(p.x) && Number.isFinite(p.y);
  if (!geldig || !tilesIn(map, [[p.x, p.y]], 60) || !inVoetafdruk(map, p.x, p.y)) { staat.n = 0; return null; }
  staat.n = (staat.n || 0) + 1;
  return staat.n >= PAND_SCANS ? 'weg' : null;
}

// Zet de speler naar buiten; geeft de oude en nieuwe plek terug (voor de logregel: elke keer dat dit vuurt is een plaatsingsfout).
export function zetBuiten(map, p) {
  const van = { x: p.x, y: p.y };
  const [x, y] = map.escapeBuilding(p.x, p.y, 0.6);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  return { van, naar: { x, y } };
}
