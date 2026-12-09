// The context of one tick for atcflow.observe() (29-11): what the player's craft does, read from the world. Pure (no DOM, no audio),
// so scripts/atc_test.mjs can drive it with a made-up world. It only reads the plane, the heli and the balloon; it never changes them.
import { TUNING } from './atcflow.js';

const TRAFFIC = [120, 600]; // m: other craft this near are worth a call

function craftOf(w, p) {
  if (w.balloonRide && w.balloonRide.craft) return { kind: 'balloon', v: w.balloonRide.craft };
  const v = p && p.inVehicle;
  if (v && v.isPlane && !v.wrecked) return { kind: 'plane', v };
  if (v && v.isHeli && !v.wrecked) return { kind: 'heli', v };
  return { kind: null, v: null };
}

function trafficNear(w, v) {
  const near = (o) => { const d = Math.hypot(o.x - v.x, o.y - v.y); return d >= TRAFFIC[0] && d <= TRAFFIC[1]; };
  let balloon = false, heli = false, plane = false;
  for (const b of w.balloonCrafts || []) if (b !== v && near(b)) { balloon = true; break; }
  for (const o of w.vehicles || []) {
    if (o === v || o.wrecked || o.sinking) continue;
    if (o.isHeli && !heli && near(o)) heli = true;
    else if (o.isPlane && !plane && near(o)) plane = true;
  }
  return { balloon, heli, plane };
}

// pos: Map id -> { x, y } of the stations that exist in this world (atc.js stationPositions); heliVariant: the running heli run's variant.
export function buildContext(w, p, pos, heliVariant = null) {
  const { kind, v } = craftOf(w, p);
  if (!kind || !v) return { kind: null };
  const gh = w.map && typeof w.map.groundHeightAt === 'function' ? w.map.groundHeightAt(v.x, v.y, 0) : (v.groundZ || 0);
  const stations = [];
  for (const [id, at] of pos) stations.push({ id, d: Math.hypot(at.x - v.x, at.y - v.y) });
  const home = stations.find((s) => s.id === 'eelde');
  const wx = w.weather && w.weather.active ? w.weather.intensity || 0 : 0;
  const tr = trafficNear(w, v);
  return {
    kind,
    onGround: kind === 'balloon' ? !!v.onGround : v.onGround !== false,
    speed: Math.abs(v.speed || 0),
    agl: kind === 'balloon' ? Math.max(0, v.z || 0) : Math.max(0, (v.z || 0) - gh), // the balloon's z is already above the ground (balloonflight.js)
    vz: Number.isFinite(v.vz) ? v.vz : 0,
    throttle: v.throttle || 0,
    stalled: !!(v.plane && v.plane.stalled),
    stations,
    nearStation: stations.some((s) => s.d < TUNING.lowNearStationM),
    homeD: home ? home.d : 1e9,
    stormy: wx > 0.7,
    rain: wx > 0.15,
    trafficBalloon: tr.balloon, trafficHeli: tr.heli, trafficPlane: tr.plane,
    heliRunVariant: kind === 'heli' ? heliVariant : null,
    balloonRide: kind === 'balloon',
  };
}
