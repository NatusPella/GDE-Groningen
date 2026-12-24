// The live side of the mission map layers (issue #180): reads the running
// mission from the modules that own it, hands the snapshot to missionmap.js
// and keeps the result for the frame, so the minimap and the full map ask
// once. Thin on purpose; the rules are in missionmap.js (tested).
import { TIPS, tipOnce } from './policetips.js';
import { buildMissionLayer, layerNotices, escapeSpot, heliZones } from './missionmap.js';
import { getHelipads } from './heliflight.js';
import { wantedPhase } from './wantedstate.js';
import { getPigeonFlight, getPigeonThreats } from './pigeonmode.js';
import { getPigeonSpotsForRender } from './pigeonspots.js';
import { getHeliRunMarks } from './helirun.js';
import { getKartMapState } from './kartbaan.js';
import { getUserWaypoint } from './routing.js';
import { getGaragesForRender } from './garages.js';
import { showCard } from './hudcards.js';
import { bridgesAhead, movableBridgeMarks } from './boatahead.js';
import { getMovableBridges, secondsToOpen } from './movablebridges.js';
import { getSharedNet, nearestOnNet } from './vaarnet.js';
import { getServiceMapState } from './machinist.js';
import { clearanceOver, waterAt, airDraftOf } from './waterlevels.js';
import { hoofdspeler } from './players.js';
import { chaserMarkers } from './chaserlook.js';

let cache = { at: -1, world: null, layer: null };
let prevLayer = null;
let seen = new Set();
let seenMission = null;

const PIGEON_TARGETS = 3;

function snapshot(world) {
  const p = hoofdspeler(world);
  const player = { x: p.x, y: p.y, angle: p.angle, speed: p.inVehicle ? Math.abs(p.inVehicle.speed || 0) : 0 };
  const s = { player };
  const m = world.mission;
  if (m && m.phase === 'active' && m.marker) {
    s.mission = {
      type: m.type, label: m.label, phase: m.phase, marker: m.marker, waypoints: m.remainingWaypoints || [],
      distance: m.distanceToMarker, wpIndex: m.wpIndex, race: !!world.race,
    };
  }
  const wp = getUserWaypoint();
  if (wp) s.goal = { x: wp.x, y: wp.y, name: wp.name };

  const kart = getKartMapState();
  if (kart) s.kart = kart;
  const fl = getPigeonFlight();
  if (fl) {
    const targets = getPigeonSpotsForRender().map((q) => ({ x: q.x, y: q.y, label: q.name || 'Voerplek', d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d).slice(0, PIGEON_TARGETS);
    s.pigeon = { targets, threats: getPigeonThreats(), noFly: heliZones(getHelipads()) };
  }
  const sj = world.sideJob;
  if (sj && sj.active && sj.bus) s.bus = sj.bus;
  // a boat under way: the bridges ahead and whether this boat fits under them
  const boat = p.inVehicle && p.inVehicle.isBoat ? p.inVehicle : null;
  if (boat) {
    const level = (w) => (w ? w.level : undefined);
    const movable = getMovableBridges();
    // a bridge deck (movable or not) under the boat's heading is one list: the movable ones go to their own icon, the fixed ones are only a warning when too low
    const fixed = bridgesAhead(boat, (x, y) => clearanceOver(world.map, x, y, level(waterAt(world.map, x, y)))).filter((q) => !movable.some((m) => Math.hypot(m.x - q.x, m.y - q.y) < m.len / 2 + 25));
    // movable bridges that lie on a sailing route (the vaarnet) get the icon, not every one in range
    const net = getSharedNet();
    const onRoute = (m) => { if (!net) return true; if (m._onRoute === undefined) m._onRoute = !!nearestOnNet(net, m.x, m.y, 60); return m._onRoute; };
    s.boat = { airDraught: airDraftOf(boat), x: boat.x, y: boat.y, bridges: fixed, movable: movableBridgeMarks(movable, boat, { onRoute, secondsToOpen }) };
  }
  const train = getServiceMapState(world);
  if (train) s.train = train;
  const hm = getHeliRunMarks();
  if (hm) s.heli = { rings: hm.rings, pad: hm.pad, balloon: hm.balloon };

  const chasers = s.mission ? chaserMarkers(world.vehicles) : []; // Jelles limo's als gevaar op de kaart (chaserlook.js)
  if (chasers.length) s.chasers = chasers;
  const phase = wantedPhase(world);
  if (phase !== 'rustig') {
    const pol = world.police;
    const units = [];
    for (const v of world.vehicles || []) if (v.isPolice && !v.hijacked && !v.wrecked) units.push({ x: v.x, y: v.y, kind: 'police' });
    const ok = pol && pol.searching && pol.searchCenter && pol.searchRadius > 0;
    const search = ok ? { x: pol.searchCenter.x, y: pol.searchCenter.y, r: pol.searchRadius } : null;
    s.wanted = { stars: world.wanted, phase, units, search, escape: escapeSpot(search, player) };
  }
  // help on the way, only while a mission runs: the nearest garage
  if (s.mission) {
    const g = getGaragesForRender().map((q) => ({ x: q.x, y: q.y, label: q.name || 'Garage', kind: 'garage', d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d)[0];
    if (g && g.d < 600) s.aids = [g];
  }
  return s;
}

// The layer of this frame, or null when nothing mission-like runs.
export function getMissionLayer(world) {
  if (!hoofdspeler(world)) return null;
  const now = performance.now();
  if (cache.world === world && now - cache.at < 100) return cache.layer;
  let layer = null;
  try { layer = buildMissionLayer(snapshot(world)); } catch { layer = null; }
  cache = { at: now, world, layer };
  return layer;
}

// De politiekaart is alleen uitleg: één keer per speler per fase. Daarna komt er geen kaart meer, want de sterren met oog,
// de doelbalk en het gebied op de kaart zeggen het al (ADR 0096).
function wantedBody(c) {
  if (!/^mm-wanted-/.test(c.key || '')) return c.body;
  return tipOnce(/^mm-wanted-zoeken/.test(c.key) ? TIPS.kaartZoek : TIPS.kaartAchter, c.body);
}

// Once a frame from one place (the minimap): the notices of a layer change.
export function updateMissionNotices(world, layer) {
  const id = world.mission && world.mission.phase === 'active' ? world.mission.index : null;
  if (id !== seenMission) { seenMission = id; seen = new Set(); }
  for (const c of layerNotices(prevLayer, layer, hoofdspeler(world), seen)) {
    const body = wantedBody(c);
    if (body || !/^mm-wanted-/.test(c.key || '')) showCard(world, { kind: c.kind, title: c.title, body, key: c.key, voice: false });
  }
  prevLayer = layer;
}
