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
