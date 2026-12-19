import { hoofdspeler } from './players.js';
import { updateEdgeGuard } from './edgeguard.js';
import { ensureWorldEnds, updateWorldEnds, worldEndSolids, getWorldEndSpots, worldEndDebug, worldEndCount } from './worldends.js';
import { setExtraEggs } from './furniture.js';
import { initVillages, updateVillages, villageSolids, getVillageEggs, villagePrompt, villageSecondary, tryVillageInteract, getVillageSpots, ensureVillages, prepareVillages, villageDebug, villageUse } from './dorpsuitjes.js';
import { getKoeSites, koeCowTo, koeNear, prepareKoeSites } from './pg_koe.js';
import { updateTalk } from './ommelandtalk.js';
import { prepareCountryStations } from './stationtravel.js';
import { prepareShopDoors } from './shops.js';
import { setExtraSolids } from './countryplan.js';
import { updateStadsleven, townSolids, townDebug } from './stadsleven.js';
import { updateFaunaInstances } from './faunainstances3d.js'; // #1460: echte fauna uit GBIF (?perfoff=fauna)
import { updateCityDressing, dressingSolids, cityDressingDebug } from './citydressing3d.js'; // G44: de stad verandert zichtbaar (citystate)

// The Ommeland extras in one place for main.js, prompts.js and spotcheck.js:
// the wereldeinden (worldends.js), the dorpsuitjes (dorpsuitjes.js), the street
// life of the profile towns (stadsleven.js, #67), the turn-back scenes at the edge
// of the world (edgeguard.js, #6) and the
// solid bits of their props. De Koe van Ome Jan runs as a post-game
// challenge (pg_koe.js). Debug: window.__ommeland.

let world = null;
let koeTick = 0;
const solids = [];

// The villages' uitjes and eierballen and the sites of De Koe are picked on the
// tiles round them: in the background after the start, one place at a time,
// each with its tiles loaded for that moment (tileplace.js withTiles).
async function prepareOmmeland(w = world, { koe = false } = {}) {
  if (!w || !w.map.store) return;
  if (koe) await prepareKoeSites(w.map); // anders pas bij nabijheid (koeNear in updateOmmelandFun)
  await prepareCountryStations(w.map);
  await prepareShopDoors(w.map);
  await prepareVillages(w);
}

export function initOmmelandFun(w) {
  world = w;
  if (typeof setTimeout === 'function' && !(typeof window !== 'undefined' && window.__noPrepare)) setTimeout(() => prepareOmmeland(w).catch((e) => console.warn('ommeland placement', e && e.message)), 12000);
  setExtraSolids(solids);
  setExtraEggs(() => (w.map.store ? getVillageEggs(w) : []));
  initVillages(w);
  if (typeof window !== 'undefined') {
    window.__ommeland = {
      prepare: () => prepareOmmeland(world, { koe: true }),
      ends: () => worldEndDebug(), endsFound: () => worldEndCount(),
      towns: () => townDebug(), dressing: () => cityDressingDebug(), villages: () => villageDebug(), use: (name, role) => villageUse(name, role),
      koe: () => { const s = getKoeSites(world.map); return s ? { farm: [Math.round(s.farm.x), Math.round(s.farm.y)], hide: [Math.round(s.hide.x), Math.round(s.hide.y)], dist: Math.round(s.dist) } : null; },
      koeCow: (x, y) => koeCowTo(x, y),
      go: (x, y) => { const p = hoofdspeler(world); if (p.inVehicle) p.exitVehicle(world.map, world); p.x = x; p.y = y; return true; },
    };
  }
}

// The props' solid circles join countryplan.js pushOutOfPlan: every vehicle
// (vehicle.js, damage and impact sound), the camera ray and every walker.
function refreshSolids() {
  solids.length = 0;
  worldEndSolids(solids);
  villageSolids(solids);
  townSolids(solids);
  dressingSolids(solids);
}

// #794: een prop die net gebouwd of gestroomd is, moet meteen botsbaar zijn.
// De drie lijsten samen zijn klein (tientallen cirkels), dus elke frame opnieuw
// samenvoegen kost vrijwel niets; de 4 Hz-poort van #654 gaf nieuwe propjes tot
// 250 ms zonder botsing (7,5 m bij 30 m/s) en de cameraray keek er even door.
export function updateOmmelandFun(dt, w) {
  world = w;
  if (!w.map.store) return;
  ensureWorldEnds();
  if (((koeTick += dt) > 2) && hoofdspeler(w)) { koeTick = 0; const hp = hoofdspeler(w); koeNear(w.map, hp.x, hp.y); }
  updateWorldEnds(dt, w);
  updateVillages(dt, w);
  updateTalk(w);
  updateStadsleven(dt, w);
  updateCityDressing(dt, w);
  updateFaunaInstances(dt, w);
  updateEdgeGuard(dt, w);
  refreshSolids();
}

export function tryOmmelandInteract(w) {
  return tryVillageInteract(w);
}

export function ommelandPrompt(w) {
  return villagePrompt(w);
}

export function ommelandSecondary(w) {
  return villageSecondary(w);
}

// Every fixed point of the extras, for spotcheck.js (all walked to on foot).
export function getOmmelandSpots(w = world) {
  if (!w || !w.map.store) return [];
  const out = [];
  for (const s of getWorldEndSpots()) out.push({ kind: 'wereldeinde', id: s.id, x: s.x, y: s.y });
  ensureVillages(w);
  out.push(...getVillageSpots());
  const k = getKoeSites(w.map);
  if (k) out.push({ kind: 'koe', id: 'schuur', x: k.hide.x, y: k.hide.y });
  return out;
}

