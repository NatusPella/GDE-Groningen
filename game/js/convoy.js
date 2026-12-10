import { hoofdspeler } from './players.js';
// De colonne van akte 5 (M23): de vrienden van Oma rijden achter de speler aan naar de Grote Markt.
// Elke bondgenoot is een gewoon AI-voertuig dat via aiOpts.goal het spoor van de speler volgt (zelfde
// mechaniek als de achtervolgingen van missions.js, maar omgekeerd: jij bent de leider), met een rubber-band
// als tempo (F3r): wie achter zijn voorganger ligt, sluit aan; wie te dicht zit, wacht.
// Valt iemand te lang te ver achter zijn voorganger, dan valt de colonne uiteen. Jelles limo probeert een
// bondgenoot af te snijden; wie geraakt wordt, verliest vaart en moet inhalen.
// De afstandsregels staan in convoyrules.js (puur, scripts/convoy_test.mjs).
import { spawnVehicleOnRoad, usableRoadPoint, TRACTOR_MODEL, MOPED_MODEL } from './vehicle.js';
import { dist, closestPointOnSegment } from './util.js';
import { CONVOY, pushTrail, trailAlong, trailPointAt, convoyChain, memberCruise, memberTop, lagStep, behindAlong, regroupStep, regroupAlong } from './convoyrules.js';
import { markChaser, roleSpec } from './chaserlook.js';

export { CONVOY };
const LIMO_UNSTICK_S = 4;
// m a regrouped member may stand off the trail: the leader took a street too narrow for the tractor or the bus (3 m in the city),
// then the nearest road it may use (out of sight anyway)
const REGROUP_OFF_M = 50;

// The vehicles of Oma's friends: name for the messages, kind and model for the spawn.
// (a function: vehicle.js is part of an import cycle with the missions, so its models are not there yet when this module loads)
const colonneMembers = () => [
  { name: 'Geesje', kind: 'scooter', model: { ...MOPED_MODEL, color: '#d9739b' } },
  { name: 'Wubbo', kind: 'bus' },
  // F3r (#1460): Tinus' trekker is opgevoerd (hij trekt alles weg wat Jelle neerzet), 12 in plaats van 11 m/s: hij was de traagste
  // van de colonne (9,9 m/s) en de etappe duurde daardoor 13 tot 18 minuten
  { name: 'Tinus', kind: 'car', model: { ...TRACTOR_MODEL, maxSpeed: 12, color: '#2f5fa8' } },
  { name: 'Kapitein Klaas', kind: 'car', model: { name: 'truck', len: 7.2, wid: 2.0, maxSpeed: 17, accel: 4.5, brake: 10, turnRate: 1.6, color: '#7a5a3a' } },
  { name: 'Berend', kind: 'car', model: { name: 'wagon', len: 4.8, wid: 1.9, maxSpeed: 26, accel: 6, brake: 14, turnRate: 2.4, color: '#c9b18a' } },
  // F3n (#1460): allebei op één e-fatbike (zoals overal in het verhaal), opgevoerd tot het tempo van de trekker. Een willekeurige
  // gewone fiets haalde 5,5 m/s: bij elke leider die harder reed dan fietstempo viel de colonne na een paar honderd meter uiteen
  // F3r: 12 m/s (de AI rijdt een fiets tot 90% van zijn top: 10,8 m/s, het tempo van de trekker)
  { name: 'Durk en Douwe', kind: 'bike', model: { name: 'bike', fat: true, len: 1.95, wid: 0.62, maxSpeed: 12, accel: 4.6, brake: 6.5, turnRate: 3.8, color: '#20221f', rider: '#8a3a1f' } },
];

function spawnMember(world, spec, near, angle, back) {
  const map = world.map;
  // F3r (#1460): achter de leider op zijn eigen weg, met de neus naar hem toe. Het punt recht achter hem lag bij Tinus' schuur op
  // het doodlopende erfpad: daar keerde de trekker met een draaicirkel om een doel binnen die cirkel en reed hij rondjes
  const lr = map.nearestRoadPoint(near.x, near.y, 30, true);
  const on = lr && lr.road && behindAlong(lr.road.pts, near.x, near.y, angle, back);
  if (on) {
    const at = { x: on.x, y: on.y, road: lr.road };
    const v = spawnVehicleOnRoad(map, lr.road, false, Math.random, spec.kind === 'bike', spec.kind === 'bus', at, spec.kind === 'scooter', spec.model || null, on.angle);
    v.missionCar = true; // (vooraf: de bus van een missie mag elke weg waar hij past, traffic.js canUseRoad)
    const ok = usableRoadPoint(v, map, on.x, on.y, 30);
    if (ok && ok.road === lr.road) return joinMember(world, v, spec);
  }
  const rp = throughRoadPoint(map, near.x - Math.cos(angle) * back, near.y - Math.sin(angle) * back, 80);
  if (!rp || !rp.road) return null;
  // F3n (#1460): niet een willekeurige kant op: dan reed de helft eerst weg naar de volgende kruising om te keren (100 m achterop in de
  // eerste tien tellen). F3r: met de neus naar de leider, niet in zijn rijrichting: op een zijweg (het erfpad bij Tinus' schuur) moest
  // de trekker anders keren op een weg van 4 m, met zijn doel binnen zijn draaicirkel, en reed hij rondjes
  const make = (at) => spawnVehicleOnRoad(map, at.road, false, Math.random, spec.kind === 'bike', spec.kind === 'bus', at, spec.kind === 'scooter', spec.model || null, Math.atan2(near.y - at.y, near.x - at.x));
  let v = make(rp);
  v.missionCar = true;
  // F3n: op een weg waar hij mag rijden. De vrachtwagen van Kapitein Klaas stond op het erfpad (4 m) bij Tinus' schuur, vond
  // nergens een route heen en draaide daar rondjes op de plaats
  const ok = usableRoadPoint(v, map, rp.x, rp.y, 80);
  if (ok && ok.road !== rp.road) v = make(ok);
  return joinMember(world, v, spec);
}

// F3r (#1460): the nearest point on a road for a member, a through road before an erf- or dienstpad (cat minor: +40 m). Bij Tinus'
// schuur lag de trekker op een stompje erfpad van 15 m, met de neus naar het doodlopende eind: daar draaide hij rondjes
const MINOR_PENALTY_M = 40;
function throughRoadPoint(map, x, y, reach) {
  let best = null, bs = Infinity;
  for (const r of map.roadsNear(x, y, reach)) {
    if (r.cat === 'foot' || r.cat === 'cycle' || r.z) continue;
    const P = r.pts;
    for (let i = 0; i < P.length - 1; i++) {
      const c = closestPointOnSegment(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
      const score = Math.sqrt(c.dist2) + (r.cat === 'minor' ? MINOR_PENALTY_M : 0);
      if (score < bs) { bs = score; best = { x: c.x, y: c.y, road: r }; }
    }
  }
  return best || map.nearestRoadPoint(x, y, reach, true);
}

function joinMember(world, v, spec) {
  v.missionCar = true;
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
  // F3r (#1460): de colonne in rijvolgorde langs het spoor; elk lid volgt zijn voorganger (de eerste: de leider)
  const alongs = state.members.map((m) => (world.vehicles.includes(m.v) && !m.v.wrecked ? trailAlong(state.trail, lead.x, lead.y, m.v.x, m.v.y) : Infinity));
  // een lid dat weg is, in de prak of omgevallen (aangereden, opgeruimd) komt na lostSecs buiten beeld terug achter in de rij; in het
  // spel lagen Durk en Douwe en Kapitein Klaas zo voorgoed stil en bleef de teller op 4/6, onder de 70% om de etappe af te ronden
  const tail = Math.max(0, ...alongs.filter(Number.isFinite));
  state.members.forEach((m, i) => {
    if (Number.isFinite(alongs[i]) && !m.v.fallen) { m.goneT = 0; return; }
    m.goneT = (m.goneT || 0) + dt;
    const here = world.vehicles.includes(m.v);
    if (m.goneT < CONVOY.lostSecs || (here && dist(m.v.x, m.v.y, lead.x, lead.y) <= CONVOY.regroupView)) return;
    m.goneT = 0;
    if (regroupMember(world, state, m, regroupAlong(tail))) alongs[i] = trailAlong(state.trail, lead.x, lead.y, m.v.x, m.v.y);
  });
  const chain = convoyChain(alongs, state.members.map((m) => m.v), lead);
  state.members.forEach((m, i) => {
    const v = m.v;
    if (!Number.isFinite(alongs[i])) return;
    const a = chain.ahead[i];
    const front = a < 0 ? lead : state.members[a].v;
    // het doel ligt een stuk voor hem op het spoor van de leider: zo kiest hij bij elke kruising de weg van de leider (een doel bij
    // zijn voorganger, 100 m verder, liet de bus op de Heereweg keren) en remt hij voor wie er voor hem rijdt, niet voor het eind van
    // zijn route; het tempo is de rubber-band (memberCruise), elk beeld opnieuw
    if (world.time - (m.goalAt || 0) > 1.2 || !v.aiOpts || !v.aiOpts.goal) {
      // (staat de leider stil, dan niet zijn eigen plek als doel: dan reden ze er omheen of erlangs en zat hij klem in de colonne)
      const g = trailPointAt(state.trail, Math.max(alongs[i] - Math.max(CONVOY.goalLead, Math.abs(v.speed || 0) * 4), Math.abs(lead.speed || 0) < CONVOY.waitSpeed ? CONVOY.linkGap / 2 : 0));
      if (g) { m.goalAt = world.time; v.aiOpts = { goal: { x: g.x, y: g.y }, cruise: CONVOY.minCruise }; }
    }
    // de rubber-band: buiten zicht (verder dan nearView van de leider) mag hij aansluiten op het tempo van de leider, ook boven zijn
    // eigen top; vlak achter de snackwagen rijdt elk zijn eigen top. Een eigen kopie van het model (de bus deelt het zijne met het verkeer)
    if (m.ownTop == null) { m.ownTop = v.model.maxSpeed; v.model = { ...v.model }; }
    v.model.maxSpeed = memberTop(m.ownTop, lead.speed, dist(v.x, v.y, lead.x, lead.y));
    if (v.aiOpts) v.aiOpts.cruise = memberCruise(front.speed, chain.link[i], v.model.maxSpeed, a < 0);
    // vast of verdwaald buiten zicht (een fiets tegen de stoeprand, een trekker die rondjes draait, de bus die keerde): terug op het
    // spoor achter zijn voorganger
    if (regroupStep(m, v.x, v.y, world.time, dt, chain.link[i], dist(v.x, v.y, lead.x, lead.y), a >= 0, lead.speed)) regroupMember(world, state, m, regroupAlong(a < 0 ? 0 : alongs[a]));
    m.v.convoyLink = chain.link[i];   // (de spelbot leest hem: botlogic.js convoyPace)
    const r = lagStep(m, chain.link[i], dt);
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

// F3r (#1460): put a stuck member back on the leader's trail, `along` metres behind him, heading his way (a fresh vehicle on that road:
// the old one leaves the world). Nothing happens without a trail that long or a road there.
function regroupMember(world, state, m, along) {
  const tr = state.trail, map = world.map, spec = m.spec;
  const model = m.v.model ? { ...m.v.model, maxSpeed: m.ownTop ?? m.v.model.maxSpeed } : null;
  // (missionCar vooraf: de bus van een missie mag elke weg waar hij past, traffic.js canUseRoad)
  const make = (at, angle) => Object.assign(spawnVehicleOnRoad(map, at.road, false, Math.random, spec.kind === 'bike', spec.kind === 'bus', at, spec.kind === 'scooter', model, angle), { missionCar: true });
  // het trailpunt op `along`, of een paar verder terug als daar geen weg is waar hij mag rijden (de bus in een woonstraat)
  const k0 = tr.length - 1 - Math.floor(along / CONVOY.trailStep);
  for (let k = Math.min(k0, tr.length - 2); k >= Math.max(0, k0 - 8); k--) {
    const rp = map.nearestRoadPoint(tr[k].x, tr[k].y, 30, true);
    if (!rp || !rp.road) continue;
    const angle = Math.atan2(tr[k + 1].y - tr[k].y, tr[k + 1].x - tr[k].x);
    let v = make(rp, angle);
    const ok = usableRoadPoint(v, map, rp.x, rp.y, 30);
    if (!ok || Math.hypot(ok.x - tr[k].x, ok.y - tr[k].y) > REGROUP_OFF_M) continue;
    if (ok.road !== rp.road) v = make(ok, angle);
    const i = world.vehicles.indexOf(m.v);
    if (i >= 0) world.vehicles.splice(i, 1);
    m.v = joinMember(world, v, spec);
    m.ownTop = null; m.goalAt = 0; m.lagT = 0; m.markT = null;
    state.regroups = (state.regroups || 0) + 1;
    return true;
  }
  return false;
}

// How many members count as "bij elkaar": one line with the leader, nobody further than warnGap behind the one in front (F3r).
export function convoyStatus(world, state, leadActor = null) {
  const p = leadActor || hoofdspeler(world);
  const lead = p.inVehicle || p;
  const total = state.members.length;
  const trail = state.trail || [];
  const near = convoyChain(state.members.map((m) => trailAlong(trail, lead.x, lead.y, m.v.x, m.v.y)), state.members.map((m) => m.v), lead).near;
  return { total, near };
}

export function disposeConvoy(world, state) {
  if (!state) return;
  for (const m of state.members) if (m.ownTop != null) m.v.model.maxSpeed = m.ownTop;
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

