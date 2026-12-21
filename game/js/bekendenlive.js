// De haken van bekenden.js naar het spel: lezen en schrijven op de eigen opslag van deze speler (een gast schrijft in zijn eigen spel).
// Een kapotte of ontbrekende opslag is geen fout: dan kent niemand je. Zie bekenden.js voor de regels.
import { loadBekenden, saveBekenden, noteMet, metCount } from './bekenden.js';
import { KEYS } from './storagekeys.js';

let injected = null, cache = null, cacheFor = null;
const setBekendenStorage = (s) => { injected = s; cache = null; cacheFor = null; };   // voor tests
const store = () => {
  if (injected) return injected;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
};
function current() {
  const st = store();
  if (cache && cacheFor === st) return cache;
  cache = loadBekenden(st, KEYS.bekenden); cacheFor = st;
  return cache;
}
const bekendCount = (soort, key) => metCount(current(), soort, key);
// Telt een ontmoeting (één per dag) en geeft het aantal VOOR deze ontmoeting terug.
export function noteBekend(soort, key, day) {
  const before = current();
  const n = metCount(before, soort, key);
  const after = noteMet(before, soort, key, day);
  if (after !== before) { cache = after; cacheFor = store(); saveBekenden(store(), KEYS.bekenden, after); }
  return n;
}
// Hoe vaak is deze speler deze bewoner of dit pand tegengekomen (op verschillende dagen)? Zonder te tellen: voor de groetscan.
export const bekendTeller = bekendCount;
