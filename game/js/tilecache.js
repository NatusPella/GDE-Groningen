// Gericht verversen van een cache per kaarttegel (24-11). tileworld.js houdt in map.geoLog bij welke tegel bij welke geoVer
// kwam of ging ([versie, tegelsleutel, ...]); een cache die per tegel ('i,j') bouwt, gooit dan alleen de tegels weg die binnen
// reachM van een gewijzigde tegel liggen, in plaats van alles bij elke geoVer. Puur (geen three.js), zodat
// scripts/tilecache_test.mjs het zonder browser keurt.
import { TILE_M, tileOrigin } from './gdt.js';

// cache: Map met sleutels 'i,j'; log: map.geoLog; since: de geoVer waar de cache bij hoort. Zonder log, of als de log niet tot
// since + 1 teruggaat (hij houdt maar een beperkt aantal wissels vast), gaat alles weg, zoals voorheen.
export function dropStaleTiles(cache, log, since, reachM) {
  if (!log || !log.length || since == null || !(log[0] <= since + 1)) { cache.clear(); return; }
  const r = Math.ceil(reachM / TILE_M);
  for (let n = 0; n < log.length; n += 2) {
    if (log[n] <= since) continue;
    // tileworld.js residentKey: 'i,j', of 'oi,j' voor een overlaytegel
    const [ci, cj] = String(log[n + 1]).replace(/^o/, '').split(',').map(Number);
    if (!Number.isFinite(ci) || !Number.isFinite(cj)) { cache.clear(); return; }
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) cache.delete(`${i},${j}`);
  }
}

// #1588: de afstand van (px, py) tot de cel met sleutel "i,j" van size m. De hoek wordt per sleutel één keer uit de tekst gelezen:
// water- en streekplekken lopen elke 20 beelden alle cellen langs, en het splitsen van ruim duizend sleutels was daar het meeste werk.
const celHoeken = new Map();
export function cellDistance(key, size, px, py) {
  let h = celHoeken.get(key);
  if (!h) celHoeken.set(key, h = key.split(',').map(Number));
  const x0 = h[0] * size, y0 = h[1] * size;
  const dx = px < x0 ? x0 - px : px > x0 + size ? px - x0 - size : 0;
  const dy = py < y0 ? y0 - py : py > y0 + size ? py - y0 - size : 0;
  return dx || dy ? Math.hypot(dx, dy) : 0;
}

// #1588: moet een gebouwde cel (vierkant van size m met de hoek op x0,y0) opnieuw omdat er sinds versie since tegels wisselden? Alleen
// als een gewijzigde tegel binnen reachM van de cel ligt. Geen log, of een log dat niet tot since + 1 teruggaat: opnieuw, zoals
// voorheen. Puur, zodat scripts/tilecache_test.mjs het narekent.
export function cellNeedsRebuild(log, since, ver, x0, y0, size, reachM = 0) {
  if (!(ver > since)) return false;
  if (!Array.isArray(log) || !log.length || since == null || !(log[0] <= since + 1)) return true;
  for (let n = 0; n < log.length; n += 2) {
    if (log[n] <= since) continue;
    const [ci, cj] = String(log[n + 1]).replace(/^o/, '').split(',').map(Number);
    if (!Number.isFinite(ci) || !Number.isFinite(cj)) return true;
    const [ox, oy] = tileOrigin(ci, cj);
    if (ox < x0 + size + reachM && ox + TILE_M > x0 - reachM && oy < y0 + size + reachM && oy + TILE_M > y0 - reachM) return true;
  }
  return false;
}
