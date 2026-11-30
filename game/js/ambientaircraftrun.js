// Ambient luchtverkeer aan de wereld (29-11): de lijm tussen de pure planner (ambientaircraft.js) en het spel. Elk beeld wordt uit de spelklok bepaald
// welke toestellen er nu zijn (hoogstens 1 tot 3 binnen kijkafstand, op Laag 1) en gaan ze als lichtgewicht 'voertuigen' in world.ambientAircraft: geen
// echte Vehicle (geen botsing, geen instappen, geen verkeer), maar met dezelfde velden als een vliegtuig, zodat het gestel (planegear.js), de lichten
// (aircraftlights3d.js) en het geluid (sfx/aircraft.js) ze gewoon kunnen lezen. Geen netwerkbericht: host en gast rekenen hetzelfde uit de klok.
import { planDay, activeAt, worldR, zonesFrom, suppressedAll, runwayBlocked, parkedObstacles, CRAFT } from './ambientaircraft.js';
import { hoofdspeler } from './players.js';
import { getSettings } from './settings.js';
import { helipadInfo } from './skyprops.js';

import { devWarn } from './devwarn.js';
const recs = new Map();
let anchorsFor = null, anchors = null;

// gas per stuk van de vlucht (voor de rotor en het motorgeluid)
const THROTTLE = { taxi: 0.12, hold: 0.1, roll: 1, climb: 0.95, crosswind: 0.8, downwind: 0.6, base: 0.4, final: 0.35, flare: 0.15, rollout: 0.05, taxioff: 0.12, depart: 0.85, inbound: 0.6, cruise: 0.6, orbit: 0 };

let sinceAnchors = 99;
function anchorsOf(world, dt) {
  sinceAnchors += dt || 0;
  if (anchorsFor === world.planeVelden && anchors && anchors.map === world.map && sinceAnchors < 3) return anchors;
  sinceAnchors = 0;
  anchorsFor = world.planeVelden;
  const velden = world.planeVelden || [];
  const e = velden.find((v) => v.id === 'eelde' && v.strip);
  const gh = (x, y) => (world.map && world.map.groundHeightAt ? world.map.groundHeightAt(x, y, 0) : 0) || 0;
  let rwy = null;
  if (e) {
    const s = e.strip;
    const mx = s.x + Math.cos(s.heading) * s.length / 2, my = s.y + Math.sin(s.heading) * s.length / 2;
    rwy = { x: s.x, y: s.y, heading: s.heading, length: s.length, width: s.width || 34, gz: gh(mx, my) };
  }
  const pad = world.map ? helipadInfo(world.map) : null;
  anchors = {
    map: world.map, rwy,
    stad: pad ? { x: pad.x, y: pad.y } : null,
    velden: velden.filter((v) => v.id !== 'eelde' && Number.isFinite(v.x)).map((v) => ({ x: v.x, y: v.y, id: v.id })),
  };
  return anchors;
}

export function updateAmbientAircraft(dt, world) {
  if (!world.ambientAircraft) world.ambientAircraft = [];
  const out = world.ambientAircraft;
  out.length = 0;
  if (!world.map || suppressedAll(world)) return;
  const p = hoofdspeler(world);
  if (!p || !Number.isFinite(p.x)) return;
  let quality = 'hoog';
  try { quality = getSettings().quality || 'hoog'; } catch (e) { /* standaard */ devWarn('ambientaircraftrun', e); }
  const ank = anchorsOf(world, dt);
  if (!ank.rwy && !ank.stad) return;
  const plan = planDay(ank, 0);
  const wx = world.weather && world.weather.active ? world.weather.intensity || 0 : 0;
  const night = world.dayNight ? world.dayNight.night || 0 : 0;
  const act = activeAt(plan, worldR(world), { quality, night, rain: wx > 0.1, player: p, zones: zonesFrom(world), blockRunway: runwayBlocked(world, ank.rwy), obstacles: parkedObstacles(world, ank.rwy) });
  const seen = new Set();
  for (const { s, st } of act) {
    const c = CRAFT[s.craft];
    let r = recs.get(s.id);
    if (!r) {
      r = {
        id: `ambient:${s.id}`, ambient: true, isPlane: true, driver: 'ambient', wrecked: false, sinking: false, playerOwned: false,
        model: { name: s.craft, len: c.len, wid: c.wid, maxSpeed: c.maxSpeed, color: s.liv[0], accent: s.liv[1] },
        craft: s.craft, scale: c.scale, wingStretch: c.wingStretch || 1, silent: !c.engine, noLights: s.craft === 'glider', contrail: !!s.contrail, sortie: s.id,
      };
      recs.set(s.id, r);
    }
    r.x = st.x; r.y = st.y; r.z = st.z; r.angle = st.h; r.pitch = st.pitch; r.roll = st.roll;
    r.speed = st.v; r.vx = st.vx; r.vy = st.vy; r.vz = st.vz;
    r.onGround = st.onGround; r.airborne = !st.onGround; r.groundZ = st.z - st.agl;
    r.gear = st.gear; r.flaps = st.ph === 'final' || st.ph === 'flare' ? 2 : 0; r.phase = st.ph;
    r.throttle = c.engine ? THROTTLE[st.ph] ?? 0.6 : 0;
    out.push(r);
    seen.add(s.id);
  }
  for (const k of recs.keys()) if (!seen.has(k)) recs.delete(k);
}

// voor de tests en een proefpagina: alles wissen
export function resetAmbientAircraft() { recs.clear(); anchorsFor = null; anchors = null; sinceAnchors = 99; }
