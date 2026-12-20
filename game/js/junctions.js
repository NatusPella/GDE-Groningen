// Junction analysis shared by the traffic lights, road markings, traffic
// signs and the traffic AI, so what the player sees painted on the road is
// what the AI actually obeys:
//   roadPriority(r)        priority class from the OSM road type
//   junctionIndex(map)     car junction nodes with their arms
//   autoSignals(map)       extra signalised junctions (busy crossings of
//                          main roads that OSM left without traffic signals)
//   allSignals(map)        OSM signals + autoSignals
//   yieldArms(map)         arms that must give way (haaientanden + B6 sign)
//   yieldAt(map, road, i)  whether `road` gives way at its vertex i

import { SpatialGrid, gridItems } from './spatialgrid.js';
import { poiLayerPlaces } from './poisections.js';

// De sleutel van wat van de verkeerslichten afhangt: signalVer als de tegelwereld die bijhoudt (tileworld.js zet hem op 0 en hoogt hem op
// bij een tegel met een beveiligde kruising), anders junctionVer (een kaart zonder tegelwereld, of een test die alleen junctionVer ophoogt).
const signalKey = (map) => (map && map.signalVer !== undefined ? 's' + map.signalVer : 'j' + ((map && map.junctionVer) || 0));
const CAR_CATS = new Set(['major', 'normal', 'minor']);
const TYPE_RANK = {
  motorway: 7, trunk: 7, primary: 6, secondary: 5, tertiary: 4,
  motorway_link: 5, trunk_link: 5, primary_link: 5, secondary_link: 4, tertiary_link: 3,
  unclassified: 2, residential: 2, busway: 2, living_street: 1, service: 0, track: 0,
};

const nodeKey = (p) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10);

export function roadPriority(r) {
  if (!r) return 0;
  if (r.roundabout) return 9;
  return TYPE_RANK[r.type] ?? 1;
}

const cache = new WeakMap();
function store(map) {
  let s = cache.get(map);
  if (!s) cache.set(map, s = {});
  return s;
}

// key -> { key, x, y, arms: [{ road, idx, d, ux, uy, rank, enter }] }
// ux, uy: unit direction of the arm pointing away from the node;
// enter: traffic can drive along the arm into the node.
export function junctionIndex(map) {
  const g = junctionIndexSteps(map);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
// As a generator (perf 20-12, signs3d.js): a yield every JSTEP_MS, so the first build of a large map goes over frames; junctionIndex drains it.
const JSTEP_MS = 2;
export function* junctionIndexSteps(map) {
  const s = store(map);
  if (s.nodes) return s.nodes;
  let sT = performance.now();
  const due = () => performance.now() - sT > JSTEP_MS;
  const at = new Map();
  // (#314 C2b) het stadsmodel uit het wegraster; de tegelrijen (JUNCTIONS) houden hun
  // gidsen en komen via tileJunctionNodes binnen.
  let gi = 0;
  for (const r of gridItems(map.roadGrid)) {
    if (++gi % 64 === 0 && due()) { yield; sT = performance.now(); }
    if (!CAR_CATS.has(r.cat) || r.pts.length < 2) continue;
    r.pts.forEach((p, idx) => {
      const k = nodeKey(p);
      let a = at.get(k);
      if (!a) at.set(k, a = []);
      a.push(r, idx);
    });
  }
  const nodes = new Map();
  for (const [k, list] of at) {
    if (due()) { yield; sT = performance.now(); }
    let n = 0;
    for (let i = 0; i < list.length; i += 2) n += (list[i + 1] > 0) + (list[i + 1] < list[i].pts.length - 1);
    if (n < 3) continue;
    const arms = [];
    for (let i = 0; i < list.length; i += 2) {
      const r = list[i], idx = list[i + 1];
      for (const d of [-1, 1]) {
        const j = idx + d;
        if (j < 0 || j >= r.pts.length) continue;
        const p = r.pts[idx];
        // direction a few metres out, so a tiny kink at the node doesn't skew it
        let q = r.pts[j], acc = Math.hypot(q[0] - p[0], q[1] - p[1]), jj = j;
        while (acc < 6 && jj + d >= 0 && jj + d < r.pts.length) {
          jj += d;
          acc += Math.hypot(r.pts[jj][0] - r.pts[jj - d][0], r.pts[jj][1] - r.pts[jj - d][1]);
          q = r.pts[jj];
        }
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        arms.push({ road: r, idx, d, ux: (q[0] - p[0]) / L, uy: (q[1] - p[1]) / L, rank: roadPriority(r), enter: !r.oneway || d < 0 });
      }
    }
    const p = list[0].pts[list[1]];
    nodes.set(k, { key: k, x: p[0], y: p[1], arms });
  }
  if (s.nodes) return s.nodes; // another drain finished first
  s.nodes = nodes;
  return nodes;
}

function graded(node) {
  return node.arms.some((a) => a.road.z && Math.abs(a.road.z[a.idx]) > 0.3);
}

// Two entering streams that cross (not the same or opposite direction).
function hasConflict(arms) {
  const ent = arms.filter((a) => a.enter);
  for (let i = 0; i < ent.length; i++) {
    for (let j = i + 1; j < ent.length; j++) {
      if (Math.abs(ent[i].ux * ent[j].uy - ent[i].uy * ent[j].ux) > 0.5) return true;
    }
  }
  return false;
}

const AUTO_MIN_GAP = 70;

// Main-road crossings without signals: at least two main roads (secondary
// and up) through the node, or a main road crossed by a busy tertiary.
export function autoSignals(map) {
  const s = store(map);
  if (s.auto) return s.auto;
  const osm = poiLayerPlaces(map, 'trafficLights');
  const taken = osm.filter((l) => !l.bike).map((l) => [l.x, l.y]);
  const cands = [];
  for (const node of junctionIndex(map).values()) {
    if (graded(node) || node.arms.some((a) => a.road.roundabout)) continue;
    const roads = new Set(node.arms.filter((a) => a.road.type !== 'service' && a.road.type !== 'track').map((a) => a.road));
    const names = new Set();
    let main = 0, tert = 0, links = 0, wide = 0;
    for (const r of roads) {
      const k = r.name || r;
      if (names.has(k)) continue;
      names.add(k);
      if (/_link$/.test(r.type)) links++;
      const rk = roadPriority(r);
      if (rk >= 5) main++;
      else if (rk === 4) tert++;
      if ((r.width || 0) >= 8) wide++;
    }
    if (links && main + tert <= links + 1) continue;
    const busy = main >= 2 || (main >= 1 && tert >= 1 && wide >= 1) || tert >= 3;
    if (!busy || !hasConflict(node.arms) || node.arms.filter((a) => a.enter).length < 3) continue;
    cands.push({ x: node.x, y: node.y, score: main * 2 + tert + wide * 0.5 });
  }
  cands.sort((a, b) => b.score - a.score);
  const out = [];
  for (const c of cands) {
    if (taken.some(([x, y]) => Math.hypot(x - c.x, y - c.y) < AUTO_MIN_GAP)) continue;
    taken.push([c.x, c.y]);
    out.push({ x: c.x, y: c.y, auto: true });
  }
  s.auto = out;
  return out;
}

export function allSignals(map) {
  const s = store(map);
  // De signalen van de gestroomde tegels komen uit het kruispuntmodel (JUNCTIONS-rijen):
  // een arm met regel 'signal' is een beveiligde kruising (#469, #314 C2b). Het model
  // verandert als er een tegel bij komt of weggaat (junctionVer), dus de lijst ook.
  // 24-11: op signalVer, niet junctionVer: alleen een tegel met een beveiligde kruising (tileworld.js _bumpJunctions) verandert tileSignals
  const ver = signalKey(map);
  if (!s.all || s.allVer !== ver) {
    s.allVer = ver;
    s.all = [...poiLayerPlaces(map, 'trafficLights'), ...autoSignals(map), ...tileSignals(map)];
  }
  return s.all;
}

// De verkeerslichten uit de tegels: één per knooppunt met een seinarm. De rij is de
// bron (pack_tiles.mjs schrijft hem, junction_tiles.mjs rekende hem uit); zo heeft de
// provincie naast voorrang en stoplijnen ook verkeerslichten zonder een eigen array.
function tileSignals(map) {
  const out = [];
  for (const node of tileJunctionNodes(map)) {
    if (node.control !== 'signals' && !node.arms.some((a) => a.rule === 'signal')) continue;
    out.push({ x: node.x, y: node.y, key: node.key, bike: false, tile: true });
  }
  return out;
}

const SIGNAL_REACH = 30;

function signalised(map, x, y) {
  const s = store(map);
  // De signaalgrid volgt de signaallijst: komt er een tegel met een beveiligde kruising
  // bij of gaat die weg (junctionVer), dan wordt de grid opnieuw gevuld (#314 C2b).
  const ver = signalKey(map); // 24-11: zie allSignals
  if (!s.sigGrid || s.sigVer !== ver) {
    s.sigVer = ver;
    s.sigGrid = new SpatialGrid(50);
    for (const l of allSignals(map)) {
      if (l.bike) continue;
      s.sigGrid.insertPoint(l, l.x, l.y);
    }
  }
  for (const l of s.sigGrid.queryRadius(x, y, SIGNAL_REACH)) if (Math.hypot(l.x - x, l.y - y) < SIGNAL_REACH) return true;
  return false;
}

// Arms that give way at an unsignalised junction: a lower priority class
// than the best other road there. Driveways and living streets are exits
// (uitritten) and get no markings. J: distance from the node to the edge of
// the crossing carriageway, where the teeth and the sign stand.
const nodeStopHash = (k) => { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return Math.abs(h); };
export function yieldArms(map) {
  const g = yieldArmsSteps(map);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
export function* yieldArmsSteps(map) {
  const s = store(map);
  if (s.yields) return s.yields;
  const out = [];
  const nodes0 = yield* junctionIndexSteps(map);
  yield;
  allSignals(map); // the signal list (and its grid) in a step of its own
  yield;
  let sT = performance.now();
  for (const node of nodes0.values()) {
    if (performance.now() - sT > JSTEP_MS) { yield; sT = performance.now(); }
    if (graded(node) || signalised(map, node.x, node.y)) continue;
    for (const a of node.arms) {
      if (!a.enter || a.rank < 2 || a.road.roundabout) continue;
      let best = -1, J = 0;
      for (const o of node.arms) {
        if (o.road === a.road) continue;
        best = Math.max(best, o.rank);
        const cos = a.ux * o.ux + a.uy * o.uy;
        if (Math.abs(cos) > 0.9) continue;
        J = Math.max(J, ((o.road.width || 6) / 2) / Math.sqrt(1 - cos * cos) + (a.road.width || 6) / 2 * Math.abs(cos) + 1);
      }
      if (best <= a.rank) continue;
      // stopbord (B7) in plaats van voorrang verlenen: een onoverzichtelijke kruising van vier armen waar een erftoegangsweg
      // een hoofdweg kruist; één op de vier, vast per knoop (de haaientanden worden dan een doorgetrokken stoplijn)
      const stop = best >= 5 && a.rank <= 2 && best !== 9 && node.arms.length >= 4 && nodeStopHash(node.key) % 4 === 0;
      out.push({ node, road: a.road, idx: a.idx, d: a.d, ux: a.ux, uy: a.uy, J: Math.min(16, Math.max(3, J)), roundabout: best === 9, rank: a.rank, stop });
    }
  }
  if (s.yields) return s.yields;
  s.yields = out;
  s.yieldSet = new Set(out.map((y) => y.road.pts[y.idx] && (y.idx + ':' + y.d + ':' + nodeKey(y.road.pts[y.idx]) + ':' + mapRoadId(map, y.road))));
  return out;
}

// The junction model (docs/PROVINCIE-PLAN.md 2.13): one object per car
// junction node that the markings, the signs, the traffic AI and the tiles
// read. key -> { key, x, y, control, arms } with
//   control  'signals'    a signal controller (OSM or autoSignals)
//            'roundabout' the ring has right of way, every entry gives way
//            'priority'   a higher class road: the others give way
//                         (haaientanden, B6), driveways and living streets
//                         are exits (uitritten) and give way too
//            'equal'      equal roads: traffic from the right first (NL)
//            'graded'     a node off street level (a slip road joining)
// and per arm { road, idx, d, ux, uy, rank, enter, rule, stop }:
//   rule  'signal' | 'priority' | 'yield' | 'exit' | 'right' | 'free'
//   stop  metres from the node to where an entering car stops: the edge of
//         the crossing carriageway (the teeth, the stop line), 3-16 m
export function junctionModel(map) {
  const s = store(map);
  const ver = (map && map.junctionVer) || 0;
  if (s.model && s.modelVer === ver) return s.model;
  // In de openingsfilm/een cutscene geen kruispuntmodel herbouwen per
  // wijkwissel; de bestaande modellen blijven bruikbaar tot de film klaar is.
  if (s.model && typeof document !== 'undefined' && document.body && (document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud'))) return s.model;
  // 24-11 (profiel benchmark: junctionModel plus signalised 10 tot 15% van de spellus): de stadsknopen hangen alleen af van de vaste
  // stadsindex en van de verkeerslichten (map.signalVer), niet van elke tegel met kruispunten (junctionVer). Die helft blijft dus staan;
  // per junctionVer komen alleen de tegelknopen er opnieuw bij.
  const index = junctionIndex(map);
  const sigKey = signalKey(map);
  if (!s.cityModel || s.cityModelIndex !== index || s.cityModelSig !== sigKey) {
    s.cityModel = updateCityModel(map, s, index);
    s.cityModelIndex = index;
    s.cityModelSig = sigKey;
  }
  // De gestreamde provincietegels dragen hun eigen kruispuntmodel (de JUNCTIONS-sectie, junction_tiles.mjs):
  // dezelfde code heeft het bij de tegelbouw uitgerekend. Zonder deze regel kende het spel buiten de gepinde
  // stad geen voorrang, rotondes of stoplijnen (#469). Een knooppunt uit de stad wint: dat is dezelfde plek.
  // 24-11: geen kopie van het hele stadsmodel per tegelwissel meer; een samengestelde Map-achtige (stad eerst, dan de tegels).
  const tiles = new Map();
  for (const n of tileJunctionNodes(map)) if (!s.cityModel.has(n.key) && !tiles.has(n.key)) tiles.set(n.key, n);
  const out = joinedModel(s.cityModel, tiles);
  s.model = out;
  s.modelVer = ver;
  return out;
}

// Twee Maps als één (alleen lezen): get/has/values/keys/entries/size en for-of, zoals een Map.
function joinedModel(city, tiles) {
  return {
    get: (k) => city.get(k) || tiles.get(k),
    has: (k) => city.has(k) || tiles.has(k),
    get size() { return city.size + tiles.size; },
    *values() { yield* city.values(); yield* tiles.values(); },
    *keys() { yield* city.keys(); yield* tiles.keys(); },
    *entries() { yield* city.entries(); yield* tiles.entries(); },
    [Symbol.iterator]() { return this.entries(); },
    forEach(fn) { for (const [k, v] of this.entries()) fn(v, k, this); },
  };
}

// De knopen van één tegellijst, gecachet op die lijst: geldig zolang elke arm nog dezelfde wegrij heeft (een buurtegel die wegging of
// kwam, maakt de cache ongeldig). Scheelt het opnieuw aanmaken van alle knopen en armen bij elke kruispunttegel.
const tileNodeCache = new WeakMap();
function tileListNodes(list, roads) {
  const c = tileNodeCache.get(list);
  if (c && c.roads === roads && c.objs.every((o, i) => { const e = roads.get(c.gids[i]); return e && e.obj === o; }) && c.misses.every((g) => !roads.get(g))) return c.nodes;
  const nodes = [], gids = [], objs = [], misses = [];
  for (const r of list || []) {
    if (!r || !r.k || !r.p) continue;
    const arms = [];
    for (const a of r.a || []) {
      const [gid, idx, d, rule, stop, enters] = a;
      const e = roads && roads.get(gid);
      if (!e || !e.obj) { misses.push(gid); continue; }
      gids.push(gid); objs.push(e.obj);
      arms.push({ road: e.obj, idx, d, ux: 0, uy: 0, rank: roadPriority(e.obj), enter: !!enters,
        rule: RULES[rule] || 'free', stop: Math.min(16, Math.max(3, stop || 3)) });
    }
    if (!arms.length) continue;
    nodes.push({ key: r.k, x: r.p[0][0], y: r.p[0][1], control: r.c || 'equal', arms });
  }
  tileNodeCache.set(list, { roads, nodes, gids, objs, misses });
  return nodes;
}

// Het model van één stadsknoop; hangt alleen af van de knoop zelf en van of er een verkeerslicht binnen SIGNAL_REACH staat.
function cityNodeEntry(map, node) {
  const sig = !graded(node) && signalised(map, node.x, node.y);
  const ring = node.arms.some((a) => a.road.roundabout);
  const car = node.arms.filter((a) => a.rank >= 2);
  const best = Math.max(-1, ...node.arms.map((a) => a.rank));
  const worstMain = Math.min(...(car.length ? car : node.arms).map((a) => a.rank));
  const control = graded(node) ? 'graded' : sig ? 'signals' : ring ? 'roundabout' : best > worstMain ? 'priority' : 'equal';
  const arms = node.arms.map((a) => {
    let J = 0;
    for (const o of node.arms) {
      if (o.road === a.road) continue;
      const cos = a.ux * o.ux + a.uy * o.uy;
      if (Math.abs(cos) > 0.9) continue;
      J = Math.max(J, ((o.road.width || 6) / 2) / Math.sqrt(1 - cos * cos) + (a.road.width || 6) / 2 * Math.abs(cos) + 1);
    }
    const rule = control === 'graded' ? 'free'
      : control === 'signals' ? 'signal'
        : control === 'roundabout' ? (a.road.roundabout ? 'priority' : a.rank < 2 ? 'exit' : 'yield')
          : control === 'priority' ? (a.rank >= best ? 'priority' : a.rank < 2 ? 'exit' : 'yield')
            : a.rank < 2 && best >= 2 ? 'exit' : 'right';
    return { road: a.road, idx: a.idx, d: a.d, ux: a.ux, uy: a.uy, rank: a.rank, enter: a.enter, rule, stop: Math.min(16, Math.max(3, J)) };
  });
  return { key: node.key, x: node.x, y: node.y, control, arms };
}

// Het hele stadsmodel, van nul af (de eerste bouw en de referentie van scripts/junction_cityinc_test.mjs).
export function cityJunctionModel(map, index) {
  const out = new Map();
  for (const node of index.values()) out.set(node.key, cityNodeEntry(map, node));
  return out;
}

// Een tegel met een beveiligde kruising verhoogt signalVer, en tot nu toe rekende elke ophoging het hele stadsmodel opnieuw uit (9 tot 17 ms in
// één frame, ca. eens per seconde op een rit over de A7, in junctionYieldLimit). Alleen een knoop met een licht binnen SIGNAL_REACH van een
// toegevoegd of vervallen licht kan van uitkomst wisselen; alleen die knopen gaan opnieuw. Zelfde uitkomst als een volledige bouw, zelfde volgorde.
function updateCityModel(map, s, index) {
  const sigs = new Map();
  for (const l of allSignals(map)) if (!l.bike) sigs.set(l.x + ',' + l.y, l);
  const old = s.cityModel, oldSigs = s.citySigs;
  s.citySigs = sigs;
  if (!old || !oldSigs || s.cityModelIndex !== index) { s.cityGrid = null; return cityJunctionModel(map, index); }
  const changed = [];
  for (const [k, l] of sigs) if (!oldSigs.has(k)) changed.push(l);
  for (const [k, l] of oldSigs) if (!sigs.has(k)) changed.push(l);
  if (!changed.length) return old;
  let grid = s.cityGrid;
  if (!grid) {
    grid = s.cityGrid = new SpatialGrid(50);
    for (const node of index.values()) grid.insertPoint(node, node.x, node.y);
  }
  const redo = new Set();
  for (const l of changed) for (const node of grid.queryRadius(l.x, l.y, SIGNAL_REACH)) if (Math.hypot(l.x - node.x, l.y - node.y) < SIGNAL_REACH) redo.add(node);
  if (!redo.size) return old;
  const out = new Map(old);
  for (const node of redo) out.set(node.key, cityNodeEntry(map, node));
  return out;
}

// De kruispunten uit de geladen tegels als modelobjecten. De rij zegt per arm de regel en de stoplijn
// ([road gid, idx, d, rule, stop, enters]); de weg zelf zoeken we op in de wegen van de tegels, want
// alleen die heeft de tegel als object. ux/uy blijven 0: de hulpfuncties die ze nodig hebben
// (yieldArms, de strepen op het wegdek) werken op de stad, en de provincie gebruikt rule en stop.
export function tileJunctionNodes(map) {
  const rows = map && map.junctionRows;
  if (!rows || !rows.size) return [];
  const roads = map._res && map._res.roads;
  const out = [];
  for (const list of rows.values()) for (const n of (roads ? tileListNodes(list, roads) : [])) out.push(n);
  return out;
}

// The junction model as tile rows (the JUNCTIONS section, pack_tiles.mjs):
// { k: node key, p: [[x, y]], c: control, a: [[road gid, idx, d, rule, stop
// (m), enters], ...] }, the road gid being its place in map.roads.
export const RULES = ['free', 'signal', 'priority', 'yield', 'exit', 'right'];
export function junctionRows(map, roads) {
  roads = roads || (map.orderedRoads ? map.orderedRoads() : map['roads'] || []) || [];
  const gid = new Map(roads.map((r, i) => [r, i]));
  const out = [];
  for (const J of junctionModel(map).values()) {
    out.push({
      k: J.key, p: [[J.x, J.y]], c: J.control,
      a: J.arms.map((a) => [gid.get(a.road), a.idx, a.d, RULES.indexOf(a.rule), Math.round(a.stop * 100) / 100, a.enter ? 1 : 0]),
    });
  }
  return out.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
}

// The arm of the junction at road's vertex idx that traffic travelling
// approachDir along the road (+1: towards higher indices) enters by, or null.
export function junctionArm(map, road, idx, approachDir) {
  const J = junctionModel(map).get(nodeKey(road.pts[idx]));
  if (!J) return null;
  for (const a of J.arms) if (a.road === road && a.idx === idx && a.d === -approachDir) return a;
  return null;
}

let roadIds = new WeakMap();
function mapRoadId(map, r) {
  let id = roadIds.get(r);
  if (id === undefined) {
    const s = store(map);
    s.nextId = (s.nextId || 0) + 1;
    id = s.nextId;
    roadIds.set(r, id);
  }
  return id;
}

// d: +1 when the approach arrives travelling towards higher vertex indices.
export function yieldAt(map, road, idx, approachDir) {
  const s = store(map);
  if (!s.yieldSet) yieldArms(map);
  return s.yieldSet.has(idx + ':' + -approachDir + ':' + nodeKey(road.pts[idx]) + ':' + mapRoadId(map, road));
}

