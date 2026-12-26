import { hoofdspeler } from './players.js';
import { gridItems } from './spatialgrid.js';
// Movable bridges (docs/PROVINCIE-PLAN.md 2.11, "Water"): every road that OSM
// tags bridge:movable (scripts/world/water.mjs sets road.movable) opens for
// boats that do not fit under it, and for a skipper who sounds the horn in
// front of it. A fixed cycle, so a chase or a race can count on it:
//
//   warn      WARN_S    red lights flash, a bell: stop if you still can
//   booms     BOOMS_S   the half barriers come down (cars stop at them)
//   clear               until nobody is on the span; nobody is dropped in the canal (#302): CLEAR_HINT_S
//                       after the barriers the player on the span is told to leave, after CLEAR_ABORT_S
//                       the opening is called off (barriers up, a boat asks again after RETRY_S)
//   opening   MOVE_S    the leaf rises (bascule), turns (swing) or lifts
//   open      HOLD_S    at least; longer while a boat that asked waits near
//   closing   MOVE_S
//   up        BOOMS_S   the barriers go up; then closed
//
// Road traffic gets its turn (s27): after an opening a bridge stays closed for MIN_CLOSED_S before a boat opens it again by itself
// (HORN_CLOSED_S for a horn, which is remembered until then). The parts of one bridge (within GROUP_M) run one cycle together.
//
// While a bridge is open or moving its span is no bridge (road._open: map.isOnBridge
// is false there, so a car on it would end up in the canal and boats
// pass with no deck over them): which is why the leaf only rises when the span is empty. No scene here: movablebridges3d.js draws the
// leaves, barriers and lights from the state exported below.

import { airDraftOf, passesUnder, BRIDGE_DECK_T, BOEZEM_Y, waterAt, clearanceOver } from './waterlevels.js';

export const BRIDGE_TIMING = { WARN_S: 4, BOOMS_S: 4, CLEAR_HINT_S: 6, CLEAR_ABORT_S: 40, RETRY_S: 25, MOVE_S: 9, HOLD_S: 14 };
// how far in front of the bridge a skipper's horn counts, and a boat that
// asked keeps it open
const HORN_REACH = 60;
const WAIT_REACH = 35;
// barriers stand this far beyond the span's ends
const BOOM_OUT = 3;

// Automatic opening (#154): a boat too tall for the closed bridge makes it open
// by itself, timed so the leaf is up when the boat arrives. The trigger is the
// boat's time to the deck against the time the bridge needs to open.
export const AUTO = {
  MARGIN_S: 5,        // extra seconds of lead on top of the opening time (a boat still speeds up; a big ship's bow is ahead of its middle)
  REACH: 260,         // a boat further than this (m) from the deck is not looked at (across the water; headingReach for a bend or a skew span)
  HEADING_REACH: 380, // a boat that heads for the span (its course crosses the deck) is looked at from this far (m)
  HEADING_MIN_COS: 0.05, // a course this close to parallel with the span never crosses it
  LATERAL_PAD: 6,     // the boat is in the channel when within the span plus this
  MIN_SPEED: 0.6,     // below this (m/s) a boat counts as lying still
  STILL_REACH: 45,    // a boat lying still this close asks for it (like a horn)
  PASS_PAD: 8,        // the boat has passed when this far beyond the deck's edge
  MIN_OPEN_S: 5,      // an automatic opening stays open at least this long (a horn: HOLD_S)
  MAX_OPEN_S: 60,     // however many boats ask: after this long open (s) the bridge lets them all go and closes (they ask again if they still need it)
  MIN_CLOSED_S: 60,   // after an opening the road has the bridge at least this long (s) before a boat opens it by itself again
  HORN_CLOSED_S: 25,  // ...and at least this long before a horn does (the horn is remembered)
  PASSED_FREE_M: 30,  // a boat that has passed counts as a new boat again once it is this much further than STILL_REACH away (m)
  IGNORE_FREE_M: 15,  // a boat let go (moored, or through and lying still beyond) is looked at again once it has sailed this far (m)
  STILL_PATIENCE_S: 20, // a boat that lies still this long (s) with the span open is let go: it is moored, not waiting
  HULL_GRACE_S: 45,   // the span stays open this long (s) past MAX_OPEN_S while a hull still lies under it: a leaf never comes down on a ship
};
// the clearance under a closed city bridge, as waterlevels.bridgeClearance gives it
const STREET_CLEAR = 0 - BRIDGE_DECK_T - BOEZEM_Y;
// b (optional): the bridge it is about; its measured clearance (b.clear, from the water and the deck under it: a low deck over a
// high canal level, a lift bridge that stands high) counts instead of the street-level assumption.
export function boatNeedsOpening(v, b = null) {
  return !passesUnder(airDraftOf(v), b && Number.isFinite(b.clear) ? b.clear : STREET_CLEAR);
}
// The closed deck's free height over the water at the span's middle (waterlevels.clearanceOver), measured once per bridge while it
// is closed; undefined where there is no water under it (the street-level clearance then holds).
export function measureClearance(b, map) {
  if (!map || !map.roadsNear || b.r._open) return undefined;
  let best = Infinity;
  for (const off of [-b.len / 4, 0, b.len / 4]) {
    const x = b.x + b.ux * off, y = b.y + b.uy * off;
    const w = waterAt(map, x, y);
    if (!w) continue;
    best = Math.min(best, clearanceOver(map, x, y, w.level));
  }
  return Number.isFinite(best) ? best : undefined;
}
// Where the boat's course crosses the span's centre line: { d: metres along the course to the line, s: where on the span (0 = middle),
// dEdge: metres to the deck's near edge, sp: its speed }, or null (lying still, parallel, or the span lies behind it).
export function courseAtSpan(b, v) {
  const sp = Math.abs(v.speed || 0);
  if (sp < AUTO.MIN_SPEED || v.angle === undefined) return null;
  const dir = (v.speed || 0) < 0 ? -1 : 1, hx = Math.cos(v.angle) * dir, hy = Math.sin(v.angle) * dir;
  const nx = -b.uy, ny = b.ux;
  const dn = hx * nx + hy * ny;
  if (Math.abs(dn) < AUTO.HEADING_MIN_COS) return null;
  const d = -((v.x - b.x) * nx + (v.y - b.y) * ny) / dn;
  if (d < -Math.max(2, b.half) / Math.abs(dn)) return null;
  const s = (v.x + hx * d - b.x) * b.ux + (v.y + hy * d - b.y) * b.uy;
  return { d, s, dEdge: d - Math.max(2, b.half) / Math.abs(dn), sp };
}
const bowOf = (v) => Math.min(60, ((v.model && v.model.len) || 0) / 2);
// Seconds a bridge needs from the request until the leaf is up
export function openingLead() {
  const T = BRIDGE_TIMING;
  return T.WARN_S + T.BOOMS_S + T.MOVE_S;
}
// Where a boat is to bridge b: w along the water (across the span; + one side,
// - the other, measured from the deck's edge so 0 is at the edge), s along the
// span from its middle. vw: speed along the water towards the deck (> 0 =
// approaching, < 0 = leaving).
export function boatFrame(b, v) {
  const dx = v.x - b.x, dy = v.y - b.y;
  const nx = -b.uy, ny = b.ux;
  const w = dx * nx + dy * ny, s = dx * b.ux + dy * b.uy;
  const sp = v.speed || 0;
  const vx = Math.cos(v.angle) * sp, vy = Math.sin(v.angle) * sp;
  const vAlong = vx * nx + vy * ny;
  const edge = Math.max(2, b.half);
  return { w: Math.abs(w) - edge, side: Math.sign(w) || 1, s, vw: -Math.sign(w || 1) * vAlong };
}
// Is the boat done with the bridge: sailed through (beyond the deck on the far
// side), or turned back (beyond the pad, heading away)? `from`: the side it came from.
export function boatPassed(b, v, from) {
  const f = boatFrame(b, v);
  return f.w > AUTO.PASS_PAD && (f.side !== from || (f.vw < 0 && Math.abs(v.speed || 0) >= AUTO.MIN_SPEED)); // (drift at a standstill is not turning back)
}
// Should boat v make bridge b open now? Pure: the boat's time to the deck is
// no more than the opening lead plus a margin, it is heading for the deck in
// the channel, or it lies still close by.
export function boatTriggers(b, v) {
  const f = boatFrame(b, v);
  // a boat that heads for the span from the side, round a bend or over a skew crossing is not "in the channel" yet across
  // the water: its course crosses the deck, and the time to the deck (bow first) is what counts
  const c = courseAtSpan(b, v);
  if (c && Math.abs(c.s) <= b.len / 2 + AUTO.LATERAL_PAD && c.dEdge <= AUTO.HEADING_REACH && (c.dEdge - bowOf(v)) / c.sp <= openingLead() + AUTO.MARGIN_S) return true;
  if (Math.abs(f.s) > b.len / 2 + AUTO.LATERAL_PAD) return false;
  if (f.w > AUTO.REACH) return false;
  if (f.w <= 0) return true; // on the span's line already
  if (Math.abs(v.speed || 0) < AUTO.MIN_SPEED) return f.w < AUTO.STILL_REACH;
  if (f.vw <= 0) return false; // sailing away
  return (f.w - bowOf(v)) / f.vw <= openingLead() + AUTO.MARGIN_S;
}

let bridges = [];
let ready = false;
// bridges closed to traffic by a ship's blow (bridgehitworld.js): they get
// the same barriers and the same stop for the traffic AI, nothing else
let extra = [];
export function setDamagedBridgeBarriers(list) { extra = list; }

export function getMovableBridges() { return bridges; }

// A footway or cycle path that runs beside a movable road over the same water is part of the same leaf in the real
// world, but OSM tags only the carriageway: left alone it stays a closed deck beside the open one. Such a way
// (parallel, at most 12 m beside the span) takes over the kind of the carriageway.
const SIDE_CATS = new Set(['foot', 'cycle']);
export function adoptSideSpans(roads) {
  const spans = [];
  for (const r of roads) {
    if (!r.movable || !r.bridge || r.pts.length < 2) continue;
    const a = r.pts[0], b = r.pts[r.pts.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len >= 3) spans.push({ r, a, len, ux: (b[0] - a[0]) / len, uy: (b[1] - a[1]) / len });
  }
  if (!spans.length) return;
  for (const r of roads) {
    if (r.movable || !r.bridge || !SIDE_CATS.has(r.cat) || r.pts.length < 2) continue;
    const a = r.pts[0], b = r.pts[r.pts.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 3) continue;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    for (const q of spans) {
      if (Math.abs(ux * q.uy - uy * q.ux) > 0.26) continue; // not parallel
      const s = (mx - q.a[0]) * q.ux + (my - q.a[1]) * q.uy, o = -(mx - q.a[0]) * q.uy + (my - q.a[1]) * q.ux;
      if (s < 0 || s > q.len || Math.abs(o) > 12) continue;
      r.movable = q.r.movable;
      break;
    }
  }
}

// The bridges of a map: one per movable road. Span along the road from its
// first to its last vertex; `half` the deck's half width.
function makeBridge(r, pinned) {
  if (!r.movable || !r.bridge || r.pts.length < 2) return null;
  const a = r.pts[0], b = r.pts[r.pts.length - 1];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 3) return null;
  const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
  const wide = r.cat === 'major' || r.cat === 'normal' || r.cat === 'minor';
  return {
    r, kind: r.movable, ax: a[0], ay: a[1], bx: b[0], by: b[1], len, ux, uy,
    x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2,
    half: (r.width || 4) / 2 + (wide ? 1.8 : 0.15),
    name: r.name || '', pinned, riders: null,
    state: 'closed', t: 0, open: 0, boom: 0, flash: 0, warn: false, requests: 0, waitFor: null, cool: 0, aborted: 0,
    snapped: null, _booms: null, boats: new Map(), manual: false, still: new Map(), ignored: new Map(), passed: new Set(),
    since: Infinity, cycled: false, pending: null,
  };
}

// A second way that lies on the span itself: OSM tags only the movable way, so
// a separate carriageway or cycleway over the same deck (the Europaweg, the
// lift at the Van Ketwich Verschuurlaan) is not movable and would keep its
// asphalt and its paint in the air while the leaf rises (#967). Such a way
// rides on the same leaf (movablebridges3d.js) and is hidden with it
// (openBridgeRoads). Only a way that is entirely on the span and runs along it
// counts: a road under the bridge, a canal-side road along the water, or a way
// that continues past the bridge does not.
export function ridesOnSpan(b, r) {
  if (!b || !r || r === b.r || !r.pts || r.pts.length < 2) return false;
  if (r.z || r.tunnel) return false;
  const a = r.pts[0], z = r.pts[r.pts.length - 1];
  const len = Math.hypot(z[0] - a[0], z[1] - a[1]);
  if (len < 3 || len > b.len + 3) return false;
  if (Math.abs(((z[0] - a[0]) * b.ux + (z[1] - a[1]) * b.uy) / len) < 0.85) return false; // not along the span
  for (const p of r.pts) {
    const s = (p[0] - b.ax) * b.ux + (p[1] - b.ay) * b.uy;
    const o = -(p[0] - b.ax) * b.uy + (p[1] - b.ay) * b.ux;
    if (s < -2 || s > b.len + 2 || Math.abs(o) > b.half + 2) return false;
  }
  return true;
}

// The ways that ride on this bridge's span, from the roads round it. Cached on
// the bridge: asked again when an opening starts (a tile may bring the second
// way later) and once where a bridge stands without a map.
export function findRiders(b, map = null) {
  const m = map || bridgeMap;
  if (!b || !m || !m.roadsNear) return [];
  return m.roadsNear(b.x, b.y, b.len / 2 + 20).filter((r) => ridesOnSpan(b, r));
}

// The bridges of a map: one per movable road. Span along the road from its
// first to its last vertex; `half` the deck's half width.
let bridgeMap = null; // the map the bridges stand on: where a barrier post may stand (not on another carriageway)
export function buildMovableBridges(map, roads = null) {
  bridgeMap = map;
  bridges = [];
  // #314 C2: de lijst van de aanroeper (tests/bouwer) of de wegen uit het raster.
  const list = roads || (map.roadGrid ? gridItems(map.roadGrid) : []);
  adoptSideSpans(list);
  for (const r of list) { const b = makeBridge(r, true); if (b) bridges.push(b); }
  ready = true;
  version++;
  return bridges;
}

// The movable bridges of the province come with the tiles that stream in, not with map.roads (#235: they never opened,
// had no barriers, signals or boat passage): the tile world hands the roads near a new tile to addMovableRoads, and
// pruneMovableBridges drops the ones whose road has left the grids. The array stays the same one (other modules hold it).
let version = 0, pruneClock = 0;
export const movableBridgesVersion = () => version;
export function addMovableRoads(roads) {
  adoptSideSpans(roads);
  let n = 0;
  for (const r of roads) {
    if (!r.movable || !r.bridge || bridges.some((q) => q.r === r)) continue;
    const b = makeBridge(r, false);
    if (b) { bridges.push(b); n++; }
  }
  if (n) { ready = true; version++; }
  return n;
}
// map: anything with roadsNear(x, y, r). A bridge of a city road (pinned) stays.
export function pruneMovableBridges(map) {
  let n = 0;
  for (let i = bridges.length - 1; i >= 0; i--) {
    const b = bridges[i];
    if (b.pinned || map.roadsNear(b.x, b.y, 3).includes(b.r)) continue;
    b.r._open = false;
    for (const q of b.riders || []) if (!q.movable) q._open = false;
    bridges.splice(i, 1);
    n++;
  }
  if (n) version++;
  return n;
}

export function resetMovableBridges() {
  for (const b of bridges) { b.state = 'closed'; b.t = 0; b.open = 0; b.boom = 0; b.warn = false; b.waitFor = null; b.boats.clear(); b.still.clear(); b.ignored.clear(); b.passed.clear(); b.manual = false; b.snapped = null; b._hinted = null; b.cool = 0; b.aborted = 0; b.since = Infinity; b.cycled = false; b.pending = null; b.r._open = false; }
  syncRiderDecks();
}

// The parts of one bridge over one water (two carriageways, the cycle bridges beside them): every movable way within GROUP_M,
// directly or through another part. They open and close together.
const GROUP_M = 30;
let groupCache = null, groupList = null, groupVersion = -1;
function bridgeGroups() {
  if (groupCache && groupList === bridges && groupVersion === version) return groupCache;
  const groups = [], done = new Set();
  for (const b of bridges) {
    if (done.has(b)) continue;
    const g = [b];
    done.add(b);
    for (let i = 0; i < g.length; i++) for (const o of bridges) if (!done.has(o) && Math.hypot(o.x - g[i].x, o.y - g[i].y) < GROUP_M) { done.add(o); g.push(o); }
    groups.push(g);
  }
  groupList = bridges; groupVersion = version;
  groupCache = groups;
  return groups;
}
function groupOf(b) { return bridgeGroups().find((g) => g.includes(b)) || [b]; }

// Is the road's turn on: closing, or closed too short ago for a boat (auto) or a horn to open it again?
function roadHasIt(b, auto) {
  if (b.state === 'closing' || b.state === 'up') return true;
  return b.state === 'closed' && b.since < (auto ? AUTO.MIN_CLOSED_S : AUTO.HORN_CLOSED_S);
}
// Does the leaf that is still down stand in the way at (x, y) for boat v? A boat that does not fit waits in front of it, as in front of
// a quay (vehicle/boatwater.js): also while the lights and barriers run and the span empties, or it sails into the deck.
export function deckShutFor(v, x, y) {
  for (const b of bridges) {
    if (Math.abs(b.x - x) > b.len || Math.abs(b.y - y) > b.len) continue;
    if (!b.r._open && onSpan(b, x, y, 0.5) && boatNeedsOpening(v, b)) return true;
  }
  return false;
}
// Is (x, y) on a leaf that is down and that boat v does not fit under?
export function shutLeafAt(v, x, y) {
  return bridges.some((b) => !b.r._open && Math.abs(b.x - x) <= b.len && Math.abs(b.y - y) <= b.len && onSpan(b, x, y, 0.5) && boatNeedsOpening(v, b));
}
export function waitsForRoad(b) { return roadHasIt(b, true) || b.cool > 0; }

// Ask bridge `b` (with its other parts) to open (a boat in front of it). `who`: the boat, kept as
// the reason to hold it open while it is near.
export function requestOpening(b, who = null, twins = true, auto = false) {
  for (const q of twins ? groupOf(b) : [b]) requestPart(q, who, auto);
}
function requestPart(b, who, auto) {
  // an opening that was called off because the span stayed busy: a boat's automatic request waits a while
  if (auto && b.cool > 0) return;
  // the road has its turn: a horn is remembered, a boat by itself asks again every frame anyway
  if (roadHasIt(b, auto)) { if (!auto) b.pending = { who }; return; }
  b.pending = null;
  b.requests++;
  if (!auto) b.manual = true;
  if (who) {
    b.waitFor = who;
    // the side the boat came from: it has passed when it is on the other one
    if (!b.boats.has(who)) b.boats.set(who, who.x !== undefined ? boatFrame(b, who).side : 1);
  }
  if (b.state === 'closed') {
    b.state = 'warn'; b.t = 0;
    // het dek gaat omhoog: welke wegen er nog meer op liggen, is nu pas zeker
    b.riders = findRiders(b);
  }
}

// The nearest movable bridge whose span a boat at (x, y) is in front of
// (within reach, beside the span's line), or null.
export function bridgeAhead(x, y, reach = HORN_REACH) {
  let best = null, bd = reach;
  for (const b of bridges) {
    const dx = x - b.x, dy = y - b.y;
    const along = Math.abs(dx * b.ux + dy * b.uy);
    if (along > b.len / 2 + 2) continue;
    const across = Math.abs(-dx * b.uy + dy * b.ux);
    if (across < bd) { bd = across; best = b; }
  }
  return best;
}

// The player's horn in a boat: the bridge ahead opens.
// A skipper who sails at the span from the side (a bend, a skew crossing) is in front of it too: the span his course crosses
// within HORN_COURSE_REACH counts as ahead.
const HORN_COURSE_REACH = 160;
export function hornAt(x, y, boat = null) {
  let b = bridgeAhead(x, y);
  if (!b && boat && boat.angle !== undefined) {
    let bd = HORN_COURSE_REACH;
    // the horn is sounded under way or lying still: a boat that lies still looks along its bow
    const v = { x, y, angle: boat.angle, speed: Math.max(AUTO.MIN_SPEED + 0.01, Math.abs(boat.speed || 0)) };
    for (const q of bridges) {
      const c = courseAtSpan(q, v);
      if (c && Math.abs(c.s) <= q.len / 2 + AUTO.LATERAL_PAD + 2 && c.dEdge < bd) { bd = Math.max(0, c.dEdge); b = q; }
    }
  }
  if (b) requestOpening(b, boat);
  return b;
}

// Is anything on the span? (x, y) within the deck plus a metre
export function onSpan(b, x, y, pad = 1) {
  const dx = x - b.ax, dy = y - b.ay;
  const s = dx * b.ux + dy * b.uy, o = -dx * b.uy + dy * b.ux;
  return s > -pad && s < b.len + pad && Math.abs(o) < b.half + pad;
}

// Does a boat's hull lie under the span (any part of it, sampled along its length)? The deck must not come down on it.
export function boatHullOnSpan(b, v) {
  const hl = v.halfLen || 2, c = Math.cos(v.angle || 0), s = Math.sin(v.angle || 0);
  const n = Math.max(2, Math.ceil(hl / 3)); // every 3 m: a barge of 60 m straddles a span between coarser points
  for (let k = -n; k <= n; k++) if (onSpan(b, v.x + c * hl * k / n, v.y + s * hl * k / n, 0.5)) return true;
  return false;
}
function hullUnderSpan(b, world) {
  if (!world) return false;
  for (const v of world.vehicles || []) {
    if (!v.isBoat || v.sinking) continue;
    if (boatHullOnSpan(b, v)) return true;
    // one that is all but under it and cannot stop any more
    const c = boatNeedsOpening(v, b) && courseAtSpan(b, v);
    if (c && Math.abs(c.s) <= b.len / 2 && c.dEdge - bowOf(v) > 0 && c.dEdge - bowOf(v) < c.sp * c.sp / (2 * (v.model.brake || 0.5)) + 2) return true;
  }
  return false;
}

function spanBusy(b, world) {
  if (!world) return false;
  for (const v of world.vehicles || []) if (!v.isBoat && !v.sinking && onSpan(b, v.x, v.y, v.halfLen || 2)) return true;
  const p = hoofdspeler(world);
  if (p && !p.inVehicle && !p.water && onSpan(b, p.x, p.y)) return true;
  for (const ped of world.pedestrians || []) if (onSpan(b, ped.x, ped.y, 0.5) && ped.state !== 'dead') return true;
  return false;
}

// The boats at an open bridge: who has sailed through, who only lies there, and the cap on the opening.
function tendOpen(b, dt, world) {
  // boats that asked and have not yet sailed through hold it open (several in a row)
  for (const [boat, from] of b.boats) {
    const gone = !boat || boat.wrecked || boat.sinking || (world && world.vehicles && !world.vehicles.includes(boat));
    if (!gone && !boatPassed(b, boat, from)) continue;
    b.boats.delete(boat); b.still.delete(boat);
    // a boat that has sailed through and then lies still beyond the bridge does not ask for it again (a boat
    // that comes back under way still does: the moving rule of boatTriggers)
    if (!gone && boat.x !== undefined) b.passed.add(boat);
  }
  // a boat that lies still with the span open is moored, not waiting: after the patience it no longer holds the bridge
  // open (nor makes it open again) until it sails off
  for (const boat of [...b.boats.keys()]) {
    if (Math.abs(boat.speed || 0) >= AUTO.MIN_SPEED) { b.still.delete(boat); continue; }
    const idle = (b.still.get(boat) || 0) + dt;
    if (idle >= AUTO.STILL_PATIENCE_S) { b.boats.delete(boat); b.still.delete(boat); b.ignored.set(boat, [boat.x, boat.y]); if (b.waitFor === boat) b.waitFor = null; } else b.still.set(boat, idle);
  }
  // the cap: who lies still then is not waiting for it; who still sails asks again after the road's turn
  if (b.t >= AUTO.MAX_OPEN_S) { for (const boat of b.boats.keys()) if (boat.x !== undefined && Math.abs(boat.speed || 0) < AUTO.MIN_SPEED) b.ignored.set(boat, [boat.x, boat.y]); b.boats.clear(); b.still.clear(); b.waitFor = null; b.manual = false; }
}
// Does this part still keep the leaves up?
// (ahead: the time this step still adds, so every part is judged at the same moment)
function wantsOpen(b, world, ahead) {
  const t = b.t + ahead;
  if (b.state !== 'open') return b.state === 'warn' || b.state === 'booms' || b.state === 'clear' || b.state === 'opening';
  if (t < (b.manual ? BRIDGE_TIMING.HOLD_S : AUTO.MIN_OPEN_S)) return true;
  const w = b.waitFor;
  const near = w && !w.wrecked && !w.sinking && Math.hypot(w.x - b.x, w.y - b.y) < WAIT_REACH;
  if (b.boats.size > 0 || (b.manual && near)) return true;
  // a hull still under the open span holds the leaf up (a ship that lies still there, or a slow one), for a while at most
  return t < AUTO.MAX_OPEN_S + AUTO.HULL_GRACE_S && hullUnderSpan(b, world);
}

// One step of a bridge's cycle (pure apart from `world`, which only tells
// whether the span is busy and whether the waiting boat is still near). `group`: the parts of the same bridge, which move together
// (updateMovableBridges has then done tendOpen for all of them).
export function stepBridge(b, dt, world = null, group = null, keep = null) {
  const T = BRIDGE_TIMING;
  b.t += dt;
  b.flash += dt;
  if (b.cool > 0) b.cool = Math.max(0, b.cool - dt);
  switch (b.state) {
    case 'closed':
      b.boom = 0; b.open = 0; b.since += dt;
      if (b.pending && b.since >= AUTO.HORN_CLOSED_S) requestPart(b, b.pending.who, false);
      break;
    case 'warn':
      if (b.t >= T.WARN_S) { b.state = 'booms'; b.t = 0; }
      break;
    case 'booms':
      b.boom = Math.min(1, b.t / T.BOOMS_S);
      if (b.t >= T.BOOMS_S) { b.state = 'clear'; b.t = 0; }
      break;
    case 'clear':
      b.boom = 1;
      if (!(group || [b]).some((q) => spanBusy(q, world))) { b.state = 'opening'; b.t = 0; }
      else if (b.t >= T.CLEAR_ABORT_S) {
        // somebody stays on the span (a parked car, a wreck, the player): the leaf does not rise over them. The
        // barriers go up again and the boat that asked is not answered for a while
        b.state = 'up'; b.t = 0; b.cool = T.RETRY_S; b.aborted++;
        b.boats.clear(); b.still.clear(); b.waitFor = null; b.manual = false;
      }
      break;
    case 'opening':
      b.open = Math.min(1, b.t / T.MOVE_S);
      if (b.t >= T.MOVE_S) { b.state = 'open'; b.t = 0; }
      break;
    case 'open': {
      b.open = 1;
      if (!group) tendOpen(b, dt, world);
      if (!(keep ?? wantsOpen(b, world, 0))) { b.state = 'closing'; b.t = 0; b.waitFor = null; b.manual = false; b.cycled = true; }
      break;
    }
    case 'closing':
      b.open = Math.max(0, 1 - b.t / T.MOVE_S);
      if (b.t >= T.MOVE_S) { b.state = 'up'; b.t = 0; b.open = 0; }
      break;
    case 'up':
      b.boom = Math.max(0, 1 - b.t / T.BOOMS_S);
      if (b.t >= T.BOOMS_S) { b.state = 'closed'; b.t = 0; b.boom = 0; b.snapped = null; if (b.cycled) { b.since = 0; b.cycled = false; } }
      break;
  }
  b.warn = b.state !== 'closed';
  // the deck is not there from the moment it starts to rise until it is down
  b.r._open = b.state === 'opening' || b.state === 'open' || b.state === 'closing';
}

// Seconds from a request until the span is no longer drivable (the race
// window: cross before the barriers are down) and until it is drivable again.
export function raceWindow() {
  const T = BRIDGE_TIMING;
  return { boomsDown: T.WARN_S + T.BOOMS_S, deckGone: T.WARN_S + T.BOOMS_S, cycle: T.WARN_S + 2 * T.BOOMS_S + 2 * T.MOVE_S + T.HOLD_S };
}

// The light for boats at a bridge: green only while the span lies open, red
// while it is closed or busy (warning, barriers, moving).
export function boatSignal(b) { return b.state === 'open' ? 'green' : 'red'; }

// The hint (#154) for someone near the bridge, at the moment its state turns to
// `warn` (it is going to open) or `open` (it lies open). `onWater`: a boat or
// swimmer, else road traffic. null for any other change.
const HINT_REACH = 70;
export function bridgeHint(state, onWater) {
  if (state === 'warn') return 'Brug gaat open';
  if (state === 'open') return 'Brug open';
  return null;
}

// The player is on the span while the barriers are down and the leaf waits for the span to empty (#302)
function clearHint(b, world) {
  const p = world && hoofdspeler(world);
  if (!p || !world.addMessage || b.t < BRIDGE_TIMING.CLEAR_HINT_S) return;
  const v = p.inVehicle;
  if (v ? v.isBoat || !onSpan(b, v.x, v.y, v.halfLen || 2) : (p.water || !onSpan(b, p.x, p.y))) return;
  // once every 6 s of waiting
  const n = Math.floor((b.t - BRIDGE_TIMING.CLEAR_HINT_S) / 6);
  if (b._clearHint === n) return;
  b._clearHint = n;
  world.addMessage('Van de brug af: hij moet open', 3, { kind: 'tip' });
}

// Seconds from now until the leaf is up (0 when it is), by the state; null for a bridge that is not opening
export function secondsToOpen(b) {
  const T = BRIDGE_TIMING;
  switch (b.state) {
    case 'warn': return Math.max(0, T.WARN_S - b.t) + T.BOOMS_S + T.MOVE_S;
    case 'booms': return Math.max(0, T.BOOMS_S - b.t) + T.MOVE_S;
    case 'clear': return T.MOVE_S;
    case 'opening': return Math.max(0, T.MOVE_S - b.t);
    case 'open': return 0;
    default: return null;
  }
}
// What the skipper of the player's boat is told while a bridge is on his course (a soft hint, no sound of its own):
//   - a bridge that is opening for him: "Brug opent over 8 s" (counted down every 4 s), then "Brug open" (hintNear);
//   - a bridge he fits under: "Hoog genoeg: je kunt eronderdoor", once per approach.
// null when there is nothing to say. Pure: the caller passes the boat and the seconds the bridge itself keeps.
export const HINT_COURSE_REACH = 150;
export function boatBridgeHint(b, boat) {
  if (!boat || !b || !boat.isBoat) return null;
  const c = courseAtSpan(b, boat);
  if (!c || Math.abs(c.s) > b.len / 2 + AUTO.LATERAL_PAD || c.dEdge > HINT_COURSE_REACH) return null;
  if (b.state === 'closed' && !boatNeedsOpening(boat, b)) return { key: 'high', text: 'Hoog genoeg: je kunt eronderdoor' };
  if (boatNeedsOpening(boat, b) && roadHasIt(b, true)) return { key: 'road', text: 'Brug blijft even dicht voor het verkeer: wacht even of toeter' };
  const t = secondsToOpen(b);
  if (t === null || t <= 0 || !(b.boats.has(boat) || b.waitFor === boat)) return null;
  return { key: 'wait' + Math.floor(t / 4), text: `Brug opent over ${Math.max(1, Math.round(t))} s` };
}
function boatHintNear(b, world) {
  const p = world && hoofdspeler(world);
  const boat = p && p.inVehicle && p.inVehicle.isBoat ? p.inVehicle : null;
  if (!boat || !world.addMessage) return;
  const h = boatBridgeHint(b, boat);
  if (!h) { if (b._boatHint && !courseAtSpan(b, boat)) b._boatHint = null; return; }
  if (b._boatHint === h.key) return;
  b._boatHint = h.key;
  world.addMessage(h.text, 3, { kind: 'tip' });
}

function hintNear(b, world) {
  const p = world && hoofdspeler(world);
  if (!p || !world.addMessage) return;
  const v = p.inVehicle;
  const x = v ? v.x : p.x, y = v ? v.y : p.y;
  if (Math.abs(x - b.x) > HINT_REACH + b.len / 2 || Math.abs(y - b.y) > HINT_REACH + b.len / 2) return;
  const text = bridgeHint(b.state, !!(v && v.isBoat));
  if (text) world.addMessage(text, 3, { kind: 'tip' });
}

// The ways that ride on a span but are not movable themselves (a fixed carriageway over the same deck, #967) are no deck either
// while the leaf is up: otherwise a ship sailing through the open bridge stopped under them or rammed them, and the invisible
// barriers of a damaged deck then shut the road for minutes.
export function syncRiderDecks(list = bridges) {
  for (const b of list) {
    if (b.r._open && !b.riders) b.riders = findRiders(b);
    for (const q of b.riders || []) if (!q.movable) q._open = false;
  }
  for (const b of list) if (b.r._open) for (const q of b.riders || []) if (!q.movable) q._open = true;
}

export function updateMovableBridges(dt, world) {
  if (!ready || dt <= 0) return;
  pruneClock += dt;
  if (pruneClock > 2 && world && world.map && world.map.roadsNear) { pruneClock = 0; pruneMovableBridges(world.map); }
  const groups = bridgeGroups();
  for (const g of groups) for (const b of g) {
    // what the closed deck really clears here (once, while it is shut): the opening rule and the hints use it
    if (b.clear === undefined && world && world.map && b.state === 'closed') b.clear = measureClearance(b, world.map) ?? null;
    // a boat that does not fit under the closed bridge makes it open, timed to
    // arrive as the leaf is up (a horn, hornAt, still works by hand)
    if (world) {
      for (const v of world.vehicles || []) {
        if (!v.isBoat || v.wrecked || v.sinking || (v.needsOpening ? !v.needsOpening(b) : !boatNeedsOpening(v, b))) continue;
        if (b.passed.size && b.passed.has(v)) {
          if (Math.hypot(v.x - b.x, v.y - b.y) > AUTO.STILL_REACH + AUTO.PASSED_FREE_M) b.passed.delete(v);
          else if (Math.abs(v.speed || 0) < AUTO.MIN_SPEED) continue;
        }
        if (b.ignored.size && b.ignored.has(v)) { const q = b.ignored.get(v); if (Math.hypot(v.x - q[0], v.y - q[1]) > AUTO.IGNORE_FREE_M) b.ignored.delete(v); else continue; }
        if (!boatTriggers(b, v)) continue;
        if (b.state === 'open' || b.state === 'opening' || b.state === 'warn' || b.state === 'booms' || b.state === 'clear') {
          if (!b.boats.has(v)) b.boats.set(v, boatFrame(b, v).side);
        } else requestOpening(b, v, true, true);
      }
    }
  }
  for (const g of groups) for (const b of g) if (b.state === 'open') tendOpen(b, dt, world);
  for (const g of groups) {
    const keep = g.some((q) => wantsOpen(q, world, dt));
    for (const b of g) {
      stepBridge(b, dt, world, g, keep);
      boatHintNear(b, world);
      if (b.state === 'clear') clearHint(b, world);
      else b._clearHint = -1;
      // one hint per bridge per change (a request may have set `warn` before this step)
      if (b._hinted !== b.state) {
        b._hinted = b.state;
        if (b.state === 'warn' || b.state === 'open') hintNear(b, world);
      }
    }
  }
  syncRiderDecks();
}

// --- barriers (like railway.js level crossing booms) ----------------------

// The barrier arms as game-plane segments: one per end on the right-hand
// side of the way in (both ends; the whole width on a one-way or narrow way).
// Is (x, y) on a car road other than `own` (a neighbouring carriageway of a dual bridge, a side road at the foot of the ramp)?
// A barrier post or a signal post stands at the edge, never in the traffic of another lane (#325).
export function onOtherCarRoad(map, x, y, own, margin = 0.3) {
  if (!map || !map.roadsNear) return false;
  for (const r of map.roadsNear(x, y, 6)) {
    if (r === own || r.cat === 'foot' || r.cat === 'cycle') continue;
    const hw = (r.width || 4) / 2 + margin;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const ax = r.pts[i][0], ay = r.pts[i][1], bx = r.pts[i + 1][0] - ax, by = r.pts[i + 1][1] - ay, l2 = bx * bx + by * by || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / l2));
      if (Math.hypot(ax + bx * t - x, ay + by * t - y) < hw) return true;
    }
  }
  return false;
}

export function boomsOf(b) {
  if (b._booms) return b._booms;
  b._booms = [];
  const r = b.r, small = r.cat === 'cycle' || r.cat === 'foot';
  for (const end of [0, 1]) {
    // travelling onto the bridge from this end: direction in
    const ux = end ? -b.ux : b.ux, uy = end ? -b.uy : b.uy;
    const rx = -uy, ry = ux; // to the right of the way in (y south: right-hand)
    const ex = end ? b.bx : b.ax, ey = end ? b.by : b.ay;
    // the post stands right of the way in; where that is another carriageway or a side road it moves on: outward, along the
    // approach, and if the whole right edge is taken to the left edge (the arm then closes from that side), to the nearest free spot
    let sd = 1, px = ex - ux * BOOM_OUT + rx * (b.half + 0.3), py = ey - uy * BOOM_OUT + ry * (b.half + 0.3), out = 0;
    search: for (const side of [1, -1]) {
      for (const e of [0, 1, 2, 3, 4.5, 6]) {
        for (const along of [BOOM_OUT, BOOM_OUT + 1.5, BOOM_OUT - 1.5, BOOM_OUT + 3, BOOM_OUT + 5, BOOM_OUT + 8, BOOM_OUT + 11]) {
          const qx = ex - ux * along + side * rx * (b.half + 0.3 + e), qy = ey - uy * along + side * ry * (b.half + 0.3 + e);
          if (!onOtherCarRoad(bridgeMap, qx, qy, r)) { sd = side; px = qx; py = qy; out = e; break search; }
        }
      }
    } // (no free spot: the post stays where it was)
    const len = (r.oneway || small ? b.half * 2 : b.half) + 0.3 + out;
    const qx = sd * rx, qy = sd * ry; // from the arm to its post
    b._booms.push({ c: b, i: b._booms.length, ax: px - qx * 0.1, ay: py - qy * 0.1, bx: px - qx * (len + 0.1), by: py - qy * (len + 0.1), px, py, ux, uy, rx: qx, ry: qy, len });
  }
  return b._booms;
}

export function loweredBridgeBoomsNear(x, y, r = 30) {
  const out = [];
  for (const b of bridges.concat(extra)) {
    if (b.boom < 0.6 || Math.abs(b.x - x) > r + b.len / 2 + 10 || Math.abs(b.y - y) > r + b.len / 2 + 10) continue;
    for (const bm of boomsOf(b)) if (!(b.snapped && b.snapped[bm.i])) out.push(bm);
  }
  return out;
}

// Traffic AI hook (vehicle.js, beside railway.js crossingSpeedLimit): the
// speed that halts a vehicle before the barrier of a bridge that is not
// closed. `project` is vehicle.js projectOnPath.
export function bridgeSpeedLimit(v, path, project) {
  let vmax = Infinity;
  for (const b of extra.length ? bridges.concat(extra) : bridges) {
    if (!b.warn) continue;
    const dx = b.x - v.x, dy = b.y - v.y;
    if (dx * dx + dy * dy > (70 + b.len) ** 2) continue;
    // already on the span: drive off. Stopping before the far barrier left it standing on the leaf, which then never rose
    if (onSpan(b, v.x, v.y, v.halfLen || 2)) continue;
    const decel = v.model.brake * 0.45;
    for (const end of [0, 1]) {
      const ex = end ? b.bx + b.ux * BOOM_OUT : b.ax - b.ux * BOOM_OUT, ey = end ? b.by + b.uy * BOOM_OUT : b.ay - b.uy * BOOM_OUT;
      const pr = project(path, ex, ey);
      if (!pr || pr.lat > b.half + 1) continue;
      // already past this end's barrier (on the span or beyond): drive on
      const stopS = pr.s - 1.5 - v.halfLen;
      if (stopS < -0.5) continue;
      // in the warn phase whoever cannot stop in time goes on
      if (b.state === 'warn' && Math.sqrt(2 * decel * Math.max(0, stopS)) < Math.abs(v.speed || 0) * 0.8) continue;
      vmax = Math.min(vmax, Math.sqrt(2 * decel * Math.max(0, stopS)));
    }
  }
  return vmax;
}

// for tests and the story test
export function _setBridgesForTest(list) { bridges = list; ready = true; version++; }

