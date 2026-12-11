// De streek van een plek voor verkeer en voetgangers (G46, #1499): centrum, stad, industrie, dorp of platteland (simlagen.js). Het
// wijkprofiel (trafficfleet.js wijkProfileAt) kent alleen de stad; daarbuiten beslist de bebouwde kom van de provincieplaatsen
// (worldplaces.js komSoortAt). Puur (geen THREE, geen DOM): scripts/streekat_test.mjs.
//
// Kosten: één antwoord per cel van 60 m, bewaard (zoals wijkProfileAt); de cache gaat leeg zodra de plaatsen of de wijkgrenzen binnenkomen,
// zodat een vroeg antwoord zonder provinciedata niet blijft hangen.
//
// Samen spelen: het verkeer en de voetgangers zijn van de wereld van wie het spel opende; een gast ziet ze via de snapshot.
import { wijkProfileAt } from './trafficfleet.js';
import { districtAt, districtBoundsLoaded } from './districtat.js';
import { komSoortAt, worldPlaceList } from './worldplaces.js';
import { streekVoor } from './simlagen.js';

const CEL = 60;
const cache = new Map();
let stempel = '';

// -> { key: het wijkprofiel, streek }
export function simStreekAt(map, x, y) {
  const s = `${worldPlaceList().length}|${districtBoundsLoaded() ? 1 : 0}`;
  if (s !== stempel) { stempel = s; cache.clear(); }
  const k = Math.floor(x / CEL) + ',' + Math.floor(y / CEL);
  let r = cache.get(k);
  if (r) return r;
  const prof = wijkProfileAt(map, x, y);
  const kom = komSoortAt(x, y);
  const inStad = kom != null && kom !== 'city' && !!districtAt((map && map.meta && map.meta.neighbourhoodPoints) || [], x, y);
  r = { key: prof.key, streek: streekVoor(prof.key, kom, inStad) };
  if (cache.size >= 8192) cache.clear(); // een lange rit raakt duizenden cellen
  cache.set(k, r);
  return r;
}
