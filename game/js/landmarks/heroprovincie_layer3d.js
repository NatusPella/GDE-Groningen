import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { HeroLOD, heroEnabled } from './herolayer3d.js';
import { PROV_SITES_ACTIEF, provEntry } from './heroprovincie_registry.js';

// Hero-landmarks provincie, the scene side (docs/LANDMARKS-HERO-PROVINCIE.md). The hero models of the province (harbour, industry,
// energy, coast) are not tile buildings with a name but sites from heroprovincie_sites.js: this layer puts a HeroLOD (the same four
// levels, budgets and shared materials as the city heroes, herolayer3d.js) on each site near the focus, takes it away again when
// the focus is far, and hides the tile buildings that stand on a site's outline (setBuildingHidden), like the landmark kits do.
// ?perfoff=herolandmarks switches the whole hero layer off, so this one too.
// Samen spelen: the sites are world data (the same for every player); the level a player sees depends on his own camera only.

const MAKE_R = 4200, DROP_R = 5200;      // a HeroLOD exists between these distances from the focus (the far level carries it past 1.5 km)
const COVER_R = 500, COVER_EVERY_MS = 1000;
const SITES = PROV_SITES_ACTIEF;
let group = null;
const live = new Map();                  // site id -> HeroLOD
let coverAt = 0;
const covered = new WeakSet();

const local = (poly, site, x, z) => ({ // a local point of the model onto the map (the same turn herolayer3d.js gives the object)
  x: site.x + x * Math.cos(site.angle) - z * Math.sin(site.angle),
  y: site.y + x * Math.sin(site.angle) + z * Math.cos(site.angle),
});
void local;
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// the tile buildings whose centre lies on the site's outline (the outline grown by 2 m): hidden while the hero model stands
export function coveredBy(site, entry, b) {
  if (!b || !b.pts || b.pts.length < 3) return false;
  let cx = 0, cy = 0;
  for (const p of b.pts) { cx += p[0]; cy += p[1]; }
  cx /= b.pts.length; cy /= b.pts.length;
  const dx = cx - site.x, dy = cy - site.y, c = Math.cos(site.angle), s = Math.sin(site.angle);
  const lx = dx * c + dy * s, lz = -dx * s + dy * c; // into the model's frame
  if (Math.abs(lx) > entry.len / 2 + 3 || Math.abs(lz) > entry.wid / 2 + 3) return false;
  if (entry.round || !entry.poly) return Math.hypot(lx, lz) < Math.min(entry.len, entry.wid) / 2 + 2;
  return inPoly(entry.poly, lx, lz) || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([ox, oz]) => inPoly(entry.poly, lx + ox, lz + oz));
}

function make(site) {
  const entry = provEntry(site.model);
  if (!entry) return null;
  const o = new HeroLOD(entry, { x: site.x, y: site.y, len: site.len, wid: site.wid, angle: site.angle }, null);
  o.userData.siteId = site.id;
  return o;
}

export function dropHeroProvincie(scene) {
  for (const o of live.values()) { if (group) group.remove(o); o.dispose(); }
  live.clear();
  if (group && scene) scene.remove(group);
  group = null;
}

// per frame from scene3d.js; focus { x, y }; hideBuilding: scene3d's setBuildingHidden; map: the world map (buildingsNear)
export function updateHeroProvincie(world, scene, focus, hideBuilding = null) {
  if (!heroEnabled()) { if (group) dropHeroProvincie(scene); return; }
  if (!focus) return;
  if (!group) { group = new THREE.Group(); group.name = 'heroprovincie'; scene.add(group); }
  for (const s of SITES) {
    const d = Math.hypot(s.x - focus.x, s.y - focus.y), have = live.get(s.id);
    if (!have && d < MAKE_R) { const o = make(s); if (o) { live.set(s.id, o); group.add(o); } }
    else if (have && d > DROP_R) { group.remove(have); have.dispose(); live.delete(s.id); }
  }
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (hideBuilding && world && world.map && now - coverAt >= COVER_EVERY_MS) {
    coverAt = now;
    for (const s of SITES) {
      if (Math.hypot(s.x - focus.x, s.y - focus.y) > COVER_R || !live.has(s.id)) continue;
      const e = provEntry(s.model);
      for (const b of world.map.buildingsNear(s.x, s.y, Math.max(e.len, e.wid) / 2 + 6)) {
        if (covered.has(b) || !coveredBy(s, e, b)) continue;
        covered.add(b);
        hideBuilding(b, true);
      }
    }
  }
}

export const heroProvincieCensus = () => ({ sites: SITES.length, live: live.size });
