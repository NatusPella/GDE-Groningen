import { hoofdspeler } from './players.js';
// De colonne van akte 5 (M23): de vrienden van Oma rijden achter de speler aan naar de Grote Markt.
// Elke bondgenoot is een gewoon AI-voertuig dat via aiOpts.goal een stip op het spoor van de speler
// volgt (zelfde mechaniek als de achtervolgingen van missions.js, maar omgekeerd: jij bent de leider).
// Valt iemand te lang te ver achter, dan valt de colonne uiteen. Jelles limo probeert een
// bondgenoot af te snijden; wie geraakt wordt, verliest vaart en moet inhalen.
// De afstandsregels staan in convoyrules.js (puur, scripts/convoy_test.mjs).
import { spawnVehicleOnRoad, usableRoadPoint, TRACTOR_MODEL, MOPED_MODEL } from './vehicle.js';
import { dist } from './util.js';
import { CONVOY, pushTrail, trailGoal, lagStep } from './convoyrules.js';
import { markChaser, roleSpec } from './chaserlook.js';

export { CONVOY };
const LIMO_UNSTICK_S = 4;

// The vehicles of Oma's friends: name for the messages, kind and model for the spawn.
// (a function: vehicle.js is part of an import cycle with the missions, so its models are not there yet when this module loads)
const colonneMembers = () => [
  { name: 'Geesje', kind: 'scooter', model: { ...MOPED_MODEL, color: '#d9739b' } },
  { name: 'Wubbo', kind: 'bus' },
  { name: 'Tinus', kind: 'car', model: { ...TRACTOR_MODEL, color: '#2f5fa8' } },
  { name: 'Kapitein Klaas', kind: 'car', model: { name: 'truck', len: 7.2, wid: 2.0, maxSpeed: 17, accel: 4.5, brake: 10, turnRate: 1.6, color: '#7a5a3a' } },
  { name: 'Berend', kind: 'car', model: { name: 'wagon', len: 4.8, wid: 1.9, maxSpeed: 26, accel: 6, brake: 14, turnRate: 2.4, color: '#c9b18a' } },
  // F3n (#1460): allebei op één e-fatbike (zoals overal in het verhaal), opgevoerd tot het tempo van de trekker. Een willekeurige
  // gewone fiets haalde 5,5 m/s: bij elke leider die harder reed dan fietstempo viel de colonne na een paar honderd meter uiteen
  { name: 'Durk en Douwe', kind: 'bike', model: { name: 'bike', fat: true, len: 1.95, wid: 0.62, maxSpeed: 11, accel: 4.6, brake: 6.5, turnRate: 3.8, color: '#20221f', rider: '#8a3a1f' } },
];

function spawnMember(world, spec, near, angle, back) {
  const map = world.map;
  const rp = map.nearestRoadPoint(near.x - Math.cos(angle) * back, near.y - Math.sin(angle) * back, 80, true);
  if (!rp || !rp.road) return null;
  // F3n (#1460): in de rijrichting van de leider. Een willekeurige kant op reed de helft eerst weg naar de volgende kruising om te
  // keren (100 m achterop in de eerste tien tellen: "raakt achterop" bij de start, en bij 170 m viel de colonne al uiteen)
  const make = (at) => spawnVehicleOnRoad(map, at.road, false, Math.random, spec.kind === 'bike', spec.kind === 'bus', at, spec.kind === 'scooter', spec.model || null, angle);
  let v = make(rp);
  v.missionCar = true;
  // F3n: op een weg waar hij mag rijden. De vrachtwagen van Kapitein Klaas stond op het erfpad (4 m) bij Tinus' schuur, vond
  // nergens een route heen en draaide daar rondjes op de plaats
  const ok = usableRoadPoint(v, map, rp.x, rp.y, 80);
  if (ok && ok.road !== rp.road) { v = make(ok); v.missionCar = true; }
  v.convoyMember = true;
  v.label = spec.name;
  // F3n (#1460): de vrienden rijden mee, ze jagen niet: geen chase (die slaat voorrang, lichten en het oplossen van een patstelling
  // over, en dan stonden de bus, Berend en de fatbike elkaar in de Atlasstraat voorgoed in de weg), wel hun eigen tempo
  v.aiOpts = { cruise: 10 };
  world.vehicles.push(v);
  return v;
}

export function startConvoy(world, specs = colonneMembers(), lead = hoofdspeler(world)) {
  const p = lead;
  const state = { members: [], trail: [{ x: p.x, y: p.y }], t: 0, limo: null, cutT: 0, cuts: 0, said: false };
  specs.forEach((spec, i) => {
    const v = spawnMember(world, spec, p, p.angle, 14 + i * 12);
    if (v) state.members.push({ spec, v, lagT: 0, warned: false });
  });
  return state;
}

// Jelle's limo: an AI car that heads for the middle of the column.
export function spawnLimo(world, state, lead = hoofdspeler(world)) {
  const p = lead;
  const a = p.angle + Math.PI / 2;
  const rp = world.map.nearestRoadPoint(p.x + Math.cos(a) * 120 + Math.cos(p.angle) * 60, p.y + Math.sin(a) * 120 + Math.sin(p.angle) * 60, 100, true);
  if (!rp || !rp.road) return null;
  const v = spawnVehicleOnRoad(world.map, rp.road, false, Math.random, false, false, rp, false,
    { ...roleSpec('limoColonne').model }); // model 'trekkerlimo': 'limo' bestaat niet en werd een gewone hatchback (chaserlook.js)
  v.missionCar = true;
  v.label = 'Jelles limo';
  v.aiOpts = { chase: true, cruise: 17 };
  markChaser(v, 'limoColonne');
  world.vehicles.push(v);
  state.limo = v;
  return v;
}

// Per frame. Returns { split: name } when the column falls apart, else null. `say(text)` shows a message.
// `lead` is the group member the column follows (#525): the host by default, or a guest driving the mission car.
export function updateConvoy(dt, world, state, say = () => {}, leadActor = null) {
  const p = leadActor || hoofdspeler(world);
  const lead = p.inVehicle || p;
  state.t += dt;
  pushTrail(state.trail, lead.x, lead.y);
  const speed = Math.abs(lead.speed || 0);
  state.members.forEach((m, i) => {
    const v = m.v;
    if (!world.vehicles.includes(v) || v.wrecked) return;
    const g = trailGoal(state.trail, i);
    if (g && world.time - (m.goalAt || 0) > 1.2) {
      m.goalAt = world.time;
      v.aiOpts = { goal: { x: g.x, y: g.y }, cruise: Math.max(8, Math.min(speed * 1.08 + 2, v.model.maxSpeed * 0.9)) };
    }
    const r = lagStep(m, dist(v.x, v.y, lead.x, lead.y), dt);
    if (r.warn) say(`${m.spec.name} raakt achterop. Even wachten.`);
    if (r.split) { state.splitBy = m.spec.name; }
  });
  if (state.limo && world.vehicles.includes(state.limo)) {
    const mid = state.members[Math.floor(state.members.length / 2)];
    if (mid) state.limo.aiOpts = { goal: { x: mid.v.x, y: mid.v.y }, chase: true, cruise: 17 };
    // F3n (#1460): de limo en een lid naast elkaar, allebei wachtend op de ander (de limo jaagt en lost geen patstelling op): na
    // LIMO_UNSTICK_S laten ze elkaar even voorgaan. Zonder dit stond de hele colonne daarna voorgoed stil (de leider wacht op wie achter is)
    for (const m of state.members) {
      const a = m.v, b = state.limo;
      if (dist(a.x, a.y, b.x, b.y) > 10 || (a.stillFor || 0) < LIMO_UNSTICK_S || (b.stillFor || 0) < LIMO_UNSTICK_S) continue;
      a.ignoreId = b.id; a.ignoreUntil = world.time + 3;
      b.ignoreId = a.id; b.ignoreUntil = world.time + 3;
    }
    state.cutT -= dt;
    for (const m of state.members) {
      if (state.cutT > 0) break;
      if (dist(m.v.x, m.v.y, state.limo.x, state.limo.y) < CONVOY.cutRange) {
        m.v.speed *= 0.25;
        state.cutT = CONVOY.cutEvery;
        state.cuts++;
        say(`Jelles limo snijdt ${m.spec.name} af.`);
      }
    }
  }
  return state.splitBy ? { split: state.splitBy } : null;
}

// How many members are close enough to count as "bij elkaar".
export function convoyStatus(world, state, leadActor = null) {
  const p = leadActor || hoofdspeler(world);
  const lead = p.inVehicle || p;
  const total = state.members.length;
  const near = state.members.filter((m) => dist(m.v.x, m.v.y, lead.x, lead.y) < CONVOY.warnGap).length;
  return { total, near };
}

export function disposeConvoy(world, state) {
  if (!state) return;
  for (const o of [...state.members.map((m) => m.v), state.limo]) {
    if (!o) continue;
    o.missionCar = false;
    o.convoyMember = false;
    o.aiOpts = null;
    const i = world.vehicles.indexOf(o);
    if (i >= 0 && o.driver !== 'player') world.vehicles.splice(i, 1);
  }
  state.members = [];
  state.limo = null;
}

