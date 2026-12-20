import { HERO_PROV_MODELS, HERO_PROV_SITES } from './heroprovincie_sites.js';
import { heroElders } from './herodedupe.js';
import * as HAL from './heroprovincie_hal.js';
import { buildMast, farMast, buildBaken, farBaken } from './heroprovincie_mast.js';
import { lookFor } from './heroprovincie_looks.js';
import { buildTank, farTank, buildSilo, farSilo, buildStack, farStack, buildWatertower, farWatertower } from './heroprovincie_rond.js';

// Hero-landmarks provincie: the registry (docs/LANDMARKS-HERO-PROVINCIE.md). One entry per model (family + size + height); the sites
// (heroprovincie_sites.js, generated from the map data) say where each stands. An entry has the same shape as the city entries of
// heroregistry.js (id, realH, build, far, tri0, tri1, reach) so herolayer3d.js (HeroLOD) takes it as it is; `poly` and `round` are
// the true outline in the model's frame, read by the families through P.
// Samen spelen: static and deterministic; the same data gives the same triangles for every player; nothing goes over the net.

// per family: the builder, the far silhouette, triangle bounds per level and the reach factor (big sites keep the hero level longer)
const FAMILIES = {
  tank: { build: buildTank, far: farTank, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.3 },
  silo: { build: buildSilo, far: farSilo, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.3 },
  stack: { build: buildStack, far: farStack, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.4 },
  watertower: { build: buildWatertower, far: farWatertower, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.2 },
  powerhall: { build: HAL.buildPowerhall, far: HAL.farPowerhall, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.6 },
  boilerhouse: { build: HAL.buildBoilerhouse, far: HAL.farBoilerhouse, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.8 },
  ccgt: { build: HAL.buildCcgt, far: HAL.farCcgt, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.4 },
  datacenter: { build: HAL.buildDatacenter, far: HAL.farDatacenter, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.5 },
  hall: { build: HAL.buildHall, far: HAL.farHall, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.4 },
  tower: { build: HAL.buildTower, far: HAL.farTower, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.4 },
  gemaal: { build: HAL.buildGemaal, far: HAL.farGemaal, tri0: [6000, 60000], tri1: [30, 6500], reach: 1 },
  visafslag: { build: HAL.buildVisafslag, far: HAL.farVisafslag, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.4 },
  expo: { build: HAL.buildExpo, far: HAL.farExpo, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.2 },
  huis: { build: HAL.buildHuis, far: HAL.farHuis, tri0: [1000, 60000], tri1: [30, 6500], reach: 1 },
  mast: { build: buildMast, far: farMast, tri0: [6000, 60000], tri1: [300, 6500], reach: 1.5 },
  baken: { build: buildBaken, far: farBaken, tri0: [1200, 60000], tri1: [100, 6500], reach: 1 },
  hangar: { build: HAL.buildHangar, far: HAL.farHangar, tri0: [6000, 60000], tri1: [30, 6500], reach: 1 },
};
export const PROV_FAMILIES = Object.keys(FAMILIES);

export const PROV_ENTRIES = HERO_PROV_MODELS.filter((m) => FAMILIES[m.fam]).map((m) => {
  const f = FAMILIES[m.fam];
  return {
    id: m.id, keys: [], realH: m.h, fam: m.fam, poly: m.poly, round: m.round, len: m.len, wid: m.wid,
    build: (B, P) => f.build(B, { ...P, poly: m.poly, round: m.round, look: lookFor(m.id, m.fam) }),
    far: (B, P) => f.far(B, { ...P, poly: m.poly, round: m.round, look: lookFor(m.id, m.fam) }),
    // small things start lower, like the small city landmarks (ADR 0077: from 6.000 for small buildings; the smallest houses, bakens and
    // pump stations from 1.000): the floor grows with the footprint, 3 triangles per m2, never above the family's own
    tri0: m.len * m.wid < 6000 ? [Math.min(f.tri0[0], Math.max(1000, Math.round(m.len * m.wid * 3))), f.tri0[1]] : f.tri0, tri1: [Math.min(f.tri1[0], 30), f.tri1[1]], reach: f.reach,
  };
});
const BY_ID = new Map(PROV_ENTRIES.map((e) => [e.id, e]));
export const provEntry = (id) => BY_ID.get(id) || null;
// the sites that have a model (a family may not be built yet)
export const PROV_SITES = HERO_PROV_SITES.filter((s) => BY_ID.has(s.model));
// de plaatsen waar het spel een model zet: niet waar al een hero van een andere groep staat (herodedupe.js; nooit twee modellen op een plek)
export const PROV_SITES_ACTIEF = PROV_SITES.filter((s) => !heroElders(s.x, s.y));
