import { hoofdspeler } from './players.js';
import { updateCarAlarms } from './autoslot.js'; // golf4-g1 (B9): the alarm of a broken-into parked car
import { toggleHighBeam, HIGH_BEAM_TEXT } from './highbeam.js'; // golf4-g1 (B6, B14): L is the high beam in a vehicle without a siren
// Lights and sirens. Ambulances in the traffic get a call now and then and
// race to it with the siren on; a police car or ambulance the player drives
// can switch its lights and siren with L. Traffic ahead of any running siren
// hugs the kerb and slows down, and stops when it is right behind
// (sirenYield, read by the traffic AI in vehicle.js).

import { spawnVehicleOnRoad, usableRoadPoint } from './vehicle.js';
import { carModel, applyFleetFlags } from './trafficfleet.js';
import { nearestFacility, poiLayerPlace, FAC } from './facilities.js';
import { kiesMeldingsdoel } from './meldingsdoel.js'; // #1684: een ambulance rijdt naar een echte plek

const HOSPITAL_NEAR = 300;
const CALL_CHANCE_PER_S = 1 / 45;
const CALL_TIMEOUT = 120;
const ARRIVE_M = 25;
// F3n (#1460): de melding ligt soms een stuk van het eind van de route (een lange weg zonder hoekpunt vlakbij, een steeg): wie daar
// stilstaat, dichterbij dan ARRIVE_NEAR_M, is er ook. Anders bleef hij met de sirene aan staan tot de melding verliep (120 s).
export const ARRIVE_NEAR_M = 80;
const ARRIVE_STILL_S = 2;
// `best`: de kleinste afstand tot nu toe. Rijdt hij binnen ARRIVE_NEAR_M er weer vandaan (de melding ligt om de hoek van een
// eenrichtingsweg die hij niet in kan, zoals de Coehoornsingel vanaf de Ubbo Emmiusstraat), dan is hij er ook: hij stopt daar,
// in plaats van heen en weer te rijden tot de melding verloopt (F3n vervolg, #1460).
const ARRIVE_PAST_M = 8;
export const callArrived = (d, still, best = Infinity) => d < ARRIVE_M || (d < ARRIVE_NEAR_M && still > ARRIVE_STILL_S) || (best < ARRIVE_NEAR_M && d > best + ARRIVE_PAST_M);
// F3n vervolg (#1460): een melding achter het water (de route om de Diepenring is soms twee keer zo lang als hemelsbreed) verliep
// na 120 s terwijl de ambulance nog met spoed onderweg was, vlak voor de deur. Wie dichterbij is dan CALL_GRACE_NEAR_M en niet
// vastzit (korter stil dan CALL_GRACE_STILL_S: wachten voor een kruising mag), krijgt hooguit CALL_GRACE_S extra; anders stopt hij.
export const CALL_GRACE_S = 60;
export const CALL_GRACE_NEAR_M = 450;
const CALL_GRACE_STILL_S = 8;
export const callExpired = (now, until, d, still) => now > until && !(now <= until + CALL_GRACE_S && d < CALL_GRACE_NEAR_M && (still || 0) < CALL_GRACE_STILL_S);

function canSiren(v) {
  return !!v && !v.wrecked && (v.isPolice || v.isAmbulance) && !v.isBike && !v.isScooter;
}

export function startEmergencyCall(v, world) { // (export: scripts/aiopts_sim_test.mjs)
  const map = world.map;
  // #1684: een ambulance gaat naar een echte plek (busstation, pomp, apotheek) als er een in de buurt ligt, anders naar een punt op een weg
  let doel = null;
  if (v.isAmbulance && FAC.ready) {
    const alle = [];
    for (const kind of ['busstation', 'parking', 'fuel', 'pharmacy', 'doctors']) for (const f of FAC.byKind.get(kind) || []) alle.push(f);
    doel = kiesMeldingsdoel(alle, v, Math.random());
  }
  for (let k = 0; k < 6; k++) {
    const a = Math.random() * Math.PI * 2, d = 250 + Math.random() * 400;
    // F3n vervolg (#1460): de melding ligt op een weg die de ambulance zelf mag nemen (traffic.js usableRoadPoint), anders lag het
    // routeeind 50 m van de melding en reed hij er heen en weer langs (Ubbo Emmiusstraat) tot de melding verliep
    const near = doel && k < 3 ? map.nearestRoadPoint(doel.x, doel.y, 120, true) : map.nearestRoadPoint(v.x + Math.cos(a) * d, v.y + Math.sin(a) * d, 120, true);
    const rp = near ? usableRoadPoint(v, map, near.x, near.y, 120) : null;
    if (!rp || rp.road.cat === 'foot' || rp.road.cat === 'cycle' || (map.offStreetLevel && map.offStreetLevel(rp.x, rp.y))) continue;
    v.call = { x: rp.x, y: rp.y, until: world.time + CALL_TIMEOUT };
    v.sirenOn = true;
    v.aiOpts = { goal: { x: rp.x, y: rp.y }, chase: true, cruise: 15 };
    return;
  }
}

function endCall(v) {
  v.call = null;
  v.sirenOn = false;
  v.aiOpts = null;
  v.waitTimer = 6;
}

// Where ambulances wait: the UMCG entrance, else the nearest real hospital or
// ambulance post (facilities.js), in town or out in the Ommelanden.
function ambulanceBase(world, x, y) {
  const h = poiLayerPlace(world.map, 'hospital');
  if (h && Math.hypot(x - h.x, y - h.y) <= HOSPITAL_NEAR) return h;
  const f = nearestFacility(['hospital', 'ambulance'], x, y, { maxD: HOSPITAL_NEAR });
  return f && !f.umcg ? f : null;
}

function baseRoad(world, h) {
  return world.map.nearestRoadPoint(h.x, h.y, 120, true, true);
}

// A few ambulances waiting at the base whenever the player is near.
let hospitalTimer = 0;
function hospitalAmbulances(world, dt) {
  hospitalTimer -= dt;
  if (hospitalTimer > 0) return;
  hospitalTimer = 3;
  const p = hoofdspeler(world);
  const h = ambulanceBase(world, p.x, p.y);
  if (!h) return;
  if (world.vehicles.some((v) => v.hospitalCar)) return;
  const rp = baseRoad(world, h);
  if (!rp) return;
  const count = h.kind === 'ambulance' ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const v = spawnVehicleOnRoad(world.map, rp.road, false, Math.random, false, false, { x: rp.x, y: rp.y }, false, carModel('ambulance'));
    applyFleetFlags(v, 'ambulance');
    const fx = Math.cos(v.angle), fy = Math.sin(v.angle);
    const kerb = Math.max(0, (rp.road.width || rp.road.w || 6) / 2 - 1.2);
    v.x += -fy * kerb + fx * (i - 1) * 6.5;
    v.y += fx * kerb + fy * (i - 1) * 6.5;
    [v.x, v.y] = world.map.escapeBuilding(v.x, v.y, 1.2);
    v.road = null;
    v.speed = 0;
    v.hospitalCar = true;
    if (Math.hypot(v.x - p.x, v.y - p.y) < 25) continue;
    world.vehicles.push(v);
  }
}

export function updateEmergency(dt, world) {
  updateCarAlarms(world);
  hospitalAmbulances(world, dt);
  const p = hoofdspeler(world);
  const pv = p.inVehicle;
  const input = world.input;
  if (input && input.wasPressed('l') && pv && pv.driver === 'player' && !pv.isPlane && !pv.isHeli) { // aircraft: L is the landing light (aircraftlightctl.js)
    if (canSiren(pv)) {
      pv.sirenOn = !pv.sirenOn;
      world.addMessage(pv.sirenOn ? 'Zwaailicht en sirene aan: opzij, opzij!' : 'Zwaailicht en sirene uit', 2.5, { key: 'siren' });
    } else {
      const hb = toggleHighBeam(pv); // golf4-g1 (B6, B14): where there was an error, the same button now flashes the high beam
      world.addMessage(hb === null ? 'Dit voertuig heeft geen lampen om te schakelen' : hb ? HIGH_BEAM_TEXT.aan : HIGH_BEAM_TEXT.uit, 2, { key: 'highbeam' });
    }
  }
  // a guest at the wheel (coopbestuur.js world.coopRijders): his L comes as a tap (multiplayerdrivebuttons.js); the siren stays with the host's own vehicle
  for (const r of Object.values(world.coopRijders || {})) {
    const gv = r && r.v, t = r && r.taps;
    if (!gv || !t || !t.l) continue;
    delete t.l;
    if (gv.coopBestuurder === r.slot && !canSiren(gv)) toggleHighBeam(gv);
  }
  const stuur = world.coopWielSlot != null && world.coopFigures ? world.coopFigures[world.coopWielSlot] : null; // the guest who got the wheel of the host's vehicle (player.js)
  const wt = stuur && stuur.inVeh === pv ? stuur.wielTaps : null;
  if (wt && wt.l) { delete wt.l; if (pv && !canSiren(pv)) toggleHighBeam(pv); }
  for (const v of world.vehicles) if (v.highBeam && v.driver !== 'player' && !v.coopBestuurder) v.highBeam = false; // the ride is over: dipped again for the next driver
  for (const v of world.vehicles) {
    if (v.fleetKind !== 'ambulance' || v.driver === 'player' || v.wrecked || v.hospitalCar) continue;
    if (v.stolenByPlayer || v.hijacked) { if (v.call) endCall(v); continue; }
    if (v.call) {
      const d = Math.hypot(v.call.x - v.x, v.call.y - v.y);
      v.call.best = Math.min(v.call.best ?? Infinity, d);
      if (callArrived(d, v.stillFor || 0, v.call.best) || callExpired(world.time, v.call.until, d, v.stillFor) || !v.road) endCall(v);
    } else if (v.road && Math.random() < CALL_CHANCE_PER_S * dt) startEmergencyCall(v, world);
  }
}

