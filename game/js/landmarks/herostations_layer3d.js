import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { HeroLOD, heroEnabled } from './herolayer3d.js';
import { siteEntry } from './herostations_registry.js';
import { STATION_SITES } from './herostations_sites.js';
import { platformSets } from './herostations_platform.js';

// Stations-hero: the free-standing station objects (docs/STATIONS-HERO.md), the ones that have no building to be carried by:
//   - platform sets on the platform strips of the map (a canopy, clock, benches, lamps and signs, at the platform's own top height),
//   - bus shelters at the bus junctions and park and ride sites, kiosks and bike stores at the larger stations (herostations_sites.js).
// One HeroLOD each, in the same four levels and under the same budgets as every hero (herolayer3d.js). Samen spelen: static and
// deterministic, built from the map and the site table; nothing is sent, every player has the same ones. ?perfoff=herolandmarks: none.
export function buildStationSites(rows) {
  if (!heroEnabled()) return null;
  const g = new THREE.Group();
  g.name = 'stationsplekken';
  const mk = (type, style, s) => {
    const e = siteEntry(type, style, s.h);
    const o = new HeroLOD(e, { x: s.x, y: s.y, len: s.len, wid: s.wid, angle: s.angle, y0: s.y0 || 0 }, null);
    o.updateMatrixWorld(true);
    g.add(o);
  };
  for (const s of platformSets(rows)) mk('perronset', { cast: false }, s);
  for (const s of STATION_SITES) mk(s.type, s.style || {}, s);
  return g.children.length ? g : null;
}

// A hero bus shelter stands within r m of this point? bushalte.js then leaves its own plain roof-and-glass shelter out there (no two shelters
// on one stop). false when the heroes are off (?perfoff=herolandmarks): the old shelter stays then.
let ABRI = null;
export function heroAbriNear(x, y, r = 3.5) {
  if (!heroEnabled()) return false;
  if (!ABRI) ABRI = STATION_SITES.filter((s) => s.type === 'busoverkapping');
  for (const s of ABRI) if (Math.abs(s.x - x) < r + 4 && Math.abs(s.y - y) < r + 4) {
    // the distance to the shelter's rectangle (8 x 2.6 m, turned by its angle)
    const c = Math.cos(s.angle), sn = Math.sin(s.angle), dx = x - s.x, dy = y - s.y;
    const u = Math.abs(c * dx + sn * dy) - s.len / 2, v = Math.abs(-sn * dx + c * dy) - s.wid / 2;
    if (Math.hypot(Math.max(u, 0), Math.max(v, 0)) < r) return true;
  }
  return false;
}
// the game's old halt shelter on a country platform (stationtravel.js): left out when the platform sets stand there
export const oudeKapAan = () => !heroEnabled();
