import { pointInPolygon } from './util.js';
import { insideBuilding } from './buildinghit.js';
import { trimPathEnd, trimPathStart } from './pathlane.js';
import { gridItems } from './spatialgrid.js';
import { hoofdspeler } from './players.js';
import { getHorecaForRender } from './horeca.js';
import { getShopsForRender } from './shops.js';
import { nearestRepairSite } from './garages.js';
import { getGoal, setGoal, clearGoal, goalTarget, missionOnMap, stageNavPoint } from './goal.js';
import { roadAllowed, oneWayFor } from './roadaccess.js';
import { airArrival } from './airguide.js';
import { boatRoute, boatTrip, trainTrip, airRoute, etaSeconds, polyLength } from './travelroute.js';
import { getSharedNet, planVaarRoute, airOfKind, nearestReachable } from './vaarnet.js';
import { getWaterIndex, waterClearance } from './waterindex.js';
import { roadZAt } from './elevation.js';
import { isInWater, WATER_Y } from './util.js';
import { getHelipads } from './heliflight.js';
import { roadNetReady, roadGraphBuilt, roadGraphVersion, snapRoad, roadCostsFor, roadPath, roadPathToNode, roadPathFromNode, nodeXY, gatewayCandidates } from './roadgraph.js';
import { playerBusy } from './busy.js';
import { walkPathHook } from './latehooks.js';
import { simKernelOn, routingHeap } from './simkernelbridge.js';
import { astarCsrWasm } from './wasm/graphwasm.js';
import { poiLayerPlace, poiLayerPlaces } from './facilities.js';
import { mayBuildGraph } from './graphgate.js';
import { createTtlCache } from './ttlcache.js';
import { graphBuildSteps, runSteps } from './pathgraphbuild.js';

const STRAY_M = 25;
// the further from the route you may stray before it is redone, per way of travel
const STRAY_BY_MODE = { walk: 20, bike: 22, drive: 25, boat: 45, ov: 60, fly: 120 };
// a snap on the other level (bridge or below it) costs this many metres of distance
const LEVEL_PEN_START_M = 40;
const LEVEL_PEN_TARGET_M = 12;
const LEVEL_SPLIT_M = 2.5;
// driving with the motorways avoided: a motorway metre counts this many
const MOTORWAY_AVOID = 8;
const TELEPORT_M = 150;
const MIN_RECOMPUTE_S = 2;
const REACH_M = 8;
const SNAP_MAX_M = 480;
// road pieces this much further than the nearest one are as good a place to start or end on
const SNAP_TIE_M = 0.3;
const SNAP_TIE_MAX = 6;
// a way to a car-free goal that comes close over the streets may be this much longer than the one to the nearest street
const MIXED_DETOUR_MAX = 1.3;
const MIXED_DETOUR_SLACK_M = 50;
// a point further than this from a city street is out in the province (roadgraph.js)
const CITY_SNAP_OK_M = 150;
const GATEWAY_BAND_M = 700;
const GATEWAY_CELL_M = 60;
const GATEWAY_TRIES = 6;
// out in a field the route starts (or ends) at the nearest country road
const COUNTRY_SNAP_M = 3000;
// a point this close to a country road (and no closer to a city street) is on it
const COUNTRY_ON_M = 30;
// a city street this close is so surely under the point that the country graph isn't asked
const CITY_SURE_M = 25;

let graph = null;
// #754: de graaf hangt aan de wegen en de gebouwen van de kaart, niet aan map.geoVer
// (dat bij elke tegel-add/drop stijgt): een tegel met alleen bomen, groen of water
// laat hem staan. En tijdens een streamburst houdt hij de oude graaf: een herbouw
// kost ~300 ms op de echte stadswereld, dus die wacht tot de tegelwachtrij leeg is
// en gebeurt daarna hooguit één keer per seconde.
const GRAPH_REBUILD_MIN_S = 1;
// een bestaande graaf wordt per beeld in porties van dit budget (ms) opnieuw gebouwd in plaats van ~250 ms achter elkaar (#1008)
const GRAPH_STEP_MS = 4;
// #804: tussen twee tegelwissels is de wachtrij even leeg; dan bouwde de graaf
// toch, elke seconde opnieuw, terwijl de lagen zo weer veranderden. Wacht daarom
// tot de wegen/gebouwenlagen een moment stil zijn (1 s) en bouw dan één keer;
// graphgate.js regelt de cadans en de bovengrens van 4 s.
let graphBuiltAt = -Infinity;
let staleKey = '';
let staleAt = -Infinity;
const tileWorkPending = (map) => !!(map.tileQueue && (map.tileQueue.size || (map._tileJobs && map._tileJobs.size)));
function graphStale(map) {
  if (!graph || graph.map !== map) return true;
  return graph.roadVer !== (map._roadVer || 0) || graph.buildingVer !== (map._buildingVer || 0);
}
// budgetMs: updateRouting bouwt een bestaande graaf per beeld in porties (pathgraphbuild.js); wie nu een graaf nodig heeft
// (een routevraag) maakt een lopende bouw achter elkaar af.
function ensureGraph(map, budgetMs = Infinity) {
  if (!graphStale(map)) return;
  const now = performance.now();
  const key = (map._roadVer || 0) + ':' + (map._buildingVer || 0);
  if (key !== staleKey) { staleKey = key; staleAt = now; }
  if (graph && graph.map === map) {
    // Tijdens de openingsmontage is er geen route nodig (geen HUD-route, geen
    // kaartklik); de camera springt van plek naar plek, dus de laagversies
    // veranderen steeds en een herbouw van ~0,3 s zou elke shotwissel hangen.
    // De oude graaf blijft bruikbaar; na de montage bouwt hij één keer opnieuw.
    if (typeof document !== 'undefined' && document.body && (document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud'))) return;
    if (tileWorkPending(map)) return; // nog midden in de stroom: de oude graaf is goed genoeg
    if (!mayBuildGraph({ now, builtAt: graphBuiltAt, staleAt })) return; // wacht tot de lagen stil zijn, met cadans en bovengrens
  }
  if (stepGraphBuild(map, graph && graph.map === map ? budgetMs : Infinity)) graphBuiltAt = performance.now();
}
// Up to three routes at once, each its own colour (hud_panel ROUTE_COLORS):
// the player's own goal (goal.js, purple), the objective (an active mission
// or the story yellow, a bijbaan orange) and the care route (pink: food when
// you're hurt, a garage when your OWN vehicle is damaged). Priority: an
// active bijbaan or mission, then the goal, then the story step, then the
// post-game guide. The primary one (getActiveRoute) drives the 3D ribbon
// and the route chip; map and minimap draw them all (getRoutes).
const slots = { user: newSlot(), objective: newSlot(), care: newSlot() };
let route = null;
function newSlot() { return { route: null, key: '', at: -Infinity }; }

const CARE_HURT = 35;
const CARE_HEALED = 50;
const CARE_DAMAGED = 55;
const CARE_FIXED = 90;
const HEAL_SHOPS = new Set(['snack', 'super']);
let care = null;
let careDismissed = null;
const stats = { buildMs: 0, lastMs: 0, maxMs: 0, avgMs: 0, runs: 0, nodes: 0, driveEdges: 0, walkEdges: 0, lastSettled: 0 };

const isDrivable = (road) => road.cat !== 'foot' && road.cat !== 'cycle' && !road.busOnly && roadAllowed(road, 'auto') !== false;
// Driving routes stay on the carriageway: parking aisles and tracks only
// when they really shortcut, footpaths and cycle paths only for the last
// stretch to a car-free target (the mixed graph), never as a shortcut.
const SERVICE_COST = 2.5;
const OFFROAD_COST = 15;
const STEPS_COST = 60;
// no walking along (and so no crossing of) the ring and motorways
// and the one-way ramps; a two-way viaduct (the Hereweg over the tracks) is walkable
const MOTORWAY_TYPES = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link']);
const isWalkable = (road) => roadAllowed(road, 'lopen') !== false && !road.busOnly && !(road.z && road.cat === 'major' && (road.oneway || MOTORWAY_TYPES.has(road.type)));
// by bike: no motorways, footways or steps (roadaccess.js), no bus lanes
const isBikeable = (road) => roadAllowed(road, 'fiets') !== false && !road.busOnly && !(road.z && road.cat === 'major' && MOTORWAY_TYPES.has(road.type));
const BIKE_COST = { cycle: 0.8, minor: 1.15, normal: 1, major: 1.8, foot: 1.4 };
// Some OSM footways/service roads cross building footprints (passages,
// courtyards); still usable, but routes should strongly prefer streets.
const SOFT_COST = 1.25;
const SOFT_ROAD_COST = 1.6;
const THROUGH_BUILDING_COST = 8;
// Straight connectors from the player/target to the road network are only
// drawn when short; longer ones would cut through blocks.
const CONNECTOR_MAX_M = 15;

export { insideBuilding };

// Steekt het stuk van a naar b een gebouw in? Voor de graaf: drie punten op de
// lijn (0,25 / 0,5 / 0,75) is genoeg om een weg die dwars door een blok loopt
// duur te maken; een weg die de gevel maar schampt (het Museumeiland onder het
// museum, een poort) mag geen achtvoudige straf krijgen, want dan gaat de
// router er onnodig omheen (#119, #320).
export function throughBuilding(map, ax, ay, bx, by) {
  return throughBuildingHits(map, ax, ay, bx, by) > 0;
}

// Hoeveel van de steekproeven valt in een gebouw? Een schampende weg (1 van 3: het Museumeiland onder het museum) blijft het
// achtvoudige; een weg dwars door het pand (2 of meer, of een kort stuk dat er helemaal in ligt) telt voor de graaf veel zwaarder
// (pathgraphbuild.js: THROUGH_DEEP_FACTOR). Zo loopt de route niet door een gevel zonder dat de schampende wegen verdwijnen (21-11).
export function throughBuildingHits(map, ax, ay, bx, by) {
  const short = Math.hypot(bx - ax, by - ay) <= 6;
  const samples = short ? [0.5] : [0.25, 0.5, 0.75];
  let hits = 0;
  for (const t of samples) {
    if (insideBuilding(map, ax + (bx - ax) * t, ay + (by - ay) * t)) hits++;
  }
  return short && hits ? 2 : hits;
}

// Raakt de lijn van a naar b ergens een gevel? Voor de stukken die de kaart
// tekent en die de router niet zelf plant (de laatste meters van en naar de
// speler, en de stippellijn als er geen weg is): daar telt elk punt, om de
// meter, want zo'n lijn van 15 m kan met drie steekproeven net langs een hoek
// glippen en dan loopt hij alsnog door het gebouw (#502).
export function lineHitsBuilding(map, ax, ay, bx, by) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (insideBuilding(map, ax + (bx - ax) * t, ay + (by - ay) * t)) return true;
  }
  return false;
}

// Raakt de lijn van a naar b een kerkhof? (#930) De kaart kent kerkhoven als
// groenvlak (green.kind 'cemetery'); een route hoort er niet dwars over heen,
// ook niet als die toevallig de kortste is. Om de 2 m een punt is genoeg: een
// kerkhof is tientallen meters breed.
export function lineHitsCemetery(map, ax, ay, bx, by) {
  if (!map || typeof map.greenNear !== 'function') return false;
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    for (const g of map.greenNear(x, y, 0.5)) {
      if (g && g.kind === 'cemetery' && g.pts && pointInPolygon(x, y, g.pts)) return true;
    }
  }
  return false;
}

// Mag de route een rechte lijn van de weg naar het doel trekken? Alleen als het
// stuk kort is en niet door een gebouw of over een kerkhof gaat (#930): de
// speler ziet de lijn en wil die op de weg houden, niet over de graven.
export function targetLeadAllowed(map, ax, ay, bx, by) {
  if (Math.hypot(bx - ax, by - ay) > CONNECTOR_MAX_M) return false;
  if (lineHitsBuilding(map, ax, ay, bx, by)) return false;
  return !lineHitsCemetery(map, ax, ay, bx, by);
}

// De gebouwtoets per wegsegment (drie steekproeven per segment, de hoofdkost van een herbouw) wordt per weg onthouden
// (road._tb) zolang er geen gebouw bij of af kwam binnen het omhullende vlak van de weg: tileworld.js legt de gebouwen
// van elke tegelwissel vast in map._buildingDelta, home.js zet map._tbEpoch op bij een gewijzigd gebouw. Zelfde uitkomst
// als altijd opnieuw toetsen; de eerste bouw vult de cache. Zie docs/PERF-WEGINDEX-21-11.md.
export const throughStats = { hit: 0, miss: 0, invalidated: 0 };
function syncThroughCache(map) {
  const epoch = map._tbEpoch || 0;
  const d = map._buildingDelta;
  map._buildingDelta = [];
  const overflow = !!map._buildingDeltaOverflow; // de lijst liep over (tileworld.js BUILDING_DELTA_MAX): alles opnieuw toetsen
  map._buildingDeltaOverflow = false;
  if (!d || overflow || map._tbMapEpoch !== epoch) { map._tbMapEpoch = epoch; map._tbStamp = (map._tbStamp || 0) + 1; return; } // niets onthouden dat nog klopt: alles opnieuw
  for (const b of d) {
    if (!b.bounds) continue;
    const [x0, y0, x1, y1] = b.bounds;
    for (const r of map.roadsNear((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + 12)) {
      if (r._tb) { r._tb = null; throughStats.invalidated++; }
    }
  }
}
function throughOf(map, road, i, ax, ay, bx, by) {
  let c = road._tb;
  if (!c || c.stamp !== map._tbStamp || c.map !== map || c.f.length !== road.pts.length - 1) c = road._tb = { map, stamp: map._tbStamp, f: new Int8Array(road.pts.length - 1) };
  const v = c.f[i];
  if (v) { throughStats.hit++; return v - 1; } // onthouden als 1 + het aantal treffers
  throughStats.miss++;
  const t = throughBuildingHits(map, ax, ay, bx, by);
  c.f[i] = 1 + t;
  return t;
}

const GRAPH_HOOKS = {
  isDrivable, isWalkable, isBikeable, oneWayFor,
  throughOf: null, // per bouw: kent de kaart
  consts: { THROUGH_DEEP_FACTOR: 5, SOFT_COST, SOFT_ROAD_COST, THROUGH_BUILDING_COST, SERVICE_COST, OFFROAD_COST, STEPS_COST, MOTORWAY_AVOID, BIKE_COST, MOTORWAY_TYPES },
};
// De bouw is hervatbaar (pathgraphbuild.js): een lopende bouw staat hier tot hij klaar is of de lagen veranderden.
let pendingBuild = null;
function startGraphBuild(map) {
  const t0 = performance.now();
  // platte testkaarten zonder raster vallen terug op hun eigen wegenlijst
  const graphRoads = map.orderedRoads ? map.orderedRoads() : map['roads'] || [];
  syncThroughCache(map);
  // now: de bouwstappen houden zich ook aan een tijdslimiet, niet alleen aan een aantal wegen (pathgraphbuild.js STEP_MS, onderdoor-hapering 19-12)
  const hooks = { ...GRAPH_HOOKS, throughOf: (road, i, ax, ay, bx, by) => throughOf(map, road, i, ax, ay, bx, by), now: () => performance.now() };
  // de versies van het begin: verandert er tijdens de bouw iets, dan is de nieuwe graaf meteen weer verouderd en volgt een nieuwe bouw
  return { map, graphRoads, gen: graphBuildSteps(graphRoads, hooks), roadVer: map._roadVer || 0, buildingVer: map._buildingVer || 0, ms: performance.now() - t0, steps: 0 };
}
function installGraph(b, value) {
  graph = {
    map: b.map,
    // (#754) de laagversies waarop deze graaf gebouwd is, niet geoVer: zie ensureGraph
    roadVer: b.roadVer,
    buildingVer: b.buildingVer,
    roadList: b.graphRoads, // #314: de wegen uit het raster, niet uit de (sparse) arraylaag
    ...value,
    g: new Float64Array(value.N),
    prev: new Int32Array(value.N),
    seen: new Uint32Array(value.N),
    done: new Uint32Array(value.N),
    stamp: 0,
  };
  stats.buildMs = b.ms;
  stats.nodes = value.N;
  stats.driveEdges = graph.drive.to.length;
  stats.walkEdges = graph.walk.to.length;
  stats.steps = b.steps;
}
// Draait de bouw tot het budget (ms) op is (Infinity: tot hij klaar is). Geeft true als de graaf nu klaar is.
function stepGraphBuild(map, budgetMs) {
  if (pendingBuild && (pendingBuild.map !== map || pendingBuild.roadVer !== (map._roadVer || 0) || pendingBuild.buildingVer !== (map._buildingVer || 0))) {
    // de lagen veranderden tijdens de bouw: wat al klaar is klopt niet meer, dus een nieuwe bouw
    stats.restarts = (stats.restarts || 0) + 1;
    pendingBuild = null;
  }
  const b = pendingBuild || (pendingBuild = startGraphBuild(map));
  const r = runSteps(b.gen, budgetMs);
  b.ms += r.ms; b.steps += r.steps;
  if (!r.done) return false;
  pendingBuild = null;
  installGraph(b, r.value);
  return true;
}

// Prefers the largest connected component so a stray, unconnected way near
// the point can't make the whole route fail. kind: 'walk' | 'bike' | 'drive'
// (true/false kept for drive/walk). lvl: { z, pen } the height the point is
// at; a road on the other level (the bridge, or the street under it) counts
// pen metres further away, so a waypoint clicks onto the right one.
// clear: alleen wegpunten waarvan de rechte lijn naar (x, y) geen gevel raakt (clearLead hieronder).
function snapToRoad(map, x, y, kind, lvl = null, outside = true, clear = false) {
  kind = kind === true ? 'drive' : kind === false ? 'walk' : kind;
  const cc = kind === 'drive' ? graph.driveComp : kind === 'bike' ? graph.bikeComp : graph.walkComp;
  const usable = kind === 'drive' ? isDrivable : kind === 'bike' ? isBikeable : isWalkable;
  let fallback = null, fallbackD = Infinity;
  // Een punt binnen een gevel (het doel dat je aanklikte ligt in een gebouw, of
  // de dichtstbijzijnde "weg" is een voetpad dwars door een hal) is pas de laatste
  // keus: de route moet op straat eindigen, niet in de muur. Zo blijft de lijn
  // buiten het gebouw en wandel je het laatste stuk zelf (#502).
  let inBest = null, inBestD = Infinity, inTies = [];
  for (let r = 30; r <= SNAP_MAX_M; r *= 2) {
    let best = null, bestD = r;
    const ties = [];
    for (const road of map.roadsNear(x, y, r)) {
      if (!usable(road)) continue;
      const rn = graph.roadNodes.get(road);
      // a streamed tile's road is the road graph's (roadgraph.js), not the city graph's
      if (!rn) continue;
      const inMain = cc.comp[rn[0]] === cc.main;
      const p = road.pts, Z = road.z;
      for (let i = 0; i < p.length - 1; i++) {
        const ax = p[i][0], ay = p[i][1], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay;
        const l2 = dx * dx + dy * dy;
        let t = l2 > 1e-9 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = ax + dx * t, cy = ay + dy * t;
        let d = Math.hypot(cx - x, cy - y);
        if (lvl) {
          const rz = Z ? Z[i] + (Z[i + 1] - Z[i]) * t : 0;
          if (Math.abs(rz - lvl.z) > LEVEL_SPLIT_M) d += lvl.pen;
        }
        const hit = { x: cx, y: cy, road, seg: i, t, segLen: Math.sqrt(l2), d };
        if (clear && (!inMain || (d > 6 && d < bestD + SNAP_TIE_M && lineHitsBuilding(map, x, y, cx, cy)))) continue;
        if (inMain && outside && insideBuilding(map, cx, cy)) {
          if (d < inBestD) { inBestD = d; inBest = hit; inTies = [hit]; }
          else if (d <= inBestD + SNAP_TIE_M) inTies.push(hit);
          continue;
        }
        if (inMain && d < bestD + SNAP_TIE_M) ties.push(hit);
        if (inMain ? d >= bestD : d >= fallbackD) continue;
        if (inMain) { bestD = d; best = hit; } else { fallbackD = d; fallback = hit; }
      }
    }
    if (best) {
      // At a junction several road pieces lie as near as the point does (a ramp, a one-way street beside it): the search takes
      // all of them as starts or goals, or a piece that only leads away makes the way a detour (#320).
      const alts = ties.filter((h) => h.d <= bestD + SNAP_TIE_M && !(h.road === best.road && h.seg === best.seg)).sort((u, v) => u.d - v.d).slice(0, SNAP_TIE_MAX);
      if (alts.length) best.alts = alts;
      return best;
    }
  }
  // alleen een punt in een gebouw gevonden: dan daarheen (een poort, een brug over
  // een dak of een weg die de wereldbouw zelf door een hal laat lopen)
  if (inBest) {
    const alts = inTies.filter((h) => h.d <= inBestD + SNAP_TIE_M && h !== inBest).sort((u, v) => u.d - v.d).slice(0, SNAP_TIE_MAX);
    if (alts.length) inBest.alts = alts;
    return inBest;
  }
  return fallback;
}

// De snelste route (21-11): de wegen die het voertuig officieel niet mag liggen er met een lichte toeslag in (pathgraphbuild.js).
const SOFT_ADJ = { walkSoft: 'walkSoft', bikeSoft: 'bikeSoft', driveSoft: 'driveSoft', driveSoftAvoid: 'driveSoftAvoid' };

class Heap {
  constructor() { this.f = []; this.n = []; }
  get size() { return this.n.length; }
  push(f, n) {
    const F = this.f, Nn = this.n;
    let i = Nn.length;
    F.push(f); Nn.push(n);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (F[p] <= f) break;
      F[i] = F[p]; Nn[i] = Nn[p]; i = p;
    }
    F[i] = f; Nn[i] = n;
  }
  pop() {
    const F = this.f, Nn = this.n;
    const top = Nn[0];
    const lf = F.pop(), ln = Nn.pop();
    const len = Nn.length;
    if (len) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= len) break;
        if (c + 1 < len && F[c + 1] < F[c]) c++;
        if (F[c] >= lf) break;
        F[i] = F[c]; Nn[i] = Nn[c]; i = c;
      }
      F[i] = lf; Nn[i] = ln;
    }
    return top;
  }
  peekF() { return this.f[0]; }
}

// mode: 'walk' | 'drive' | 'mixed' | 'free' (drive with the one-ways ignored: the last
// resort when a one-way the city map cuts off at its edge leaves no way) (true/false kept for walk/drive)
// A snap's alts (pieces tied with it at a junction) are starts and goals too; `used` holds the ones the last way ran from and to.
let used = null;
// WASM-A* (wasm/src/path.rs gde_astar_csr). undefined = niet beschikbaar of mislukt: de JS-lus doet het dan. Het pad staat in een hergebruikte Int32Array.
function wasmAstar(adjKey, G, adj, seedList, goals, gx, gy, initBest) {
  const ns = seedList.length / 2;
  if (!ns || !goals.size) return undefined;
  const sn = new Int32Array(ns), sc = new Float64Array(ns);
  for (let i = 0; i < ns; i++) { sn[i] = seedList[2 * i]; sc[i] = seedList[2 * i + 1]; }
  const gn = [], ge = [];
  for (const [n, l] of goals) for (const e of l) { gn.push(n); ge.push(e.extra); }
  const path = G._wasmPath && G._wasmPath.length >= G.N ? G._wasmPath : (G._wasmPath = new Int32Array(G.N));
  const r = astarCsrWasm('route.' + adjKey, { n: G.N, x: G.x, y: G.y, start: adj.start, to: adj.to, len: adj.len }, { nodes: sn, cost: sc, count: ns },
    { nodes: Int32Array.from(gn), extra: Float64Array.from(ge), count: gn.length }, gx, gy, 2 * SNAP_TIE_M, 0.1, path, initBest);
  if (r) r.path = path;
  return r;
}

function astar(fromSnap, toSnap, walkMode, nodesOut = null) {
  const G = graph;
  const mode = walkMode === true ? 'walk' : walkMode === false ? 'drive' : walkMode;
  const adj = SOFT_ADJ[mode] ? G[SOFT_ADJ[mode]] : mode === 'walk' ? G.walk : mode === 'bike' ? G.bike : mode === 'mixed' ? G.mixed : mode === 'free' ? G.free : mode === 'driveAvoid' ? G.driveAvoid : G.drive;
  walkMode = mode === 'walk' || mode === 'bike' || mode === 'walkSoft' || mode === 'bikeSoft';
  const adjKey = SOFT_ADJ[mode] ? mode : mode === 'walk' || mode === 'bike' || mode === 'mixed' || mode === 'free' || mode === 'driveAvoid' ? mode : 'drive';
  const stamp = ++G.stamp;
  const gx = toSnap.x, gy = toSnap.y;
  // the alts lie within the tie distance of the snap itself, from both ends
  const h = (n) => Math.max(0, Math.hypot(G.x[n] - gx, G.y[n] - gy) - 2 * SNAP_TIE_M - 0.1);
  const heap = simKernelOn() ? routingHeap() : new Heap(); // sim-kern (#1460): typed-array-heap zonder allocatie; ?perfoff=simkern = de oude
  const relax = (n, g, p) => {
    if (G.seen[n] === stamp && G.g[n] <= g) return;
    G.seen[n] = stamp;
    G.g[n] = g;
    G.prev[n] = p;
    heap.push(g + h(n), n);
  };
  const oneWay = (snap) => snap.road.oneway && !walkMode && mode !== 'free' && !SOFT_ADJ[mode] && isDrivable(snap.road);

  const froms = fromSnap.alts ? [fromSnap, ...fromSnap.alts] : [fromSnap];
  const tos = toSnap.alts ? [toSnap, ...toSnap.alts] : [toSnap];
  const startOf = new Map();
  // de zaden eerst als lijst (zonder dubbelen, het laagste g wint): zowel de WASM-kern als de JS-lus beginnen daarmee
  const seedBest = new Map(), seedList = [];
  const seed = (n, g, c) => {
    if (seedBest.get(n) <= g) return;
    seedBest.set(n, g);
    startOf.set(n, c);
    seedList.push(n, g);
  };
  for (const c of froms) {
    const fr = G.roadNodes.get(c.road);
    seed(fr[c.seg + 1], (1 - c.t) * c.segLen, c);
    if (!oneWay(c)) seed(fr[c.seg], c.t * c.segLen, c);
  }
  // goal nodes: the node, the metres from it to the goal point along the piece, which goal piece
  const goals = new Map();
  const goal = (n, extra, c) => { const l = goals.get(n); if (l) l.push({ extra, c }); else goals.set(n, [{ extra, c }]); };
  for (const c of tos) {
    const tr = G.roadNodes.get(c.road);
    goal(tr[c.seg], c.t * c.segLen, c);
    if (!oneWay(c)) goal(tr[c.seg + 1], (1 - c.t) * c.segLen, c);
  }

  let best = Infinity, bestEnd = -1, endC = null, startC = null, settled = 0;
  for (const f of froms) for (const t of tos) {
    if (f.road === t.road && f.seg === t.seg && (!oneWay(f) || t.t >= f.t)) {
      const d = Math.abs(t.t - f.t) * t.segLen;
      if (d < best) { best = d; bestEnd = -2; startC = f; endC = t; }
    }
  }
  // WASM-kern (#1460, ADR 0076): dezelfde A* in Rust, tenzij de afsluitingsfunctie per knoop meetelt (een JS-terugroep) of ?perfoff=wasm
  let wr;
  if (!(closureFn && !walkMode)) wr = wasmAstar(adjKey, G, adj, seedList, goals, gx, gy, best);
  if (wr) {
    settled = wr.settled;
    if (wr.pathLen > 0) {
      bestEnd = wr.endNode; best = wr.cost;
      let ex = Infinity;
      for (const e of goals.get(bestEnd)) if (e.extra < ex) { ex = e.extra; endC = e.c; }
      const P = wr.path;
      const pts = [[endC.x, endC.y]];
      for (let i = wr.pathLen - 1; i >= 0; i--) {
        pts.push([G.x[P[i]], G.y[P[i]]]);
        if (nodesOut) nodesOut.push(P[i]);
      }
      startC = startOf.get(P[0]);
      pts.push([startC.x, startC.y]);
      pts.reverse();
      if (nodesOut) nodesOut.reverse();
      if (!nodesOut) stats.lastSettled = settled;
      used = { from: startC, to: endC };
      return pts;
    }
  } else {
    for (let i = 0; i < seedList.length; i += 2) relax(seedList[i], seedList[i + 1], -1);
    while (heap.size) {
      if (heap.peekF() >= best) break;
      const n = heap.pop();
      if (G.done[n] === stamp) continue;
      G.done[n] = stamp;
      settled++;
      const gn = G.g[n];
      const gl = goals.get(n);
      if (gl) for (const e of gl) if (gn + e.extra < best) { best = gn + e.extra; bestEnd = n; endC = e.c; }
      for (let e = adj.start[n], end = adj.start[n + 1]; e < end; e++) {
        const m = adj.to[e];
        if (G.done[m] === stamp) continue;
        relax(m, gn + adj.len[e] + (closureFn && !walkMode ? closureFn(G.x[m], G.y[m]) : 0), n);
      }
    }
  }
  if (!nodesOut) stats.lastSettled = settled;
  if (bestEnd === -1) return null;
  const pts = [[endC.x, endC.y]];
  let n = bestEnd;
  for (; n >= 0; n = G.prev[n]) {
    pts.push([G.x[n], G.y[n]]);
    if (nodesOut) nodesOut.push(n);
    if (G.prev[n] < 0) startC = startOf.get(n);
  }
  pts.push([startC.x, startC.y]);
  pts.reverse();
  if (nodesOut) nodesOut.reverse();
  used = { from: startC, to: endC };
  return pts;
}

// Walking path for pedestrians: the polyline plus the road each leg follows
// (legs[i] is the road between pts[i] and pts[i + 1]).
// lazy (walkers, pedroutes.js): an existing graph is used as it is; updateRouting steps its rebuild per frame. Without it a walker's plan
// started a complete rebuild (~350 ms) in one frame (perf 20-12, hitch 'voetgangersplanning').
export function findWalkPath(map, ax, ay, bx, by, lazy = false) {
  if (!(lazy && graph && graph.map === map)) ensureGraph(map);
  const from = snapToRoad(map, ax, ay, false), to = snapToRoad(map, bx, by, false);
  if (!from || !to) return null;
  const nodes = [];
  const pts = astar(from, to, true, nodes);
  if (!pts) return null;
  const W = graph.walk;
  const legs = [used.from.road];
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i], b = nodes[i + 1];
    let road = legs[legs.length - 1];
    for (let e = W.start[a]; e < W.start[a + 1]; e++) {
      if (W.to[e] === b) { road = graph.roadList[W.road[e]]; break; }
    }
    legs.push(road);
  }
  if (nodes.length) legs.push(used.to.road);
  return { pts, legs };
}

function travelMode(player) {
  const v = player.inVehicle;
  if (!v) return 'walk';
  if (v.isBoat) return 'boat';
  // a helicopter or plane flies: a line to the target, around the no-fly zones
  if (v.isHeli || v.isPlane) return 'fly';
  return v.isBike || v._mount ? 'bike' : 'drive';
}

// The height the player is at (a bridge deck, or the street below it).
const levelOf = (player) => { const v = player.inVehicle; return (v ? v.z : player.gz) || 0; };

// What the player chose in the route settings (and on the big map).
const prefs = { avoidMotorways: false, planMode: null, fastest: true };
export function setRoutePrefs(o = {}) {
  if ('avoidMotorways' in o && !!o.avoidMotorways !== prefs.avoidMotorways) { prefs.avoidMotorways = !!o.avoidMotorways; invalidateRoutes(); }
  if ('fastest' in o && !!o.fastest !== prefs.fastest) { prefs.fastest = !!o.fastest; invalidateRoutes(); }
  if ('planMode' in o && o.planMode !== prefs.planMode) { prefs.planMode = o.planMode || null; invalidateRoutes(); }
}
export function getRoutePrefs() { return { ...prefs }; }
// Afsluitingen van evenementen (#203): voor wie rijdt of fietst telt een punt in een
// afgesloten gebied extra meters, zodat de route eromheen gaat. fn(x, y) -> extra meters (0 = vrij),
// sig wisselt als de afsluitingen wisselen (dan wordt de route opnieuw gepland).
let closureFn = null, closureSig = '';
export function setRouteClosures(fn, sig = '') {
  const same = sig === closureSig;
  closureFn = typeof fn === 'function' ? fn : null;
  closureSig = closureFn ? String(sig) : '';
  if (!same) invalidateRoutes();
}
function invalidateRoutes() { for (const k of Object.keys(slots)) { slots[k].key = ''; slots[k].route = null; } }

function busyTarget(world) {
  // a heli run (helirun.js) points at its next ring, pad or the balloon
  const hr = world.heliRunTarget;
  if (world.heliRun) return hr ? { x: hr.x, y: hr.y, kind: 'mission', name: hr.name || 'Heli', plek: true } : null;
  // een dienst die loopt (de kadedienst, de vluchtdienst; activities.js dienstActiviteit): de volgende halte (S13)
  const dd = world.dienstDoel;
  if (dd) return { x: dd.x, y: dd.y, kind: 'job', name: dd.name };
  // a minigame on the spot (padel, carbid, the kermis): no route to anything else meanwhile
  if (playerBusy(world, ['padel', 'activityGame']).busy) return null;
  const job = world.sideJob;
  if (job && job.active) return job.marker ? { x: job.marker.x, y: job.marker.y, kind: 'job', name: job.label, strict: !!job.marker.strict } : null;
  const m = world.mission;
  if (m && m.marker && m.phase === 'active') return { x: m.marker.x, y: m.marker.y, kind: 'mission', name: m.label || 'Missie' };
  return undefined;
}

// In de stuntarena (M01, stuntavond.js world.stuntSafe) is het doel het plein zelf: geen route en dus geen afslagkaart ("Over 90 m scherp linksaf"
// midden op de Grote Markt, kwaliteitsronde 0.70). Wie de arena verlaat, krijgt de route terug.
export const inStuntArena = (zone, x, y) => !!zone && Number.isFinite(zone.r) && Math.hypot(x - zone.x, y - zone.y) < zone.r;

function objectiveTarget(world) {
  const busy = busyTarget(world);
  if (busy !== undefined) return busy;
  // the player's own goal waits the story out (it takes the user slot)
  if (getGoal()) return null;
  // the story's next step (story.js): a mission start, or the shop, spot or
  // garage the next activity needs
  const g = world.storyGuide;
  if (g) { const at = g.shopId ? stageNavPoint({ x: g.x, y: g.y }, world) : g; return { x: at.x, y: at.y, kind: 'mission', name: g.name }; } // een winkel van het verhaal: de deur, binnen de balie
  // after the ending: the nearest post-game challenge still to win (postgame.js)
  const pg = world.postgameGuide;
  if (pg && !world.challenge) return { x: pg.x, y: pg.y, kind: 'mission', name: pg.name, pg: true };
  const m = world.mission;
  if (m && m.stunt) { const p = hoofdspeler(world), v = p.inVehicle || p; if (inStuntArena(world.stuntSafe, v.x, v.y)) return null; }
  if (m && m.marker && m.phase !== 'cooldown' && !world.storyFreePlay && missionOnMap(world)) return { x: m.marker.x, y: m.marker.y, kind: 'mission', name: m.label || 'Missie' };
  return null;
}

const ownVehicle = (v) => !!(v && (v.isHeroCar || v.playerOwned) && !v.wrecked);

// Why the player needs care right now: 'repair' (in their own damaged
// vehicle), 'heal' (low health), or null; with hysteresis, so the route
// stays until they are really fixed or healed.
function careNeed(world) {
  // dying or being arrested is no moment for a snack tip
  if (world.pendingRespawn || world.health <= 0) return care;
  const v = hoofdspeler(world).inVehicle;
  const h = v ? v.health ?? 100 : 100;
  if (ownVehicle(v) && !v.isBoat && (h < CARE_DAMAGED || (care === 'repair' && h < CARE_FIXED))) return 'repair';
  if (world.health < CARE_HURT || (care === 'heal' && world.health < CARE_HEALED)) return 'heal';
  return null;
}

function careTarget(world, why) {
  const p = hoofdspeler(world);
  if (why === 'repair') {
    const s = nearestRepairSite(p.x, p.y);
    return s ? { x: s.x, y: s.y, kind: 'care', name: s.name, why } : null;
  }
  let best = null, bd = Infinity;
  const consider = (x, y, name) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bd) { bd = d; best = { x, y, kind: 'care', name, why }; }
  };
  for (const h of getHorecaForRender() || []) consider(h.x, h.y, h.name || 'Kroeg');
  for (const s of getShopsForRender() || []) if (HEAL_SHOPS.has(s.type)) consider(s.x, s.y, s.name);
  return best;
}

const careCache = createTtlCache(0.6);
function updateCare(world) {
  const need = careNeed(world);
  if (need !== care) {
    care = need;
    careCache.clear();
    if (!need) careDismissed = null;
    else if (need === 'heal' && careDismissed !== need) world.addMessage('Opknappen: volg de roze route naar een snackbar of kroeg', 5, { kind: 'gevaar', key: 'care' });
  }
  // het dichtstbijzijnde zorgdoel zoeken loopt alle kroegen en winkels af: een halve seconde onthouden
  return care && careDismissed !== care ? careCache.get(performance.now() / 1000, care, () => careTarget(world, care)) : null;
}

// Hides the care route until the need is over (healed/fixed, or a new one).
export function dismissCareRoute() {
  careDismissed = care;
  slots.care.route = null;
  slots.care.key = '';
}

// City streets meet the Ommeland roads here: points of the country network
// near the city's edge that lie on a city street of the same way of travel
// (rebuilt with the country graph). The snap has to be the one the city part
// will use: a trunk the country net lets a walker on, but the city streets
// don't, sat 205 m from the nearest footway and the route jumped that far
// (#491).
let gateways = null, gatewaysFor = -1;
function cityGateways(map, kind = 'drive') {
  if (gateways && gatewaysFor === roadGraphVersion()) return gateways[kind] || (gateways[kind] = buildGateways(map, kind));
  gatewaysFor = roadGraphVersion();
  gateways = {};
  return (gateways[kind] = buildGateways(map, kind));
}
function buildGateways(map, kind) {
  const out = [];
  const B = map.meta && map.meta.bounds;
  if (!B) return out;
  const cells = new Set();
  for (const n of gatewayCandidates(B, GATEWAY_BAND_M)) {
    const [x, y] = nodeXY(n);
    const key = Math.floor(x / GATEWAY_CELL_M) * 100003 + Math.floor(y / GATEWAY_CELL_M);
    if (cells.has(key)) continue;
    const sn = snapToRoad(map, x, y, kind);
    if (!sn || Math.hypot(sn.x - x, sn.y - y) > 12) continue;
    cells.add(key);
    out.push({ n, x, y });
  }
  return out;
}

// A route with an end outside the city graph: over the Ommeland roads, joined
// to the city streets at the best gateway. An end out in a field gets one
// straight leg to the nearest country road. null: the city graph handles it
// (both ends in town) or there is no way.
function countryRoute(world, target, from, to, graphMode, kind, p = hoofdspeler(world), force = false) {
  const map = world.map;
  const driveOnly = kind === 'drive';
  // a point counts as in the city when a city street is near and no country
  // road is nearer: country roads inside the city's bounds (where the city map
  // has no data) and the ring and its ramps, which the city graph cuts off at
  // its edge, belong to the country graph
  const inCity = (s, x, y) => {
    const cityD = s ? Math.hypot(s.x - x, s.y - y) : Infinity;
    if (cityD >= CITY_SNAP_OK_M) return false;
    if (cityD <= CITY_SURE_M && !roadGraphBuilt()) return true;
    if (!roadNetReady()) return true;
    const c = snapRoad(x, y, COUNTRY_ON_M);
    return !(c && c.d <= cityD + 5);
  };
  // force: both ends on the country net, for a way the city graph has no strict route for (a gap in its streets)
  const pIn = !force && inCity(from, p.x, p.y);
  const tIn = !force && inCity(to, target.x, target.y);
  if (pIn && tIn) return null;
  if (!roadNetReady()) return null;
  const ps = pIn ? null : snapRoad(p.x, p.y, COUNTRY_SNAP_M, !driveOnly);
  const ts = tIn ? null : snapRoad(target.x, target.y, COUNTRY_SNAP_M, !driveOnly);
  if ((!pIn && !ps) || (!tIn && !ts)) return null;
  // #930: het laatste stuk van de weg naar het doel is alleen een rechte lijn
  // als het kort is en niet door een gebouw of over een kerkhof gaat. Een kerk
  // op een wierde ligt vaak 20 m van de weg; de lijn stopte daarvoor dwars over
  // het kerkhof. Liever houd je de lijn op de weg en loop je het laatste stuk.
  const lead = (s, x, y, doel = false) => (s && s.d > 0.5 && !target.carOnly && (!doel || targetLeadAllowed(map, s.x, s.y, x, y)) ? [[x, y]] : []);
  const gws = pIn || tIn ? cityGateways(map, kind) : null;
  const outer = pIn ? ts : ps;
  const cityEnd = pIn ? p : target;
  // free: the one-ways ignored; on foot or by bike always, by car as the last resort
  // when a one-way dead end (a ramp cut at the data's edge) leaves no way
  const attempt = (free) => {
    if (!pIn && !tIn) {
      const cp = roadPath(ps, ts, free);
      return cp ? [...lead(ps, p.x, p.y), ...cp, ...lead(ts, target.x, target.y, true)] : null;
    }
    // towards the outer end for a trip into the country, from it for a trip back (one-ways)
    const { dist } = roadCostsFor(outer, pIn, free, gws.map((g) => g.n));
    // the best gateways first; a one-way or a dead end at the map's edge can
    // leave the city part without a way, then the next one
    const ranked = [];
    for (const g of gws) {
      const c = dist[g.n] + Math.hypot(g.x - cityEnd.x, g.y - cityEnd.y) * 1.3;
      if (Number.isFinite(c)) ranked.push([c, g]);
    }
    ranked.sort((u, v) => u[0] - v[0]);
    const cityPart = (u, v) => astar(u, v, graphMode) || (driveOnly ? astar(u, v, 'mixed') || astar(u, v, 'free') : null);
    for (const [, g] of ranked.slice(0, GATEWAY_TRIES)) {
      const gs = snapToRoad(map, g.x, g.y, kind);
      if (!gs) continue;
      const city = pIn ? cityPart(from, gs) : cityPart(gs, to);
      if (!city) continue;
      const country = pIn ? roadPathFromNode(g.n, outer, free) : roadPathToNode(outer, g.n, free);
      if (!country) continue;
      return pIn ? [...city, ...country, ...lead(ts, target.x, target.y, true)] : [...lead(ps, p.x, p.y), ...country, ...city];
    }
    return null;
  };
  return driveOnly ? attempt(false) || attempt(true) : attempt('foot');
}

// The road router for one way of travel ('walk' | 'bike' | 'drive') between two
// points, the city graph only: strictly by the rules (no fallbacks), so the
// tests can hold every edge against roadaccess.js. opts: { avoidMotorways,
// az, bz } (the heights at the ends, for bridge or below); free: true (drive
// only) ignores the one-ways, for a car in a chase (the spelbot, F3y). Returns
// { pts, roads } (roads[i]: the road between pts[i] and pts[i + 1]) or null.
export function planLandRoute(map, kind, a, b, opts = {}) {
  ensureGraph(map);
  const lvl = (z, pen) => (Number.isFinite(z) ? { z, pen } : null);
  // De start is waar de speler staat: die snap hoeft niet per se buiten een gevel
  // te liggen (je kunt in een deuropening staan). Alleen het doel moet dat (#502).
  const from = snapToRoad(map, a[0], a[1], kind, lvl(opts.az, LEVEL_PEN_START_M), false);
  const to = snapToRoad(map, b[0], b[1], kind, lvl(opts.bz, LEVEL_PEN_TARGET_M));
  if (!from || !to) return null;
  const free = kind === 'drive' && !!opts.free;
  const gm = kind === 'drive' ? (free ? 'free' : opts.avoidMotorways ? 'driveAvoid' : 'drive') : kind;
  const nodes = [];
  const pts = astar(from, to, gm, nodes);
  if (!pts) return null;
  const adj = kind === 'drive' ? (opts.avoidMotorways && !free ? graph.driveAvoid : graph.drive) : kind === 'bike' ? graph.bike : graph.walk;
  const roads = [used.from.road];
  const edgeRoad = (u, v) => { for (let e = adj.start[u]; e < adj.start[u + 1]; e++) if (adj.to[e] === v) return graph.roadList[adj.road[e]]; return null; };
  for (let i = 0; i < nodes.length - 1; i++) {
    const u = nodes[i], v = nodes[i + 1];
    // (free: against a one-way the edge is only in the graph the other way round)
    const road = edgeRoad(u, v) || (free ? edgeRoad(v, u) : null) || roads[roads.length - 1];
    roads.push(road);
  }
  if (nodes.length) roads.push(used.to.road);
  return { pts, roads, from: used.from, to: used.to };
}

// Where a waypoint clicks onto for a mode: the nearest road that is for the
// mode, on the level asked for (z: 0 street level, a bridge deck's height).
export function snapWaypoint(map, kind, x, y, z) {
  ensureGraph(map);
  return snapToRoad(map, x, y, kind, Number.isFinite(z) ? { z, pen: LEVEL_PEN_TARGET_M } : { z: 0, pen: LEVEL_PEN_TARGET_M / 2 });
}

// Waar een klik op de kaart landt (#502). Tot nu toe schoof de kaart een klik
// naar de dichtstbijzijnde weg zodra die binnen 30 m lag: je klikte op de kade
// en het doel sprong de straat op. Nu is het doel precies het punt dat je
// aanwees; alleen als dat punt in een gebouw valt schuift het naar de
// dichtstbijzijnde plek buiten de gevel (in een muur kun je niet staan, en de
// route kan er niet komen). De router snapt zelf wel naar de weg, maar dat raakt
// het doel niet meer aan.
export function klikDoel(map, x, y) {
  if (!insideBuilding(map, x, y)) return [x, y];
  if (map.escapeBuilding) {
    const q = map.escapeBuilding(x, y, 0.6);
    if (q && Number.isFinite(q[0]) && Number.isFinite(q[1]) && !insideBuilding(map, q[0], q[1])) return q;
  }
  return [x, y];
}

// no-fly zones and landing spots in the air: police stations are no place for
// a helicopter; the pads, and the home helipad, are
const NOFLY_R = 70;
function airContext(map) {
  if (!map._noFly) map._noFly = poiLayerPlaces(map, 'policeStations').map((s) => ({ x: s.x, y: s.y, r: NOFLY_R, name: s.name }));
  // the pads register as the world comes up (home.js, shops.js): asked every time
  const landings = [];
  const pad = poiLayerPlace(map, 'helipad');
  if (pad) landings.push({ x: pad.x, y: pad.y, name: 'Helikopterplatform', kind: 'helipad' });
  for (const h of getHelipads()) if (!landings.some((l) => Math.hypot(l.x - h.x, l.y - h.y) < 20)) landings.push({ x: h.x, y: h.y, name: h.name || 'Landingsplek', kind: 'helipad' });
  return { noFly: map._noFly, landings };
}
export function noFlyZones(map) { return airContext(map).noFly; }
export function landingSpots(map) { return airContext(map).landings; }

// The rails for a train trip: the lines with their stops, the station entrances
function railContext(map) {
  const lines = (map.railRoutes || []).filter((r) => r.stops && r.stops.length > 1);
  return { lines, stations: (map.stations || []).concat(map.countryStations || []) };
}

// Water for a boat: the water polygons ignore the bridges over them (a boat
// sails under), the clearance keeps it off quays and moored hulls, and a
// bridge whose deck hangs lower than the boat is tall shuts the way.
function boatContext(map) {
  if (map._boatCtx) return map._boatCtx;
  const idx = getWaterIndex(map);
  const deck = new Map();
  const clearAt = (x, y) => {
    const k = Math.round(x / 6) * 100003 + Math.round(y / 6);
    let c = deck.get(k);
    if (c === undefined) {
      c = Infinity;
      for (const r of map.roadsNear(x, y, 5)) {
        if (!r.bridge || !r.z) continue;
        c = Math.min(c, roadZAt(r, x, y) - WATER_Y - 0.5);
      }
      deck.set(k, c);
    }
    return c;
  };
  return (map._boatCtx = {
    // (#1089) een ontbrekende of verkeerde index mag nooit een fout geven: dan telt alleen de kaartregel
    isWater: (x, y) => (idx && typeof idx.inWater === 'function' && idx.inWater(x, y)) || isInWater(map, x, y),
    clearance: (x, y) => waterClearance(map, x, y, 4),
    clearAt,
  });
}

export function planBoatRoute(map, a, b, opts = {}) { return boatRoute(boatContext(map), a, b, opts); }

// A boat trip between two points for a boat kind (or the vehicle): over the waterway network (vaarnet.js: every navigable
// water, bridges that open, locks, the boat's air draft) when it joins them, else the local grid search; both ends may lie
// on a quay beside the water, the trip then runs from and to the nearest water (#184, the waypoint on water). null: no water.
export function planBoatTrip(map, a, b, kind = 'sloep', opts = {}) {
  const net = getSharedNet();
  return boatTrip(boatContext(map), a, b, {
    height: Math.max(1.2, airOfKind(kind) + 0.05),
    net: net ? (sa, sb) => planVaarRoute(net, sa, sb, kind) : null,
    ...opts,
  });
}

// A goal on the water, for a way of travel that cannot go there (walking, riding, driving): the land beside the nearest
// shore, a berth to walk to; null when the goal is not on water or no shore is near.
export function berthFor(map, x, y, maxR = 400) {
  if (!isInWater(map, x, y)) return null;
  const idx = getWaterIndex(map), s = idx.nearestShore(x, y, maxR);
  if (s.i < 0) return null;
  const ex = idx.bx[s.i] - idx.ax[s.i], ey = idx.by[s.i] - idx.ay[s.i], l2 = ex * ex + ey * ey || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - idx.ax[s.i]) * ex + (y - idx.ay[s.i]) * ey) / l2));
  const qx = idx.ax[s.i] + ex * t, qy = idx.ay[s.i] + ey * t;
  // a step beyond the shore, away from the water
  const dx = qx - x, dy = qy - y, k = Math.hypot(dx, dy) || 1;
  return { x: qx + (dx / k) * 1.5, y: qy + (dy / k) * 1.5, shoreD: s.d };
}
export function planAirRoute(map, a, b, opts = {}) { return airRoute(airContext(map), a, b, opts); }
export function planTrainTrip(map, a, b, opts = {}) {
  const ctx = railContext(map);
  return trainTrip({ ...ctx, walk: opts.walk }, a, b, opts);
}

const ROUTE_TO_HUD = { walk: 'lopen', bike: 'fiets', drive: 'auto', boat: 'boot', ov: 'ov', fly: 'lucht' };

// Het begin van een landroute loopt niet door een gevel (1-12, M01, #1178): op een autovrij plein (de Grote Markt) is de dichtstbijzijnde weg
// 50 m verderop, achter een pand, en de lijn begon bij de speler en liep dwars door dat pand. Raakt het eerste stuk (speler naar het
// tweede punt) een gevel, dan begint de lijn bij het eerste punt van de route (binnen 300 m) dat de speler in een rechte lijn kan zien;
// ziet hij er geen (de Markt: het hele blok ligt ertussen), dan geeft dit null en plant computeRoute vanaf de dichtstbijzijnde weg met vrij zicht.
export const CLEAR_LEAD_MAX_M = 300;
export function clearLead(map, pts, p) {
  if (!pts || pts.length < 2) return pts;
  const metSpeler = Math.hypot(pts[0][0] - p.x, pts[0][1] - p.y) <= 1;
  const eerste = metSpeler ? pts[1] : pts[0];
  if (Math.hypot(eerste[0] - p.x, eerste[1] - p.y) <= 6 || !lineHitsBuilding(map, p.x, p.y, eerste[0], eerste[1])) return pts;
  if (!metSpeler) pts = [[p.x, p.y], ...pts];
  let run = 0;
  for (let i = 1; i < pts.length && run <= CLEAR_LEAD_MAX_M; i++) {
    const ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(len / 4));
    for (let k = i === 1 ? 1 : 0; k <= n; k++) {
      const x = ax + (bx - ax) * (k / n), y = ay + (by - ay) * (k / n);
      if (Math.hypot(x - p.x, y - p.y) <= 6) continue;
      // en het rest van dit stuk (tot het volgende routepunt) mag ook geen gevel raken: het eerste stuk is vaak de rechte lijn van de speler
      // naar de weg (de Markt, 59 m door een pand); een punt halverwege op die lijn zag de speler wel, maar de lijn liep daarna alsnog door het pand (#1178, G24)
      if (!insideBuilding(map, x, y) && !lineHitsBuilding(map, p.x, p.y, x, y) && (k >= n || !lineHitsBuilding(map, x, y, bx, by))) return [[p.x, p.y], [x, y], ...pts.slice(k >= n ? i + 1 : i)];
    }
    run += len;
  }
  return null;
}

// De melding als er over land geen route is (#1479, reizen-audit K1). Puur: { key, text }. key onthoudt voor welk doel en
// vervoermiddel het al gezegd is (de route wordt bij afdwalen opnieuw berekend; dan niet nog eens), text is leeg als er niets te zeggen valt.
// Vlak bij het doel is "geen route" geen nieuws: dan ben je er bijna.
export const NO_ROUTE_NEAR_M = 30;
export function noRouteNotice(saidKey, target, mode, noRoute, dist) {
  if (!target || !noRoute) return { key: '', text: '' };
  const key = `${Math.round(target.x)}:${Math.round(target.y)}:${mode}`;
  if (key === saidKey || !(dist > NO_ROUTE_NEAR_M)) return { key, text: '' };
  const hoe = mode === 'drive' ? 'over de weg' : mode === 'bike' ? 'met de fiets' : 'te voet';
  return { key, text: `Geen route ${hoe} naar dit doel. Volg de richting van het kompas.` };
}
let noRouteSaid = '';

// Geen vaarroute (S13, #1478): een doel op het land ver van het water (het verhaal in de stad terwijl je in een boot zit) is geen fout van het
// vaarnet; zeg dan wat je moet doen in plaats van "Geen vaarroute gevonden". Op of vlak bij het water blijft het de oude melding.
export const BOAT_LAND_NEAR_M = 40;
export function boatNoRouteText(map, target) {
  let opLand = true;
  try {
    for (let a = 0; a < 8 && opLand; a++) for (const r of [0, BOAT_LAND_NEAR_M / 2, BOAT_LAND_NEAR_M]) if (isInWater(map, target.x + Math.cos(a * Math.PI / 4) * r, target.y + Math.sin(a * Math.PI / 4) * r)) { opLand = false; break; }
  } catch (e) { opLand = false; }
  return opLand ? 'Je doel ligt op het land: leg aan en ga te voet verder.' : 'Geen vaarroute gevonden';
}

// Geen vaarroute naar het doel, wel water dat je kunt bereiken (S15, #1486): een doel vlak bij water dat niet op het vaarnet aansluit
// (een vijver, een slotgracht, een vaart achter een vaste lage brug) gaf "Geen vaarroute gevonden". Nu wijst de route naar het punt van
// het bereikbare vaarnet dat het dichtst bij het doel ligt (de kade waar je aanlegt); het laatste stuk ga je te voet. Alleen als dat punt
// de speler echt verder brengt (BOAT_NEAREST_MIN_M); anders blijft het de oude melding. -> { r (de boottocht), at, text } of null.
export const BOAT_NEAREST_MIN_M = 25;
export function planBoatToNearest(map, a, b, kind = 'sloep', net = getSharedNet()) {
  if (!net) return null;
  let at = null;
  try { at = nearestReachable(net, a, b, kind); } catch (e) { at = null; }
  if (!at || Math.hypot(at.x - a[0], at.y - a[1]) < BOAT_NEAREST_MIN_M || !(at.d < Math.hypot(b[0] - a[0], b[1] - a[1]))) return null;
  const r = planBoatTrip(map, a, [at.x, at.y], kind);
  if (!r) return null;
  const opLand = /op het land/.test(boatNoRouteText(map, b));
  const text = opLand ? 'Je doel ligt op het land: de route gaat naar de dichtstbijzijnde kade, ga daar te voet verder.'
    : 'Dit water sluit niet aan op je doel: de route gaat naar de dichtstbijzijnde kade, ga daar te voet verder.';
  return { r, at, text };
}
let boatNearestSaid = '';

function computeRoute(world, target, mode, start = hoofdspeler(world)) {
  const t0 = performance.now();
  const map = world.map;
  const p = start;
  let pts = null, extra = null;
  if (mode === 'boat') {
    // over the waterway network for the boat kind the player sails ('sloep' when walking and planning a boat trip),
    // the local grid search where the net does not join the two
    const pv = p.inVehicle;
    const r = planBoatTrip(map, [p.x, p.y], [target.x, target.y], pv && pv.isBoat ? pv : 'sloep');
    // geen vaarroute: een gestippelde luchtlijn naar het doel (sailline3d.js, kaart en minimap) en een melding
    pts = r ? r.pts : [[p.x, p.y], [target.x, target.y]];
    if (r) extra = { etaS: r.etaS, dock: r.dock, net: !!r.net };
    else {
      // het doel ligt niet aan bereikbaar water: naar de dichtstbijzijnde kade die je wel bereikt (S15, #1486), anders de oude melding
      const k = planBoatToNearest(map, [p.x, p.y], [target.x, target.y], pv && pv.isBoat ? pv : 'sloep');
      if (k) {
        pts = k.r.pts;
        extra = { etaS: k.r.etaS, dock: [k.at.x, k.at.y], net: !!k.r.net, nearest: true };
        const key = `${Math.round(target.x)}:${Math.round(target.y)}`;
        if (key !== boatNearestSaid && world.addMessage) world.addMessage(k.text, 5, { kind: 'tip', key: 'vaarroute-kade' });
        boatNearestSaid = key;
      } else {
        extra = { noRoute: true };
        if (world.addMessage) world.addMessage(boatNoRouteText(map, target), 4, { kind: 'gevaar', key: 'geen-vaarroute' });
      }
    }
  } else if (mode === 'fly') {
    const plane = !!(hoofdspeler(world).inVehicle && hoofdspeler(world).inVehicle.isPlane);
    const r = planAirRoute(map, [p.x, p.y], [target.x, target.y], { plane });
    pts = r.pts;
    extra = { etaS: r.etaS, alt: r.alt, landing: r.landing };
  } else if (mode === 'ov') {
    const onTrain = !!(world.trainDriving || world.trainCam);
    const walk = (a, b) => {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 20) return [a, b];
      const w = computeRoute(world, { x: b[0], y: b[1], kind: target.kind }, 'walk', { x: a[0], y: a[1], inVehicle: null });
      return w.pts.length > 1 ? w.pts : null;
    };
    const r = planTrainTrip(map, [p.x, p.y], [target.x, target.y], { onTrain, walk });
    if (r) {
      pts = r.pts;
      extra = { etaS: r.etaS, legs: r.legs.map((l) => ({ kind: l.kind, label: l.label, length: l.length })), uitstappen: r.uitstappen, changes: r.changes, stops: r.stops };
    } else pts = [[p.x, p.y]];
  } else {
    // a goal on the water: walk, ride or drive to the berth beside it (a quay, the shore), the boat takes over from there
    const berth = mode === 'walk' || mode === 'bike' || mode === 'drive' ? berthFor(map, target.x, target.y) : null;
    pts = landRoute(world, berth ? { ...target, x: berth.x, y: berth.y } : target, mode, p);
    extra = { compromise: landCompromise, noRoute: pts.length < 2, ...(berth ? { berth: { x: berth.x, y: berth.y } } : null) };
    // een doel op land zonder route (een eiland, een afgesloten erf) zei niets; nu een melding, één keer per doel (#1479, K1)
    if (start === hoofdspeler(world)) {
      const say = noRouteNotice(noRouteSaid, target, mode, extra.noRoute, Math.hypot(target.x - p.x, target.y - p.y));
      noRouteSaid = say.key;
      if (say.text && world.addMessage) world.addMessage(say.text, 5, { kind: 'gevaar', key: 'geen-route' });
    }
    // a car that drives itself (the taxi, target.carOnly) starts and stops on the street: no lead to the player or the goal (#1020)
    if (!target.carOnly) {
      const cl = clearLead(map, pts, p);
      if (cl) pts = cl;
      else {
        const lvl = { z: Number.isFinite(levelOf(p)) ? levelOf(p) : 0, pen: LEVEL_PEN_START_M };
        const cs = snapToRoad(map, p.x, p.y, mode, lvl, false, true);
        // a clear line only counts nearby: without this bound the line ran 300 m across country past a street 42 m away
        const q = cs && cs.d <= CITY_SNAP_OK_M ? landRoute(world, berth ? { ...target, x: berth.x, y: berth.y } : target, mode, { x: cs.x, y: cs.y, inVehicle: p.inVehicle }) : null;
        if (q && q.length > 1) pts = [[p.x, p.y], ...(Math.hypot(q[0][0] - cs.x, q[0][1] - cs.y) < 0.5 && Math.hypot(q[1][0] - cs.x, q[1][1] - cs.y) < 0.5 ? q.slice(1) : q)];
      }
    }
    if (pts.length > 1) {
      const first = pts[0];
      const dFirst = Math.hypot(first[0] - p.x, first[1] - p.y);
      // De laatste paar meter van de speler naar de weg (en van de weg naar het
      // doel) zijn een rechte lijn. Alleen als die geen gevel raakt: anders liep
      // de lijn alsnog door het gebouw waar de router net omheen reed (#502).
      if (!target.carOnly && dFirst > 0.5 && dFirst <= CONNECTOR_MAX_M && !lineHitsBuilding(map, p.x, p.y, first[0], first[1])) pts.unshift([p.x, p.y]);
      const last = pts[pts.length - 1];
      const dLast = Math.hypot(last[0] - target.x, last[1] - target.y);
      // #930: geen rechte lijn door een gebouw of over een kerkhof
      if (!target.carOnly && dLast > 0.5 && targetLeadAllowed(map, last[0], last[1], target.x, target.y)) pts.push([target.x, target.y]);
      // eindigt de weg in een pand (het doel is een gebouw): de route eindigt bij de gevel, niet in de hal (21-11)
      pts = trimPathStart(map, trimPathEnd(map, pts));
    }
  }

  const cum = new Float64Array(pts.length);
  for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);

  const ms = performance.now() - t0;
  stats.lastMs = ms;
  stats.maxMs = Math.max(stats.maxMs, ms);
  stats.runs++;
  stats.avgMs += (ms - stats.avgMs) / stats.runs;

  const length = cum[pts.length - 1];
  return {
    pts, cum, length, remaining: length,
    kind: target.kind, target, mode, idx: 0, px: p.x, py: p.y, off: 0, version: stats.runs,
    // in de lucht is de route voor het oog een rechte lijn (minimap en luchtlijn: airguide.js), ook als de planner een no-flyzone ontwijkt
    fly: mode === 'fly',
    etaS: etaSeconds(length, ROUTE_TO_HUD[mode] || 'auto'),
    ...(extra || {}),
  };
}

// The roads for walk, bike and drive, city and Ommeland. It bends the rules
// only when nothing else gets there, and `compromise` then says so ('mixed':
// over the pedestrian area for a car-free goal; 'free': against a one-way at
// the data's edge).
let landCompromise = null;
function landRoute(world, target, mode, p) {
  const map = world.map;
  const driveOnly = mode === 'drive';
  const kind = mode;
  const avoid = driveOnly && prefs.avoidMotorways;
  const zFrom = levelOf(p.x === hoofdspeler(world).x && p.y === hoofdspeler(world).y ? hoofdspeler(world) : p);
  const lvlFrom = { z: Number.isFinite(zFrom) ? zFrom : 0, pen: LEVEL_PEN_START_M };
  const lvlTo = { z: Number.isFinite(target.z) ? target.z : 0, pen: Number.isFinite(target.z) ? LEVEL_PEN_START_M : LEVEL_PEN_TARGET_M / 2 };
  let to = snapToRoad(map, target.x, target.y, kind, lvlTo);
  let graphMode = driveOnly ? (avoid ? 'driveAvoid' : 'drive') : kind;
  // de snelste route (met toeslagen) is voor de speler- en GPS-lijn; een buslijn (target.strict) volgt de strikte graaf: busbaan, richting, haltevolgorde
  if (prefs.fastest && !target.strict) graphMode = driveOnly ? (avoid ? 'driveSoftAvoid' : 'driveSoft') : kind + 'Soft';
  let compromise = null, carTo = null;
  // targets in car-free areas (Grote Markt, Poelestraat): drive along the
  // streets as close as possible, the last bit over the pedestrian area
  // (not for a real car that drives itself, target.carOnly: the taxi stops at the nearest street, #1020)
  if (driveOnly && !target.carOnly && to && Math.hypot(to.x - target.x, to.y - target.y) > CONNECTOR_MAX_M) {
    const tw = snapToRoad(map, target.x, target.y, 'walk', lvlTo);
    if (tw && Math.hypot(tw.x - target.x, tw.y - target.y) <= CONNECTOR_MAX_M) { graphMode = 'mixed'; carTo = to; to = tw; compromise = 'mixed'; }
  }
  // De start is waar de speler staat (soms net in een deuropening); alleen het
  // doel hoeft per se buiten de gevel te liggen (#502).
  const from = snapToRoad(map, p.x, p.y, kind, lvlFrom, false);
  // The way to a snap: over the Ommeland roads when an end is out there, else over the city streets.
  // Both ends on a city street: the city graph is a candidate too, and the shorter way wins. A city street that the
  // province net also carries (it holds every car road of the tiles) counted as country, and the way then ran out
  // to a gateway on the city's edge and back (#320).
  const wayTo = (toS, gm) => {
    let w = countryRoute(world, target, from, toS, gm, kind, p);
    if (w && from && toS && Math.hypot(from.x - p.x, from.y - p.y) < CITY_SNAP_OK_M && Math.hypot(toS.x - target.x, toS.y - target.y) < CITY_SNAP_OK_M) {
      const direct = astar(from, toS, gm);
      // measured from the street: the stretch from the car to that street is part of this way too (#513)
      if (direct && polyLength(direct) + Math.hypot(from.x - p.x, from.y - p.y) < polyLength(w)) w = direct;
    }
    if (!w && from && toS) {
      w = astar(from, toS, gm);
      // no strict way over the city streets: they can have a gap (a one-way cut off, a link missing) that the country net, which
      // holds every car road of the tiles, closes; before the compromises of a free way against the one-ways (#320)
      if (!w) w = countryRoute(world, target, from, toS, gm, kind, p, true);
    }
    return w;
  };
  let pts = wayTo(to, graphMode);
  if (!pts && from && to) {
    if (!pts && driveOnly && !target.carOnly) {
      const tw = snapToRoad(map, target.x, target.y, 'walk', lvlTo);
      if (tw) { pts = astar(from, tw, 'mixed'); if (pts) compromise = 'mixed'; }
    }
    if (!pts && driveOnly) { pts = astar(from, to, 'free'); if (pts) compromise = 'free'; }
  }
  // The last bit over the pedestrian area is a few metres, not a detour: when the way that comes close over the streets is far
  // longer than the one to the nearest street, the latter wins and the rest is walked (#320)
  if (pts && carTo && from && compromise === 'mixed') {
    const toStreet = wayTo(carTo, avoid ? 'driveAvoid' : 'drive');
    if (toStreet && polyLength(pts) > polyLength(toStreet) * MIXED_DETOUR_MAX + MIXED_DETOUR_SLACK_M) { pts = toStreet; compromise = null; }
  }
  // no route found: no line at all rather than a straight one through town
  if (!pts) { pts = [[p.x, p.y]]; compromise = null; }
  // A line starts where the player is. The way can begin on a snap that is not under the player (a city
  // street beside the country road the car is on, up to CITY_SNAP_OK_M away, #513): then the stretch from
  // the player to that snap is part of the route, in the line and in its length. Within 20 m that bit is
  // the pavement you cross anyway and the line stays on the road. No gevel in dat stuk: anders tekende
  // de kaart een lijn door het gebouw waar de speler net uit kwam (#502).
  else if (!target.carOnly && pts.length && Math.hypot(pts[0][0] - p.x, pts[0][1] - p.y) > 20 && !lineHitsBuilding(map, p.x, p.y, pts[0][0], pts[0][1])) pts.unshift([p.x, p.y]);
  landCompromise = compromise;
  return pts;
}

function trackProgress(r, x, y) {
  const { pts, cum } = r;
  const lo = Math.max(0, r.idx - 3), hi = Math.min(pts.length - 1, r.idx + 60);
  let bestD2 = Infinity, bi = r.idx, bt = 0;
  for (let i = lo; i < hi; i++) {
    const ax = pts[i][0], ay = pts[i][1], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay;
    const l2 = dx * dx + dy * dy;
    let t = l2 > 1e-9 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d2 = (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; bi = i; bt = t; }
  }
  if (pts.length < 2) { r.off = Math.hypot(pts[0][0] - x, pts[0][1] - y); r.remaining = r.off; return; }
  r.idx = bi;
  r.px = pts[bi][0] + (pts[bi + 1][0] - pts[bi][0]) * bt;
  r.py = pts[bi][1] + (pts[bi + 1][1] - pts[bi][1]) * bt;
  r.off = Math.sqrt(bestD2);
  r.remaining = r.length - (cum[bi] + (cum[bi + 1] - cum[bi]) * bt) + r.off;
}

function updateSlot(world, slot, target, mode) {
  if (!target || !mode) { slot.route = null; slot.key = ''; return; }
  const p = hoofdspeler(world);
  // already there: no line left to follow (it stayed on the map, #118)
  if (Math.hypot(target.x - p.x, target.y - p.y) < REACH_M * 2) { slot.route = null; slot.key = ''; return; }
  const key = `${target.kind}:${Math.round(target.x)}:${Math.round(target.y)}:${mode}:${prefs.avoidMotorways ? 1 : 0}:${closureSig}`;
  const now = performance.now() / 1000;
  if (key !== slot.key || !slot.route) {
    slot.key = key;
    slot.route = computeRoute(world, target, mode);
    slot.at = now;
    return;
  }
  trackProgress(slot.route, p.x, p.y);
  // a train carries you along its line: no straying there
  if (mode === 'ov' && (world.trainDriving || world.trainCam)) return;
  if (slot.route.off > TELEPORT_M || (slot.route.off > (STRAY_BY_MODE[mode] ?? STRAY_M) && now - slot.at >= MIN_RECOMPUTE_S)) {
    slot.route = computeRoute(world, target, mode);
    slot.at = now;
  }
}

// Aankomst in de lucht: binnen AIR_ARRIVE_R horizontaal (en de hoogte van het doel, als het er een heeft): een melding, een keer per doel.
let airArrivedKey = '';
function checkAirArrival(world, p) {
  const r = route;
  if (!r || r.mode !== 'fly' || !r.target) return;
  const v = p.inVehicle;
  const me = { x: v ? v.x : p.x, y: v ? v.y : p.y, z: v ? v.z : p.gz };
  const key = `${r.target.kind}:${Math.round(r.target.x)}:${Math.round(r.target.y)}`;
  if (key === airArrivedKey || !airArrival(me, r.target)) return;
  airArrivedKey = key;
  if (world.addMessage) world.addMessage(`Aangekomen: ${r.target.name || 'je doel'}`, 3, { kind: 'tip', key: 'lucht-aangekomen' });
}

export function updateRouting(dt, world) {
  ensureGraph(world.map, GRAPH_STEP_MS);
  const p = hoofdspeler(world);
  checkAirArrival(world, p);

  const mode = world.pigeonMode || world.heliRun ? 'fly' : world.trainDriving || world.trainCam ? 'ov' : travelMode(p);
  // the big map may plan the waypoint for another way of travel than your own
  const userMode = prefs.planMode || mode;
  const gt = busyTarget(world) === undefined && !world.challenge ? goalTarget(world) : null;
  updateSlot(world, slots.user, gt ? { x: gt.x, y: gt.y, kind: 'user', name: gt.name, z: gt.z } : null, userMode);
  updateSlot(world, slots.objective, objectiveTarget(world), mode);
  const ct = playerBusy(world, ['pigeon', 'heliRun', 'padel', 'activityGame']).busy ? null : updateCare(world);
  // no care route to where you're already standing
  updateSlot(world, slots.care, ct && Math.hypot(ct.x - p.x, ct.y - p.y) > REACH_M * 2 ? ct : null, mode);
  route = slots.user.route || slots.objective.route || slots.care.route;
}

export function getActiveRoute() {
  return route;
}

// Every route shown right now, drawn bottom to top: care, objective, waypoint.
export function getRoutes() {
  return [slots.care.route, slots.objective.route, slots.user.route].filter(Boolean);
}

export function getCareRoute() {
  return slots.care.route;
}

// Remaining polyline from the player's projection onto the route (the
// primary one unless given), up to maxLen metres.
export function getRouteAhead(maxLen, r = route) {
  const route = r;
  if (!route || route.pts.length < 2) return null;
  const out = [[route.px, route.py]];
  let acc = 0;
  let prev = out[0];
  for (let i = route.idx + 1; i < route.pts.length; i++) {
    const q = route.pts[i];
    const d = Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    if (acc + d >= maxLen) {
      const k = (maxLen - acc) / (d || 1);
      out.push([prev[0] + (q[0] - prev[0]) * k, prev[1] + (q[1] - prev[1]) * k]);
      break;
    }
    acc += d;
    out.push(q);
    prev = q;
  }
  return out;
}

// A place on the map as the player's goal (goal.js); kept under this name
// for the many "zet op je kaart" callers.
export function setUserWaypoint(x, y, name = '', z = undefined) {
  setGoal({ kind: 'place', x, y, z, name: name || 'Bestemming' }, { quiet: true });
}

export function clearUserWaypoint() {
  clearGoal();
}

export { getUserWaypoint } from './goal.js';

export function getRoutingStats() {
  return { ...stats };
}

// één gedeelde formatter: toLocaleString met opties bouwde bij elke aanroep een nieuwe Intl.NumberFormat
const KM_FORMAT = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export function formatDistance(m) {
  if (m < 1000) return `${Math.max(0, Math.round(m / 10) * 10)} m`;
  return `${KM_FORMAT.format(m / 1000)} km`;
}

walkPathHook.find = findWalkPath; // pedroutes.js walks over this router (latehooks.js)



// #882: de taxirit rijdt dezelfde autoroute als het routelint (landRoute: de stad en de Ommelanden), van de plek
// van de speler naar de bestemming. -> { pts, length, noRoute } (noRoute: er is geen weg gevonden).
// #1020: de taxi rijdt volgens de regels (strict): niet de snelste route van de speler, die met een toeslag over voetgangersgebied
// en voetpaden mag (driveSoft; de Grote Markt, het Martinikerkhof, door de poorten en tussen de panden). En geen laatste stuk over
// het voetgangersgebied (carOnly): de taxi stopt aan de dichtstbijzijnde straat, de rest loop je.
export function planDriveRoute(world, target, start = hoofdspeler(world)) {
  const r = computeRoute(world, { x: target.x, y: target.y, kind: 'taxi', strict: true, carOnly: true }, 'drive', start);
  return { pts: r.pts, length: r.length, noRoute: !!r.noRoute || r.pts.length < 2 };
}
