// Nooit twee heromodellen op een plek: de provinciesites (haven, industrie, energie, masten) geven plaats aan een heromodel van een andere
// groep binnen 15 m (de eerste zeventien, stad 3, hero-steden, stad 2, stations en erfgoed); de provinciesite is de zwakste, want hij staat op een
// plaats uit de kaartdata en niet op een gebouw met een naam (ADR 0090: hero tegen hero beslist de rang, daarna de nabijheid). Puur: alleen data.
import { HERO_FOOTPRINTS } from './herofootprints.js';
import { STAD2_SITES } from './herocity2_data.js';
import { STATION_FOOTPRINTS } from './herostationfootprints.js';
import { ERFGOED_FOOTPRINTS } from './heroerfgoed_index.js';

export const DEDUPE_R = 15;
const PUNTEN = [];
for (const f of HERO_FOOTPRINTS) PUNTEN.push([f.x, f.y]);
for (const s of Object.values(STAD2_SITES)) { const c = s.c || s.cen; if (c) PUNTEN.push([c[0], c[1]]); }
for (const s of STATION_FOOTPRINTS) PUNTEN.push([s.x, s.y]);
for (const s of ERFGOED_FOOTPRINTS) PUNTEN.push([s.x ?? s.cx, s.y ?? s.cy]);

// true: er staat binnen DEDUPE_R al een heromodel van een andere groep
export function heroElders(x, y) {
  for (const p of PUNTEN) if (Math.hypot(p[0] - x, p[1] - y) < DEDUPE_R) return true;
  return false;
}
