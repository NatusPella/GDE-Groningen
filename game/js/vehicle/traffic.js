// De verkeers-AI: pure pursuit over de kruispuntgraaf (#497).
// Letterlijk uit vehicle.js gehaald. Dit blok kent alleen de weg (map/roads, kruispunten,
// verkeerslichten) en het voertuig als staatje daarop; de voertuigfysica blijft in vehicle.js.

import { isLang, MIN_BREEDTE_LANG } from '../aanhanger.js';
import { normalizeAngle, clamp, lerp, closestPointOnSegment } from '../util.js';
import { turnArc, facadeClearance, nearestOnArc, ARC_PTS } from './turnarcs.js';
import { roadIndexOf } from '../roadindex.js';
import { busMagWeg, stepRunner, pointAt as linePointAt } from '../busroutes.js';
import { stapBusHalte, wisBusHalte } from './busstopai.js';
import { trafficSignalsNear, trafficLightPhaseMove } from '../trafficlights.js';
import { roadPriority, junctionArm } from '../junctions.js';
import { sirenYield, zebraSpeedLimit } from '../trafficyield.js';
import { cruiseCapMs } from '../speedlimit.js';
import { hazardRoom } from '../signalcheck.js'; // golf4-g1 (B8): room behind a vehicle with its hazard lights on
import { hornYield, hornAsideSpeed, drivenVehicles, HORN_ASIDE_HOLD, HORN_BACK_DELAY, HORN_BACK_LEN, HORN_BACK_COOLDOWN } from '../hornreact.js';
import { classify, reaction, reactRoll, lineAudience } from '../trafficreact.js';
import { shotCruise } from './shotreact.js';
import { blinkerRoom, invoegGunst, geefGunst, gunstCruise } from '../lichtreactie.js'; // #1627: richtingaanwijzers tellen mee
import { bridgeSpeedLimit } from '../movablebridges.js';
import { vehicleHooks } from '../vehiclehooks.js';
import { hoofdspeler, elkeSpeler } from '../players.js';
import { motorRoadAllowed } from '../motortraffic.js';
import { vehiclesNear } from '../vehicleindex.js';
import { consumePathBudget } from '../pathbudget.js';
import { roadFitsBody } from './roadfit.js';
import { isRoadClosed } from '../roadclosures.js';
import { roadAllowed } from '../roadaccess.js';
import { momentOf } from '../roadrules.js'; // #1460: de AI houdt zich aan de wettelijke limiet en aan inrijverboden
import { pursueDirectNow, pursueControls, pursueGap } from './pursuit.js';
import { roadNetReady, snapRoad, roadPath } from '../roadgraph.js';
import { offstageTick, OFFSTAGE } from '../offstagerun.js';
import { instapVast } from '../instapketen.js'; // #1533: wachten op een instappende NPC
import { simKernelOn, kernelFollow } from '../simkernelbridge.js'; // sim-kern (#1460): de volgafstand op typed arrays, met terugval op het pad hieronder
import { hitchlog } from '../hitchlog.js';
import { frameBudget } from '../framebudget.js'; // perf L (#1460): het wegennet verwerkt een grote wijzigingslijst over frames
// #1048: Math.hypot legt in de hete lus per aanroep een getal op de heap (geen inlining); de wortel van de kwadraten geeft dezelfde afstand zonder afval
const hyp = (x, y) => Math.sqrt(x * x + y * y);

// Wat dit blok uit vehicle.js nodig heeft, komt van buiten: vehicle.js geeft het hier bij het laden
// door met setTrafficHost. Zo importeert deze module niets terug en blijft de modulecyclus op 0.
// De rijstrookhulpen (laneOffset, lanePoint, busLaneUser) worden ook door de spawnkant van
// vehicle.js gebruikt en blijven daarom daar; hier zijn ze alleen nodig, geen eigendom van dit blok.
let host = null;
let busLaneUser = null, busSpawnPoint = null, lanePoint = null, laneOffset = null, maxCurvature = null, lateralGrip = null, attachToNearestRoad = null;
export function setTrafficHost(h) {
  host = h;
  busLaneUser = h.busLaneUser;
  busSpawnPoint = h.busSpawnPoint;
  lanePoint = h.lanePoint;
  laneOffset = h.laneOffset;
  maxCurvature = h.maxCurvature;
  lateralGrip = h.lateralGrip;
  attachToNearestRoad = h.attachToNearestRoad;
}
// liveBussen staat niet in de lijst hierboven maar op de host: main.js zet hem tijdens het spelen
// via vehicle.js setLiveBussen, dus een momentopname bij het laden zou de AI op "geen live bussen"
// vastzetten. Daarom leest de busregel in updateTrafficAI host.liveBussen (een getter in vehicle.js),
// en dat is meteen de enige regel uit dit blok die niet letterlijk is overgenomen.

// --- traffic AI: pure-pursuit path following over a junction graph built
// from shared OSM nodes (road ends as well as mid-road crossings). ---

const graphCache = new WeakMap();
// één getal per punt (0,1 m): geen string per hoekpunt bij het bouwen van de knooppuntindex (bereik ruim 3000 km, zie scripts/perf/nodekey_bench.mjs)
const nodeKey = (p) => (Math.round(p[0] * 10) + 33554432) * 67108864 + (Math.round(p[1] * 10) + 33554432);

// The nodes (shared vertices) of the roads by road. The city's roads are indexed at once; a road that
// streamed in with a province tile (it lives in the map's road grid, not in map.roads) is indexed the
// first time it is asked for, together with every road that touches one of its vertices, so junctions
// on the tiles have their arms: turns, routes and the priority rules (#265).
class LazyNodeMap extends Map {
  constructor(map, nodes) { super(); this.map = map; this.nodes = nodes; this.expanded = new Set(); this.lazy = new Set(); }
  register(r) {
    if (super.has(r)) return;
    super.set(r, r.pts.map((p, idx) => {
      const k = nodeKey(p);
      let n = this.nodes.get(k);
      if (!n) { n = []; n.k = k; this.nodes.set(k, n); } // n.k: de sleutel, voor het opruimen van een lege lijst
      n.push({ road: r, idx });
      return n;
    }));
  }
  get(r) {
    if (!super.has(r)) {
      if (!r || !r.pts || r.pts.length < 2 || r.cat === 'foot' || !this.map.roadsNear) return undefined;
      this.register(r);
      this.lazy.add(r); // zonder stitchEnds: komt hij later in een wijzigingslijst, dan bouwt applyRoadDelta hem alsnog volledig
    }
    if (!this.expanded.has(r)) {
      this.expanded.add(r);
      for (const p of r.pts) for (const o of this.map.roadsNear(p[0], p[1], 3)) if (o.cat !== 'foot' && o.pts.length > 1 && !super.has(o)) { this.register(o); this.lazy.add(o); }
    }
    return super.get(r);
  }
}

// OSM ways that should meet sometimes stop a metre or two short: a loose end joins the nearest vertex of another road
// within 4 m. Every join is recorded (g.stitchOf / g.stitchedTo) so a road that leaves can take its joins with it.
function stitchEnds(map, g, r) {
  const { nodeOf } = g;
  const arr = nodeOf.get(r);
  for (const idx of [0, r.pts.length - 1]) {
    if (arr[idx].length > 1) continue;
    const p = r.pts[idx];
    let best = null, bestD2 = 16, bestRoad = null;
    for (const o of map.roadsNear(p[0], p[1], 4)) {
      if (g.hide && g.hide.has(o) && !Map.prototype.has.call(nodeOf, o)) continue; // nog niet aan de beurt in een gespreide wijzigingslijst (roadGraph): voor de graaf bestaat hij nog niet
      const on = nodeOf.get(o);
      if (o === r || !on) continue;
      o.pts.forEach((q, j) => {
        const d2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
        if (d2 < bestD2) { bestD2 = d2; best = on[j]; bestRoad = o; }
      });
    }
    if (best && best !== arr[idx]) {
      best.push({ road: r, idx });
      arr[idx] = best;
      let rec = g.stitchOf.get(r);
      if (!rec) g.stitchOf.set(r, rec = []);
      rec.push({ idx, best, target: bestRoad });
      let to = g.stitchedTo.get(bestRoad);
      if (!to) g.stitchedTo.set(bestRoad, to = new Set());
      to.add(r);
    }
  }
}

// Een weg uit de graaf halen: zijn eigen hoekpunten en de aansluitingen die hij zelf legde.
function unregisterRoad(g, r) {
  const { nodeOf, nodes } = g;
  const mine = (n) => { let w = 0; for (let q = 0; q < n.length; q++) if (n[q].road !== r) n[w++] = n[q]; n.length = w; };
  const rec = g.stitchOf.get(r);
  if (rec) {
    for (const s of rec) {
      mine(s.best);
      if (!s.best.length && g.nodes.get(s.best.k) === s.best) g.nodes.delete(s.best.k);
      const to = g.stitchedTo.get(s.target);
      if (to) { to.delete(r); if (!to.size) g.stitchedTo.delete(s.target); }
    }
    g.stitchOf.delete(r);
  }
  for (const p of r.pts) {
    const k = nodeKey(p), n = nodes.get(k);
    if (!n) continue;
    mine(n);
    if (!n.length) nodes.delete(k);
  }
  g.stitchedTo.delete(r);
  Map.prototype.delete.call(nodeOf, r);
  nodeOf.expanded.delete(r);
  if (nodeOf.lazy) nodeOf.lazy.delete(r);
}

const drivableRoad = (r) => r.cat !== 'foot' && r.pts.length > 1;

// Een tegel erbij of eraf: alleen de gewijzigde wegen en hun buurt (een weg met een hoekpunt binnen 5 m, en wie eraan
// vastzat) gaan er opnieuw in, in de volgorde van de vorige bouw (_ord). Zelfde uitkomst als een volledige herbouw,
// op de volgorde binnen een knooppuntlijst na (zie docs/PERF-WEGINDEX-21-11.md).
const GRAPH_DELTA_MAX = 1500; // en hooguit een derde van de geladen wegen: daarboven is een volledige bouw goedkoper
function applyRoadDelta(map, g, delta) {
  const last = new Map();
  for (const d of delta) last.set(d.road, d.op);
  const added = [], removed = [];
  const lazy = g.nodeOf.lazy;
  for (const [r, op] of last) {
    const known = Map.prototype.has.call(g.nodeOf, r);
    if (op < 0) { if (known) removed.push(r); }
    else if (known && lazy && lazy.has(r)) { removed.push(r); added.push(r); } // lui aangelegd (een auto of een aansluiting vroeg hem voor de lijst aan de beurt was, zonder aansluitingen): eerst eruit, dan volledig erin
    else if (!known && drivableRoad(r)) added.push(r);
  }
  if (!added.length && !removed.length) return;
  const redo = new Set();
  const near = (r) => {
    for (const p of r.pts) for (const o of map.roadsNear(p[0], p[1], 5)) {
      if (o === r || last.has(o) || redo.has(o) || !Map.prototype.has.call(g.nodeOf, o)) continue;
      if (o.pts.some((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < 25)) redo.add(o);
    }
  };
  for (const r of added) near(r);
  for (const r of removed) near(r);
  // wie aan een vertrekkende of opnieuw te bouwen weg vastzat, moet zelf opnieuw aansluiten
  const todo = [...removed, ...redo];
  const pull = (o) => { if (!last.has(o) && !redo.has(o) && Map.prototype.has.call(g.nodeOf, o)) { redo.add(o); todo.push(o); } };
  for (let q = 0; q < todo.length; q++) {
    const to = g.stitchedTo.get(todo[q]);
    if (to) for (const o of to) pull(o);
    const rec = g.stitchOf.get(todo[q]);
    if (rec) for (const s of rec) pull(s.target); // ook waar hij zelf aan vastzat: de volgorde van de aansluitingen telt
  }
  for (const r of removed) unregisterRoad(g, r);
  for (const r of redo) unregisterRoad(g, r);
  const again = [...redo, ...added].sort((a, b) => (a._ord ?? 0) - (b._ord ?? 0));
  for (const r of again) { g.nodeOf.register(r); g.nodeOf.expanded.add(r); }
  for (const r of again) stitchEnds(map, g, r);
}

// Perf L (#1460): de tijd die het wegennet per frame aan een grote wijzigingslijst mag besteden (ADR 0075, deelsysteem verkeer).
// Zonder levend frame-meetpunt (tests, titelscherm) geldt dit niet: dan gaat alles in één keer, zoals voorheen.
const GRAPH_CHUNK = 8;
const GRAPH_FRAME_MS = 1.2;
let graphFrame = -1, graphSpent = 0;
function graphRoom() {
  if (!frameBudget.active()) return Infinity;
  const f = frameBudget.frameNo();
  if (f !== graphFrame) { graphFrame = f; graphSpent = 0; }
  return GRAPH_FRAME_MS * frameBudget.scale() - graphSpent;
}

// de kaart waarop de AI rijdt: canUseRoad toetst smalle wegen tegen de voetafdrukken (roadfit.js, #1047)
let fitMap = null;
// perf 21-12: de bijwerking van de graaf (een wijzigingslijst of een herbouw) komt als eigen regel in de haperingenlog
let graphWhy = '';
function roadGraph(map) {
  const t0 = performance.now();
  const g = roadGraphInner(map);
  const ms = performance.now() - t0;
  if (ms >= 15) hitchlog.note(`verkeer: wegennet bijwerken (${graphWhy})`, ms);
  graphWhy = '';
  return g;
}
function roadGraphInner(map) {
  fitMap = map;
  let g = graphCache.get(map);
  // Alleen een wegwijziging hoeft de graaf opnieuw; niet elke tegel-add (geoVer).
  const ver = map._roadVer !== undefined ? map._roadVer : map.geoVer;
  if (g && g.ver === ver) return g;
  if (g && g.pending && graphRoom() <= 0) return g; // de rest van de wijzigingslijst wacht op het volgende frame
  // film/cutscene: oude graaf is goed genoeg
  if (g && typeof document !== 'undefined' && document.body && (document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud'))) return g;
  // Met de gedeelde hoekpuntindex (roadindex.js) volgt de graaf de tegelwissels per weg: de kosten gaan met de wijziging,
  // niet met het aantal geladen wegen. Zonder log of bij een groot pakket (de eerste tegels) bouwt hij helemaal opnieuw.
  if (g && g.idxVer !== undefined && map.roadGrid) {
    const idx = roadIndexOf(map);
    const delta = idx.since(g.idxVer);
    if (delta && delta.length <= Math.max(GRAPH_DELTA_MAX, idx.size / 3)) {
      const room = graphRoom();
      graphWhy = `lijst ${delta.length}`;
      let done = delta.length;
      if (delta.length > GRAPH_CHUNK && room < Infinity) {
        // Perf L (#1460): een tegel met honderden wegen kostte 2 tot 27 ms in één frame (buildPathInto, de eerste auto die het net vroeg); met een levend
        // meetpunt gaat de lijst in stukken van GRAPH_CHUNK wijzigingen, hoogstens GRAPH_FRAME_MS per frame (het eerste stuk altijd, dus geen verhongering).
        const t0 = performance.now();
        done = 0;
        while (done < delta.length && (done === 0 ? room > 0 || graphSpent === 0 : performance.now() - t0 < room)) {
          const n = Math.min(GRAPH_CHUNK, delta.length - done);
          // de kaart (roadsNear) toont al de eindstand: wegen die in dit of een later stuk nog moeten komen bestaan voor de aansluitingen nog niet
          g.hide = new Set();
          for (let i = done + n; i < delta.length; i++) if (delta[i].op > 0) g.hide.add(delta[i].road);
          applyRoadDelta(map, g, delta.slice(done, done + n));
          done += n;
        }
        g.hide = null;
        graphSpent += performance.now() - t0;
      } else applyRoadDelta(map, g, delta);
      if (done < delta.length) { g.pending = true; g.idxVer += done; return g; }
      g.pending = false;
      g.ver = ver; g.idxVer = idx.version; g.geoVer = map.geoVer;
      return g;
    }
  }
  // Een volledige herbouw (alle wegen plus de korte-einden-lus) wacht tot de tegelwachtrij leeg is:
  // geen halve seconde hapering per tegel midden in het spel of de opening (#4).
  if (g && map.tileQueue && map.tileQueue.items && map.tileQueue.items.length) return g;
  // perf 21-12: een volledige herbouw met een oude graaf in handen (80 tot 100 ms in één auto-stap op de ring) gaat in stappen, met hetzelfde
  // meetpunt als de wijzigingslijst hierboven: tot hij klaar is blijft de oude graaf in gebruik. Zonder levend meetpunt (tests) of zonder oude graaf in één keer.
  const room = graphRoom();
  graphWhy = g ? 'herbouw in stappen' : 'eerste bouw';
  if (g && room < Infinity) {
    if (!rebuildJob || rebuildJob.map !== map) rebuildJob = { map, gen: rebuildSteps(map, ver) };
    if (!(room > 0 || graphSpent === 0)) return g;
    const t0 = performance.now();
    let r;
    do r = rebuildJob.gen.next(); while (!r.done && performance.now() - t0 < Math.max(0.5, room));
    graphSpent += performance.now() - t0;
    if (!r.done) return g;
    rebuildJob = null;
    graphCache.set(map, r.value);
    return r.value;
  }
  const done = rebuildSteps(map, ver);
  let r;
  do r = done.next(); while (!r.done);
  graphCache.set(map, r.value);
  return r.value;
}
let rebuildJob = null;
function* rebuildSteps(map, ver) {
  const nodes = new Map();
  const nodeOf = new LazyNodeMap(map, nodes);
  const idxVer = map.roadGrid ? roadIndexOf(map).version : undefined;
  // platte testkaarten zonder raster vallen terug op hun eigen wegenlijst
  const drivable = (map.orderedRoads ? map.orderedRoads() : map['roads'] || []).filter(drivableRoad);
  let n = 0;
  for (const r of drivable) { nodeOf.register(r); if ((++n & 15) === 0) yield; }
  nodeOf.expanded = new Set(drivable);
  const g = { nodeOf, nodes, ver, geoVer: map.geoVer, idxVer, stitchOf: new Map(), stitchedTo: new Map() };
  for (const r of drivable) { stitchEnds(map, g, r); if ((++n & 15) === 0) yield; }
  return g;
}

// voor scripts/roadindex_test.mjs: de graaf van een kaart, incrementeel bijgewerkt
export { roadGraph as trafficRoadGraph };
// voor scripts/trafficroute_test.mjs
export { findRoute as trafficFindRoute };

function roadNode(map, road, i) {
  const arr = roadGraph(map).nodeOf.get(road);
  return arr ? arr[i] : null;
}

function isJunction(map, road, i) {
  if (i === 0 || i === road.pts.length - 1) return true;
  const node = roadNode(map, road, i);
  return !!node && node.length > 1;
}

const LONG_VEHICLE_M = 5.5;
const NARROW_SERVICE_M = 5;
// depth: hoe ver de toets van een doodlopend einde verder kijkt (zie onward); 0 slaat die toets over
export function canUseRoad(v, r, map = fitMap, depth = 4) {
  if (r.cat === 'foot') return false;
  if (isRoadClosed(r)) return false; // dichtgezet (roadclosures.js, #1049): ook voor fietsen en scooters
  const small = v.isBike || v.isScooter;
  if (r.cat === 'cycle' && !small) return false;
  if (v.isMotor && !motorRoadAllowed(v.model, r)) return false; // brommers and motors keep off the fietspad
  if (r.busOnly && !busLaneUser(v)) return false;
  // #1460: een inrijverbod uit de tags (C2/C3/C12: motor_vehicle=no, access=private, alleen fietsers) geldt ook voor de AI; de bus
  // heeft zijn eigen net hieronder, en een auto van een missie volgt de speler (zoals de bus van M23 hieronder)
  if (!v.isBus && !v.missionCar && roadAllowed(r, small ? 'fiets' : 'auto') === false) return false;
  // #322: een bus blijft op zijn lijn of het busnet. F3n: niet de bus van een missie (Edzo in de colonne van M23): die volgt de
  // speler over elke weg waar hij past (de regels voor een auto hieronder), anders reed hij rondjes op het busnet naast de colonne
  if (v.isBus && !v.missionCar && !busMagWeg(r, v.busRun ? v.busRun.line : null, v.model.wid)) return false;
  if (small) return true;
  // #1047: een straat waar de gevel op minder dan een halve autobreedte van de hartlijn staat (of die door open water loopt) is niets voor een auto
  if (r.width < v.model.wid + 1.1 || !roadFitsBody(map, r, v.model.wid)) return false;
  // S14 (#1049): een lang voertuig (vrachtwagen, tankwagen; de bus heeft zijn eigen net) niet over de smalle dienstwegen achter de winkels en
  // tussen de parkeervakken: daar haalt hij elke bocht en elke keerbeweging met de achterkant over de stoep of langs de gevel (Oostwijk)
  if (!v.isBus && (v.model.len || 0) > LONG_VEHICLE_M && r.type === 'service' && (r.width || 0) < NARROW_SERVICE_M) return false;
  // #1887: een vrachtwagen of een auto met een kar blijft uit krappe straatjes
  if (!v.missionCar && isLang(v.model) && (r.width || 0) < MIN_BREEDTE_LANG) return false;
  const f = r._fit;
  if (depth <= 0 || !map) return true;
  // Loopt de weg aan dit uiteinde verder? Alleen een aansluitende weg waar DIT voertuig op mag telt: een fietspad, een dichtgezette weg,
  // een garage-inrit of een tweede doodlopend stuk is voor de auto ook een eind (S14, #1049: het Martinikerkhof liep in twee stukken dood
  // tegen het voetgangersgebied; het eerste stuk telde het tweede als aansluiting, de auto reed erin en keerde tegen de gevel).
  // (isJunction telt een weguiteinde zelf altijd mee; hier gaat het om aansluitende wegen: meer dan een weg op het hoekpunt)
  const onward = (i) => (roadNode(map, r, i) || []).some((e) => e.road !== r && canUseRoad(v, e.road, map, depth - 1));
  // een doodlopend einde aan open water (de sloot achter het landpad): daar keren is erin rijden
  if (f && f.endWet && (r.width || 0) <= 7.5) {
    if ((f.endWet & 1) && !onward(0)) return false;
    if ((f.endWet & 2) && !onward(r.pts.length - 1)) return false;
  }
  // #1049: een doodlopend einde waar de gevel binnen een autolengte plus 2 m staat: wie daar keert, schaaft langs de gevel (de
  // keerboog zwaait de neus ruim uit; Molenstreek, servicewegen achter de garages in de audit)
  if (f && f.endRoom && (r.width || 0) <= 7.5) {
    // S11b: de keerboog (tightTurn, 0,45 keer de draaicirkel) zwaait de auto tot ca. 5 m opzij; een autolengte plus 2 m liet
    // Molenstreek open (de gevel 7 m van het eind), plus 3,5 m houdt hem dicht. endRoom telt tot 9 m (roadfit.js END_CAP)
    const need = Math.min(9, (v.model.len || 4.4) + 3.5);
    if (f.endRoom[0] < need && !onward(0)) return false;
    if (f.endRoom[1] < need && !onward(r.pts.length - 1)) return false;
  }
  return true;
}

function segHeading(road, i, j) {
  const a = road.pts[i], b = road.pts[j];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

function chooseTurn(v, map, road, at, dir, rng, goal) {
  const node = roadNode(map, road, at) || [{ road, idx: at }];
  const inHeading = segHeading(road, at - dir, at);
  const opts = [];
  for (const e of node) {
    if (e.road !== road && !canUseRoad(v, e.road)) continue;
    for (const d of [1, -1]) {
      const j = e.idx + d;
      if (j < 0 || j >= e.road.pts.length) continue;
      if (e.road.oneway && d < 0 && !(v.isBus && e.road.busContra)) continue;
      if (e.road === road && e.idx === at && d === -dir) continue;
      opts.push({ road: e.road, dir: d, idx: e.idx, turn: normalizeAngle(segHeading(e.road, e.idx, j) - inHeading) });
    }
  }
  let pool = opts.filter((o) => Math.abs(o.turn) < 2);
  if (!pool.length) pool = opts.filter((o) => Math.abs(o.turn) < 2.6);
  if (!pool.length) pool = opts;
  if (!pool.length) return { road, dir: -dir, idx: at, uturn: true, from: road, at };

  let pick = pool[pool.length - 1];
  if (goal) {
    const p = road.pts[at];
    const gx = goal.x - p[0], gy = goal.y - p[1], gl = Math.hypot(gx, gy) || 1;
    let best = -Infinity;
    for (const o of pool) {
      const h = segHeading(o.road, o.idx, o.idx + o.dir);
      const score = (Math.cos(h) * gx + Math.sin(h) * gy) / gl + rng() * 0.15;
      if (score > best) { best = score; pick = o; }
    }
    if (best < -0.4 && !road.oneway) pick = { road, dir: -dir, idx: at, uturn: true };
  } else {
    const small = v.isBike || v.isScooter;
    const weights = pool.map((o) => {
      let w = Math.abs(o.turn) < 0.45 ? 3 : 1;
      if (v.isBus && (o.road.cat === 'major' || o.road.cat === 'normal')) w *= 3;
      if (v.isBus && o.road.busOnly) w *= 4;
      if (small && o.road.cat === 'cycle') w *= 2;
      return w;
    });
    let r = rng() * weights.reduce((a, b) => a + b, 0);
    for (let k = 0; k < pool.length; k++) {
      r -= weights[k];
      if (r <= 0) { pick = pool[k]; break; }
    }
  }
  return { road: pick.road, dir: pick.dir, idx: pick.idx, uturn: !!pick.uturn, from: road, at };
}

function nextTurn(v, map, rng, goal, k, road, at, dir) {
  let t = v.plan[k];
  if (!t || t.from !== road || t.at !== at) {
    t = chooseTurn(v, map, road, at, dir, rng, goal);
    v.plan.length = k;
    v.plan.push(t);
  }
  return t;
}

// F3n (#1460): het dichtstbijzijnde punt bij (gx, gy) op een weg die dit voertuig mag nemen. Lag het doel aan een steeg die te smal
// is voor de ambulance of de tankwagen, dan vond findRoute geen route en reed hij rondjes om het doel (de wegkeuze per kruising).
const USABLE_NEAR_M = 120;
const _cpU = { x: 0, y: 0, t: 0, dist2: 0 };
export function usableRoadPoint(v, map, gx, gy, reach = 300) {
  const near = map.nearestRoadPoint(gx, gy, reach, true);
  if (!near || canUseRoad(v, near.road)) return near;
  let best = null, bd = Infinity;
  for (const r of map.roadsNear(gx, gy, USABLE_NEAR_M)) {
    if (r === near.road || r.cat === 'foot' || r.cat === 'cycle' || !canUseRoad(v, r)) continue;
    const P = r.pts;
    for (let i = 0; i < P.length - 1; i++) {
      const c = closestPointOnSegment(gx, gy, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], _cpU);
      if (c.dist2 < bd) { bd = c.dist2; best = { x: c.x, y: c.y, road: r }; }
    }
  }
  return best || near;
}

// A* over the junction graph to the drivable point nearest (gx, gy); the
// result replaces v.plan with one entry per junction along the route.
const ROUTE_MAX_EXPANSIONS = 6000;

function findRoute(v, map, gx, gy) {
  // een bus mikt op de dichtstbijzijnde weg waar hij mag rijden, niet op het parallelle straatje naast zijn lijn (#322)
  const target = (v.isBus && busSpawnPoint(map, v.busRun ? v.busRun.line : null, gx, gy, 60)) || usableRoadPoint(v, map, gx, gy);
  if (!target || !canUseRoad(v, target.road)) return false;
  const tp = target.road.pts;
  let ti = 0, tBest = Infinity;
  tp.forEach((p, i) => { const d = Math.hypot(p[0] - target.x, p[1] - target.y); if (d < tBest) { tBest = d; ti = i; } });
  const goalNode = roadNode(map, target.road, ti);
  const { nodeOf } = roadGraph(map);
  // a streamed tile's road is not in the city road graph: no route from or over it
  if (!nodeOf.get(v.road)) return false;
  // Perf L (#1460): de zoektocht liep tot 15 ms (elke anderhalve seconde voor een achtervolger). Wat telkens opnieuw werd uitgerekend staat nu per
  // zoekopdracht in een geheugen: of dit voertuig een weg mag gebruiken (canUseRoad kijkt per aanroep ook naar de aansluitende wegen) en of een
  // hoekpunt een kruispunt is (zonder elke keer de graaf op te vragen: zo verandert hij ook niet halverwege). Zelfde uitkomst.
  const usable = new Map();
  const canUse = (road) => { let u = usable.get(road); if (u === undefined) usable.set(road, u = canUseRoad(v, road)); return u; };
  const nodesOf = (road, i) => { const arr = nodeOf.get(road); return arr ? arr[i] : null; };
  const isJ = (road, i) => { if (i === 0 || i === road.pts.length - 1) return true; const nd = nodesOf(road, i); return !!nd && nd.length > 1; };
  const stateKey = (road, idx, dir) => (isJ(road, idx) && nodeOf.get(road) ? nodeOf.get(road)[idx] : road.pts[idx][0] + ',' + road.pts[idx][1] + ',' + dir);
  const b = v.segIdx + v.dir;
  const start = { road: v.road, idx: b, dir: v.dir, g: Math.hypot(v.road.pts[b][0] - v.x, v.road.pts[b][1] - v.y), prev: null };
  const h = (p) => Math.hypot(p[0] - tp[ti][0], p[1] - tp[ti][1]);
  start.f = start.g + h(v.road.pts[b]);
  const open = [start];
  const push = (x) => {
    open.push(x);
    for (let i = open.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (open[p].f <= open[i].f) break;
      [open[p], open[i]] = [open[i], open[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = open[0], last = open.pop();
    if (open.length) {
      open[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < open.length && open[l].f < open[m].f) m = l;
        if (r < open.length && open[r].f < open[m].f) m = r;
        if (m === i) break;
        [open[m], open[i]] = [open[i], open[m]];
        i = m;
      }
    }
    return top;
  };
  const best = new Map([[stateKey(v.road, b, v.dir), start.g]]);
  let found = null;
  for (let n = 0; n < ROUTE_MAX_EXPANSIONS && open.length; n++) {
    const cur = pop();
    const curNodes = nodeOf.get(cur.road);
    if (!curNodes) continue;
    const node = curNodes[cur.idx];
    if (node === goalNode) { found = cur; break; }
    const curJ = isJ(cur.road, cur.idx);
    const exits = curJ ? node : [{ road: cur.road, idx: cur.idx }];
    for (const e of exits) {
      if (!canUse(e.road)) continue;
      for (let d = 1; d !== 0; d = d === 1 ? -1 : 0) {
        if (!curJ && d !== cur.dir) continue;
        const j = e.idx + d;
        if (j < 0 || j >= e.road.pts.length) continue;
        // a pursuing police car may take a one-way street the wrong way
        const wrongWay = e.road.oneway && d < 0;
        if (wrongWay && !v.isPolice) continue;
        const a = e.road.pts[e.idx], q = e.road.pts[j];
        const g = cur.g + Math.hypot(q[0] - a[0], q[1] - a[1]) * (wrongWay ? 1.6 : 1) + (e.road === cur.road && d === -cur.dir ? 25 : 0);
        const key = stateKey(e.road, j, d);
        if (g >= (best.get(key) ?? Infinity)) continue;
        best.set(key, g);
        push({ road: e.road, idx: j, dir: d, g, f: g + h(q), prev: cur, exitIdx: e.idx });
      }
    }
  }
  if (!found) return false;
  const steps = [];
  for (let s = found; s.prev; s = s.prev) steps.push(s);
  steps.reverse();
  const plan = [];
  let arrRoad = v.road, arrIdx = b;
  for (const st of steps) {
    if (isJunction(map, arrRoad, arrIdx)) {
      plan.push({ road: st.road, dir: st.dir, idx: st.exitIdx, uturn: false, from: arrRoad, at: arrIdx });
    }
    arrRoad = st.road; arrIdx = st.idx;
  }
  v.plan = plan;
  v.routeEnd = { road: target.road, idx: ti, x: target.x, y: target.y };
  return true;
}

// Voorsorteren: on a wide road, a car that turns left at the next junction
// moves to the inner lane for the last 40 m.
function wantsTurnLane(v) {
  const t = v.plan && v.plan[0];
  if (!t || t.from !== v.road || t.uturn) return false;
  const r = v.road;
  if ((r.width || 0) < (r.oneway ? 7 : 9)) return false;
  const p = r.pts[t.at];
  const d = hyp(p[0] - v.x, p[1] - v.y);
  if (d > 40 || d < 3) return false;
  const prev = r.pts[t.at - v.dir], next = t.road.pts[t.idx + t.dir];
  if (!prev || !next) return false;
  const inH = Math.atan2(p[1] - prev[1], p[0] - prev[0]);
  const q = t.road.pts[t.idx];
  const outH = Math.atan2(next[1] - q[1], next[0] - q[0]);
  return normalizeAngle(outH - inH) < -0.5;
}

// Move segIdx forward once the vehicle has passed the end of its segment, or
// is already closer to the next one (a corner that got cut).
function advanceAlongRoad(v, map, rng, goal) {
  for (let k = 0; k < 6; k++) {
    const road = v.road, b = v.segIdx + v.dir;
    const A = lanePoint(map, road, v.segIdx, v.dir, v, _la), B = lanePoint(map, road, b, v.dir, v, _lb);
    const cur = closestPointOnSegment(v.x, v.y, A[0], A[1], B[0], B[1], _cpA);
    let t = null, nRoad = road, nDir = v.dir, nIdx = b;
    if (isJunction(map, road, b)) {
      t = nextTurn(v, map, rng, goal, 0, road, b, v.dir);
      nRoad = t.road; nDir = t.dir; nIdx = t.idx;
    }
    const C = lanePoint(map, nRoad, nIdx, nDir, v, _lc), D = lanePoint(map, nRoad, nIdx + nDir, nDir, v, _ld);
    const nxt = closestPointOnSegment(v.x, v.y, C[0], C[1], D[0], D[1], _cpB);
    if (cur.t < 1 && !(nxt.t > 0 && nxt.dist2 < cur.dist2)) break;
    if (t) {
      v.plan.shift();
      v.deadEndBounces = t.uturn ? (v.deadEndBounces || 0) + 1 : 0;
    }
    v.road = nRoad; v.dir = nDir; v.segIdx = nIdx;
  }
}

const PATH_LEN = 45;
const PLAN_DEPTH = 4;

// #652: één vaste buffer per voertuig in plaats van een nieuwe padpolyline per
// frame. De puntobjecten (v._path) worden hergebruikt en de lane-punten,
// segmentprojecties en tussenstanden schrijven in deze scratch-objecten; alleen
// de eerste frame van een voertuig alloceert nog. trafficPathStats() is de
// teller voor de meting.
const PATH_STATS = { builds: 0, newPoints: 0 };
export function trafficPathStats() { return { ...PATH_STATS }; }
const _la = [0, 0], _lb = [0, 0], _lc = [0, 0], _ld = [0, 0];
const _cpA = { x: 0, y: 0, t: 0, dist2: 0 }, _cpB = { x: 0, y: 0, t: 0, dist2: 0 }, _cpP = { x: 0, y: 0, t: 0, dist2: 0 };
const ROUTE_END_LAT = 6; // m: het doel ligt op (of naast) het pad voor de wagen
const _prE = { s: 0, lat: 0, tx: 0, ty: 0 };
const _prA = { s: 0, lat: 0, tx: 0, ty: 0 }, _prB = { s: 0, lat: 0, tx: 0, ty: 0 }, _prC = { s: 0, lat: 0, tx: 0, ty: 0 }, _prD = { s: 0, lat: 0, tx: 0, ty: 0 };

// Lane-offset polyline ahead of the vehicle, following its planned turns.
// Points flagged j are junction nodes. #652: it fills the vehicle's own buffer
// (v._path) with reused point objects instead of building a new array and a new
// object per point every frame.
// #1048: de twee hulpfuncties (point, push) waren per aanroep nieuwe sluitingen; nu staan ze op moduleniveau en delen
// hun stand in _bp (een pad wordt altijd in een keer gebouwd, geen herhaling in nextTurn).
const _bp = { path: null, n: 0, s: 0, px: 0, py: 0, map: null, v: null, road: null, idx: 0, dir: 1 };
function bpPoint() {
  const path = _bp.path;
  let p = path[_bp.n];
  if (!p) { p = path[_bp.n] = {}; PATH_STATS.newPoints++; }
  _bp.n++;
  return p;
}
function bpPush(junction) {
  lanePoint(_bp.map, _bp.road, _bp.idx, _bp.dir, _bp.v, _lc);
  _bp.s += hyp(_lc[0] - _bp.px, _lc[1] - _bp.py);
  _bp.px = _lc[0]; _bp.py = _lc[1];
  const p = bpPoint();
  p.x = _bp.px; p.y = _bp.py; p.s = _bp.s; p.j = junction; p.r = _bp.road; p.i = _bp.idx;
  p.node = undefined; p.from = undefined; p.fromDir = undefined;
  return p;
}
// #1049: bochtbogen. De boog van een afslag wordt een keer berekend (bewaard bij de afslag in v.plan) uit de rijstrookpunten
// rond het knooppunt, ruimer als een gevel te dichtbij komt (turnarcs.js); het pad volgt dan de boog in plaats van de hoek te snijden.
const _ta = [0, 0], _tb = [0, 0], _tc = [0, 0], _td = [0, 0];
const _arcAt = { i: 0, t: 0, d: 0, x: 0, y: 0 };
const ARC_HOLD = 2.2;     // m: zo dichtbij de boog volgt de auto hem vanaf zijn eigen plek
export const ARC_STATS = { made: 0, null: 0, wide: 0, verts: 0 };
function turnArcFor(v, map, t, road, idx, dir) {
  if (v.isBike || v.isScooter || t.uturn || !t.road) return null;
  const key = v.laneMode || '';
  if (t._arcKey === key && t._arc !== undefined) return t._arc;
  t._arcKey = key; t._arc = null;
  const pi = idx - dir, ni = t.idx + t.dir;
  if (pi < 0 || pi >= road.pts.length || ni < 0 || ni >= t.road.pts.length) return null;
  const A = lanePoint(map, road, pi, dir, v, [0, 0]), J = lanePoint(map, road, idx, dir, v, [0, 0]);
  const O = lanePoint(map, t.road, t.idx, t.dir, v, [0, 0]), B = lanePoint(map, t.road, ni, t.dir, v, [0, 0]);
  arcClass(v);
  const R0 = v._arcR0;
  const near = map.buildingsNear(J[0], J[1], 40);
  const arc = turnArc(A, J, O, B, {
    R0, margin: v._arcMargin,
    clearance: (x, y) => facadeClearance(near, x, y),
  });
  if (arc) { arc.toRoad = t.road; arc.toIdx = t.idx; ARC_STATS.made++; if (arc.R > R0 * 1.01) ARC_STATS.wide++; } else ARC_STATS.null++;
  t._arc = arc;
  return arc;
}
// de bochtstraal en de gevelmarge hangen alleen van het voertuig af: een keer per voertuig uitrekenen
function arcClass(v) {
  if (v._arcKeyN === undefined) {
    const mc = maxCurvature({ speed: 0, model: v.model, driver: v.driver, tightTurn: false });
    v._arcR0 = Math.max(4.5, 1.2 / Math.max(mc, 0.02));
    v._arcMargin = v.halfWid + 0.3 + Math.max(0, v.halfLen - 2.3) * 0.35;
    v._arcKeyN = Math.round(v._arcR0 * 10) * 1000 + Math.round(v._arcMargin * 100);
  }
  return v._arcKeyN;
}
// bochten in een gewone wegknik (geen kruispunt): zelfde boog, bewaard op de weg per klasse en positie (alleen zonder bijzondere rijstrook)
function vertexArcFor(v, map, road, idx, dir) {
  if (v.isBike || v.isScooter || v.laneMode) return null;
  const pi = idx - dir, ni = idx + dir, n = road.pts.length;
  if (pi < 0 || pi >= n || ni < 0 || ni >= n) return null;
  const ck = arcClass(v);
  const cache = road._varc || (road._varc = new Map());
  const key = ck * 100000 + idx * 2 + (dir > 0 ? 1 : 0);
  let a = cache.get(key);
  if (a !== undefined) return a;
  const A = lanePoint(map, road, pi, dir, v, [0, 0]), J = lanePoint(map, road, idx, dir, v, [0, 0]), B = lanePoint(map, road, ni, dir, v, [0, 0]);
  const near = map.buildingsNear(J[0], J[1], 40);
  a = turnArc(A, J, J, B, { R0: v._arcR0, margin: v._arcMargin, clearance: (x, y) => facadeClearance(near, x, y) });
  if (a) ARC_STATS.verts++;
  cache.set(key, a);
  return a;
}
function bpEmitVertexArc(arc, from, road, idx) {
  for (let k = from; k < ARC_PTS; k++) {
    const mid = k === (ARC_PTS - 1) / 2;
    bpPushXY(arc.pts[2 * k], arc.pts[2 * k + 1], false, mid ? road : undefined, mid ? idx : undefined);
  }
}
function bpPushXY(x, y, junction, r, i) {
  const p = bpPoint();
  _bp.s += hyp(x - _bp.px, y - _bp.py);
  _bp.px = x; _bp.py = y;
  p.x = x; p.y = y; p.s = _bp.s; p.j = junction; p.r = r; p.i = i;
  p.node = undefined; p.from = undefined; p.fromDir = undefined;
  return p;
}
// de bogenpunten vanaf index `from`; het middelste punt is het kruispunt (j), het laatste het knooppunt op de nieuwe weg
function bpEmitArc(arc, from, road, idx) {
  let jp = null;
  for (let k = from; k < ARC_PTS; k++) {
    const mid = k === (ARC_PTS - 1) / 2, last = k === ARC_PTS - 1;
    const p = bpPushXY(arc.pts[2 * k], arc.pts[2 * k + 1], mid, mid ? road : last ? arc.toRoad : undefined, mid ? idx : last ? arc.toIdx : undefined);
    if (mid) jp = p;
  }
  return jp;
}
function buildPathInto(v, map, rng, goal) {
  let road = v.road, dir = v.dir, idx = v.segIdx + dir;
  const A = lanePoint(map, road, v.segIdx, dir, v, _la), B = lanePoint(map, road, idx, dir, v, _lb);
  const start = closestPointOnSegment(v.x, v.y, A[0], A[1], B[0], B[1], _cpA);
  const path = v._path || (v._path = []);
  _bp.path = path; _bp.n = 0; _bp.map = map; _bp.v = v;
  let k = 0;
  const p0 = bpPoint();
  p0.x = start.x; p0.y = start.y; p0.s = 0; p0.j = false; p0.r = undefined; p0.i = undefined; p0.node = undefined; p0.from = undefined; p0.fromDir = undefined;
  _bp.px = start.x; _bp.py = start.y; _bp.s = 0;
  const arcOn = v._arc;
  v._onArc = false;
  if (arcOn) {
    if (road === arcOn.toRoad && v.segIdx === arcOn.toIdx && nearestOnArc(arcOn.pts, v.x, v.y, _arcAt).d <= ARC_HOLD && (_arcAt.i < ARC_PTS - 2 || _arcAt.t < 1)) {
      p0.x = _arcAt.x; p0.y = _arcAt.y; _bp.px = p0.x; _bp.py = p0.y;
      bpEmitArc(arcOn, _arcAt.i + 1, null, 0);
      v._onArc = true;
    } else v._arc = null;
  }
  let vArc = null;
  for (let guard = 0; guard < 120 && _bp.s < PATH_LEN; guard++) {
    const junction = isJunction(map, road, idx);
    _bp.road = road; _bp.idx = idx; _bp.dir = dir;
    if (junction && k < PLAN_DEPTH) {
      const t = nextTurn(v, map, rng, goal, k++, road, idx, dir);
      const arc = turnArcFor(v, map, t, road, idx, dir);
      let jp = null;
      if (arc) {
        let from = 0;
        if (_bp.n === 1 && k === 1 && nearestOnArc(arc.pts, v.x, v.y, _arcAt).d <= ARC_HOLD && (_arcAt.i > 0 || _arcAt.t > 0)) {
          const p0a = _bp.path[0];
          p0a.x = _arcAt.x; p0a.y = _arcAt.y; _bp.px = p0a.x; _bp.py = p0a.y;
          from = _arcAt.i + 1;
          v._onArc = true;
        }
        if (k === 1) v._arc = arc;
        jp = bpEmitArc(arc, from, road, idx);
      } else {
        jp = bpPush(true);
        _bp.road = t.road; _bp.idx = t.idx; _bp.dir = t.dir;
        bpPush(false);
      }
      if (jp) { jp.node = roadNode(map, road, idx); jp.from = road; jp.fromDir = dir; }
      road = t.road; dir = t.dir; idx = t.idx;
      _bp.road = road; _bp.idx = idx; _bp.dir = dir;
    } else if (!junction && (vArc = vertexArcFor(v, map, road, idx, dir))) {
      let from = 0;
      if (_bp.n === 1 && nearestOnArc(vArc.pts, v.x, v.y, _arcAt).d <= ARC_HOLD && (_arcAt.i > 0 || _arcAt.t > 0)) {
        const p0a = _bp.path[0];
        p0a.x = _arcAt.x; p0a.y = _arcAt.y; _bp.px = p0a.x; _bp.py = p0a.y;
        from = _arcAt.i + 1;
        v._onArc = true;
      }
      bpEmitVertexArc(vArc, from, road, idx);
    } else {
      const jp = bpPush(junction);
      if (junction) {
        jp.node = roadNode(map, road, idx);
        jp.from = road;
        jp.fromDir = dir;
        break;
      }
    }
    idx += dir;
  }
  path.length = _bp.n;
  PATH_STATS.builds++;
  _bp.path = null; _bp.map = null; _bp.v = null; _bp.road = null;
  return path;
}

const _pa = [0, 0], _pb = [0, 0], _pc = [0, 0];
const _nearVeh = []; // #653: hergebruikte kandidatenlijst
function pointAlongInto(path, s, out) {
  for (let i = 1; i < path.length; i++) {
    if (path[i].s < s) continue;
    const a = path[i - 1], b = path[i];
    const span = b.s - a.s;
    const t = span > 1e-6 ? (s - a.s) / span : 0;
    out[0] = lerp(a.x, b.x, t); out[1] = lerp(a.y, b.y, t);
    return out;
  }
  const last = path[path.length - 1];
  out[0] = last.x; out[1] = last.y;
  return out;
}



function projectOnPathInto(path, x, y, out) {
  let bestI = -1, bestT = 0, bestD2 = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (b.s - a.s < 0.05) continue;
    const cp = closestPointOnSegment(x, y, a.x, a.y, b.x, b.y, _cpP);
    if (cp.dist2 < bestD2) { bestD2 = cp.dist2; bestI = i; bestT = cp.t; }
  }
  if (bestI < 0) return null;
  const a = path[bestI - 1], b = path[bestI];
  const L = b.s - a.s;
  out.s = a.s + L * bestT; out.lat = Math.sqrt(bestD2); out.tx = (b.x - a.x) / L; out.ty = (b.y - a.y) / L;
  return out;
}

// De hooks (vehicleHooks.crossingSpeedLimit, bridgeSpeedLimit, zebraSpeedLimit)
// krijgen een functie; die houdt de oude, allockerende vorm (3 per frame).
function projectOnPath(path, x, y) {
  return projectOnPathInto(path, x, y, { s: 0, lat: 0, tx: 0, ty: 0 });
}

// Fastest speed now that still lets the vehicle take every upcoming bend at
// a comfortable sideways acceleration, braking at `decel`.
function curveSpeedLimit(v, path, aLat, decel, inTurn) {
  let vmax = Infinity;
  const end = path[path.length - 1].s;
  // #1049: the turn still under the car. The samples below start 3 m out, so a car in the last metres of a bochtboog saw no
  // bend at all and sped up with its nose still pointing out of the turn: a van coming out of the Vismarkt swung into the
  // gevelhoek of the Pelsterstraat at 8 m/s. In and just after a bochtboog (inTurn) the car's own heading against the path
  // over the next 3 m counts as the bend; a lane change on a straight road is no turn and keeps its speed.
  if (inTurn && end > 3 && !v.tightTurn) {
    const q0 = path[0], q1 = pointAlongInto(path, 3, _pb);
    const turn0 = Math.abs(normalizeAngle(Math.atan2(q1[1] - q0.y, q1[0] - q0.x) - v.angle));
    // (the chord to 3 m ahead deviates half as much as the heading turns over those 3 m on a circle: count the whole turn)
    if (turn0 >= 0.04 && turn0 < Math.PI / 2) vmax = Math.max(2.5, Math.sqrt(aLat * 3 / (2 * turn0)));
  }
  for (let s = 3; s < end - 3; s += 2) {
    const p0 = pointAlongInto(path, s - 3, _pa), p1 = pointAlongInto(path, s, _pb), p2 = pointAlongInto(path, s + 3, _pc);
    const h1 = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    const h2 = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
    const turn = Math.abs(normalizeAngle(h2 - h1));
    if (turn < 0.08) continue;
    const vc = Math.max(2.5, Math.sqrt(aLat * 3 / turn));
    vmax = Math.min(vmax, Math.sqrt(vc * vc + 2 * decel * Math.max(0, s - v.halfLen)));
  }
  return vmax;
}

// Planned (comfortable) deceleration for AI speed profiles; the brake pedal
// itself can still use the model's full m.brake when something jumps out.
function aiComfortDecel(v) {
  const m = v.model;
  return v.isBike || v.isScooter ? m.brake * 0.4 : Math.min(7, m.brake * 0.3);
}

// The player (or companion) on foot in the lane ahead: traffic tries to stop
// in front of them, which is what makes carjacking possible at all.
// Every so often a driver is on their phone: they notice the walker late
// (and stop hard, maybe too late) or not at all. Rolled once per encounter;
// fast, aggressive drivers are distracted more often.
const DISTRACT_LATE = 0.1;
const DISTRACT_BLIND = 0.035;
function rollDistraction(v, world) {
  if (world.time < (v.attnUntil || 0)) return v.attn;
  const aggro = v.cruiseScale > 1.06 || v.isPolice ? 2.2 : 1;
  const r = Math.random();
  v.attn = r < DISTRACT_BLIND * aggro ? 'blind' : r < (DISTRACT_BLIND + DISTRACT_LATE) * aggro ? 'late' : 'ok';
  v.attnUntil = world.time + 6;
  return v.attn;
}

function walkerAheadLimit(v, path, world, decel) {
  let vmax = Infinity;
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle);
  const extra = world.yieldWalkers;
  const n = extra ? extra.length + 2 : 2;
  for (let k = 0; k < n; k++) {
    const w = k === 0 ? hoofdspeler(world) : k === 1 ? world.companion : extra[k - 2];
    if (!w || w.inVehicle || w.state === 'dead' || w.swimming) continue;
    const dx = w.x - v.x, dy = w.y - v.y;
    const fwd = dx * fx + dy * fy;
    if (fwd < v.halfLen - 0.5 || fwd > 32 || Math.abs(dy * fx - dx * fy) > 6) continue;
    const pr = projectOnPathInto(path, w.x, w.y, _prA);
    if (!pr || pr.lat > v.halfWid + 0.9) continue;
    const stopS = pr.s - v.halfLen - 1.4;
    const attn = Math.abs(v.speed) > 4 ? rollDistraction(v, world) : 'ok';
    if (attn === 'blind') continue;
    // late: only reacts in the last ~0.3 s, then stands on the brakes
    if (attn === 'late' && stopS > Math.abs(v.speed) * 0.3) continue;
    vmax = Math.min(vmax, Math.sqrt(2 * (attn === 'late' ? v.model.brake * 0.8 : decel) * Math.max(0, stopS)));
  }
  return vmax;
}

// Car-following: keep a stopping distance plus a time gap to whatever sits
// on our path ahead - same-direction traffic, crossing traffic at a
// junction, or something oncoming in our own lane.
// #1047: een hergebruikt resultaat (de beller leest het in dezelfde stap en bewaart het niet)
const _follow = { vmax: Infinity, leader: null, leaderS: Infinity, gap: Infinity };
const _hitFront = { s: 0, lat: 0, tx: 0, ty: 0 };
const _PROBE_K = [0, 0.8, -0.8];
// S11 (#1478): een oplegger (12-14 m) is te lang voor drie meetpunten; een auto paste ertussen en reed door de bak
const _PROBE_K_LONG = [0, 0.8, -0.8, 0.4, -0.4, 1, -1];
const _prK = [_prA, _prB, _prC, ...[0, 1, 2, 3].map(() => ({ s: 0, lat: 0, tx: 0, ty: 0 }))];
// Het botsvolume van een oplegger (v.oplegger, sidejob_vracht.js) als obstakel in dezelfde vorm als een voertuig. Gekoppeld rijdt
// hij met de trekker mee, los staat hij stil. Hergebruikte objecten (#1047); dezelfde id als de trekker, zodat negeren of inhalen
// van de trekker ook voor zijn bak geldt.
const _opl = [];
function trailerObstacles(near, v) {
  let k = 0;
  for (let i = 0; i < near.length; i++) {
    const o = near[i], b = o.oplegger;
    if (!b || o === v) continue;
    const p = _opl[k] || (_opl[k] = { isTrailerBody: true, isBoat: false, sinking: false, wrecked: false });
    p.id = o.id; p.driver = o.driver; p.z = o.z || 0;
    p.x = b.x; p.y = b.y; p.angle = b.angle; p.halfLen = b.halfLen; p.halfWid = b.halfWid;
    p.speed = b.coupled ? o.speed : 0; p.driftX = b.coupled ? o.driftX || 0 : 0; p.driftY = b.coupled ? o.driftY || 0 : 0;
    k++;
  }
  return k;
}
// m: a leader this close (bumper to body) was run into, not followed (the stop gap is 1.8 m)
const WEDGE_GAP = 0.6;
export function followSpeedLimit(v, path, world, decel, chase) {
  let vmax = Infinity, leader = null, leaderS = Infinity, leaderGap = Infinity;
  const ignoring = world.time < (v.ignoreUntil || 0) ? v.ignoreId : -1;
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle);
  const stopGap = chase ? 1 : v.isBike || v.isScooter ? 0.8 : 1.8;
  const timeGap = chase ? 0.35 : 0.9;
  const vHL = v.halfLen, vHW = v.halfWid; // #1048: de getters een keer per auto, niet per buur en meetpunt (elk geeft een getal op de heap)
  const corridor = vHL + 3 + Math.abs(v.speed) * 0.8;
  const creeping = world.time < (v.creepUntil || 0);
  // #653: alleen de buren uit de index; de checks binnen de lus blijven gelijk
  // #1048: geindexeerde lus en een vaste lijst voor de drie meetpunten: geen iterator en geen array-literal per buur
  const near = vehiclesNear(world, v.x, v.y, PATH_LEN + 5, _nearVeh);
  const nNear = near.length, nAll = nNear + trailerObstacles(near, v);
  if (simKernelOn() && kernelFollow(v, path, world, decel, chase, near, nNear, _opl, nAll - nNear, _follow)) return _follow;
  for (let ni = 0; ni < nAll; ni++) {
    const o = ni < nNear ? near[ni] : _opl[ni - nNear];
    if (o === v || o.isBoat || o.sinking || o.id === ignoring || Math.abs((o.z || 0) - (v.z || 0)) > 3) continue;   // (a car in the garage under the street is no leader, parkeergarage.js)
    const oHL = o.halfLen, oHW = o.halfWid;
    if (chase && v.chaseDodge && o.driver === 'player') continue;
    const dx = o.x - v.x, dy = o.y - v.y;
    if (dx * dx + dy * dy > (PATH_LEN + 5) ** 2) continue;
    const rel = Math.cos(o.angle - v.angle);
    if (creeping && rel < 0.5 && !o.wrecked && !o.isTrailerBody) continue;   // door een oplegger kruipt niemand heen (#1478)
    // same-direction traffic alongside or behind is never our leader (two
    // vehicles side by side must not both wait for each other)
    if (rel > 0.8 && dx * Math.cos(v.angle) + dy * Math.sin(v.angle) < 0) continue;
    const ofx = Math.cos(o.angle), ofy = Math.sin(o.angle);
    const reach = vHW + oHW + (rel < -0.5 ? 0.1 : 0.3);
    const passing = v.laneMode === 'pass' && o.id === v.passId;
    // #1049: a creeping car (gridlock breaker) no longer brakes for a parked or abandoned car beside its path just because its
    // own nose points at it (a car askew after keren); it still brakes for one on its path (the projection below)
    const besidePath = creeping && !o.isTrailerBody && (o.parked || !o.road);
    let hit = null;
    const probes = o.isTrailerBody ? _PROBE_K_LONG : _PROBE_K;
    for (let ki = 0; ki < probes.length; ki++) {
      const k = probes[ki];
      const qx = o.x + ofx * oHL * k, qy = o.y + ofy * oHL * k;
      const fwd = (qx - v.x) * fx + (qy - v.y) * fy;
      if (fwd < 0.3) continue;
      const pr = projectOnPathInto(path, qx, qy, _prK[ki]);
      if (pr && pr.lat < reach && (!hit || pr.s < hit.s)) hit = pr;
      // right in front of the bumper counts even where the path bends away
      const side = Math.abs((qy - v.y) * fx - (qx - v.x) * fy);
      if (!passing && !besidePath && fwd < corridor && side < reach - 0.2 && (!hit || fwd < hit.s)) { hit = _hitFront; hit.s = fwd; hit.lat = side; hit.tx = fx; hit.ty = fy; }
    }
    if (!hit) continue;
    let along = (ofx * o.speed + o.driftX) * hit.tx + (ofy * o.speed + o.driftY) * hit.ty;
    if (along < -1) {
      const pc = projectOnPathInto(path, o.x, o.y, _prD);
      if (!pc || pc.lat > vHW + oHW - 0.1) continue;
      along = 0;
    }
    const lead = Math.max(0, along);
    const gap = hit.s - vHL - Math.max(oHW, oHL * 0.2);
    const room = chase ? 1 : hazardRoom(o) * blinkerRoom(o); // alarmlichten aan: het verkeer houdt meer afstand
    const vf = Math.max(0, Math.min(
      lead + 0.5 * (gap - stopGap * room - timeGap * room * Math.max(0, v.speed)),
      Math.sqrt(Math.max(0, 2 * decel * (gap - stopGap * room))) + lead * 0.7,
    ));
    if (vf < vmax) { vmax = vf; leader = o; leaderS = hit.s; leaderGap = gap; }
  }
  _follow.vmax = vmax; _follow.leader = leader; _follow.leaderS = leaderS; _follow.gap = leaderGap;
  return _follow;
}

// Speed that brings the vehicle to a halt at the stop line of a red (or a
// still-stoppable amber) signal on its path. Each signal head controls one
// approach direction; once past a stop line on green the rest of that
// junction's heads are not ours to stop for.
function trafficLightLimit(v, path, world) {
  const near = trafficSignalsNear(v.x, v.y);
  if (!near.length) return Infinity;
  const small = v.isBike || v.isScooter;
  const decel = aiComfortDecel(v) * 1.1;
  const reach = Math.max(3.5, laneOffset(v.road, v) + 2);
  const since = world.time - (v.clearedAt || -99);
  const cc = v.clearedCtrl;
  const cleared = cc && (since < 12 || (since < 40 && hyp(v.x - cc.x, v.y - cc.y) < 40)) ? cc : null;
  let vmax = Infinity;
  for (const A of near) {
    if (A.broken || (A.bike && !small) || A.ctrl === cleared) continue;
    const dx = A.x - v.x, dy = A.y - v.y;
    if (dx * dx + dy * dy > 55 * 55) continue;
    const pr = projectOnPathInto(path, A.x, A.y, _prA);
    if (!pr || pr.lat > reach) continue;
    // tangent over a few metres: lane joins at way ends leave tiny kinks
    pointAlongInto(path, Math.max(0, pr.s - 2), _pa); pointAlongInto(path, pr.s + 2, _pb);
    const ax = _pa[0], ay = _pa[1], bx = _pb[0], by = _pb[1];
    if ((bx - ax) * A.hx + (by - ay) * A.hy < 0.6 * hyp(bx - ax, by - ay)) continue;
    const stopS = pr.s - v.halfLen - 1.2;
    const phase = trafficLightPhaseMove(A, !A.bike && turnsLeftAfter(path, pr.s, A));
    const go = phase === 'green' || stopS < -1 ||
      (phase === 'yellow' && (v.speed * v.speed) / (2 * aiComfortDecel(v) * 1.75) > stopS);
    if (go) {
      if (stopS < 3) { v.clearedCtrl = A.ctrl; v.clearedAt = world.time; }
      continue;
    }
    vmax = Math.min(vmax, Math.sqrt(2 * decel * Math.max(0, stopS)));
  }
  return vmax;
}

// Does the path turn left at the junction behind this stop line? Compares the
// heading at the stop line with the heading ~8 m past the junction centre.
function turnsLeftAfter(path, s, A) {
  const sj = s + hyp(A.ax - A.x, A.ay - A.y);
  pointAlongInto(path, sj + 4, _pa); pointAlongInto(path, sj + 10, _pb);
  const ex0 = _pa[0], ey0 = _pa[1], ex1 = _pb[0], ey1 = _pb[1];
  const el = hyp(ex1 - ex0, ey1 - ey0);
  if (el < 1) return false;
  return (A.hx * (ey1 - ey0) - A.hy * (ex1 - ex0)) / el < -0.4;
}

// Unsignalled junction priority, Dutch rules: the higher road class goes
// first (roundabout > major > normal > minor > service), between equals
// traffic from the right goes first, a left turn yields to oncoming traffic,
// otherwise whoever arrives first (ties by id). Vehicles held by a light or
// a queue don't claim, so they can't block traffic that actually can go.
// If everyone we yield to is itself stuck waiting (rechts-voor-gaat on all
// four arms), the lowest id among them goes.
// Same classes as the haaientanden and B6 signs (junctions.js).
function roadRank(r) {
  return roadPriority(r);
}

function realJunction(node) {
  let n = 0;
  for (const e of node) n += (e.idx > 0 ? 1 : 0) + (e.idx < e.road.pts.length - 1 ? 1 : 0);
  return n >= 3;
}

function firstJunction(path) {
  for (const p of path) if (p.j && p.s > 0.5 && p.node && realJunction(p.node)) return p;
  return null;
}

function junctionYieldLimit(v, path, world, decel, claim) {
  const first = firstJunction(path);
  if (!first || first.s > 18) return Infinity;
  const claims = first.node.claims || (first.node.claims = new Map());
  const eta = first.s / Math.max(Math.abs(v.speed), 1.5);
  pointAlongInto(path, Math.max(0, first.s - 3), _pa);
  pointAlongInto(path, first.s + 4, _pb);
  const ax = _pa[0], ay = _pa[1], bx = _pb[0], by = _pb[1];
  const la = hyp(first.x - ax, first.y - ay) || 1, lb = hyp(bx - first.x, by - first.y) || 1;
  const hx = (first.x - ax) / la, hy = (first.y - ay) / la;
  const turnLeft = hx * (by - first.y) / lb - hy * (bx - first.x) / lb < -0.4;
  const rank = roadRank(first.from);
  if (claim) {
    // reused: a fresh object per car per frame lived long enough to be
    // promoted, and the old-space churn showed up as ~150 ms GC pauses
    let c = claims.get(v.id);
    if (!c) claims.set(v.id, c = {});
    c.eta = eta; c.time = world.time; c.from = first.from; c.fromDir = first.fromDir; c.rank = rank;
    c.hx = hx; c.hy = hy; c.turnLeft = turnLeft; c.still = v.stillFor || 0;
  } else claims.delete(v.id);
  let yieldTo = false, othersWaiting = true, minId = v.id;
  for (const [id, c] of claims) {
    if (id === v.id) continue;
    if (world.time - c.time > 0.25) { claims.delete(id); continue; }
    if (c.from === first.from && c.fromDir === first.fromDir) continue;
    let must;
    if (c.eta < 0.8 && c.eta < eta) must = true;
    else if (c.rank !== rank) must = c.rank > rank && c.eta < 6;
    else {
      const cross = hx * c.hy - hy * c.hx;
      const dot = hx * c.hx + hy * c.hy;
      if (cross < -0.35) must = c.eta < eta + 3;
      else if (cross > 0.35) must = c.eta < eta - 2;
      else if (dot < -0.7 && turnLeft !== c.turnLeft) must = turnLeft && c.eta < eta + 2.5;
      else must = c.eta < eta - 0.25 || (Math.abs(c.eta - eta) <= 0.25 && id < v.id);
    }
    if (!must) continue;
    yieldTo = true;
    if (c.still < 1.5) othersWaiting = false;
    if (id < minId) minId = id;
  }
  if (!yieldTo) return Infinity;
  const waited = v.yieldWait || 0;
  if ((waited > 2.5 && othersWaiting && v.id <= minId) || waited > 8 + (v.id % 5)) return Infinity;
  // stop where the junction model puts the teeth or the stop line of this
  // arm (the edge of the crossing carriageway), not on the crossing road
  const arm = world.map && first.r ? junctionArm(world.map, first.r, first.i, first.fromDir) : null;
  const stopS = first.s - (arm ? clamp(arm.stop, 3, 10) : 4) - v.halfLen;
  return stopS < -0.5 ? Infinity : Math.sqrt(2 * decel * Math.max(0, stopS));
}

// Don't drive into a junction whose exit is still blocked by the queue in
// front: wait at the entry so crossing traffic keeps flowing.
function junctionBoxLimit(v, path, follow, decel) {
  const o = follow.leader;
  if (!o || Math.abs(o.speed) > 1 || follow.leaderS === Infinity) return Infinity;
  const j = firstJunction(path);
  if (!j || j.s > 14 || follow.leaderS < j.s) return Infinity;
  if (follow.leaderS - j.s > v.model.len + 4) return Infinity;
  const stopS = j.s - 4 - v.halfLen;
  return stopS < 1 ? Infinity : Math.sqrt(2 * decel * stopS);
}

function queuedAtLight(v) {
  let r = v, n = 0;
  while (r && n++ < 30) { if (r._atLight) return true; r = r._leader; }
  return false;
}

// Deadlock breakers, run after the speed limits are known:
// - a waiting cycle (A waits for B waits for ... A): the lowest id in the
//   cycle ignores its leader for a moment and goes first;
// - an oncoming vehicle close ahead on a narrow two-way street: both hug the
//   right verge so they fit past each other;
// - a stopped obstacle (wreck, abandoned car, broken-down queue head) in the
//   lane: swing out and pass it when the other side is clear.
function resolveDeadlocks(v, dt, world, follow, lightV) {
  const o = follow.leader;
  const held = o && follow.vmax < 0.5 && Math.abs(v.speed) < 0.5 && lightV > 1;
  v._leader = held ? o : null;
  v._atLight = lightV < 0.5;
  if (held) {
    let r = o, minId = v.id, n = 0;
    while (r && r !== v && n++ < 10) { if (r.id < minId) minId = r.id; r = r._leader; }
    if (r === v && minId === v.id) { v.ignoreId = o.id; v.ignoreUntil = world.time + 2.5; }
  }

  const now = world.time;
  if (v.laneMode && now > v.laneModeUntil) v.laneMode = null;
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle);
  // the vehicle in our way is pinned trying to manoeuvre: back off a little
  if (held && (o.stuckFor || 0) > 1 && Math.cos(o.angle - v.angle) < 0.5 && now - (v.backOffAt || -99) > 6 &&
    !vehiclesNear(world, v.x + fx * v.halfLen, v.y + fy * v.halfLen, v.halfLen + 2.5, _nearVeh).some((q) => q !== v)) {
    v.backOffAt = now;
  }
  const half = (v.road.width || 6) / 2;
  if (o && !o.wrecked && o.road && !v.road.oneway && half < 3.6 && Math.cos(o.angle - v.angle) < -0.5 && follow.vmax < 4) {
    v.laneMode = 'squeeze'; v.laneModeUntil = now + 3;
  }
  if (!held || v.laneMode === 'squeeze') return;
  // een lijnbus die bij de halte staat (busstop.js) is ook een obstakel: wie erlangs kan, haalt in; de rest wacht
  const obstacle = o.wrecked || !o.road || (o.driver === 'player' && Math.abs(o.speed) < 0.3) || (o.stuckFor || 0) > 3 || o.halteFase === 'staan';
  if (!obstacle || Math.cos(o.angle - v.angle) < -0.5 && !o.wrecked) return;
  // #653: alleen de buren uit de index (was een scan over alle voertuigen).
  // #791: de index zoekt in een cirkel, de oude scan in een rechthoek van 30 m
  // vooruit en half + 3 m opzij. De straal moet de verste hoek daarvan dekken,
  // anders valt een tegenligger op 28,6-30 m net buiten de query en begint de
  // inhaalmanoeuvre te vroeg.
  const nearR = Math.hypot(30, Math.max(0.5, half + 3)) + 0.25;
  for (const q of vehiclesNear(world, v.x, v.y, nearR, _nearVeh)) {
    if (q === v || q === o || q.isBoat) continue;
    // #1049: a parked or abandoned car on the far verge is no oncoming traffic: waiting for it to pass never ends
    // (Groningerweg, junction_sim_test); whether the passing line clears it is followSpeedLimit's job on the pass path
    if (q.driver !== 'player' && (q.parked || (!q.road && Math.abs(q.speed) < 0.5))) continue;
    const dx = q.x - v.x, dy = q.y - v.y;
    const fwd = dx * fx + dy * fy, lat = dy * fx - dx * fy;
    if (fwd > v.halfLen && fwd < 30 && lat < 0.5 && lat > -half - 3 && Math.cos(q.angle - v.angle) < 0.3) return;
  }
  v.laneMode = 'pass'; v.laneModeUntil = now + 4; v.passId = o.id;
  v.ignoreId = -1;
}

// A human driver (host or guest) cuts in, comes at us on our side of the road or skims past (trafficreact.js, #1315):
// a horn after a short reaction time, an angry gesture from behind the wheel (scene3d.js draws it), and towards a
// wrong-way driver a swerve to the kerb. Braking for the car in the lane is followSpeedLimit's job already.
const trafficReactStats = { snijden: 0, spookrijder: 0, rakelings: 0, voorrang: 0 };
function reactToHumanDrivers(v, world) {
  const ds = drivenVehicles(world);
  if (!ds.length || v.isPolice || v.isBus || v.isBike) return;
  const now = world.time;
  for (let i = 0; i < ds.length; i++) {
    if (ds[i] !== v && invoegGunst(v, ds[i])) geefGunst(v, now);   // #1627: wie knippert krijgt ruimte
    const kind = classify(v, ds[i]);
    if (!kind) continue;
    const r = reaction(kind, v, now, reactRoll(v.id, now));
    if (!r) continue;
    v._reactAt = now;
    if (r.honk) { v.reactHornAt = now + 0.35; v.reactHornUntil = now + 0.35 + r.honk; }
    if (r.gesture) { v.gestureFrom = now + 0.3; v.gestureUntil = now + 0.3 + r.gesture; }
    if (r.swerve) { v.laneMode = 'yield'; v.laneModeUntil = now + r.swerve; v.yieldHard = false; v.yieldSoft = false; }
    if (r.stop) { v.laneMode = 'yield'; v.laneModeUntil = now + r.stop; v.yieldHard = true; v.yieldSoft = false; }   // #1315: voorrang genomen, even stilstaan
    if (r.line) {
      if (lineAudience(v, ds)) (world.extraSpeakers || (world.extraSpeakers = [])).push({ x: v.x, y: v.y, h: 1.9, speechText: r.line, speechUntil: now + 2.6, follow: v });
    }
    trafficReactStats[kind]++;
    return;
  }
}

// F3l: de achtervolger van een missie (aiOpts.pursue = het voertuig of lichaam van de speler) rijdt dichtbij recht op je af,
// tot de bumpers elkaar raken (pursuit.js). Daarna weer over de weg: terug op de dichtstbijzijnde weg en opnieuw plannen.
function pursueStep(v, dt, map, world, opts) {
  const t = opts.pursue;
  const d = hyp(t.x - v.x, t.y - v.y);
  if (!pursueDirectNow(v, map, t, dt, d)) {
    if (v._pursueWasDirect) { v._pursueWasDirect = false; if (attachToNearestRoad) attachToNearestRoad(v, map); v.planAt = -99; v.routeEnd = null; }
    return false;
  }
  v._pursueWasDirect = true;
  // vast tegen een paal, een hek of een boom: even achteruit met tegenstuur, dan weer op je af
  if (world.time - (v._pursueBackAt ?? -99) < 1) { v.applyControls(dt, -0.6, -(v._pursueSteer || 0), 0); return true; }
  const c = pursueControls(v, t, d, pursueGap(v, t), opts.cruise || 14, maxCurvature(v));
  v._pursueStuck = Math.abs(v.speed) < 0.6 && c.vTarget > 2 ? (v._pursueStuck || 0) + dt : 0;
  if (v._pursueStuck > 1.5) { v._pursueStuck = 0; v._pursueBackAt = world.time; }
  v._pursueSteer = c.steer;
  v.applyControls(dt, c.throttle, c.steer, c.brake);
  return true;
}

// F3n (#1460): een tussendoel op weg naar een ver doel. De kruispuntgraaf van de AI kent alleen de geladen wegen; een vluchtauto
// of racer met een doel kilometers verderop (M14 naar de sluis van Delfzijl, M07 naar Friesland) vond daar geen route. Het wegennet
// van de provincie (roadgraph.js, het net van de GPS) kent de hele weg: het punt FAR_VIA_LEAD m verderop langs die weg is het
// tussendoel. De weg wordt om de FAR_VIA_REPLAN s opnieuw gezocht (roadPath bewaart de kosten per doel, dus dat is goedkoop).
export const FAR_VIA_LEAD = 220;
const FAR_VIA_REPLAN = 4;
const FAR_VIA_SNAP = 80;
export function viaAlong(path, x, y, lead = FAR_VIA_LEAD) {
  if (!path || path.length < 2) return null;
  let bi = 0, bd = Infinity, bt = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const ax = path[i][0], ay = path[i][1], dx = path[i + 1][0] - ax, dy = path[i + 1][1] - ay, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const d = hyp(ax + dx * t - x, ay + dy * t - y);
    if (d < bd) { bd = d; bi = i; bt = t; }
  }
  let left = lead + bt * hyp(path[bi + 1][0] - path[bi][0], path[bi + 1][1] - path[bi][1]);
  for (let i = bi; i < path.length - 1; i++) {
    const ax = path[i][0], ay = path[i][1], L = hyp(path[i + 1][0] - ax, path[i + 1][1] - ay);
    if (left <= L) return { x: ax + (path[i + 1][0] - ax) * left / (L || 1), y: ay + (path[i + 1][1] - ay) * left / (L || 1) };
    left -= L;
  }
  const e = path[path.length - 1];
  return { x: e[0], y: e[1] };
}
function farGoalVia(v, goal, now) {
  if (!roadNetReady()) return null;
  let c = v._far;
  if (!c || c.gx !== goal.x || c.gy !== goal.y || now - c.at > FAR_VIA_REPLAN) {
    const from = snapRoad(v.x, v.y, FAR_VIA_SNAP), to = snapRoad(goal.x, goal.y, 600);
    c = v._far = { at: now, gx: goal.x, gy: goal.y, path: from && to ? roadPath(from, to) : null };
  }
  return viaAlong(c.path, v.x, v.y);
}

// F3v: de wereldkant van offstagerun.js. De afstand tot de dichtstbijzijnde speler (alle spelers van de sessie: wie dichtbij is, ziet
// hem), het wegennet van de provincie, en terug op een geladen weg die hij mag nemen, vlak onder zijn plek op papier.
const _offHost = { nearestPlayer: null, snap: snapRoad, path: (a, b) => roadPath(a, b), netReady: roadNetReady, land: null, now: 0 };
function nearestPlayerTo(world, x, y) {
  let bd = Infinity;
  for (const r of elkeSpeler(world)) { const d = Math.hypot(r.x - x, r.y - y); if (d < bd) bd = d; }
  const eigen = bd === Infinity ? hoofdspeler(world) : null;
  if (eigen) bd = Math.hypot(eigen.x - x, eigen.y - y);
  return bd;
}
function offstageHost(v, map, world) {
  _offHost.now = world.time || 0;
  _offHost.nearestPlayer = (x, y) => nearestPlayerTo(world, x, y);
  _offHost.land = (u) => {
    const rp = usableRoadPoint(u, map, u.x, u.y, OFFSTAGE.landM);
    if (!rp || !rp.road || !canUseRoad(u, rp.road) || Math.hypot(rp.x - u.x, rp.y - u.y) > OFFSTAGE.landM || !attachToNearestRoad) return false;
    u.x = rp.x; u.y = rp.y;
    if (attachToNearestRoad(u, map) && canUseRoad(u, u.road)) return true;
    u.road = null;
    return false;
  };
  return _offHost;
}

// opts.goal ({x, y}) steers junction choices toward a target; opts.chase
// drives faster, tighter and ignores traffic lights (police pursuit).
export function updateTrafficAI(v, dt, map, world, rng = Math.random, opts = null) {
  // Ommeland traffic placed by countrylife.js until someone takes it over
  if (v.wrecked || v.countryDrive) return;
  if (instapVast(v)) { v.speed = 0; return; } // wacht op een zichtbaar instappende NPC (instapketen.js, #1533)
  // F3v (#1460): een tegenstander met een doel (aiOpts.offstage) rijdt ver van iedere speler op papier verder langs het wegennet van
  // de provincie (offstagerun.js): buiten de geladen tegels houdt zijn weg op, en de racer van M14 reed daar heen en weer
  if ((v.offstage || (v.aiOpts && v.aiOpts.offstage)) && offstageTick(v, dt, offstageHost(v, map, world))) return;
  if (!v.road) {
    // parked or abandoned: a shove from a collision rolls out against the
    // handbrake; a car bailed out of (or burning) rolls on freely
    if (!v.driver && !v.sinking && (v.speed || v.driftX || v.driftY || v.yawVel)) {
      const free = v.rollingFree || v.disabled;
      v.applyControls(dt, 0, free ? v.steer * 0.98 : 0, free ? 0 : 0.35);
      if (free && Math.abs(v.speed) < 0.4) v.rollingFree = false;
    }
    return;
  }
  if (!v.plan) v.plan = [];
  if (!opts) opts = v.aiOpts || null;
  // F3l (#1460): de spellus (main.js) geeft elk voertuig { budget } mee (#804). Een voertuig met eigen aiOpts (de achtervolger
  // van M10 en M22, de vluchtauto van een chase, een konvooi, een hulpdienst) verloor daardoor zijn doel en zijn chase en reed als
  // gewoon verkeer (7,5 m/s, en weg bij een kruising). Eigen opts gaan voor; het budget is voor gewoon verkeer.
  else if (v.aiOpts && opts.budget && !opts.goal && !opts.chase) opts = v.aiOpts;
  // Een lijnbus die de speler als dienst rijdt (#396) blijft staan zodra hij uitstapt: de bus-AI neemt de dienst
  // niet over. Na de dienst valt rideLine weg (sidejob_lijn.js stop) en rijdt de bus weer zijn eigen lijn.
  if (v.busRun && v.driver !== 'player' && !v.rideLine) {
    // zacht: de bus remt, haltert en voegt in via busstop.js (busstopai.js), niet met een harde wachttijd
    const out = stepRunner(v.busRun, v.x, v.y, dt, true);
    opts = { goal: out.goal };
    const lp = v.liveId && host.liveBussen ? host.liveBussen.positie(v.liveId) : null;
    if (lp && lp.line === v.busRun.line && lp.dir === v.busRun.dir) {
      // #395: de echte bus bepaalt waar en hoe snel: het doel een stuk voor zijn plek op de lijn, de snelheid van de echte bus
      // met een correctie voor de afstand (voor hem: afremmen, achter hem: bijbenen); de haltetijd is die van de echte bus
      const gap = (v.busRun.s - lp.s) * lp.dir;
      const g = linePointAt(lp.line, lp.s + lp.dir * 20);
      opts = { goal: { x: g.x, y: g.y } };
      v.liveScale = Math.max(0.04, Math.min(1.6, (lp.speed - gap * 0.25) / Math.max(4, v.road.speed || 8)));
    } else if (v.liveId) {
      v.liveId = null; v.liveScale = null;      // de echte bus is weg of keerde om: voortaan de eigen dienst
    }
    stapBusHalte(v, out, dt, world, lp && lp.line === v.busRun.line && lp.dir === v.busRun.dir ? lp : null, rng);
  } else if (v.halteStaat) wisBusHalte(v);
  // #804: een vers voertuig zonder pad gaat via het per-frame budget (spawngolf)
  if ((!v._path || v._path.length < 2) && opts && opts.budget && !consumePathBudget(opts.budget)) {
    v.aiDeferred = (v.aiDeferred || 0) + 1;
    return;
  }
  const goal = (opts && opts.goal) || null;
  const chase = !!(opts && opts.chase);
  const small0 = v.isBike || v.isScooter;
  // make way for lights and sirens: hug the kerb, slow down, stop when close
  const yielding = !chase && !v.sirenOn && sirenYield(v, world);
  // a human driver honks right behind us: most make way along the kerb, some honk back (hornreact.js)
  const honked = !yielding && !chase && !v.sirenOn ? hornYield(v, world) : null;
  if (honked === 'aside') { v.laneMode = 'yield'; v.laneModeUntil = world.time + HORN_ASIDE_HOLD; v.yieldHard = false; v.yieldSoft = true; }
  else if (honked === 'honk' && world.time > (v.hornBackAt || -99) + HORN_BACK_COOLDOWN) v.hornBackAt = world.time + HORN_BACK_DELAY;
  if (!yielding && !chase) reactToHumanDrivers(v, world);
  if (yielding) { v.laneMode = 'yield'; v.laneModeUntil = world.time + 1.2; v.yieldHard = yielding === 'stop'; v.yieldSoft = false; }
  else if (!small0 && !chase && (!v.laneMode || v.laneMode === 'left')) v.laneMode = wantsTurnLane(v) ? 'left' : null;
  // de achtervolger van een missie (aiOpts.pursue): dichtbij en vrij zicht recht op je af (pursuit.js), anders over de weg
  if (chase && opts.pursue && pursueStep(v, dt, map, world, opts)) return;
  // (een achtervolger plant vaker: zijn doel rijdt weg)
  if (goal && world.time - (v.planAt || 0) > (opts.pursue ? 0.6 : 1.5)) {
    v.planAt = world.time;
    if (!findRoute(v, map, goal.x, goal.y)) {
      // F3n: een ver doel buiten de geladen tegels (of verder dan de zoektocht reikt): een tussendoel over het wegennet van de
      // provincie; zonder dat koos hij per kruising de kant van het doel en reed hij rondjes (de racer van M14 op de Bredeweg)
      const via = farGoalVia(v, goal, world.time);
      if (via && findRoute(v, map, via.x, via.y)) v.routeEnd = null; // geen remmen voor het tussendoel: daar gaat het verder
      else { v.plan.length = Math.min(v.plan.length, 1); v.routeEnd = null; }
    } else if (v._far) v._far = null;
  }

  const tAdv = performance.now();
  advanceAlongRoad(v, map, rng, goal);
  const tPath = performance.now();
  const path = buildPathInto(v, map, rng, goal);
  { const tEnd = performance.now(); if (tEnd - tAdv >= 15) hitchlog.note(`verkeer: weg volgen ${(tPath - tAdv).toFixed(0)} pad ${(tEnd - tPath).toFixed(0)} ${v.model ? v.model.name : '?'}${goal ? ' doel' : ''}${chase ? ' jacht' : ''}`, tEnd - tAdv); } // perf 21-12: welke stap een auto lang maakt
  const m = v.model;
  const small = v.isBike || v.isScooter;

  const lookahead = clamp(2 + Math.abs(v.speed) * 0.55, small ? 2.5 : 3.2, 15) + (v.isBus ? 3 : 0);
  pointAlongInto(path, lookahead, _pa);
  const tx = _pa[0], ty = _pa[1];
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle);
  const dx = tx - v.x, dy = ty - v.y;
  const fwd = dx * fx + dy * fy, lat = dy * fx - dx * fy;
  const alpha = Math.atan2(lat, fwd);
  v.tightTurn = Math.abs(alpha) > 1.1 && Math.abs(v.speed) < 5;
  const curvature = 2 * lat / Math.max(1, dx * dx + dy * dy);
  const steer = Math.abs(alpha) > Math.PI / 2 ? Math.sign(alpha) : clamp(curvature / maxCurvature(v), -1, 1);

  const decel = chase ? m.brake * 0.7 : aiComfortDecel(v);
  const aLat = chase ? lateralGrip(m) * 0.6 : small ? 2.2 : v.isBus ? 1.6 : 3;
  // #1460: het tempo van de weg, nooit boven de wettelijke limiet in deze richting (speedlimit.js, dezelfde als het bord langs de weg)
  let cruise = (cruiseCapMs(v.road, v.x, v.y, v.road.vmaxC || v.road.vmaxB || v.road.vmaxF ? { dir: v.dir || 1, wet: !!(world.weather && world.weather.active && world.weather.intensity > 0.12), ...momentOf(world.clock) } : undefined) || (small ? m.maxSpeed : 8)) * (v.liveScale != null ? v.liveScale : (v.cruiseScale || 1));
  if (chase) cruise = opts.cruise || Math.max(cruise * 1.5, 16);
  // F3n: een eigen tempo zonder jacht (de colonne van M23): wel voorrang, lichten en het oplossen van een patstelling
  else if (opts && opts.cruise) cruise = opts.cruise;
  cruise = shotCruise(v, world.time, cruise); // golf5-h5: een schot in de buurt (gas erop of even stilstaan, shotreact.js)
  cruise = gunstCruise(v, world.time, cruise); // #1627: een mens die naar jouw kant knippert mag erin (lichtreactie.js)
  cruise = Math.min(cruise, m.maxSpeed * (small ? 0.9 : 0.95));

  // (a bochtboog under the car now, or less than 2,5 s ago: buildPathInto sets _onArc)
  if (v._onArc) v._arcSeen = world.time;
  let vTarget = Math.min(cruise, curveSpeedLimit(v, path, aLat, decel, world.time - (v._arcSeen ?? -99) < 2.5));
  const follow = followSpeedLimit(v, path, world, decel, chase);
  const lightV = chase ? Infinity : Math.min(trafficLightLimit(v, path, world), vehicleHooks.crossingSpeedLimit(v, path, projectOnPath), bridgeSpeedLimit(v, path, projectOnPath),
    small ? Infinity : zebraSpeedLimit(v, path, projectOnPath, world.time));
  vTarget = Math.min(vTarget, follow.vmax, lightV);
  const walkerV = chase ? Infinity : walkerAheadLimit(v, path, world, decel);
  vTarget = Math.min(vTarget, walkerV);
  const creeping = world.time < (v.creepUntil || 0);
  let yieldV = Infinity;
  if (!chase && !creeping) {
    const boxV = junctionBoxLimit(v, path, follow, decel);
    yieldV = junctionYieldLimit(v, path, world, decel, Math.min(follow.vmax, lightV, boxV) > 1);
    vTarget = Math.min(vTarget, boxV, yieldV);
  }
  v.stillFor = Math.abs(v.speed) < 0.5 ? (v.stillFor || 0) + dt : 0;
  if (yieldV < 0.5 && v.stillFor > 0) v.yieldWait = (v.yieldWait || 0) + dt;
  else if (Math.abs(v.speed) > 2) v.yieldWait = 0;
  // F4k (#1460): ook een voertuig van een missie (de racer van M14, een vluchtauto) haalt een stilstaand obstakel in zijn baan in (een
  // achtergelaten auto, een wrak): anders stond de trekker-limo voor altijd achter een aangereden auto op de Bredeweg, op 200 m van een
  // speler die niets deed (dichtbij gaat hij niet op papier), en verloor die nooit. Niet om de speler heen: die mag hem tegenhouden.
  if (!chase || !follow.leader || follow.leader.driver !== 'player') resolveDeadlocks(v, dt, world, follow, lightV);
  if (Math.abs(alpha) > 1) vTarget = Math.min(vTarget, 3.5);
  if (v.waitTimer > 0) { v.waitTimer -= dt; vTarget = 0; }
  if (v.halteVmax != null && v.busRun) vTarget = Math.min(vTarget, v.halteVmax); // busstop.js: naar de halte toe remmen en er staan
  // F3l: een achtervolger remt niet voor het eind van zijn route als jij doorrijdt (dat eind is waar je net was); sta je stil
  // of rij je langzaam, dan rijdt hij het laatste stuk recht op je af (pursueStep, tot 45 m), en kan dat niet (een huis ertussen),
  // dan wacht hij aan het eind van de weg in plaats van heen en weer te rijden
  if (goal && v.routeEnd && !(opts.pursue && Math.abs(opts.pursue.speed || 0) > 3)) {
    const end = path.find((p) => p.r === v.routeEnd.road && p.i === v.routeEnd.idx);
    let endS = end ? end.s : Infinity;
    // F3n (#1460): het doelpunt zelf, niet alleen het dichtstbijzijnde hoekpunt van zijn weg. Op een lange rechte weg (weinig
    // hoekpunten) lag dat hoekpunt tientallen meters voorbij het doel: een lid van de colonne reed zijn plek voorbij, stond daarna
    // stil met zijn doel achter zich en hield de rest van de colonne op (M23). Lijnbussen houden hun eigen haltegedrag.
    // Het hoekpunt telt dan niet meer: dat stond soms vlak onder de wagen terwijl het doel 80 m verderop lag (stilstand op de
    // Provincialeweg bij Zuidhorn). Verder weg dan het pad lang is: nog niet remmen.
    if (v.routeEnd.x != null && !v.busRun) {
      const pathEnd = path[path.length - 1].s;
      const pr = projectOnPathInto(path, v.routeEnd.x, v.routeEnd.y, _prE);
      if (Math.hypot(v.routeEnd.x - v.x, v.routeEnd.y - v.y) > pathEnd + 2) endS = Infinity;
      else if (pr && pr.lat < ROUTE_END_LAT) endS = pr.s;
    }
    if (endS < Infinity) vTarget = Math.min(vTarget, Math.sqrt(2 * decel * Math.max(0, endS - 3)));
  }
  if (creeping) vTarget = Math.min(vTarget, 2.5);
  if (v.laneMode === 'pass') vTarget = Math.min(vTarget, 4);
  if (v.laneMode === 'yield') vTarget = Math.min(vTarget, v.yieldHard ? 0 : v.yieldSoft ? hornAsideSpeed(cruise) : small0 ? 2 : 3.5);

  // Gridlock (junction standoff, head-on in a narrow street, an abandoned
  // car in the lane): after a while stop yielding to cross/oncoming traffic
  // and creep through at walking pace. Queues behind a light are left alone.
  const o = follow.leader;
  const standoff = o && follow.vmax < 0.5 && Math.abs(v.speed) < 0.5 && lightV > 1 && o.driver !== 'player' &&
    (!o.road || (o.blockedFor || 0) > 0 || (o.stuckFor || 0) > 6 || Math.cos(o.angle - v.angle) < 0.5);
  v.blockedFor = standoff ? (v.blockedFor || 0) + dt : Math.max(0, (v.blockedFor || 0) - dt * 0.5);
  if (v.blockedFor > 3 + (v.id % 5) * 0.6) {
    v.creepUntil = world.time + 3;
    v.blockedFor = 0;
  }
  const blockedByPlayer = (walkerV < 0.5 || (!!o && o.driver === 'player' && follow.vmax < 0.5)) && Math.abs(v.speed) < 0.5;
  v.hornFor = blockedByPlayer ? (v.hornFor || 0) + dt : 0;
  v.horn = (v.hornFor > 1.5 && v.hornFor < 2.2) || (v.hornBackAt != null && world.time >= v.hornBackAt && world.time < v.hornBackAt + HORN_BACK_LEN) ||
    (v.reactHornAt != null && world.time >= v.reactHornAt && world.time < v.reactHornUntil);
  v.stuckFor = Math.abs(v.speed) < 0.6 && vTarget > 2 ? (v.stuckFor || 0) + dt : 0;
  // what holds a car that wants to stand still (the junction sim test reads it)
  v._why = vTarget >= 0.5 ? null : follow.vmax < 0.5 ? 'queue' : lightV < 0.5 ? 'light' : walkerV < 0.5 ? 'walker' : yieldV < 0.5 ? 'yield' : 'other';
  // held (not by a light) for a long time: turn around and find another way
  v.waitFor = Math.abs(v.speed) < 0.5 && vTarget < 0.5 && lightV > 1 ? (v.waitFor || 0) + dt : 0;
  if (!chase && v.waitFor > 35 + (v.id % 10) && !v.road.oneway && !goal && !queuedAtLight(v)) {
    v.waitFor = 0;
    v.segIdx += v.dir;
    v.dir = -v.dir;
    v.plan.length = 0;
  }

  if (world.time - (v.backOffAt || -99) < 1.2) {
    v.applyControls(dt, -0.4, 0, 0);
    return;
  }
  // pinned against a wall: back off with opposite lock, then try again
  if (v.stuckFor > 1.5 && world.time - (v.reverseAt || -99) > 4) v.reverseAt = world.time;
  // #1049: wedged nose-first against a car that will not move (a parked car on the verge after keren at a dead end, a wreck):
  // following alone never closes in under the stop gap, so a gap this small means we ran into it. Waiting, passing or turning
  // around cannot work with the bumper against it (it stays the leader, 74 s at the Groningerweg in junction_sim_test):
  // back off with opposite lock like against a wall, so the nose swings towards the lane.
  const wedged = o && follow.vmax < 0.5 && follow.gap < WEDGE_GAP && Math.abs(v.speed) < 0.5 &&
    (o.parked || !o.road || o.wrecked) && o.driver !== 'player';
  v.wedgedFor = wedged ? (v.wedgedFor || 0) + dt : 0;
  if (v.wedgedFor > 1.5 && world.time - (v.reverseAt || -99) > 4) { v.reverseAt = world.time; v.wedgedFor = 0; }
  if (world.time - (v.reverseAt || -99) < 1.2) {
    v.applyControls(dt, -0.6, -steer, 0);
    return;
  }
  const err = vTarget - v.speed;
  let throttle = 0, brake = 0;
  if (err > 0.25) throttle = clamp(err * 0.6, 0.2, 1);
  else if (err < -0.5) brake = clamp(-err * (walkerV < v.speed ? 0.6 : 0.3), 0.1, 1);
  if (vTarget < 0.3 && Math.abs(v.speed) < 1.2) brake = 1;
  if (m.senior && !chase) {
    if (v.stillFor > 0 && v.stillFor < 1.6 && yieldV > 0.5) throttle = 0;
    else if (v.speed < 2.5) throttle *= 0.5;
    const wob = Math.sin(world.time * 1.9 + (v.id || v.x)) * 0.18 * Math.min(1, Math.abs(v.speed) / 2);
    v.applyControls(dt, throttle, clamp(steer + wob, -1, 1), brake);
    return;
  }
  v.applyControls(dt, throttle, steer, brake);
}


