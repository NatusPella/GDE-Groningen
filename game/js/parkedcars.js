import { hoofdspeler } from './players.js';
import { leadFor, aheadPoint, modeOf } from './tileready.js';
import { vehicleHooks } from './vehiclehooks.js';
import { Vehicle, TRACTOR_MODEL, QUAD_MODEL } from './vehicle.js';
import { carModel, wijkProfileAt } from './trafficfleet.js';
import { parkeerModel } from './vehicle_fleet.js';
import { pointInPolygon, closestPointOnSegment, inMapWater } from './util.js';
import { propsInRadius } from './breakables.js';
import { BLOCK, chash, edgeDistance } from './countryfield.js';
import { urbanWeight } from './provinceworld.js';
import { buildingAt, boxOf, waterGap } from './tileplace.js';
import { blockPlan, farmDetail, farmWorld, pushOutOfPlan, FARM_TYPES } from './countryplan.js';
import { roadGap } from './countryedge.js';
import { baysIn } from './parkinglots.js';
import { opleggerPlekken } from './opleggerplekken.js';
import { SpatialGrid, gridItems } from './spatialgrid.js';
import { hash3 as hash } from './rng.js';
import { tuneParkedBay, tickMeet, siteMeetBay } from './tuningtraffic.js'; // gepimpte auto's in de wereld (epic Autotuning, #1155)
import { isMeetLotId } from './tuningworld.js';
import { monumentTrafficAllowed } from './heritagearea.js';
import { PARK, forEachPlek, terreinOp, verbodNabij, decodeGroep, decodeVorm, GROEPEN, PLEK_MAAT } from './parkeerdata.js'; // echte parkeerplekken (docs/ECHTE-DATA-PARKEREN.md)
import { bezettingKansDag, VAKANTIE_DAGEN, h32, klasseVan, onvolmaakt, neusInKans } from './parkeerbezetting.js';
import { weekdayOf } from './calendar.js';
import { perfOff } from './devflags.js';

// Kerbside parking along residential streets: half a car length up on the
// stoep, clear of the traffic lane. Slots are deterministic per road segment
// (same street, same gaps every visit) and generated lazily per grid cell;
// only the nearest few become real, stealable, pushable vehicles.
//
// A parked car sleeps: it is kept out of world.vehicles (so physics, AI,
// collision pairs and audio never see it) in a small grid of its own, and
// scene3d draws it as a frozen mesh. It wakes into world.vehicles the moment
// something moving overlaps it, the player comes close on foot or aims a gun
// its way, and falls asleep again once left alone.

const CELL = 64;
const SPAWN_R = 135;
const DESPAWN_R = 165;
// #1410: de geparkeerde auto's moeten er staan vóór ze in beeld komen. scene3d tekent ze binnen de detailring (viewdist.js
// detailDistanceFor: 140 tot 170 m, als vierkant), maar ze werden maar binnen 135 m in een cirkel gezet: de auto's tussen 135 en 170 m
// verschenen dus in beeld. De straal volgt nu de detailring plus een marge (setParkedRadius), met een ondergrens van de oude waarden.
const SPAWN_MARGIN = 12;
let spawnR = SPAWN_R;
let despawnR = DESPAWN_R;
export function setParkedRadius(detailDist) {
  spawnR = Math.max(SPAWN_R, (Number.isFinite(detailDist) ? detailDist : 0) + SPAWN_MARGIN);
  despawnR = spawnR + (DESPAWN_R - SPAWN_R);
}
export const parkedRadius = () => ({ spawn: spawnR, despawn: despawnR });
const MAX_ACTIVE = 60;
const SLOT_GAP = 6.4;
const END_CLEAR = 7; // m kept free at each segment end (junctions, bends)
const ROAD_P = { residential: 0.6, unclassified: 0.4, tertiary: 0.25 };
const FILL = 0.62;
const LOT_FILL = 0.55;
// a big lot stays a lot, not a wall of meshes
const LOT_CARS_PER_CELL = 12;
const CACHE_CELLS = 600;
const GRID = 16;
const WAKE_WALK_R = 7; // m: on foot this close, the car is live (enter, push, bump)
const WAKE_AIM_R = 40; // aiming a weapon: cars in range must be hittable
const SLEEP_AFTER = 2; // s left untouched before a woken car sleeps again
const GEN_BUDGET_MS = 0.8;
// S9 (#1410, #1423): een geparkeerde auto verschijnt niet uit het niets binnen NO_POP_R van een speler. Dat mag alleen achter een dicht
// scherm (het laadscherm van een sprong, de opwarmfase van de start) of in de eerste FILL_GRACE_S van deze wereld (de eerste vulling,
// ook in een testrun zonder opwarmfase). Een vak dichterbij blijft daarna leeg tot de speler verder weg is; zo komt een auto pas op
// 60 m of verder in beeld, waar de verre bouw van de straat hem al verwacht.
export const NO_POP_R = 60;
export const FILL_GRACE_S = 4;
export const parkedCovered = (world) => !!(world && ((world.loadHolds && world.loadHolds.laadscherm) || world.bootWarming));
export function spawnAllowedAt(d, { covered = false, grace = false } = {}) {
  return covered || grace || !(d < NO_POP_R);
}

// De bezetting van de plekken (parkeerbezetting.js): of een plek een auto heeft hangt van speldag en uur af en is voor elke speler gelijk.
// De klok van de wereld (world.calendar.day, world.dayNight.hour) is gezamenlijk; zonder klok of met ?perfoff=parkeerbezetting geldt de oude,
// vaste vulling. Een auto komt alleen bij of gaat alleen weg buiten het zicht (NO_POP_R en DEPART_R), nooit voor de ogen van een speler.
const DEPART_MIN_R = NO_POP_R * 1.5;
const DYN_LOT_CARS_PER_CELL = 20;
const LANDELIJK_W = 0.4;
const REAL_CARS_PER_CELL = 40;
const _tn = { aan: false, dag: 0, uur: 12, jsDag: 3, vakantie: false };
function tijdNu(world) {
  const dag = world && world.calendar && world.calendar.day, uur = world && world.dayNight && world.dayNight.hour;
  _tn.aan = Number.isFinite(dag) && Number.isFinite(uur) && !perfOff('parkeerbezetting');
  if (_tn.aan) { _tn.dag = dag; _tn.uur = uur; _tn.jsDag = weekdayOf(dag); _tn.vakantie = dag >= 1 && dag <= VAKANTIE_DAGEN; }
  return _tn;
}
function plekBezetNu(s, tn) {
  if (!s.dyn) return true;
  if (!tn.aan) return h32(s.pid, 0, 5) < 0.6;
  return h32(s.pid, tn.dag | 0, 11) < bezettingKansDag(s.klasse, tn.uur, tn.jsDag, tn.vakantie);
}
// op een echte plek en in een parkeerterrein een ander model per speldag (het nominale model paste in de plek; een ander moet dat ook)
function modelVoorDag(s, tn, map) {
  if (!s.dyn || !tn.aan || !s.real || s.look) return s.model;
  if (s.dagModel === tn.dag) return s.model;
  const m = parkedModel(map, s.x, s.y, h32(s.pid, tn.dag | 0, 23));
  s.dagModel = tn.dag;
  if (m.len <= s.maxLen && m.wid <= s.maxWid && m.len <= s.nomLen + 0.3) s.model = m;
  return s.model;
}

const states = new WeakMap();

function stateOf(world) {
  let st = states.get(world);
  if (!st) {
    st = { cells: new Map(), active: new Set(), sleeping: new Set(), grid: new SpatialGrid(GRID), genQueue: [], roadIdx: new Map(), fillUntil: (Number.isFinite(world.time) ? world.time : 0) + FILL_GRACE_S };
    // #314: de bouw-id (_ord) is stabiel over een drop/add; de rasterpositie niet.
    gridItems(world.map.roadGrid).forEach((r, i) => st.roadIdx.set(r, Number.isFinite(r._ord) ? r._ord : i));
    states.set(world, st);
  }
  return st;
}

function parkable(r) {
  return r.cat === 'normal' && ROAD_P[r.type] !== undefined && !r.bridge && !r.z && !r.roundabout && r.pts.length > 1 && (r.width || 0) >= 5.5;
}

function inBuilding(map, x, y) {
  for (const b of map.buildingsNear(x, y, 0.5)) {
    const [minx, miny, maxx, maxy] = b.bounds;
    if (x >= minx && x <= maxx && y >= miny && y <= maxy && pointInPolygon(x, y, b.pts)) return true;
  }
  return false;
}

function onOtherRoad(map, own, x, y) {
  for (const r of map.roadsNear(x, y, 10)) {
    if (r === own) continue;
    const hw = (r.width || 3) / 2 + 0.4;
    for (let i = 0; i < r.pts.length - 1; i++) {
      if (closestPointOnSegment(x, y, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]).dist2 < hw * hw) return true;
    }
  }
  return false;
}

// Footprint (plus a walkway behind it) free of facades, water, other roads
// and trees.
export function slotFits(map, road, x, y, angle, m, outX, outY) {
  // kept free by home.js (garage, bike rack, the kerb for their long vehicles)
  if (map.reservedAt && map.reservedAt(x, y)) return false;
  if (!monumentTrafficAllowed('cars', x, y)) return false; // een monumentgebied (heritagearea.js) is autovrij: ook geen geparkeerde auto
  const c = Math.cos(angle), s = Math.sin(angle);
  const hl = m.len / 2 + 0.3, hw = m.wid / 2 + 0.2;
  for (const [lx, ly] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw], [0, 0]]) {
    const px = x + lx * c - ly * s, py = y + lx * s + ly * c;
    if (inBuilding(map, px, py) || inMapWater(map, px, py) || onOtherRoad(map, road, px, py)) return false;
  }
  for (const k of [-0.4, 0, 0.4]) {
    const px = x + c * m.len * k + outX * (m.wid / 2 + 0.9), py = y + s * m.len * k + outY * (m.wid / 2 + 0.9);
    if (inBuilding(map, px, py)) return false;
  }
  for (const t of map.treesNear(x, y, m.len)) {
    const cp = closestPointOnSegment(t[0], t[1], x - c * m.len / 2, y - s * m.len / 2, x + c * m.len / 2, y + s * m.len / 2);
    if (cp.dist2 < (m.wid / 2 + 0.6) ** 2) return false;
  }
  return !map.isOnBridge(x, y);
}

// Het model van een geparkeerde auto (#1460): de vlootverdeling van de wijk (fleetdata.js), uit een vast zwembad van gedeelde modelobjecten
// (parked3d.js bakt een voorbeeld per modelobject); h is de hash van het vak, dus hetzelfde vak heeft altijd dezelfde auto.
const parkedModel = (map, x, y, h) => parkeerModel(wijkProfileAt(map, x, y).key, carModel, h);

// Een klein deel van de vakken krijgt een gepimpte auto (vast per vak, zie tuningtraffic.js); een treffenplek meer.
function decorate(world, s, meet = false, site = false) {
  const t = tuneParkedBay(world, s, s.model.name, { meet: meet || site, site });
  if (t) { s.look = t.look; s.model = { ...s.model, color: t.color }; if (meet || site) s.meet = true; }
  return s;
}

// Ligt (x, y) binnen 25 m van een van de echte plekken in lijst (x, y, x, y, ...)?
function dichtbijEcht(lijst, x, y, r2 = 625) {
  for (let i = 0; i < lijst.length; i += 2) {
    const dx = lijst[i] - x, dy = lijst[i + 1] - y;
    if (dx * dx + dy * dy < r2) return true;
  }
  return false;
}

// Ligt er (behalve deze plek zelf) een andere plek binnen r meter van (x, y)?
let _buur = false;
function buurPlek(x, y, pid, r) {
  _buur = false;
  forEachPlek(x - r, y - r, x + r, y + r, (px, py, a, k, z, b, id) => { if (id !== pid && Math.hypot(px - x, py - y) < r) _buur = true; });
  return _buur;
}

// De echte vakken van de gemeente liggen op de parkeerstrook, en die valt in het spel binnen de breedte van de weg (de wegbreedte telt de strook mee).
// Een auto die in de rijbaan van een gewone weg zou staan schuift (hoogstens 1,2 m) naar de berm; kan dat niet, dan vervalt het vak.
const _sh = { x: 0, y: 0, ok: true };
function naarBerm(map, x, y, hw) {
  _sh.x = x; _sh.y = y; _sh.ok = true;
  if (!map.roadsNear) return _sh;
  for (let ronde = 0; ronde < 2; ronde++) {
    let moved = false;
    for (const R of map.roadsNear(_sh.x, _sh.y, 10)) {
      if (R.cat === 'foot' || R.cat === 'cycle' || R.busOnly || R.z || (R.width || 0) < 3) continue;
      let d = Infinity, qx = 0, qy = 0;
      for (let k = 0; k < R.pts.length - 1; k++) {
        const ax = R.pts[k][0], ay = R.pts[k][1], ex = R.pts[k + 1][0] - ax, ey = R.pts[k + 1][1] - ay, L2 = ex * ex + ey * ey || 1;
        const u = Math.max(0, Math.min(1, ((_sh.x - ax) * ex + (_sh.y - ay) * ey) / L2)), cx = ax + ex * u, cy = ay + ey * u, dd = Math.hypot(_sh.x - cx, _sh.y - cy);
        if (dd < d) { d = dd; qx = cx; qy = cy; }
      }
      const need = R.width / 2 - hw + 0.25;
      if (d < need && d > 1e-6) { const t = (need - d) / d; _sh.x += (_sh.x - qx) * t; _sh.y += (_sh.y - qy) * t; moved = true; }
    }
    if (!moved) break;
  }
  _sh.ok = Math.hypot(_sh.x - x, _sh.y - y) <= 1.2;
  return _sh;
}

// Welke kant kijkt de auto uit? (parkeerbezetting.js neusIn) Haaks en schuin: meestal met de neus naar het vak toe (weg van de weg), een enkele achteruit ingeparkeerd;
// langs: met het verkeer mee (rechts van de rijrichting). De weg erbij: de dichtstbijzijnde gewone weg binnen 14 m; zonder weg blijft de hasj-keuze van de plek.
const _w = { x: 0, y: 0, tx: 1, ty: 0, d: 0 };
function dichtsteWeg(map, x, y) {
  if (!map.roadsNear) return null;
  let best = Infinity, ok = false;
  for (const R of map.roadsNear(x, y, 14)) {
    if (R.cat === 'foot' || R.cat === 'cycle' || R.busOnly || R.z || (R.width || 0) < 3) continue;
    for (let k = 0; k < R.pts.length - 1; k++) {
      const ax = R.pts[k][0], ay = R.pts[k][1], ex = R.pts[k + 1][0] - ax, ey = R.pts[k + 1][1] - ay, L2 = ex * ex + ey * ey || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / L2)), cx = ax + ex * u, cy = ay + ey * u, d = Math.hypot(x - cx, y - cy);
      if (d < best) { best = d; _w.x = cx; _w.y = cy; const L = Math.sqrt(L2); _w.tx = ex / L; _w.ty = ey / L; _w.d = d; ok = true; }
    }
  }
  return ok ? _w : null;
}
function richtingKeuze(map, x, y, as, vorm, klasse, pid) {
  const w = dichtsteWeg(map, x, y);
  if (!w) return as + (h32(pid, 3, 1) < 0.5 ? 0 : Math.PI);
  const u = h32(pid, 3, 2);
  let wens;
  if (vorm === 0) { // langs: met het verkeer mee; het vak ligt rechts van de rijrichting (-ty, tx)
    const rechts = (x - w.x) * -w.ty + (y - w.y) * w.tx > 0;
    const tx = rechts ? w.tx : -w.tx, ty = rechts ? w.ty : -w.ty;
    wens = Math.atan2(ty, tx);
    if (u > neusInKans(klasse, true)) wens += Math.PI;
  } else { // haaks en schuin: neus naar binnen = weg van de weg
    wens = Math.atan2(y - w.y, x - w.x);
    if (u > neusInKans(klasse, false)) wens += Math.PI;
  }
  const d = Math.cos(wens - as);
  return d >= 0 ? as : as + Math.PI;
}

// Raakt een auto de vakken van de buurcel (die losse cel kent deze auto niet)? Alleen bij de rand van de cel; het vak met het hoogste plek-id geeft toe.
let _raakt = false;
function raaktBuurcel(x, y, angle, m, pid, x0, y0, strikt = false) {
  _raakt = false;
  if (x > x0 + 8 && x < x0 + CELL - 8 && y > y0 + 8 && y < y0 + CELL - 8) return false;
  forEachPlek(x - 8, y - 8, x + 8, y + 8, (px, py, a, k, z, b, id) => {
    if ((!strikt && id >= pid) || (px >= x0 && px < x0 + CELL && py >= y0 && py < y0 + CELL)) return;
    const [bl, bw] = PLEK_MAAT[decodeVorm(k)];
    _BUUR[0].x = px; _BUUR[0].y = py; _BUUR[0].angle = a; _BUUR[0].model.len = bl; _BUUR[0].model.wid = bw;
    if (slotOverlaps(_BUUR, x, y, angle, m, 0.35)) _raakt = true;
  });
  return _raakt;
}
const _BUUR = [{ x: 0, y: 0, angle: 0, model: { len: 5, wid: 2 } }];

// Staan de vier hoeken en het midden van de auto vrij van gebouwen en water?
export function voetafdrukVrij(map, x, y, angle, m) {
  const c = Math.cos(angle), s = Math.sin(angle), hl = m.len / 2, hw = m.wid / 2;
  for (const [lx, ly] of [[0, 0], [hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]]) {
    const px = x + lx * c - ly * s, py = y + lx * s + ly * c;
    if (inBuilding(map, px, py) || inMapWater(map, px, py)) return false;
  }
  return true;
}

// De echte parkeerplekken van de cel (parkeerdata.js: gemeente Groningen en OSM) als vakken; elk krijgt zijn soort (parkeerbezetting.js
// klasseVan) en een vaste plek-id. Net als de rest geeft hij na elke voetafdruktest de beurt terug.
function* echtePlekken(world, x0, y0, slots) {
  const { map } = world;
  const cand = [];
  forEachPlek(x0, y0, x0 + CELL, y0 + CELL, (x, y, a, kind, zi, bron, pid) => cand.push({ x, y, a, kind, zi, bron, pid }));
  let n = 0;
  for (const c of cand) {
    if (n >= REAL_CARS_PER_CELL * 2) break;
    const vorm = decodeVorm(c.kind), [bl, bw] = PLEK_MAAT[vorm];
    let m = parkedModel(map, c.x, c.y, h32(c.pid, 0, 31));
    for (let poging = 1; poging < 6 && (m.len > bl - 0.2 || m.wid > bw + 0.1); poging++) m = parkedModel(map, c.x, c.y, h32(c.pid, poging, 31)); // een kleiner model als dit niet in de plek past
    if (m.len > bl - 0.2 || m.wid > bw + 0.1) continue;
    const groep = GROEPEN[decodeGroep(c.kind)];
    const klasse = klasseVan({ groep, zone: c.zi >= 0 ? PARK.zones[c.zi] : null, terrein: c.bron >= 1 ? terreinOp(c.x, c.y) : null, stedelijk: c.bron === 0 || urbanWeight(c.x, c.y) >= 0.5 });
    const basis = richtingKeuze(map, c.x, c.y, c.a, vorm, klasse, c.pid);
    // onvolmaakt parkeren (parkeerbezetting.js onvolmaakt): vaste hoekfout, zijwaartse afwijking en ruimte per plek, naar de slordigheid van de buurt
    let x = c.x, y = c.y, angle = basis, imp = null;
    if (c.bron === 0 || c.bron === 2) { const sh = naarBerm(map, x, y, m.wid / 2); if (!sh.ok) { yield; continue; } x = sh.x; y = sh.y; }
    if (!perfOff('parkeerslordig')) {
      const o = onvolmaakt(c.pid, klasse, m.len, m.wid, bl, bw);
      if (o.streep && buurPlek(c.x, c.y, c.pid, bw + 2.2)) { o.streep = false; o.dwars = 0; } // op de streep alleen als er geen buurvak naast ligt
      const cb = Math.cos(basis), sb = Math.sin(basis);
      let px = x + cb * o.langs - sb * o.dwars, py = y + sb * o.langs + cb * o.dwars; const pa = basis + o.hoek;
      const sh2 = naarBerm(map, px, py, m.wid / 2 + 0.1); if (sh2.ok) { px = sh2.x; py = sh2.y; }
      if (!slotOverlaps(slots, px, py, pa, m, 0.2) && !raaktBuurcel(px, py, pa, m, c.pid, x0, y0, true) && voetafdrukVrij(map, px, py, pa, m)) { x = px; y = py; angle = pa; imp = [o.hoek, o.langs, o.dwars, o.streep]; }
    }
    const vrij = !slotOverlaps(slots, x, y, angle, m, 0.1) && !raaktBuurcel(x, y, angle, m, c.pid, x0, y0) && voetafdrukVrij(map, x, y, angle, m) && !(map.reservedAt && map.reservedAt(x, y)) && monumentTrafficAllowed('cars', x, y);
    yield;
    if (!vrij) continue;
    slots.push(decorate(world, { x, y, angle, model: m, v: null, taken: false, bay: true, dyn: true, real: groep !== 'oprit', pid: c.pid, klasse, groep, maxLen: bl - 0.2, maxWid: bw + 0.1, nomLen: m.len, imp }));
    n++;
  }
}

// Voor tests en metingen: alle plekken van een cel in een keer (de generator leeg laten lopen).
export function celSlots(world, gx, gy) {
  const it = genCell(world, stateOf(world), gx, gy);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

// Yields after every footprint test (the expensive part), so a cell can be
// spread over several frames; returns the cell's slots.
function* genCell(world, st, gx, gy) {
  const { map } = world;
  const x0 = gx * CELL, y0 = gy * CELL;
  const slots = [];
  const dyn = !perfOff('parkeerbezetting');
  const reeel = [], overig = []; // x, y van de echte plekken van de gemeente rond deze cel: waar die staan, vervangt de data de verzonnen kantparkeerplekken
  if (PARK.ready && !perfOff('parkeerdata')) {
    forEachPlek(x0 - 30, y0 - 30, x0 + CELL + 30, y0 + CELL + 30, (x, y, a, kind, zi, bron) => { if (bron === 0) reeel.push(x, y); else overig.push(x, y); });
    yield* echtePlekken(world, x0, y0, slots);
  }
  for (const r of map.roadsNear(x0 + CELL / 2, y0 + CELL / 2, CELL * 0.75)) {
    if (!parkable(r)) continue;
    const ri = st.roadIdx.get(r) ?? 0;
    const pts = r.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < END_CLEAR * 2 + 4) continue;
      const tx = (b[0] - a[0]) / len, ty = (b[1] - a[1]) / len;
      for (const side of [1, -1]) {
        if (hash(ri, i, side) > ROAD_P[r.type]) continue;
        // right of travel is (-ty, tx); side -1 parks facing the other way
        const nx = -ty * side, ny = tx * side;
        const angle = Math.atan2(ty, tx) + (side < 0 ? Math.PI : 0);
        for (let k = 0, t = END_CLEAR + hash(ri, i, 5 + side) * 3; t < len - END_CLEAR; k++, t += SLOT_GAP) {
          const h = hash(ri, i * 131 + k, side * 7);
          if (h > FILL && !dyn) continue;
          const m = parkedModel(map, a[0] + tx * t, a[1] + ty * t, hash(ri, k, i + side));
          const off = r.width / 2 + m.wid / 2 + 0.45;
          const x = a[0] + tx * t + nx * off, y = a[1] + ty * t + ny * off;
          if (x < x0 || x >= x0 + CELL || y < y0 || y >= y0 + CELL) continue;
          if (dyn && r.type !== 'residential' && urbanWeight(x, y) < LANDELIJK_W) continue; // buiten de bebouwde kom langs een gewone weg geen kantparkeren (wel op echte plekken en opritten)
          if (PARK.ready && (dichtbijEcht(reeel, x, y) || dichtbijEcht(overig, x, y, 16) || verbodNabij(x, y, 6))) continue; // een echte plek of een weg met parkeerverbod
          const fits = slotFits(map, r, x, y, angle, m, nx, ny);
          yield;
          if (fits) {
            const sl = { x, y, angle, model: m, v: null, taken: false };
            if (dyn) { sl.dyn = true; sl.pid = (ri * 7919 + i * 104729 + k * 31 + (side > 0 ? 1 : 2)) | 0; sl.klasse = urbanWeight(x, y) >= 0.5 ? 'woon' : 'dorp'; }
            slots.push(decorate(world, sl));
          }
        }
      }
    }
  }
  if (edgeDistance(x0 + CELL / 2, y0 + CELL / 2) > -CELL) yield* countrySlots(map, x0, y0, slots);
  // the bays of the real parking lots and parking lanes (parkinglots.js)
  let inBays = 0;
  for (const b of baysIn(map, x0, y0, x0 + CELL, y0 + CELL)) {
    if (inBays >= (dyn ? DYN_LOT_CARS_PER_CELL : LOT_CARS_PER_CELL)) break;
    if (!dyn && hash(b.id, b.k, 77) > LOT_FILL) continue;
    const m = parkedModel(map, b.x, b.y, hash(b.id, b.k, 78));
    if (m.len > b.len - 0.3 || m.wid > b.wid + 0.1) continue;
    const free = !slotOverlaps(slots, b.x, b.y, b.angle, m, 0.3) && !(map.reservedAt && map.reservedAt(b.x, b.y));
    yield;
    if (free) {
      const sl = { x: b.x, y: b.y, angle: b.angle, model: m, v: null, taken: false, bay: true };
      if (dyn) { sl.dyn = true; sl.real = true; sl.pid = (b.id * 131 + b.k) | 0; sl.maxLen = b.len - 0.3; sl.maxWid = b.wid + 0.1; sl.klasse = klasseVan({ terrein: PARK.ready ? terreinOp(b.x, b.y) : null, stedelijk: urbanWeight(b.x, b.y) >= 0.5 }); }
      slots.push(decorate(world, sl, isMeetLotId(b.id), siteMeetBay(world, b.x, b.y))); inBays++;
    }
  }
  // losse opleggers bij de bedrijfshallen (#1887)
  const industrie = (x, y) => wijkProfileAt(map, x, y).key === 'industrie';
  for (const sl of opleggerPlekken(map, x0, y0, CELL, industrie, (x, y, a, m) => slotOverlaps(slots, x, y, a, m, 0.3))) slots.push(sl);
  yield;
  return slots;
}

// Would a car (model m) at (x, y, angle) touch one already in slots? Box
// against box, with half a metre to spare.
export function slotOverlaps(slots, x, y, angle, m, gap = 0.5) {
  const c = Math.cos(angle), sn = Math.sin(angle);
  for (const q of slots) {
    const R = (m.len + q.model.len) / 2 + gap;
    if (Math.abs(q.x - x) > R || Math.abs(q.y - y) > R) continue;
    const qc = Math.cos(q.angle), qs = Math.sin(q.angle);
    const dx = q.x - x, dy = q.y - y;
    let apart = false;
    // separating axes: the four box axes
    for (const [ax, ay] of [[c, sn], [-sn, c], [qc, qs], [-qs, qc]]) {
      const ra = Math.abs(ax * c + ay * sn) * m.len / 2 + Math.abs(-ax * sn + ay * c) * m.wid / 2;
      const rb = Math.abs(ax * qc + ay * qs) * q.model.len / 2 + Math.abs(-ax * qs + ay * qc) * q.model.wid / 2;
      if (Math.abs(dx * ax + dy * ay) > ra + rb + gap) { apart = true; break; }
    }
    if (!apart) return true;
  }
  return false;
}

// Out in the Ommelanden: the farm tractors (the countryplan farmsteads and the
// barns of the tiles) and a quad at some farms. All real, stealable vehicles;
// the cars at the kerb of the village streets are the ordinary parked cars.
const hexColor = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
// open ground for a vehicle: dry, past the city's data, off the roads, clear of
// the farmsteads and, with the tiles' map, of their buildings
function countryFree(x, y, angle, m, map = null) {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (const k of [-0.5, 0, 0.5]) {
    const px = x + c * m.len * k, py = y + s * m.len * k;
    if (edgeDistance(px, py) < 0 || (map && (waterGap(map, px, py, 3) > -1.5 || buildingAt(map, px, py, m.wid / 2 + 0.2)))) return false;
    if (roadGap(px, py, 2) < m.wid / 2 + 0.2) return false;
    if (pushOutOfPlan({ x: px, y: py }, m.wid / 2 + 0.2)) return false;
  }
  return true;
}
// Farm tractors and quads, as countryside.js draws no tractor props any more.
export function farmVehicleSpots(bx, by) {
  const out = [];
  for (const f of blockPlan(bx, by).farms) {
    const fd = farmDetail(f);
    for (const it of fd.items) {
      if (it.kind !== 'tractor') continue;
      out.push({ x: it.x, y: it.y, angle: f.angle - it.rot, model: { ...TRACTOR_MODEL, color: hexColor(it.color) } });
    }
    if (chash(Math.round(f.x) + 11, Math.round(f.y) - 7) < 0.4) {
      const T = FARM_TYPES[f.type], lz = (T.drive[0] + T.drive[1]) / 2;
      for (const lx of [T.depth * 0.45, T.depth * 0.3, -3]) {
        const [qx, qy] = farmWorld(f, lx, lz);
        if (!countryFree(qx, qy, f.angle, QUAD_MODEL)) continue;
        out.push({ x: qx, y: qy, angle: f.angle + Math.PI / 2, model: { ...QUAD_MODEL, color: ['#b8322a', '#2f5fa8', '#3f7d3a', '#c9a227'][Math.floor(chash(f.x | 0, 5) * 4)] } });
        break;
      }
    }
  }
  return out;
}
// a barn of the tiles: its tag, or a big hall in the polder
const BARNS = new Set(['barn', 'farm_auxiliary', 'cowshed', 'stable']);
const isBarn = (b, q) => BARNS.has(b.type) || (b.type === 'yes' && q.w * q.l > 380 && urbanWeight(q.x, q.y) < 0.5);
// The yard tractor by a barn of the tiles.
export function barnTractorSpot(b) {
  const q = boxOf(b);
  if (!isBarn(b, q) || urbanWeight(q.x, q.y) >= 0.3) return null;
  const h = chash(Math.round(q.x) + 3, Math.round(q.y) - 5);
  if (h <= 0.6) return null;
  const angle = q.w >= q.l ? q.a : q.a + Math.PI / 2, short = Math.min(q.w, q.l);
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const col = [0x3f7d3a, 0xb8322a, 0x2f5fa8, 0x3f7d3a][Math.floor(h * 40) % 4];
  return { x: q.x - sa * (short / 2 + 4), y: q.y + ca * (short / 2 + 4), angle, model: { ...TRACTOR_MODEL, color: hexColor(col) } };
}
function* countrySlots(map, x0, y0, slots) {
  const inCell = (x, y) => x >= x0 && x < x0 + CELL && y >= y0 && y < y0 + CELL;
  const take = (q) => { if (q && inCell(q.x, q.y)) slots.push({ x: q.x, y: q.y, angle: q.angle, model: q.model, v: null, taken: false }); };
  const seen = new Set();
  for (const [cx, cy] of [[x0, y0], [x0 + CELL - 1, y0], [x0, y0 + CELL - 1], [x0 + CELL - 1, y0 + CELL - 1]]) {
    const bx = Math.floor(cx / BLOCK), by = Math.floor(cy / BLOCK);
    if (seen.has(bx * 100003 + by)) continue;
    seen.add(bx * 100003 + by);
    for (const q of farmVehicleSpots(bx, by)) take(q);
  }
  for (const b of map.buildingsNear(x0 + CELL / 2, y0 + CELL / 2, CELL)) {
    const q = barnTractorSpot(b);
    if (q && inCell(q.x, q.y) && countryFree(q.x, q.y, q.angle, q.model, map)) take(q);
  }
  yield;
}

// Street clutter (bike racks, lamp posts, bins...) streams in with its own
// cells, so this is checked at spawn and again while the car stands there.
export function propBlocked(x, y, angle, m) {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (const p of propsInRadius(x, y, m.len / 2 + 0.8)) {
    const dx = p.x - x, dy = p.y - y;
    const lx = Math.abs(dx * c + dy * s) - m.len / 2, ly = Math.abs(dy * c - dx * s) - m.wid / 2;
    if (Math.hypot(Math.max(0, lx), Math.max(0, ly)) < (p.r || 0.3) + 0.15) return true;
  }
  return false;
}

function vehicleInTheWay(world, x, y, m) {
  for (const o of world.vehicles) {
    if (Math.abs(o.x - x) < o.halfLen + m.len / 2 + 0.5 && Math.abs(o.y - y) < o.halfLen + m.len / 2 + 0.5 &&
      Math.hypot(o.x - x, o.y - y) < o.halfLen + m.len / 2 + 0.3) return true;
  }
  return false;
}

function gridAdd(st, v) {
  st.grid.insertPoint(v, v.x, v.y);
  v._gridKey = [v.x, v.y, v.x, v.y]; // where it went in: the car moves once woken
}

function gridRemove(st, v) {
  if (v._gridKey) st.grid.remove(v, v._gridKey);
  v._gridKey = null;
}

function sleepersNear(st, x, y, r, out) {
  for (const v of st.grid.queryRadius(x, y, r)) out.push(v);
  return out;
}

function wake(world, st, v) {
  if (!st.sleeping.delete(v)) return;
  gridRemove(st, v);
  world.vehicles.push(v);
  v._wokeAt = world.time;
  v._quietFor = 0;
}

// Een losgekoppelde kar komt in de lijst en gaat er bij het koppelen weer uit (koppelen.js, #1887).
export function zetKarNeer(world, kar, weg = false) {
  if (weg) world.vehicles.splice(world.vehicles.indexOf(kar), 1);
  else world.vehicles.push(kar);
}

// Koppelen (#1887): wat hier stil staat doet weer mee.
export function wekBij(world, x, y, r) {
  const st = states.get(world);
  if (!st || !st.sleeping.size) return;
  const hier = [];
  for (const v of sleepersNear(st, x, y, r, hier)) if (Math.hypot(v.x - x, v.y - y) < r) wake(world, st, v);
}

function putToSleep(world, st, v) {
  const i = world.vehicles.indexOf(v);
  if (i >= 0) world.vehicles.splice(i, 1);
  v.speed = 0; v.driftX = 0; v.driftY = 0; v.yawVel = 0; v.steer = 0; v.horn = false;
  st.sleeping.add(v);
  gridAdd(st, v);
}

function dropCar(world, st, v) {
  st.active.delete(v);
  if (st.sleeping.delete(v)) gridRemove(st, v);
  else {
    const i = world.vehicles.indexOf(v);
    if (i >= 0) world.vehicles.splice(i, 1);
  }
  v.parkSlot.v = null;
}

// For scene3d: the parked cars it should draw as frozen meshes.
export function sleepingParkedCars(world) {
  const st = states.get(world);
  return st ? st.sleeping : EMPTY;
}
const EMPTY = new Set();

const _near = [];

// Samen spelen (#429, #434): ook rond elke losse groep spelers staan geparkeerde auto's. Wie het spel opende
// simuleert ze anders alleen rond zijn eigen speler, en dan ziet of kan een gast er geen een (de gast tekent de
// auto's van de host). Zonder losse groepen is dit precies de oude lijst: de speler, of de camera in een filmpje.
function fociVan(world) {
  const f = world.coopFoci;
  if (f && f.length) return f;
  const p = world.streamFocus || hoofdspeler(world);
  if (!(p && Number.isFinite(p.x) && Number.isFinite(p.y))) return [];
  const h = hoofdspeler(world);
  const voor = world.cameraOverride ? null : vooruitFocus(h); // in een filmpje kijkt de camera vooruit, niet de speler
  return voor ? [p, voor] : [p];
}
// vooruitbouw (#1410): wie rijdt, krijgt er een punt in de rijrichting bij (tileready.js leadFor: 4 s vooruit, met een bovengrens),
// zodat de auto's langs de weg er staan voor je ze nadert; stilstaand, te voet of bij een lage snelheid is er geen extra punt.
export function vooruitFocus(p) {
  const v = p && p.inVehicle;
  if (!v || v.parked || !Number.isFinite(v.speed) || !Number.isFinite(v.angle) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const { lead } = leadFor(modeOf(p), Math.abs(v.speed));
  if (lead < 12) return null;
  const richting = v.speed < 0 ? -1 : 1; // achteruit rijden kijkt achteruit
  return aheadPoint(p.x, p.y, Math.cos(v.angle) * richting, Math.sin(v.angle) * richting, lead);
}
function dichtstbij(foci, x, y) {
  let d = Infinity;
  for (const f of foci) d = Math.min(d, Math.hypot(f.x - x, f.y - y));
  return d;
}

// Every frame (from the collision pass): wake whatever is being touched,
// generate a little of the slot queue, and spawn into free slots.
export function tickParkedCars(world) {
  const st = states.get(world);
  if (!st) return;
  const p = hoofdspeler(world);
  tickMeet(world, p, st.sleeping, performance.now() / 1000); // autotreffen: een melding en een praatje (tuningtraffic.js, epic Autotuning #1155)
  // de gastheer zelf, plus elke losse groep spelers (#429): een gast wekt de auto waar hij bij staat (#434)
  const foci = p ? [p, ...(world.coopFoci || []).filter((f) => !f.host)] : [];
  if (st.sleeping.size) {
    const pv = p && p.inVehicle;
    const input = world.input;
    const aiming = input && input.mouse && (input.mouse.down || input.mouse.rightDown) && world.weapon && world.weapon !== 'fists';
    const r = aiming ? WAKE_AIM_R : WAKE_WALK_R;
    foci.forEach((f, i) => { // richten is van de gastheer; een gast wekt wat hij op de stoep raakt
      if (i === 0 && pv) return; // de gastheer zit in een voertuig: hij wekt niets met de hand
      const rr = i === 0 ? r : WAKE_WALK_R;
      _near.length = 0;
      for (const v of sleepersNear(st, f.x, f.y, rr + 3, _near)) {
        if (Math.hypot(v.x - f.x, v.y - f.y) < rr + v.halfLen) wake(world, st, v);
      }
    });
    for (const o of world.vehicles) {
      if (o.parked || (Math.abs(o.speed) < 0.2 && !o.driftX && !o.driftY)) continue;
      const reach = o.halfLen + 3;
      _near.length = 0;
      for (const v of sleepersNear(st, o.x, o.y, reach, _near)) {
        if (Math.hypot(v.x - o.x, v.y - o.y) < o.halfLen + v.halfLen + 0.8 + Math.abs(o.speed) * 0.05) wake(world, st, v);
      }
    }
    for (const b of world.bullets || []) {
      _near.length = 0;
      for (const v of sleepersNear(st, b.x, b.y, 4, _near)) wake(world, st, v);
    }
  }

  // woken cars nobody is touching go back to sleep (met losse groepen: ver van elke groep, ook als de gastheer rijdt)
  const inVeh = !!(p && p.inVehicle);
  for (const v of st.active) {
    if (st.sleeping.has(v) || !v.parked || v.driver || v.damage) continue;
    const still = !v.speed && !v.driftX && !v.driftY && !v.yawVel;
    v._quietFor = still ? (v._quietFor || 0) + (world.time - (v._tickAt ?? world.time)) : 0;
    v._tickAt = world.time;
    if (v._quietFor > SLEEP_AFTER && (foci.length < 2 && inVeh || dichtstbij(foci, v.x, v.y) > WAKE_WALK_R + v.halfLen + 2)) putToSleep(world, st, v);
  }

  if (st.gen || st.genQueue.length) {
    const until = performance.now() + GEN_BUDGET_MS;
    while (performance.now() < until) {
      if (!st.gen) {
        const key = st.genQueue.shift();
        if (key === undefined) break;
        if (st.cells.has(key)) continue;
        const [gx, gy] = key.split(',').map(Number);
        st.gen = { key, it: genCell(world, st, gx, gy) };
      }
      const step = st.gen.it.next();
      if (step.done) {
        st.cells.set(st.gen.key, step.value);
        st.gen = null;
        st.dirty = true;
      }
    }
  }
  if (st.dirty) { st.dirty = false; spawnInto(world, st); }
}

// #1548: het budget van MAX_ACTIVE auto's ging op aan wat al achter je stond (die bleven tot despawnR), terwijl vooruit pas op zo'n
// 100 m weer plek kwam. Wie rijdt, ruilt daarom een slapende auto ver achter zich voor een vak vooruit; het aantal auto's blijft gelijk.
export const RUIL_MIN_R = 90; // m: dichterbij verdwijnt er achter je niets (spiegel, achteromkijken)
export const RUIL_WINST_M = 25; // zoveel moet het beter zijn, zodat er niet heen en weer geruild wordt
export const ACHTER_WEEG = 2; // een vak achter je telt als zo veel keer verder
const RUIL_PER_KEER = 10; // hooguit zoveel tegelijk: elke nieuwe auto is een herbak van zijn blok
const RIJD_MIN_MS = 3;
// De rijrichting als er geruild mag worden, anders null (te voet, stil, in een filmpje of met losse groepen spelers).
function ruilRichting(world) {
  const p = hoofdspeler(world), v = p && p.inVehicle;
  if (!v || v.parked || world.cameraOverride || (world.coopFoci && world.coopFoci.length)) return null;
  if (!(Math.abs(v.speed) >= RIJD_MIN_MS) || !Number.isFinite(v.angle) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const s = v.speed < 0 ? -1 : 1;
  return { x: p.x, y: p.y, rx: Math.cos(v.angle) * s, ry: Math.sin(v.angle) * s };
}
const achter = (r, x, y) => (x - r.x) * r.rx + (y - r.y) * r.ry < 0;
export function vakScore(r, x, y) {
  return Math.hypot(x - r.x, y - r.y) * (achter(r, x, y) ? ACHTER_WEEG : 1);
}
// De slapende auto's die weg mogen, de beste kandidaat om te ruilen achteraan.
function ruilbaar(st, r) {
  const uit = [];
  for (const v of st.sleeping) {
    if (!st.active.has(v) || !achter(r, v.x, v.y) || Math.hypot(v.x - r.x, v.y - r.y) < RUIL_MIN_R) continue;
    uit.push([vakScore(r, v.x, v.y), v]);
  }
  return uit.sort((a, b) => a[0] - b[0]);
}

function spawnInto(world, st) {
  const richting = ruilRichting(world);
  if (st.active.size >= MAX_ACTIVE && !richting) return;
  const foci = fociVan(world); // in a cutscene: where the camera looks (#157); samen spelen: elke losse groep (#429)
  if (!foci.length) return;
  const cand = [], gezien = new Set();
  for (const p of foci) {
    const gx0 = Math.floor((p.x - spawnR) / CELL), gx1 = Math.floor((p.x + spawnR) / CELL);
    const gy0 = Math.floor((p.y - spawnR) / CELL), gy1 = Math.floor((p.y + spawnR) / CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gy = gy0; gy <= gy1; gy++) {
        const slots = st.cells.get(gx + ',' + gy);
        if (!slots) continue;
        for (const s of slots) {
          if (s.v || s.taken || s.blocked || gezien.has(s)) continue;
          const d = dichtstbij(foci, s.x, s.y);
          if (d < spawnR) { gezien.add(s); cand.push([richting ? vakScore(richting, s.x, s.y) : d, s]); }
        }
      }
    }
  }
  if (!cand.length) return;
  cand.sort((a, b) => a[0] - b[0]);
  const tn = tijdNu(world);
  const mag = { covered: parkedCovered(world), grace: !(Number.isFinite(world.time) && Number.isFinite(st.fillUntil)) || world.time < st.fillUntil };
  // de afstand tot een echte speler (of de camera in een film), niet tot het vooruitpunt van de rijrichting: daar mag het juist vullen
  const ogen = [world.cameraOverride ? fociVan(world)[0] : hoofdspeler(world), ...(world.coopFoci || [])].filter((f) => f && Number.isFinite(f.x) && Number.isFinite(f.y));
  let weg = null, geruild = 0;
  for (const [score, s] of cand) {
    if (st.active.size >= MAX_ACTIVE) { // vol: alleen nog een vak vooruit, in ruil voor een auto ver achter je
      if (!richting || geruild >= RUIL_PER_KEER) break;
      weg = weg || ruilbaar(st, richting);
      if (!weg.length || weg[weg.length - 1][0] < score + RUIL_WINST_M) break;
      if (achter(richting, s.x, s.y)) continue;
    }
    if (s.dyn && !plekBezetNu(s, tn)) continue; // de bezetting volgt dag en uur (parkeerbezetting.js); een leeg uur laat het vak leeg
    if (ogen.length && !spawnAllowedAt(dichtstbij(ogen, s.x, s.y), mag)) continue; // S9: niet in beeld laten ploppen; het vak blijft leeg tot de speler verder is
    const model = modelVoorDag(s, tn, world.map);
    if (propBlocked(s.x, s.y, s.angle, model)) { s.blocked = true; continue; }
    if (vehicleInTheWay(world, s.x, s.y, model)) continue;
    if (st.active.size >= MAX_ACTIVE) { dropCar(world, st, weg.pop()[1]); geruild++; }
    const v = new Vehicle(s.x, s.y, s.angle, model);
    v.parked = true;
    if (s.look) v.look = s.look;
    v.parkSlot = s;
    s.v = v;
    st.active.add(v);
    putToSleep(world, st, v);
  }
}

// Every ~1.5 s from manageTrafficPopulation: retire stolen/moved/far cars and
// queue the slot cells around the players (generated by tickParkedCars).
export function manageParkedCars(world) {
  const foci = fociVan(world); // in a cutscene: where the camera looks (#157); samen spelen: elke losse groep (#429)
  if (!world.map || !world.map.hasRoads || !world.map.hasRoads() || !foci.length) return;
  const st = stateOf(world);
  const inWorld = new Set(world.vehicles);
  const tn = tijdNu(world);

  for (const v of st.active) {
    const slot = v.parkSlot;
    const asleep = st.sleeping.has(v);
    const gone = !asleep && !inWorld.has(v);
    if (!asleep && (gone || !v.parked || v.wrecked || Math.hypot(v.x - slot.x, v.y - slot.y) > 1.2)) {
      // stolen, shoved out of its spot or blown up: an ordinary car from now on
      st.active.delete(v);
      v.parked = false;
      slot.v = null;
      if (!gone) slot.taken = true;
      continue;
    }
    const blocked = v.health >= 100 && propBlocked(slot.x, slot.y, slot.angle, slot.model);
    // de auto rijdt weg als de plek op dit uur niet meer bezet is, maar alleen ver van elke speler (nooit voor zijn ogen)
    const weg = asleep && slot.dyn && !plekBezetNu(slot, tn) && dichtstbij(foci, v.x, v.y) > Math.max(DEPART_MIN_R, spawnR - 25);
    if (blocked || weg || dichtstbij(foci, v.x, v.y) > despawnR) {
      dropCar(world, st, v);
      if (blocked) slot.blocked = true;
    }
  }

  const want = new Map(); // cel -> afstand tot de dichtstbijzijnde speler
  for (const p of foci) {
    const gx0 = Math.floor((p.x - spawnR) / CELL), gx1 = Math.floor((p.x + spawnR) / CELL);
    const gy0 = Math.floor((p.y - spawnR) / CELL), gy1 = Math.floor((p.y + spawnR) / CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gy = gy0; gy <= gy1; gy++) {
        const key = gx + ',' + gy;
        if (st.cells.has(key) || (st.gen && st.gen.key === key)) continue;
        const d = dichtstbij(foci, (gx + 0.5) * CELL, (gy + 0.5) * CELL);
        if (!want.has(key) || d < want.get(key)) want.set(key, d);
      }
    }
  }
  st.genQueue = [...want.entries()].sort((a, b) => a[1] - b[1]).map(([key]) => key);
  if (st.cells.size > CACHE_CELLS) {
    for (const [key, slots] of st.cells) {
      if (slots.some((s) => s.v)) continue;
      const [gx, gy] = key.split(',').map(Number);
      if (dichtstbij(foci, (gx + 0.5) * CELL, (gy + 0.5) * CELL) > despawnR * 2) st.cells.delete(key);
    }
  }
  st.dirty = true;
}

vehicleHooks.manageParkedCars = manageParkedCars;
vehicleHooks.tickParkedCars = tickParkedCars;

