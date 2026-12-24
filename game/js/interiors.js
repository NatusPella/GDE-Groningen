// Enterable interiors in the world itself (epic Interieurs, #1150, docs/INTERIEURS-21-11.md, ADR 0044). A building that has a front
// door (b.entrance, set when its facade is drawn) gets, while the player is near, a real inside: the hall behind that door, built
// lazily from the plan of interiorrules.js (kind, layout, windows), drawn in the building's own footprint on the real ground. You
// walk through the door on foot: it opens as you come (a hinged leaf), the facade is cut open there (portalcut3d.js), the walker
// collision lets you through (collision.js b.walk) and you stand in the hall, which is closed on all sides, has its own lamps and
// people, and lets the camera follow inside it (addCamTargetSource). No fade, no teleport, no loading: the room is built when you
// come within 20 m and thrown away when you are beyond 32 m (at most two at a time).
//
// Samen spelen: the world (and every building) is the same for everyone and the interior is built locally from the building's
// seed, so a player in the pand sees the same room as anyone else; positions of players already sync, so players in one building
// see each other. People in the interior are local decor, standing in the same places (deterministic), not synced; the counter,
// the purchase and the progress are the local player's own (#429). A guest runs this too: it needs no host.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildingLift } from './terrainlift.js';
import { devWarn } from './devwarn.js';
import { hoofdspeler, medespelers } from './players.js';
import { getScene, addCamTargetSource, disposeObject, queueWarmupObject } from './scene3d.js';
import { buildStructureWarmup } from './roadstructures3d.js';
import { registerPortalBoxes, unregisterPortalBoxes, updatePortals } from './portalcut3d.js';
import { planInterior, planInteriorSteps, doorState, planReady } from './interiorrules.js';
import { chooseLive } from './interiorplanner.js';
import { sightOf, hasSight, wantBuild, mayDrop } from './interiorload.js'; // bouwen met zicht op een raam of deur (#1550)
import { makeSpotIndex, spotFor } from './interiorspots.js';
import { markNotEnterable } from './interiormap.js';
import { passagesOf } from './passages.js';
import { buildInteriorGeometrySteps, buildLeafGeometry, buildInteriorWarmup, solidMaterial, lampMaterial, glassMaterial } from './interiorbuild3d.js';
import { makeWalk } from './interiorwalk.js';
import { makeStage, makeActor, stepActor, STAFF_ROLES } from './interioractivity.js';
import { walkGrid, reachable, rectOf } from './interiorlayout.js';
import { furnitureBoxes, wallBoxes, INTERIOR_ARM } from './interiorcam.js';
import { mulberry32 } from './rng.js';
import { missingCustomers, extraCustomers, combineHooks } from './interiorcustomers.js';
import { toWorld, toLocal, frameOf } from './interiorframe.js';
import { npcLook, yawOfFace } from './interiornpc.js';
import { crowdAt, phaseOf, presentAt } from './interiorcrowd.js';
import { sightSpans, seenThrough } from './interiorsight.js';
import { buildPersonMesh, animatePersonWalk, registerPoseSource, unregisterPoseSource } from './models3d_people.js';
import { modularUpper } from './modularpeople.js';
import { walkingUpper } from './dailyrhythm.js';
import { FAC } from './facilities.js';
import { clerkKnowsLine } from './bekenden.js'; // golf4-g2: een winkelier of baliemedewerker kent je na een paar dagen
import { noteBekend } from './bekendenlive.js';
import { reputationScore } from './reputationlive.js';
import { PROMPT, LOCKED_HOME, clerkLine, HOME_LOOK, homeLine, FITTING, HAIRCUT, CHURCH_CANDLE, TICKET_LINES, LEZEN, BOUGHT, TOO_POOR, NOT_FOR_SALE, FULL } from './interiortexts.js';
import { productFor, buyProduct, DESK_SUBS } from './interiorbuy.js';
import { getShopsForRender, openShopFromInterior, setShopInteriorCheck, setShopEntrySource, openFittingRoom, openClothingCounter, openHairCounter } from './shops.js';
import { setHorecaInteriorCheck } from './horeca.js';
import { distToRing, pointInPolygon, countryShopFits } from './shopbind.js';
import { noteMoney } from './finance.js';
import { sfxEvent } from './sfx/haken.js';
import { playerBusy } from './busy.js';
import { levelAt, floorLabel, levelsOf, shellTriangles, wantsShell, CAM_UP_SHARE } from './interiorfloors.js';
import { isCinematicActive } from './cinematics.js';
import { streamPlanner } from './streamplanner.js';
import { chooseHomePropertySpawn, pandSpawnOk } from './spawnbinnen.js';
import { volumeOfPlan } from './interiorvolume.js';
import { openInteriorVolume, closeInteriorVolume } from './interiorisolation.js';
import { entryOfPlan, setCounterLookup, FIND_RADIUS_M } from './interior_counter_goal.js'; // waypoint naar de deur en binnen naar de balie
import { doorCue, spillAt, CUE_R } from './interior_door_cue.js';
import { buildDoorCue, buildDoorCueWarmup } from './interior_door_cue3d.js';
import { makeDoorState, tickDoor, doorType, doorParams, doorSounds } from './interiordoor.js'; // de deur op scharnieren (#1554)
import { closedLine } from './interioropening.js'; // openingstijden (eigenaar 19-12)
import { roomCode } from './multiplayerroom.js'; // Samen spelen: de verdieping en het appartement van de speler (2 bytes in de snapshot)
import { alwaysOpenReason, markGoalBuilding, setAlwaysOpenSource, setGameShopSource, setAllDoorsSource, homeAlwaysOpenReason } from './interioraccess.js'; // geen missie, bijbaan of winkel van het spel strandt voor een dichte deur
import { getSettings } from './settings.js';
import { liftGebruik, liftTik, sluitLiftPaneel, liftKeuze } from './liftpaneel.js'; // #1556: kiezen welke verdieping
import { flatFloorPlan, stairTarget, stairPrompt, bellLine, apartmentPlan, aptAccess, aptSeed, ACCESS_LINES, hotelAccess, deurTekst } from './interiorflat.js'; // de verdiepingen van een flat (#1556)
import { addDrunk } from './drunk.js'; // #1460: een pilsje in de kroeg
import { hitchlog } from './hitchlog.js';
import { slice } from './workers/mainslices.js'; // INTERIEUR-PERFORMANCE eis 2: plannen en bouwen in plakken van het frame
import { noteInteriorBuild, interiorCensusOf, setInteriorCensusSource } from './interiorcensus.js';
import { inbraakOpen, inbraakBewoond, inbraakPrompt, inbraakTik, inbraakBuitSpots, inbraakBuitNeem, inbraakSpotLeeg, inbraakOpenIn, inbraakGangTik, inbraakAppartement, appartementOpen } from './inbraak.js'; // #1401: inbreken in een woning op slot
import { tasTik } from './inbraaktas.js';
import * as combatApi from './combat.js';

// INTERIEUR-PERFORMANCE eis 5 en 6: hooguit twee interieurs (het huidige en het vorige) en zes mensen per interieur (was acht)
export const BUILD_R = 24, DROP_R = 34, MAX_LIVE = 2, NPC_R = 24, MAX_NPC = 6;
const DOOR_REACH = 3.0;
const BRON = 'interieur';
let volumeSeq = 0;

const S = { world: null, live: new Map(), plans: new WeakMap(), scan: 0, spots: null, spotsN: -1, closedAt: new WeakMap(), inside: null, listeners: [], hooks: { owned: () => false, manage: () => null, homeStyle: () => null, customers: () => 0, epoch: () => 0 }, sets: [], pinned: new Set(), sceneHeld: new Set(), time: 0 };

// homeStyle(b) -> { wall, floor, fabric } | null: the colours of a home the player lives in (Homebase: a variant per living place)
// hooks other systems set: owned(b) -> true for a pand of the player (Bezit, Homebase: the door always opens);
// manage(b, plan) -> { label, sub, run(w) } | null: the management of an owned pand, at its counter (Bezit: turnover, staff, customers)
S.sfx = defaultSfx;
// customers(b) -> number (at most 6): the customers an own business is worth today; the figures are added next to the ones the layout has (interiorcustomers.js)
// Several systems may set hooks (Bezit, Homebase): combineHooks makes one of them, nothing is overwritten.
export function assignInteriorHooks(h) { if (!h) return; S.sets.push(h); S.hooks = combineHooks(S.sets); }
// The sound hook (round 4): sfx(w, key, x, y). By default a key becomes an audio event at the place; the central sound map (sfx/haken.js sfxEvent) takes over
// by assigning it: assignInteriorSfx((w, key, x, y) => sfxEvent(w, key, x, y)). Keys are those of sfx/sfxmap.js (shop_buy_coins, scissors_snip, coffee_brew ...).
export function assignInteriorSfx(fn) { S.sfx = typeof fn === 'function' ? fn : defaultSfx; }
function defaultSfx(w, key, x, y) { if (w && w.audioEvents && w.audioEvents.length < 64) w.audioEvents.push({ kind: 'fx', name: key, x, y }); }
// what is happening: { type: 'enter'|'leave', plan, b } for sound, police, missions
export function onInteriorChange(fn) { if (typeof fn === 'function') S.listeners.push(fn); }
const emit = (e) => { for (const f of S.listeners) { try { f(e); } catch (err) { console.error('interior listener', err); } } };

// A scene (mission, cutscene, story beat) keeps the interior of a building alive while it plays, wherever the player is (a scene in a real building uses realsets.js and holdInterior).
// Returns the plan (or null: the building cannot be entered); the room is built on the next scan. releaseInterior lets it go again.
export function pinInterior(b) { const rec = b && planReady(b) ? planOf(b) : null; if (!rec || !rec.ok) return null; S.pinned.add(b); return rec.plan; }
export function releaseInterior(b) { S.pinned.delete(b); }

// Echte-wereld-sets (realsets.js, docs/CUTSCENE-INTERIEURS-22-11.md): een cutscene of binnenmissie speelt in dit pand. planForScene geeft het
// plan zoals de wereld het ziet ({ ok, plan, why }, null zolang de gevel nog niet getekend is, dus de deur nog niet bekend is).
// holdInterior bouwt de hal NU (waar de speler ook staat), pint hem en houdt de eigen mensen van het pand weg (de scène brengt zijn eigen
// figuren); null als hij niet te bouwen is. releaseSceneInterior laat hem weer los: de gewone afstandsregels nemen het over.
export function planForScene(b) { return b && planReady(b) ? planOf(b) : null; }
export function holdInterior(w, b) {
  const rec = planForScene(b);
  if (!rec || !rec.ok) return null;
  S.pinned.add(b); S.sceneHeld.add(b);
  if (!S.live.has(b)) {
    let ls = null;
    cancelJob(b);
    try { ls = build(w, rec); } catch (e) { console.error('interieur voor de scène', e); }
    if (!ls) { S.pinned.delete(b); S.sceneHeld.delete(b); return null; }
    S.live.set(b, ls);
  }
  return { plan: rec.plan, ground: S.live.get(b).ground };
}
export function releaseSceneInterior(b) { S.pinned.delete(b); S.sceneHeld.delete(b); }
export const livePlanOf = (b) => { const ls = S.live.get(b); return ls ? ls.plan : null; };

export const insideInterior = () => (S.inside ? { b: S.inside.b, plan: S.inside.plan, kind: S.inside.plan.kind, sub: S.inside.plan.sub } : null);
export const liveInteriors = () => S.live.size;
export const liveInteriorList = () => [...S.live.values()]; // de levende interieurs voor de zitplekken (interiorseats.js, #1400)
export const interiorStats = () => ({ live: S.live.size, triangles: [...S.live.values()].reduce((n, l) => n + l.triangles, 0), npcs: [...S.live.values()].reduce((n, l) => n + l.npcs.length, 0), inside: !!S.inside, building: S.job ? 1 : 0, planning: S.planJob ? 1 : 0 });
// INTERIEUR-PERFORMANCE eis 9: de tellers per levend interieur (knopen, meshes, draw calls, programma's, bouwtijd) voor __scene3d.census()
export const interiorCensus = () => [...S.live.values()].map((ls) => ({ kind: ls.plan.kind, sub: ls.plan.sub || null, ...interiorCensusOf(ls.group), buildMs: ls.buildMs || 0, buildFrames: ls.buildFrames || 0, maxUnitMs: ls.maxUnitMs || 0 }));

const hourOf = (w) => ((w.clock % 24) + 24) % 24;
let hourNow = 12; // het uur van de laatste updateInteriors (aptOpenFor leest het zonder w)

function spotIndex() {
  if (!FAC.ready) return null;
  if (!S.spots || S.spotsN !== FAC.all.length) { S.spots = makeSpotIndex(FAC.all); S.spotsN = FAC.all.length; }
  return S.spots;
}

// Which building holds a shop or cafe marker of the game (its marker stands at the door, often on the pavement): the nearest building within
// 9 m of the marker that can be entered. Cached per marker. Used to move the buying from the street to the counter inside.
const markerBuilding = new WeakMap();
function buildingOfMarker(m) {
  if (markerBuilding.has(m)) return markerBuilding.get(m);
  const w = S.world;
  if (!w || !w.map || !w.map.buildingsNear) return null;
  let best = null, bd = 9;
  const near = w.map.buildingsNear(m.x, m.y, 10);
  if (!near.length) return null; // the tile is not in yet: ask again later
  for (const b of near) {
    if (!b.pts || b.dropped || !planReady(b)) continue;
    const d = distToRing(m.x, m.y, b.pts[0][0] === b.pts[b.pts.length - 1][0] && b.pts[0][1] === b.pts[b.pts.length - 1][1] ? b.pts.slice(0, -1) : b.pts);
    if (d < bd) { const rec = planOf(b); if (rec.ok && rec.plan.kind !== 'woning' && (!m.country || countryShopFits(m.type, rec.plan))) { bd = d; best = b; } } // a country door: the nearest building of the right kind
  }
  // only a hit is kept: a building whose facade is not drawn yet is skipped above, and a cached "none" made the counter of such a shop
  // sell the generic product for the rest of the session (29-11: the dealer's workshop sold windscreen fluid)
  if (best) markerBuilding.set(m, best);
  return best;
}
const hasCounter = (plan) => plan.layout.use.some((u) => ['kopen', 'bestellen', 'balie', 'kappen'].includes(u.id));
// The entry of a walk-in shop (shopentry.js): the door in world coordinates, the counter, whether the room lives now (the door can open)
// and whether the player is in it. Only from a plan that is already made (no planning here: shops.js asks this a few times a second).
// null when the shop has no interior with a counter. Spelbot 23-11, M05 Trap & Toeter: the guide pointed at the marker, not at the door.
export function shopEntryAt(m) {
  const b = buildingOfMarker(m);
  const rec = b ? S.plans.get(b) : null;
  if (!rec || !rec.ok || !hasCounter(rec.plan) || !markerFits(m, rec.plan)) return null;
  const fr = rec.plan.frame;
  const s = rec.plan.layout.use.find((u) => ['kopen', 'bestellen', 'balie', 'kappen'].includes(u.id));
  const [cx, cy] = toWorld(fr, s.u, s.v);
  return { door: { x: fr.ox, y: fr.oy }, counter: { x: cx, y: cy }, live: S.live.has(b), inside: !!(S.inside && S.inside.b === b) };
}

// true when the marker's building has an interior with a counter: the buying happens there, not at the marker on the street
export function markerHasInterior(m) {
  const b = buildingOfMarker(m);
  if (!b) return false;
  const rec = S.plans.get(b);
  return !!(rec && rec.ok && hasCounter(rec.plan) && markerFits(m, rec.plan));
}
// Waypoint naar de balie (interior_counter_goal.js): de deur en de balie van het pand bij een doelpunt (een plaats die de speler koos, een winkel van het
// verhaal). Zoekt het pand binnen FIND_RADIUS_M van het punt dat een interieur met een balie heeft; plant dat pand zo nodig (een keer per doel, daarna uit
// de cache). null als er geen is of de tegel er nog niet is (na 1,5 s opnieuw): het doel blijft dan aan de gevel.
const goalBuildings = new Map();
export function counterEntryNear(x, y) {
  const w = S.world;
  if (!w || !w.map || !w.map.buildingsNear || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const k = Math.round(x) + ':' + Math.round(y);
  let c = goalBuildings.get(k);
  if (!c || (!c.b && S.time - c.t > 1.5) || S.time < c.t) {
    let best = null, bd = FIND_RADIUS_M, near = null, nd = FIND_RADIUS_M; // near: het pand bij het doel, ook zonder balie (een kerk, een loods): ook dat blijft open
    for (const b of w.map.buildingsNear(x, y, FIND_RADIUS_M + 2)) {
      if (!b.pts || b.dropped || !planReady(b)) continue;
      const ring = b.pts[0][0] === b.pts[b.pts.length - 1][0] && b.pts[0][1] === b.pts[b.pts.length - 1][1] ? b.pts.slice(0, -1) : b.pts;
      const d = pointInPolygon(x, y, ring) ? 0 : distToRing(x, y, ring);
      if (d >= bd) continue;
      const rec = S.plans.get(b) || planOf(b);
      if (rec.ok && rec.plan.kind !== 'woning' && d < nd) { nd = d; near = b; }
      if (rec.ok && rec.plan.kind !== 'woning' && entryOfPlan(rec.plan)) { bd = d; best = b; }
    }
    c = { b: best, near, t: S.time };
    if (goalBuildings.size > 48) goalBuildings.clear();
    goalBuildings.set(k, c);
  }
  const b = c.b, rec = b ? S.plans.get(b) : null;
  if (b || c.near) markGoalBuilding(b || c.near); // het doel van een missie, bijbaan of kaartpin: open zolang de stager ernaar vraagt (interioraccess.js)
  const e = rec && rec.ok ? entryOfPlan(rec.plan) : null;
  if (!e) return null;
  const ls = S.live.get(b);
  let ground = ls ? ls.ground : 0;
  if (!ls && w.map.terrainOn && b.pts) ground = buildingLift(w.map, b);
  else if (!ls && w.map.groundHeightAt) { try { ground = w.map.groundHeightAt(e.door.x, e.door.y, 60) || 0; } catch (err) { ground = 0; } }
  return { door: e.door, counter: e.counter, inside: !!(S.inside && S.inside.b === b), floorZ: ground };
}
// the game shop (shops.js) whose building this is
// A shop out in the country binds to the building next to its door only when the kind fits (shopbind.js countryShopFits): the
// dealer of Hoogkerk (29-11) found its workshop, but the country shops were left out here, so the counter sold windscreen fluid and
// outside nothing opened. Every shop of the game that has an interior now opens its own menu at the counter, or has none (the marker
// outside is the shop): markerHasInterior and gameShopOf use the same rule, so they cannot disagree.
// the game shop whose counter this building has (tests, docs/VOERTUIGEN-KOOP-29-11.md)
export const interiorShopOf = (b) => gameShopOf(b);
const markerFits = (m, plan) => !m.country || countryShopFits(m.type, plan);
// #1534: buildingOfMarker zoekt het gebouw binnen 9 m van de markering en maakt daarvoor het plan van elk gebouw in de buurt; voor ALLE winkels
// van de provincie bij de eerste deurmarkering was dat 1,1 tot 1,6 s in een beeld. Een markering die van dit gebouw kan zijn ligt binnen 9 m
// van zijn contour, dus binnen zijn omhullende doos plus 10 m: alleen die winkels hoeven te kiezen (dezelfde uitkomst).
function gameShopOf(b) {
  const rec = S.plans.get(b);
  let q = null;
  if (b.pts && b.pts.length) {
    q = b._shopBox || (b._shopBox = (() => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of b.pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } return [x0 - 10, y0 - 10, x1 + 10, y1 + 10]; })());
  }
  for (const s of getShopsForRender()) {
    if (q && (s.x < q[0] || s.x > q[2] || s.y < q[1] || s.y > q[3])) continue;
    if (buildingOfMarker(s) === b && (!s.country || (rec && rec.ok && markerFits(s, rec.plan)))) return s;
  }
  return null;
}

const hookEpoch = () => { try { return S.hooks.epoch() | 0; } catch (e) { return 0; } };
// A plan is made once; when the owner's side changed (a pand bought or sold: other colours) a quiet building gets a new plan. A live or pinned room stays as it is until it is dropped.
function restyleIfStale(b, rec, epoch) {
  if (!rec || rec.epoch === epoch || S.live.has(b) || S.pinned.has(b)) return rec;
  S.plans.delete(b);
  return undefined;
}
function planOf(b) {
  let rec = S.plans.get(b);
  if (rec === undefined) {
    const it = planSteps(b);
    for (;;) { const r = it.next(); if (r.done) { rec = r.value; break; } }
  }
  return rec;
}
// the plan of a building as a generator (eis 2): scan() runs it in slices of the frame slicer; planOf drains it at once where an answer is needed now
function* planSteps(b) {
  let rec = S.plans.get(b);
  if (rec === undefined) {
    const spot = spotFor(spotIndex(), b.pts, b.entrance || null);
    let style = null;
    try { style = S.hooks.homeStyle(b); } catch (e) { style = null; }
    // the passages through the pand (a gate, an underpass, a drive-through) stay free of the hall and its furniture (F3t, #1485); the same
    // corridors on every client (they come from the map), so host and guest keep the same room
    let passages = null;
    try { passages = S.world && S.world.map && S.world.map.roadsNear ? passagesOf(S.world.map, b) : null; } catch (e) { devWarn('interiors.passages', e); passages = null; }
    const plan = yield* planInteriorSteps(b, { spot, style, passages });
    if (S.plans.get(b) !== undefined) return S.plans.get(b); // planOf answered it in the meantime: keep that one
    rec = { ok: plan.ok, why: plan.why, plan, b, epoch: hookEpoch() }; // scan, build en pinInterior lezen rec.plan (het platte plan van interiorrules.js zat er niet in)
    if (!rec.ok && spot && (rec.why === 'small' || rec.why === 'low' || rec.why === 'passage')) markNotEnterable(spot.x, spot.y); // the map layer stops promising it
    S.plans.set(b, rec);
  }
  return rec;
}

// who stands in the arc of the door besides the player who opens it: the companion, the other players, the people of the room
function doorBlockers(w, ls) {
  const out = [], fr = ls.plan.frame, hx = ls.hinge[0], hy = ls.hinge[1];
  const add = (x, y, r) => { if (Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x - hx, y - hy) < ls.leafW + r + 0.3) out.push({ x, y, r }); };
  const c = w.companion;
  if (c && c.state !== 'dead' && !c.inVehicle) add(c.x, c.y, 0.32);
  try { for (const m of medespelers(w)) if (m && !m.inVehicle) add(m.x, m.y, 0.32); } catch (e) { devWarn('interiors.doorBlockers', e); }
  if (ls.npcsOn) for (const o of ls.npcs) if (o.fig && o.fig.visible) add(fr.ox + o.fig.position.x, fr.oy + o.fig.position.z, 0.3);
  return out;
}

// --- building and dropping -------------------------------------------------------------------------------------

function build(w, rec) {
  const it = buildSteps(w, rec, Infinity);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}
// INTERIEUR-PERFORMANCE eis 1 en 2: the geometry is made in slices (sliceMs a unit) and nothing enters the scene, the collision, the portals
// or the isolation until the last unit: until then the interior costs nothing in the frame. One unit adds it all at once.
export const BUILD_SLICE_MS = 2;
function* buildSteps(w, rec, sliceMs = BUILD_SLICE_MS) {
  const { plan, b } = rec;
  if (!getScene()) return null;
  const fr = plan.frame;
  // a floor of a flat (interiorflat.js) stands floorH higher per floor than the ground floor
  // (#269: on the relief the floor lies where the building stands, the lowest ground under its footprint, terrainlift.js)
  const base = w.map && w.map.terrainOn && b && b.pts ? buildingLift(w.map, b) : (w.map && w.map.groundHeightAt ? w.map.groundHeightAt(fr.ox, fr.oy, 60) : 0) || 0;
  const ground = base + (plan.flatFloor ? plan.flatFloor * (plan.floorH || 3) : 0);
  const { geometry, triangles } = yield* buildInteriorGeometrySteps(plan, ground, { x: fr.ox, y: fr.oy }, { sliceMs, detail: getSettings().interieurDetail || 'middel' }); // 19-12: Interieurdetail (laag, middel, hoog)
  // the walk grid of the people (addNpcs) is made here too, a unit each, so the first figure does not pay for it in one frame
  let pre = null;
  if (sliceMs < Infinity) {
    yield 'geometrie';
    const grid = walkGrid(plan.layout); yield 'raster';
    const reach = reachable(plan.layout, grid); yield 'bereik';
    pre = { grid, reach, stage: makeStage(plan.layout, grid, reach) }; yield 'toneel';
  }
  const scene = getScene();
  if (!scene) { geometry.dispose(); return null; }
  const group = new THREE.Group();
  group.name = 'interieur';
  group.position.set(fr.ox, 0, fr.oy);
  group.matrixAutoUpdate = false; group.updateMatrix(); // the room never moves (the leaf's pivot below keeps its own update)
  const mesh = new THREE.Mesh(geometry, [solidMaterial, lampMaterial, glassMaterial]);
  mesh.userData.noBatch = true;
  mesh.matrixAutoUpdate = false; mesh.updateMatrix(); // eis 3: what stands still does not recompute its matrix every frame
  group.add(mesh);
  // the door leaf, hinged at its left side seen from outside
  const lf = buildLeafGeometry(plan.groundDoor ? { ...plan, door: plan.groundDoor } : plan, ground, plan.doorColor ?? 0x6b2a24, plan.shop, plan.frameColor);
  const pivot = new THREE.Group();
  pivot.position.set(lf.hinge[0] - fr.ox, 0, lf.hinge[1] - fr.oy);
  const leaf = new THREE.Mesh(lf.geometry, solidMaterial); // eis 3: hetzelfde programma als de kamer (was leafMaterial)
  leaf.userData.noBatch = true;
  pivot.add(leaf);
  leaf.visible = !plan.flatFloor; // a floor of a flat has no front door in the facade
  group.add(pivot);
  scene.add(group);
  // the facade is cut open where the door is (the leaf and the reveal fill the gap)
  const box = { cx: fr.ox, cy: fr.oy, ux: fr.nx, uy: fr.ny, hl: 0.6, hw: plan.door.w / 2, top: ground + plan.door.h + 0.02, bottom: ground - 0.3 };
  // The windows of the facade are cut open too (glass and wall), so from outside you look into the real room, its furniture and its
  // people, instead of the fake room of the glass shader (interiorglass.js); beyond the build radius the fake room is what you see.
  const winBoxes = [];
  for (const wd of plan.windows || []) {
    const u = wd.c - plan.doorC, a = Math.max(plan.hall.u0 + 0.05, u - wd.w / 2), c = Math.min(plan.hall.u1 - 0.05, u + wd.w / 2);
    if (c - a < 0.3 || wd.y1 - wd.y0 < 0.3 || wd.y1 > plan.topY) continue;
    if (a <= plan.door.w / 2 && c >= -plan.door.w / 2 && wd.y1 <= plan.door.h + 0.05) continue; // the door glass: the door gap is already open
    const [wx, wy] = toWorld(fr, (a + c) / 2, 0);
    winBoxes.push({ cx: wx, cy: wy, ux: fr.nx, uy: fr.ny, hl: 0.6, hw: (c - a) / 2, top: ground + wd.y1, bottom: ground + wd.y0 });
  }
  winBoxes.sort((p, q) => q.hw - p.hw);
  const ls = { b, plan, group, mesh, pivot, leaf, ground, box, boxes: plan.flatFloor ? [] : [box, ...winBoxes.slice(0, 7)], flatFloor: plan.flatFloor || 0, open: 0, target: 0, npcs: [], npcsOn: false, triangles, side: Math.sign(fr.tx * -fr.ny + fr.ty * fr.nx) || 1, bellAt: 0, seenAt: S.time, walk: null, dst: makeDoorState(), doorKind: doorType(plan), hinge: lf.hinge, leafW: plan.door.w - 0.04, leafSide: Math.sign(fr.tx * -fr.ny + fr.ty * fr.nx) || 1 };
  if (pre) Object.assign(ls, pre);
  registerPortalBoxes(ls, ls.boxes);
  // the world keeps out of the hall: the fixed world layers do not draw in it, walkers and loose props are swept out (interiorisolation.js)
  ls.volumeId = `pand:${++volumeSeq}`;
  openInteriorVolume(ls.volumeId, volumeOfPlan(plan, ground));
  ls.walk = makeWalk(plan, b.pts, () => !ls.flatFloor && ls.open > 0.55, ground);
  b.walk = ls.walk;
  const p = hoofdspeler(w);
  if (p) updatePortals(p.x, p.y, true);
  return ls;
}

// The second floor and the stair: the walker's ground height (map.surfaceAt / groundHeightAt) comes from the stair and the upper floor of the
// live interiors first, so he climbs the ramp with the normal follow-ground logic of player.js. One wrap per map, active only while a
// stair interior lives; assignInteriorOptions({ upper: false }) switches it off.
function installFloorHook(map) {
  if (!map || map.interiorFloorHook) return;
  map.interiorFloorHook = true;
  const floorAt = (x, y, z) => {
    for (const ls of S.live.values()) {
      if (ls.flatFloor) { if (z > ls.ground - 1.5 && ls.walk.inside(x, y, 0)) return ls.ground; continue; } // a floor of a flat: its own slab
      if (!ls.plan.stairs) continue; const h = ls.walk.floorAt(x, y, z); if (h !== null) return h;
    }
    return null;
  };
  const gAt = map.groundHeightAt && map.groundHeightAt.bind(map);
  if (gAt) map.groundHeightAt = (x, y, zHint = 0, ...rest) => { const h = S.live.size ? floorAt(x, y, zHint) : null; return h !== null ? h : gAt(x, y, zHint, ...rest); };
  const sAt = map.surfaceAt && map.surfaceAt.bind(map);
  if (sAt) map.surfaceAt = (x, y, st, ...rest) => { if (S.live.size && st) { const h = floorAt(x, y, st.z); if (h !== null) return { z: h, ribbon: null, kind: 'ground' }; } return sAt(x, y, st, ...rest); };
}

// What the follow camera must stay out of inside this pand: the whole mesh, except in a narrow hall (a terraced house with a stair),
// where it is the shell of the floor you stand on (interiorfloors.js), so the camera does not hang against the stair and the furniture.
const SHELL_MAT = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function camOccluder(ls) {
  try {
    if (!wantsShell(ls.plan)) return ls.mesh;
    const lvl = levelsOf(ls.plan) > 1 && ls.camLevel ? 1 : 0;
    ls.camShells = ls.camShells || [];
    if (!ls.camShells[lvl]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shellTriangles(ls.plan, ls.ground, lvl)), 3));
      const m = new THREE.Mesh(g, SHELL_MAT);
      m.userData.noBatch = true;
      ls.camShells[lvl] = m;   // never added to the scene: only the camera raycast reads it
    }
    return ls.camShells[lvl];
  } catch (e) { devWarn('interiors.camOccluder', e); return ls.mesh; }
}

// De camerastand van een binnenruimte (interiorcam.js), per verdieping (#1517): alleen de meubels van de verdieping waar de camera
// hangt, en de camera blijft tussen de vloer en het plafond van die verdieping. De verdieping erboven telt niet (het plafond is de
// grens: de camera komt er nooit doorheen, dus ook niet in een meubel erboven), en die eronder ook niet (de vloer is de grens).
function camInteriorOf(ls, level = 0) {
  const { plan } = ls, fr = plan.frame, layout = plan.layout;
  const at = (u, v) => toWorld(fr, u, v);
  const multi = levelsOf(plan) > 1;
  const up = multi && level > 0;
  const src = up ? (layout && layout.upper && layout.upper.items) : (layout && layout.items);
  const boxes = src ? furnitureBoxes(src, rectOf, at, ls.ground, up ? (plan.floorH || 0) : 0) : [];
  if (layout && (layout.flat || layout.apt)) boxes.push(...wallBoxes(layout.walls, at, ls.ground)); // #1556: ook niet door een tussenwand
  const top = multi ? plan.topY : plan.height;
  const floorTop = multi && !up && Number.isFinite(plan.floorH) ? ls.ground + plan.floorH - 0.35 : Infinity;
  const roof = Number.isFinite(top) ? ls.ground + top - 0.35 : Infinity;
  return { ls, level, arm: INTERIOR_ARM, boxes, minY: up ? ls.ground + (plan.floorH || 0) + 0.3 : -Infinity, maxY: Math.min(floorTop, roof) };
}

function drop(w, ls) {
  const scene = getScene();
  if (ls.camShells) { for (const m of ls.camShells) if (m) m.geometry.dispose(); ls.camShells = null; }
  if (S.inside === ls && w.interiorFloorLabel) w.interiorFloorLabel = '';
  if (ls.b.walk === ls.walk) ls.b.walk = null;
  if (S.inside === ls) { S.inside = null; emit({ type: 'leave', plan: ls.plan, b: ls.b }); }
  if (w.camInterior && w.camInterior.ls === ls) w.camInterior = null; // #1517
  unregisterPortalBoxes(ls, ls.boxes);
  if (ls.volumeId) closeInteriorVolume(ls.volumeId);
  if (scene) scene.remove(ls.group);
  disposeObject(ls.group);
  for (const o of ls.npcs) unregisterPoseSource(o.seed);
  ls.npcs.length = 0; ls.npcTodo = null;
  if (S.live.get(ls.b) === ls) S.live.delete(ls.b);
  const p = hoofdspeler(w);
  if (p) updatePortals(p.x, p.y, true);
}

// Review 22-11 P3: de mensen van een pand komen niet allemaal in de frame dat het live gaat (elke figuur is een eigen uiterlijk: 2 tot 4 ms,
// samen tot ca. 40 ms), maar een per frame via de streamplanner (klasse actors); addNpcs maakt alleen de lijst, buildNextNpc bouwt er een.
function addNpcs(ls) {
  const { plan } = ls, L = plan.layout;
  let all = [...L.npc.map((n) => ({ ...n, level: 1 })), ...(L.upper ? L.upper.npc.map((n) => ({ ...n, level: 2 })) : [])].slice(0, MAX_NPC);
  if (ls.plan.flatApt ? inbraakOpenIn(ls) : inbraakBewoond(ls.b)) all = all.filter((n) => !['bewoner', 'oma', 'boer'].includes(n.role)); // #1401: waar ingebroken is, is de bewoner een echte voetganger (inbraak.js)
  if (!ls.grid) { ls.grid = walkGrid(L); ls.reach = reachable(L, ls.grid); ls.stage = makeStage(L, ls.grid, ls.reach); }
  // an own business: the customers of today's turnover (Bezit), on top of the loose ones the layout has
  let want = 0;
  try { want = S.hooks.customers(ls.b) | 0; } catch (e) { want = 0; }
  if (want > 0) all.push(...extraCustomers(ls.grid, ls.reach, all, missingCustomers(want, all), mulberry32((plan.seed ^ 0x9e3779b1) >>> 0)).map((n) => ({ ...n, level: 1 })));
  ls.npcTodo = all.map((n, i) => ({ n, i }));
  ls.firstSeen = new Set();
  ls.npcsOn = true;
  ls.crowdKey = null; // the first update sets who is there at this hour
}

function buildNextNpc(ls) {
  const { plan } = ls, L = plan.layout;
  const accent = L.palette ? L.palette.accent : 0x3f6ea8;
  const { n, i } = ls.npcTodo.shift();
  const firstSeen = ls.firstSeen;
  {
    const look = npcLook(n.role, plan.seed, i, accent, plan.sub);
    let fig;
    try { fig = buildPersonMesh(look.shirt, look.skin, look.opts); } catch (e) { return; }
    const [x, z] = toWorld(plan.frame, n.u, n.v);
    const baseY = ls.ground + (n.level === 2 ? plan.floorH : 0) + 0.02;
    fig.position.set(x - plan.frame.ox, baseY, z - plan.frame.oy);
    fig.rotation.y = yawOfFace(plan.frame, n.face);
    // the pose (sitting, crouching, ringing up) comes from the pose source of the person system
    const src = { state: 'alive', pose: n.pose === 'sit' ? 'sit' : null, persistent: true }; // persistent: prunePoseSources (pedestrians) laat hem staan
    registerPoseSource(look.opts.seed, src);
    let actor = null;
    if (n.level === 1) {
      const domain = STAFF_ROLES.has(n.role) ? reachable(L, ls.grid, { u: n.u, v: n.v }) : null;
      actor = makeActor(ls.stage, n, mulberry32((plan.seed ^ (i * 7919 + 13)) >>> 0), i, domain);
    }
    fig.userData.person = true; // the census of the room counts the room, not its people (eis 9)
    ls.group.add(fig);
    ls.npcs.push({ fig, n, src, actor, seed: look.opts.seed, baseY, idx: i, first: !STAFF_ROLES.has(n.role) && !firstSeen.has(n.role) && !!firstSeen.add(n.role), present: true, seen: true });
    ls.crowdKey = null; // the new figure gets its place in the crowd of the hour in this same update
  }
}

// The crowd of the hour: who is there (interiorcrowd.js) and what part of the day the scripts follow; once per game half hour, not per frame.
function applyCrowd(w, ls) {
  const hour = hourOf(w), key = Math.floor(hour * 2);
  if (ls.crowdKey === key) return;
  ls.crowdKey = key;
  const level = crowdAt(ls.plan.kind, ls.plan.sub, hour);
  if (ls.stage) ls.stage.phase = phaseOf(hour);
  for (const o of ls.npcs) o.present = presentAt(o.n.role, ls.plan.seed, o.idx, level, o.first);
}
function dropNpcs(ls) {
  for (const o of ls.npcs) { unregisterPoseSource(o.seed); ls.group.remove(o.fig); disposeObject(o.fig); }
  ls.npcs.length = 0;
  ls.npcTodo = null;
  ls.npcsOn = false;
}

// --- the update ------------------------------------------------------------------------------------------------

function scan(w, p) {
  installFloorHook(w.map);
  const camYaw = Number.isFinite(w.camYaw) ? w.camYaw : Number.isFinite(p.angle) ? p.angle : null;
  const near = w.map.buildingsNear(p.x, p.y, DROP_R + 12);
  const want = [];
  let computed = 0;
  const epoch = hookEpoch();
  for (const b of near) {
    if (b.dropped || !planReady(b)) continue;
    let rec = restyleIfStale(b, S.plans.get(b), epoch);
    // eis 2: an unplanned building is planned in slices of the frame slicer, one at a time; it takes part from the scan after
    if (rec === undefined) { if (!S.planJob && !computed) { computed++; startPlanJob(b); } continue; }
    if (!rec.ok) continue;
    const d = Math.hypot(rec.plan.frame.ox - p.x, rec.plan.frame.oy - p.y);
    if (d <= BUILD_R && wantBuild(sightOf(rec.plan.frame, p, camYaw), { buildR: BUILD_R, pinned: S.pinned.has(b) })) want.push({ id: rec.b, d, rec });
  }
  // a scene (mission, cutscene) that pinned a building gets its room wherever the player is: loaded ahead, not only when he walks by (#1550)
  for (const b of S.pinned) {
    if (S.live.has(b) || want.some((x) => x.id === b) || !planReady(b)) continue;
    const rec = S.plans.get(b);
    if (rec && rec.ok) want.push({ id: b, d: 0, rec });
  }
  want.sort((a, c) => a.d - c.d);
  const live = [];
  const early = [];
  for (const ls of S.live.values()) {
    const sg = sightOf(ls.plan.frame, p, camYaw);
    if (hasSight(sg)) ls.seenAt = S.time;
    const holds = S.inside === ls || S.pinned.has(ls.b) || S.sceneHeld.has(ls.b);
    // out of sight for a few seconds (and not close): the room goes, the window shows the stand-in room of the glass again
    if (!holds && mayDrop(sg, { dropR: DROP_R, now: S.time, seenAt: ls.seenAt ?? S.time })) { early.push(ls.b); continue; }
    live.push({ id: ls.b, d: sg.d, inside: holds });
  }
  // a building whose room is being made counts as alive (no second job for it); one that is no longer wanted stops (nothing was in the scene yet)
  if (S.job && !want.some((x) => x.id === S.job.b)) cancelJob(S.job.b);
  if (S.job) live.push({ id: S.job.b, d: 0, inside: true });
  const { drops, build: pick } = chooseLive(want, live, { buildR: BUILD_R, dropR: DROP_R, max: MAX_LIVE });
  for (const id of [...early, ...drops]) { const ls = S.live.get(id); if (ls) drop(w, ls); }
  if (pick && !S.job) startBuildJob(w, want.find((x) => x.id === pick).rec);
}

// --- the jobs of the frame slicer (eis 2) -------------------------------------------------------------------------
// One plan and one build at a time. A unit never takes much longer than BUILD_SLICE_MS (hitchlog notes one over 8 ms); the build job
// measures its own units so interiorCensus() can report them per room.
const HITCH_MS = 8;
function startPlanJob(b) {
  const job = { b, h: null };
  S.planJob = job;
  job.h = slice(function* () {
    try {
      const it = planSteps(b);
      for (;;) {
        const t0 = performance.now(); const r = it.next(); const ms = performance.now() - t0;
        if (ms >= HITCH_MS) hitchlog.note('interieur: plan maken (plak)', ms);
        if (r.done) break;
        yield;
      }
    } catch (e) { devWarn('interiors.plan', e); S.plans.set(b, { ok: false, why: 'fout', plan: null, b, epoch: hookEpoch() }); }
    if (S.planJob === job) S.planJob = null;
  }, { priority: 2, label: 'interieur-plan' });
}
function startBuildJob(w, rec) {
  const job = { b: rec.b, h: null, units: 0, ms: 0, maxMs: 0 };
  S.job = job;
  job.h = slice(function* () {
    let ls = null;
    try {
      const it = buildSteps(w, rec);
      for (;;) {
        const t0 = performance.now(); const r = it.next(); const ms = performance.now() - t0;
        job.units++; job.ms += ms; job.maxMs = Math.max(job.maxMs, ms);
        if (ms >= HITCH_MS) hitchlog.note(`interieur: bouwen (${rec.plan.kind || '?'}, plak)`, ms);
        if (r.done) { ls = r.value; break; }
        yield;
      }
    } catch (e) { console.error('interieur bouwen', e); }
    if (S.job === job) S.job = null;
    if (!ls) return;
    if (S.live.has(rec.b)) { drop(w, ls); return; } // a scene built it at once meanwhile
    ls.buildMs = job.ms; ls.buildFrames = job.units; ls.maxUnitMs = job.maxMs;
    noteInteriorBuild(rec.plan.kind, rec.plan.sub, job);
    S.live.set(rec.b, ls);
  }, { priority: 1, label: 'interieur-bouw' });
}
function cancelJob(b) {
  if (S.job && S.job.b === b) { S.job.h.cancel(); S.job = null; }
}

// De deur-cue (interior_door_cue.js): het kader, de mat, het bordje en de lichtvlek van een betreedbare ingang. Opnieuw gebouwd alleen als wat er
// op staat verandert (een woning die open of dicht gaat); elke frame alleen de pulsering.
function cueName(ls) {
  if (ls.cueName === undefined) { const g = gameShopOf(ls.b); ls.cueName = (g && g.name) || ls.b.name || ls.plan.label || ''; }
  return ls.cueName;
}
// Open wat de klok ook zegt: een eigen pand, een pand van een scène, en wat interioraccess.js openhoudt (de instelling 'Winkels altijd open',
// het doel van een missie of bijbaan, een pandstap, een winkel van het spel)
function openAnyway(ls) {
  if (S.hooks.owned(ls.b) || S.pinned.has(ls.b)) return true;
  return !!alwaysOpenReason(ls.b, ls.plan);
}
function refreshDoorCue(w, ls, dd, inside, open) {
  const hour = hourOf(w);
  const rT0 = performance.now();
  const own = openAnyway(ls), rT1 = performance.now(); // a pand of a scene or mission is open whatever the hour
  const nm = cueName(ls), rT2 = performance.now();
  if (rT2 - rT0 >= 25) hitchlog.note(`interieur: deurmarkering eigendom ${Math.round(rT1 - rT0)} ms, naam ${Math.round(rT2 - rT1)} ms`, rT2 - rT0); // #1534
  const cue = doorCue(ls.plan, { hour, owned: own, name: nm });
  const sig = cue ? [cue.sign, cue.glow, cue.mat, cue.spill > 0].join('|') : '';
  if (sig !== ls.cueSig) {
    if (ls.cueObj) { ls.group.remove(ls.cueObj.group); disposeObject(ls.cueObj.group); ls.cueObj = null; }
    ls.cueSig = sig;
    if (cue) {
      const fr = ls.plan.frame;
      const bT0 = performance.now();
      ls.cueObj = buildDoorCue(ls.plan, cue, ls.ground, { x: fr.ox, y: fr.oy });
      if (performance.now() - bT0 >= 25) hitchlog.note('interieur: deurmarkering bouwen', performance.now() - bT0); // #1534
      ls.group.add(ls.cueObj.group);
    }
  }
  ls.cue = cue;
  if (ls.cueObj) ls.cueObj.update(S.time, spillAt(cue, hour), !inside && dd < CUE_R + 8);
}

function updateLive(w, ls, dt, p, onFoot) {
  const { plan } = ls, fr = plan.frame;
  const dd = Math.hypot(p.x - fr.ox, p.y - fr.oy);
  const inside = onFoot && ls.walk.inside(p.x, p.y, 0.3);
  const st = doorState(plan, hourOf(w), openAnyway(ls) || inbraakOpen(ls.b)); // #1401: een woning waar ingebroken is staat open; een pand van een scène altijd
  const atDoor = onFoot && dd < DOOR_REACH && ls.walk.atDoor(p.x, p.y, DOOR_REACH);
  // the door opens for someone who may come in, and for anyone inside who walks to it
  ls.target = (atDoor && (st.open || inside)) || (inside && dd < DOOR_REACH) ? 1 : 0;
  const was = ls.open;
  // the leaf swings on its hinge (interiordoor.js): a damped spring, stopped in front of whoever stands in its arc (the player himself never)
  const r = tickDoor(ls.dst, ls.target > 0.5, dt, { params: doorParams(ls.doorKind), hinge: ls.hinge, rest: [fr.tx, fr.ty], side: ls.leafSide, W: ls.leafW, obstacles: ls.dst.a > 0.001 || ls.target > 0 ? doorBlockers(w, ls) : null });
  ls.open = r.open;
  if (ls.open !== was) ls.pivot.rotation.y = -ls.side * ls.dst.a;
  const snd = doorSounds(ls.doorKind);
  // the sound of the door by type (sfx/fxbank.js): the opening when it starts to move, the slam when it falls shut
  if (was < 0.05 && ls.open > 0.05 && w.audioEvents && w.audioEvents.length < 64 && S.time - ls.bellAt > 3) { ls.bellAt = S.time; w.audioEvents.push({ kind: 'fx', name: snd.open, x: fr.ox, y: fr.oy }); }
  if (was > 0.03 && ls.open <= 0.03 && w.audioEvents && w.audioEvents.length < 64 && S.time - (ls.closeAt || -9) > 1.5) { ls.closeAt = S.time; w.audioEvents.push({ kind: 'fx', name: snd.close, x: fr.ox, y: fr.oy }); }
  const cueT0 = performance.now();
  if (!ls.flatFloor) refreshDoorCue(w, ls, dd, inside, st.open);
  const cueMs = performance.now() - cueT0;
  if (!ls.flatFloor) try { inbraakTik(w, ls, dt, { onFoot, dd, inside, uur: hourOf(w), ready: ready(w), grid: () => inbraakGrid(ls), combat: combatApi }); } catch (e) { console.error('inbreken', e); } // #1401
  if (S.inside === ls && (ls.plan.flatFloors || 1) > 1) liftTik(w, ls.b, hoofdspeler(w));
  if (ls.flatFloor && S.inside === ls) try { flatInbraak(w, ls, dt, onFoot); } catch (e) { console.error('inbreken', e); } // #1401: ook bij de buren in een flat
  if (cueMs >= 25) hitchlog.note('interieur: deurmarkering', cueMs); // #1534
  // a closed door says so, once per approach
  if (!ls.flatFloor && !st.open && onFoot && dd < 2.4 && !inside && S.time - (S.closedAt.get(ls.b) || -99) > 20) {
    S.closedAt.set(ls.b, S.time);
    const text = plan.kind === 'woning' ? LOCKED_HOME[plan.seed % LOCKED_HOME.length] : closedLine(plan.kind, plan.sub);
    if (text) sfxEvent(w, 'key_lock_turn', fr.ox, fr.oy);   // SFX ronde 6: je voelt aan een dichte voordeur
    if (w.addMessage) w.addMessage(text, 3.2, { kind: 'tip' });
  }
  // SFX ronde 6: op de trap (de helling tussen de twee vloeren) klinkt hij zolang je de hoogte verandert, hoogstens elke 0,7 s
  if (inside && plan.stairs) {
    const h = ls.walk.floorAt(p.x, p.y, (p.gz || 0) + (p.z || 0)), rel = h === null ? null : h - ls.ground;
    const op = rel !== null && rel > 0.15 && rel < plan.floorH - 0.15;
    if (op && ls.stairRel !== undefined && Math.abs(rel - ls.stairRel) > 0.004 && S.time - (ls.stairAt || -9) > 0.7) { ls.stairAt = S.time; sfxEvent(w, 'stairs_steps', p.x, p.y); }
    ls.stairRel = op ? rel : undefined;
  }
  // the floor you are on (HUD, hud_panel.js): only a pand with more than one floor has something to tell
  if (inside && plan.flatFloors > 1) { w.interiorFloorLabel = plan.flatApt ? plan.label : floorLabel(ls.flatFloor, plan.flatFloors); ls.camLevel = 0; } // #1556: de verdieping van de flat
  else if (inside && levelsOf(plan) > 1) {
    const rel = (p.gz || 0) + (p.z || 0) - ls.ground;
    w.interiorFloorLabel = floorLabel(levelAt(plan, rel), levelsOf(plan));
    ls.camLevel = levelAt(plan, rel, CAM_UP_SHARE);
  } else if (S.inside === ls || inside) { if (w.interiorFloorLabel) w.interiorFloorLabel = ''; ls.camLevel = 0; }
  // who is inside
  if (inside && S.inside !== ls) {
    S.inside = ls; emit({ type: 'enter', plan, b: ls.b });
    if (plan.kind === 'woning' && (hourOf(w) < 6 || hourOf(w) >= 19)) sfxEvent(w, 'light_switch', p.x, p.y);   // SFX ronde 6: 's avonds en 's nachts klikt het licht aan
  }
  else if (!inside && S.inside === ls) { S.inside = null; emit({ type: 'leave', plan, b: ls.b }); }
  // #1517: de volgcamera in deze ruimte: een kortere arm en de meubels in de straal (interiorcam.js, scene3d.js)
  if (S.inside === ls) { const lv = ls.camLevel ? 1 : 0; ls.camInteriors = ls.camInteriors || []; w.camInterior = ls.camInteriors[lv] || (ls.camInteriors[lv] = camInteriorOf(ls, lv)); }
  else if (w.camInterior && w.camInterior.ls === ls) w.camInterior = null;
  // the people: only when open (or you are in), and only close by
  const wantNpcs = (st.open || inside) && dd < NPC_R && !S.sceneHeld.has(ls.b); // een pand dat een scène vasthoudt heeft alleen de figuren van de scène
  if (wantNpcs && !ls.npcsOn) { const nT0 = performance.now(); addNpcs(ls); const nMs = performance.now() - nT0; if (nMs >= 25) hitchlog.note('interieur: figuren zetten', nMs); } // #1534
  else if (!wantNpcs && ls.npcsOn) dropNpcs(ls);
  if (ls.npcsOn && ls.npcTodo && ls.npcTodo.length) {
    const plan2 = streamPlanner(), g = plan2.grant('actors', 6);
    if (g > 0) { const t0 = performance.now(); buildNextNpc(ls); const nms = performance.now() - t0; plan2.spend('actors', nms); if (nms >= 25) hitchlog.note('interieur: figuur bouwen', nms); } // #1534
  }
  if (ls.npcsOn && dd < NPC_R) {
    const crT0 = performance.now();
    applyCrowd(w, ls);
    const crMs = performance.now() - crT0;
    if (crMs >= 25) hitchlog.note('interieur: publiek', crMs); // #1534
    // Seen from outside only what shows through a window or the door; the rest is behind a wall and costs nothing (no draw, no animation)
    let eye = null;
    if (!inside) { if (!ls.spans) ls.spans = sightSpans(plan); eye = toLocal(fr, p.x, p.y); }
    for (const o of ls.npcs) {
      let speed = 0;
      const A = o.actor;
      if (!o.present) { o.fig.visible = false; continue; }
      o.seen = inside || (A ? seenThrough(ls.spans, eye[0], eye[1], A.u, A.v) : seenThrough(ls.spans, eye[0], eye[1], o.n.u, o.n.v));
      o.fig.visible = o.seen;
      if (!o.seen) continue; // eis 5: wie buiten beeld is (achter een muur, van buiten gezien) slaapt: geen stap, geen animatie
      if (A) {
        stepActor(ls.stage, A, dt);
        const [x, z] = toWorld(plan.frame, A.u, A.v);
        o.fig.position.set(x - plan.frame.ox, o.baseY, z - plan.frame.oy);
        const wx = plan.frame.tx * A.hu - plan.frame.nx * A.hv, wy = plan.frame.ty * A.hu - plan.frame.ny * A.hv;
        o.fig.rotation.y = -Math.atan2(wy, wx);
        o.src.pose = A.pose;
        speed = A.moving ? 1.1 : 0;
      } else o.fig.position.y = o.baseY;
      // gasten en bewoners die zitten eten en drinken zichtbaar (#1756); personeel niet
      if (o.src.pose === 'sit' && !STAFF_ROLES.has(o.n.role)) { const up = walkingUpper(o.seed, w.time, hourNow, 'zittend'); if (up) modularUpper(o.fig, up, 0.3); }
      try { animatePersonWalk(o.fig, speed, dt); } catch (e) { /* idles */ }
    }
  }
}

export function updateInteriors(dt, w) {
  if (!w || !w.map || !w.map.buildingsNear) return;
  const p = hoofdspeler(w);
  if (!p || !getScene()) return;
  S.world = w;
  S.time += dt;
  hourNow = hourOf(w);
  p.interiorRoom = S.inside && S.inside.room ? S.inside.room : 0; // Samen spelen: de verdieping/het appartement (multiplayerroom.js), gaat mee in de snapshot
  const onFoot = !p.inVehicle && !p.swimming && !p.dead;
  if ((S.scan -= dt) <= 0) { S.scan = 0.3; const sT0 = performance.now(); scan(w, p); const sMs = performance.now() - sT0; if (sMs >= 25) hitchlog.note('interieur: scan', sMs); } // #1534
  tasTik(w, p); // #1677: de inbraakbuit is pas van jou als je veilig weg bent
  for (const ls of S.live.values()) { const uT0 = performance.now(); updateLive(w, ls, dt, p, onFoot); const uMs = performance.now() - uT0; if (uMs >= 25) hitchlog.note('interieur: pand bijwerken', uMs); } // #1534
  w.insideBuilding = !!S.inside || !!w.insideExternal; // read by police.js (the walls are the sight lines) and worldevents.js (indoor sound)
  w.insideKind = S.inside ? S.inside.plan.kind : w.insideExternal ? 'woning' : null; // read by sfx/ambience.js and audio.js: the room tone and the muffled music per kind (sfx/binnenklank.js)
  w.insideSub = S.inside ? S.inside.plan.sub || null : null;
}

// --- using what is in the room --------------------------------------------------------------------------------------

function ready(w) { return !(!w || w.paused || w.uiPaused || w.pigeonMode || w.heliRun || isCinematicActive() || w.cameraOverride || playerBusy(w).busy); }

// the spot of use the player stands at, in the interior he is in
function nearSpot(w) {
  const ls = S.inside;
  if (!ls) return null;
  const p = hoofdspeler(w);
  let best = null, bd = Infinity; // 19-12: de dichtstbijzijnde plek (de trap op en de trap af staan naast elkaar)
  for (const s of ls.plan.layout.use) {
    if (inbraakSpotLeeg(s)) continue; // #1401: de buit is al meegenomen
    const [x, y] = toWorld(ls.plan.frame, s.u, s.v), d = Math.hypot(p.x - x, p.y - y);
    if (d <= Math.min(1.5, s.r || 1.2) && d < bd) { bd = d; best = { ls, s, x, y }; }
  }
  return best;
}

// #1401: het rooster van de vrije vloer van een pand (voor de bewoner en de buit van inbraak.js); wordt één keer gebouwd
function inbraakGrid(ls) {
  if (!ls.grid) { const L = ls.plan.layout; ls.grid = walkGrid(L); ls.reach = reachable(L, ls.grid); }
  // de buit komt in de woning zodra er ingebroken is: als gebruiksplekken naast de rest (een keer)
  if (inbraakOpenIn(ls) && !ls.buitGezet) { ls.buitGezet = true; ls.plan.layout.use.push(...inbraakBuitSpots(S.world, ls, ls.grid, ls.reach)); }
  return { grid: ls.grid, reach: ls.reach };
}

export function interiorPrompt(w) {
  if (!S.inside || !ready(w)) return null;
  const hit = nearSpot(w);
  if (!hit) return null;
  const mg = managedAt(hit);
  if (mg) return { id: 'interieur-beheer', x: hit.x, y: hit.y, h: 1.3, key: 'E', label: mg.label || 'Beheer', sub: mg.sub || 'Je eigen pand', ring: true };
  const t = flatPrompt(hit) || PROMPT[hit.s.id];
  if (!t) return null;
  return { id: 'interieur-' + hit.s.id, x: hit.x, y: hit.y, h: 1.3, key: 'E', label: t.label, sub: t.sub, ring: true };
}

// Het bordje bij een betreedbare ingang buiten: 'Naar binnen' met de naam van de zaak (zonder toets: de deur gaat vanzelf open als je erheen loopt).
export const DOOR_PROMPT_R = 8;
export function doorPrompt(w) {
  if (S.inside || !w || !ready(w)) return null;
  const p = hoofdspeler(w);
  if (!p || p.inVehicle || p.swimming) return null;
  let best = null, bd = DOOR_PROMPT_R;
  for (const ls of S.live.values()) {
    if (!ls.cue || !ls.cue.prompt) continue;
    const fr = ls.plan.frame, d = Math.hypot(p.x - fr.ox, p.y - fr.oy);
    if (d < bd) { bd = d; best = ls; }
  }
  if (!best) {
    // #1401: een woning op slot, dichtbij: de inbreekregel
    for (const ls of S.live.values()) { const fr = ls.plan.frame, ip = inbraakPrompt(w, ls, Math.hypot(p.x - fr.ox, p.y - fr.oy), false); if (ip) return ip; }
    return null;
  }
  const fr = best.plan.frame, c = best.cue.prompt;
  return { id: 'interieur-ingang', x: fr.ox, y: fr.oy, h: 2.5, key: '', label: c.label, sub: c.sub, ring: false };
}

function say(w, text) { if (w.addMessage) w.addMessage(text, 3.6, { kind: 'tip' }); }

// golf4-g2: wat de man of vrouw achter de balie zegt als hij je kent (drie verschillende dagen in dit pand), als je gezocht wordt of als je
// een slechte naam hebt. null = de balie zegt zijn gewone zin. Telt dit bezoek (één per dag, in de eigen opslag van deze speler, ook voor een gast).
function clerkKnows(w, plan) {
  try {
    const day = w.calendar && Number.isFinite(w.calendar.day) ? w.calendar.day : -1;
    const bezoeken = noteBekend('pand', plan.seed, day);
    return clerkKnowsLine({ bezoeken, sterren: w.wanted || 0, score: reputationScore(), roll: Math.random() });
  } catch (e) { return null; }
}

// SFX ronde 6: wat er bij de balie klinkt na een gelukte koop of bestelling, per soort pand (de UI-kassa en bij bestellen de hap van horeca_hap
// blijven zoals ze waren; dit is het geluid van de handeling zelf). Eén geluid per handeling, op de plek van de balie.
const COUNTER_SFX = {
  kopen: { supermarkt: 'shop_scanner_beep', bakker: 'shop_bag_rustle', slager: 'shop_bag_rustle', bloemist: 'shop_bag_rustle', snackbar: 'fryer_sizzle', _: 'shop_drawer' },
  bestellen: { cafe: 'coffee_brew', kroeg: ['bar_pour', 'bar_bottle_open'], restaurant: 'bar_glass_clink', _: 'bar_glass_clink' },
};
// een lijst is om de beurt (n: de seconde van het spel), zodat een rondje bestellen niet steeds hetzelfde klinkt
export function counterSfx(spotId, sub, n = 0) { const t = COUNTER_SFX[spotId]; const k = t ? (t[sub] || t._) : null; return Array.isArray(k) ? k[n % k.length] : k; }
function counterSound(w, hit, plan) { const k = counterSfx(hit.s.id, plan.sub, Math.floor(S.time)); if (k) sfxEvent(w, k, hit.x, hit.y); }

// the counter of a pand the player owns is its management (the Bezit hook), not a shop
function managedAt(hit) {
  if (!['kopen', 'bestellen', 'balie'].includes(hit.s.id)) return null;
  let m = null;
  try { m = S.hooks.owned(hit.ls.b) ? S.hooks.manage(hit.ls.b, hit.ls.plan) : null; } catch (e) { m = null; }
  return m && typeof m.run === 'function' ? m : null;
}

// #1556: de lift of de trap van een flat. De huidige verdieping gaat weg en de volgende komt ervoor in de plaats, in een keer (een vloer is
// een gang met deuren: een paar ms, onder de 8 van eis 2, gemeten in scripts/interiorflat_test.mjs); de speler staat bij de lift of de trap
// van de nieuwe vloer, op zijn hoogte. Er staat steeds één verdieping in de scene. Lokaal per speler.
// 19-12: met apt (een deur { number, name, side, v } van de gang) komt het appartement achter die deur in plaats van de gang, en via 'gang'
// gaat de speler terug naar de gang, voor de deur waar hij uitkwam (number).
function switchFlatFloor(w, ls, to, via, apt = null, number = 0) {
  const base = S.plans.get(ls.b);
  if (!base || !base.ok) return false;
  const floors = base.plan.flatFloors || 1;
  const floorPlan = to === 0 ? base.plan : flatFloorPlan(base.plan, to, floors);
  const plan = apt && floorPlan ? apartmentPlan(base.plan, to, apt, floorPlan.layout.flat ? floorPlan.layout.flat.doors.length : 4) : floorPlan;
  if (!plan) return false;
  const t0 = performance.now();
  if (S.inside === ls) S.inside = null; // (geen 'leave': de speler blijft in het pand)
  drop(w, ls);
  const nls = build(w, { b: ls.b, plan });
  if (!nls) return false;
  S.live.set(ls.b, nls);
  S.inside = nls;
  const L = plan.layout, at = (number && L.use.find((u) => u.id === 'aanbellen' && u.number === number)) || L.use.find((u) => u.id === via) || L.use.find((u) => u.id === (via === 'trap' ? 'trapop' : 'trap')) || L.use.find((u) => u.id === 'lift') || L.use[0];
  const p = hoofdspeler(w);
  if (p && at) {
    const [x, y] = toWorld(plan.frame, at.u, at.v);
    p.x = x; p.y = y; p.gz = nls.ground; p.z = 0; if (Number.isFinite(p.vz)) p.vz = 0;
  }
  const ms = performance.now() - t0;
  if (ms >= HITCH_MS) hitchlog.note('interieur: verdieping wisselen', ms);
  w.interiorFloorLabel = apt ? deurTekst(apt) : floorLabel(to, floors);
  nls.room = roomCode(to, apt ? apt.number : 0); // Samen spelen: de kamer-/verdiepingscode van de snapshot (multiplayerroom.js)
  if (w.audioEvents && w.audioEvents.length < 64) w.audioEvents.push({ kind: 'fx', name: via === 'lift' ? 'elevator_ding' : via === 'trap' || via === 'trapop' ? 'stairs_steps' : 'door_open', x: p ? p.x : 0, y: p ? p.y : 0 });
  return true;
}
// Mag de speler door deze voordeur (een 'aanbellen'-plek van de gang)? Eigen pand, opdracht of verhaal, Alle deuren open, of net aangebeld
// en de bewoner laat je binnen (aptAccess, vast per deur en uur). asked: telt het aanbellen van nu mee.
function aptOpenFor(ls, s, asked) {
  const base = S.plans.get(ls.b), seed = base && base.plan ? base.plan.seed : ls.plan.seed;
  let own = false;
  try { own = !!S.hooks.owned(ls.b); } catch (e) { own = false; }
  const rang = S.rang && S.rang.b === ls.b && S.rang.number === s.number && S.time - S.rang.t < 30;
  const always = !!homeAlwaysOpenReason(ls.b);
  const acc = ls.plan.layout.flat && ls.plan.layout.flat.hotel ? hotelAccess(seed, ls.flatFloor || 0, s.number, { always: always || own }) : aptAccess(seed, ls.flatFloor || 0, s.number, hourNow, { own, always, asked: asked || rang });
  if (!acc.open && S.world && appartementOpen(S.world, aptSeed(seed, ls.flatFloor || 0, s.number))) return { open: true, why: 'ingebroken' };
  return acc;
}
// De inbraak op een verdieping (#1401): aan de gang het slot van een dichte voordeur, binnen de bewoner, de buit en de politie.
function flatInbraak(w, ls, dt, onFoot) {
  if (ls.plan.flatApt) {
    if (!appartementOpen(w, ls.plan.seed)) return;
    inbraakAppartement(w, ls, hourOf(w));
    inbraakTik(w, ls, dt, { onFoot, dd: 99, inside: true, uur: hourOf(w), ready: ready(w), grid: () => inbraakGrid(ls), combat: combatApi });
    return;
  }
  if (!ls.plan.layout.flat) return;
  const p = hoofdspeler(w), base = S.plans.get(ls.b);
  let deur = null, bd = 1.7;
  for (const s of ls.plan.layout.use) {
    if (s.id !== 'aanbellen' || !onFoot || !p) continue;
    const [x, y] = toWorld(ls.plan.frame, s.u, s.v), d = Math.hypot(p.x - x, p.y - y);
    if (d < bd && !aptOpenFor(ls, s, false).open) { bd = d; deur = { x, y, number: s.number, seed: aptSeed(base && base.plan ? base.plan.seed : ls.plan.seed, ls.flatFloor, s.number) }; }
  }
  if (inbraakGangTik(w, deur, dt)) {
    const door = ls.plan.layout.flat.doors.find((d) => d.number === deur.number);
    if (door) switchFlatFloor(w, ls, ls.flatFloor, 'gang', door);
  }
}
// de tekst bij de lift, de trap en de bel van een flat (null: de gewone tekst van PROMPT)
function flatPrompt(hit) {
  const { ls, s } = hit, floors = ls.plan.flatFloors || 1;
  if (s.id === 'lift' && floors > 1) {
    const k = liftKeuze();
    return k == null ? { label: 'Lift', sub: 'Kies een verdieping' } : { label: 'Rijden', sub: `Naar ${floorLabel(k, floors).toLowerCase()}. {R}: andere verdieping` };
  }
  if (s.id === 'trap' && floors > 1) return stairPrompt(ls.flatFloor || 0, floors);
  if (s.id === 'trapop' && floors > 1) return { label: 'Trap op', sub: `Naar de ${Math.min(floors - 1, (ls.flatFloor || 0) + 1)}e verdieping` };
  if (s.id === 'aanbellen') return aptOpenFor(ls, s, false).open ? { label: 'Naar binnen', sub: deurTekst(s) } : { label: s.name ? 'Aanbellen' : 'Kloppen', sub: `${deurTekst(s)}. {F}: slot openmaken` };
  if (s.id === 'gang') return { label: 'Naar de gang', sub: ls.plan.label || '' };
  return null;
}
function useSpot(w, hit) {
  if (hit.s.id === 'buit') return inbraakBuitNeem(w, hit.ls, hit.s); // #1401
  const mg = managedAt(hit);
  if (mg) { mg.run(w); return true; }
  const { ls, s } = hit, plan = ls.plan, seed = plan.seed;
  const n = Math.floor(S.time);
  switch (s.id) {
    case 'lift': { // #1556: het liftpaneel: eerst openen, dan naar de gekozen verdieping
      const floors = plan.flatFloors || 1;
      if (floors < 2) return false;
      const to = liftGebruik(ls.b, ls.flatFloor || 0, floors, hit.x, hit.y);
      if (to == null) return true;
      return switchFlatFloor(w, ls, to, 'lift');
    }
    case 'trap': { // #1556: de trap een verdieping lager
      const floor = ls.flatFloor || 0, floors = plan.flatFloors || 1;
      if (floors < 2) return false;
      return switchFlatFloor(w, ls, stairTarget(floor), s.id);
    }
    case 'trapop': { // 19-12: de trap ook omhoog (alle verdiepingen onderling bereikbaar met trap en lift)
      const floor = ls.flatFloor || 0, floors = plan.flatFloors || 1;
      if (floor + 1 >= floors) return false;
      return switchFlatFloor(w, ls, floor + 1, 'trap');
    }
    case 'aanbellen': { // #1556: de bel bij een voordeur; 19-12: open (eigen, opdracht, verhaal, Alle deuren open, of de bewoner laat je binnen) -> naar binnen
      const acc = aptOpenFor(ls, s, false);
      const door = ls.plan.layout.flat ? ls.plan.layout.flat.doors.find((d) => d.number === s.number) : null;
      if (acc.open && door) return switchFlatFloor(w, ls, ls.flatFloor || 0, 'gang', door);
      sfxEvent(w, 'door_bell_ring', hit.x, hit.y);
      S.rang = { b: ls.b, number: s.number, t: S.time };
      const asked = aptOpenFor(ls, s, true);
      say(w, `${deurTekst(s)}. ${['binnen', 'leeg', 'nacht', 'bezet', 'schoonmaak'].includes(asked.why) ? ACCESS_LINES[asked.why] : bellLine(seed, s.number, n)}`);
      return true;
    }
    case 'gang': { // 19-12: uit het appartement terug naar de gang, voor de eigen voordeur
      if (!plan.flatApt) return false;
      return switchFlatFloor(w, ls, ls.flatFloor || 0, 'gang', null, plan.flatApt);
    }
    case 'kopen': case 'bestellen': {
      const gameShop = gameShopOf(ls.b);
      if (gameShop && openShopFromInterior(w, gameShop)) return true;
      // a clothing interior without a shop of the game: the same stock and menu as a clothing shop (epic Kleding, round 4)
      if (s.id === 'kopen' && plan.sub === 'kleding' && openClothingCounter(w, 'kleding|' + seed, 'Kledingwinkel')) return true;
      const prod = productFor(plan.kind, plan.sub);
      if (!prod) { say(w, NOT_FOR_SALE); return true; }
      noteMoney('Winkels');
      const r = buyProduct(w, prod);
      if (r.ok && s.id === 'bestellen' && w.audioEvents && w.audioEvents.length < 64) w.audioEvents.push({ kind: 'fx', name: 'horeca_hap', x: hit.x, y: hit.y });
      if (!r.ok) say(w, r.why === 'vol' ? FULL(prod.item) : TOO_POOR(prod.item, prod.price, w.money));
      else {
        if (r.drunk > 0) addDrunk(w, r.drunk); // #1460: een pilsje in de kroeg
        w.kassaKlik = true; counterSound(w, hit, plan); say(w, BOUGHT(prod.item, prod.price) + (r.healed ? ` +${Math.round(r.healed)} gezondheid` : ''));
        const kent = clerkKnows(w, plan);
        if (kent) say(w, kent);
      }
      return true;
    }
    case 'passen': {
      // the fitting room (epic Kleding, round 4): try on the stock of this shop, your own wardrobe, save an outfit, the curtain sounds
      const gameShop = gameShopOf(ls.b);
      if (gameShop && gameShop.type !== 'kleding' && openShopFromInterior(w, gameShop)) return true;
      if (openFittingRoom(w, gameShop && gameShop.type === 'kleding' ? gameShop : 'kleding|' + seed, hit.x, hit.y)) return true;
      say(w, FITTING[n % FITTING.length]);
      return true;
    }
    case 'kappen': {
      const gameShop = gameShopOf(ls.b);
      if (gameShop && openShopFromInterior(w, gameShop)) return true;
      if (openHairCounter(w, 'Kapsalon')) return true; // #1525: a salon in a building cuts hair too (same menu as the barber of the game)
      sfxEvent(w, ['scissors_snip', 'hair_clipper', 'hairdryer_blast'][n % 3], hit.x, hit.y);   // SFX ronde 6: de kapper knipt, trimt of föhnt, om de beurt
      say(w, HAIRCUT[n % HAIRCUT.length]);
      return true;
    }
    case 'balie': {
      const gameShop = gameShopOf(ls.b);
      if (gameShop && openShopFromInterior(w, gameShop)) return true; // a garage or workshop of the game: its own menu (tuning, repair, paint)
      // a gym sells its day card at the desk (round 4); price and effect from the product table, money of the player himself (#429)
      const deskSub = plan.sub || (plan.kind === 'garage' ? 'werkplaats' : null); // a garage without a variant is a workshop
      const dayCard = DESK_SUBS.has(deskSub) ? productFor(plan.kind, deskSub) : null;
      if (dayCard) {
        noteMoney('Winkels');
        const r = buyProduct(w, dayCard);
        if (!r.ok) say(w, r.why === 'vol' ? FULL(dayCard.item) : TOO_POOR(dayCard.item, dayCard.price, w.money));
        else { w.kassaKlik = true; S.sfx(w, 'shop_buy_coins', hit.x, hit.y); say(w, BOUGHT(dayCard.item, dayCard.price) + (r.healed ? ` +${Math.round(r.healed)} gezondheid` : '')); }
        return true;
      }
      say(w, clerkKnows(w, plan) || clerkLine(plan.kind, seed, n, plan.sub));
      return true;
    }
    case 'kaars': say(w, CHURCH_CANDLE[n % CHURCH_CANDLE.length]); return true;
    case 'infobord': say(w, plan.info || NOT_FOR_SALE); return true; // 28-11: the text of the info board (interiorplaces.js)
    case 'kaartje': say(w, TICKET_LINES[n % TICKET_LINES.length]); return true;
    case 'lezen': say(w, LEZEN[n % LEZEN.length]); return true;
    case 'rondkijken': say(w, homeLine(plan.style, residentOf(plan), seed, n)); return true;
    default: return false;
  }
}

// who lives here: the first resident of the layout (grandmother, farmer or resident), for what is said when you look around
const residentOf = (plan) => { const q = plan.layout && plan.layout.npc.find((n) => n.role === 'oma' || n.role === 'boer' || n.role === 'bewoner'); return q ? q.role : null; };

export function tryInteriorInteract(w) {
  if (!w || !w.input || !S.inside || !ready(w)) return false;
  if (!(w.input.wasPressed('e') || w.input.wasPressed('f'))) return false;
  const hit = nearSpot(w);
  if (!hit) return false;
  w.input.consume('e'); w.input.consume('f');
  return useSpot(w, hit);
}

export function initInteriors(w) {
  S.world = w;
  setInteriorCensusSource(interiorCensus);
  setShopInteriorCheck(markerHasInterior);
  setShopEntrySource(shopEntryAt);
  setCounterLookup(counterEntryNear);
  setAlwaysOpenSource(() => getSettings().winkelsAltijdOpen === true);
  setAllDoorsSource(() => getSettings().alleDeurenOpen === true); // 19-12: ook de appartementen en woningen van anderen
  setGameShopSource((b) => { const ls = S.live.get(b); if (!ls) return !!gameShopOf(b); if (ls.gameShop === undefined) ls.gameShop = !!gameShopOf(b); return ls.gameShop; });
  goalBuildings.clear();
  setHorecaInteriorCheck(markerHasInterior);
  for (const ls of [...S.live.values()]) drop(w, ls);
  if (S.job) cancelJob(S.job.b);
  if (S.planJob) { S.planJob.h.cancel(); S.planJob = null; }
  S.inside = null;
  S.spots = null;
  S.time = 0;
  S.scan = 0;
  if (!S.camSource) {
    S.camSource = true;
    // eis 3: de programma's van de kamers en de deur-cues compileren bij het laden, niet bij de eerste deur
    try { queueWarmupObject(buildInteriorWarmup); queueWarmupObject(buildDoorCueWarmup); queueWarmupObject(buildStructureWarmup); } catch (e) { devWarn('interiors.warmup', e); }
    // the camera collides with the walls and the ceiling of the room the player is in, so it stays inside
    addCamTargetSource((px, py, list) => { if (S.inside) list.push(camOccluder(S.inside)); });
  }
  // dying or being arrested puts the player elsewhere: drop() happens by distance on the next scan
}

// Binnenspawn (spawnbinnen.js, docs/SPAWN-BINNEN-22-11.md): a home that is a pand with an ordinary interior (a bought house, Bezit/Homebase). The room is
// built now, at once and whatever the distance (the load screen waits on it), and the spot in the hall is returned: walkable, clear of
// furniture, the door reachable, looking at the front wall. null when the pand has no interior or no spot (the caller then stays
// outside, in front of the door). The player is set there by the caller; scan() keeps the room alive because he stands in it.
export function binnenplekInPand(w, b) {
  const rec = b && planReady(b) ? planOf(b) : null;
  if (!rec || !rec.ok) return null;
  const sp = chooseHomePropertySpawn(rec.plan);
  if (!sp || !pandSpawnOk(rec.plan, sp).ok) return null;
  if (!S.live.has(b)) {
    cancelJob(b);
    const ls = build(w, rec);
    if (!ls) return null;
    S.live.set(b, ls);
  }
  return sp;
}

export const INTERIOR_KIND = {
  id: BRON,
  init: initInteriors,
  slot: 'uitje',
  interact: tryInteriorInteract,
  tickPhase: 'world',
  tick: updateInteriors,
};
