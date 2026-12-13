// The six generic rides of sidejob_bijbaan.js in the world (kwaliteitsronde 0.70, #1481). The rules (bijbaanregels.js) were
// only text before: a vehicle and a row of random street points. Here each ride gets what its rules are about, from the shared
// prop register (sidejobprops3d.js) and the people of the world:
//   fietssoep  a soup pot on the bike and a customer waiting at each door, who takes the soup and walks off
//   taxinacht  a customer at the kerb who waves, gets in, and steps out at the destination
//   balenrit   a bale wagon behind the tractor with ten round bales; a bale that slides off lies on the road; the drop is a farm
//   berging    a stranded car (flat tyre) at the kerb; once hooked it hangs behind the tow truck to the garage
//   schoolrit  children wait at each stop, walk to the bus door and get in; at the school they get out and walk to the door
//   melkrit    the stops are farmsteads with milk churns at the gate (they go into the tank), the end is a dairy or a yard
// Each ride has hooks for sidejob_bijbaan.js: doelen (where the stops are), ronde (set up the round), gebeurtenis (an event of the
// rules), tik (every frame) and rekwisieten (what a guest of Samen spelen sees: coopbronnen.js -> coopextra.js -> coopextra3d.js).
// Every placement falls back to a street point when the tiles there are not loaded, like the ride did before.

import {
  randomStreetPoint, doorSpot, kerbSide, spawnPed, pedAlive, holdPed, freePed, removePed, say, decorateVehicle, spawnJobVehicle,
  removeVehicle, releaseVehicle, vehicleSpeed,
} from './sidejobkit.js';
import { nearestOnRoads } from './tileplace.js';
import { buildHayWagon, setWagonBales, buildFallenBale, buildChurnGroup, buildSoupPot, buildSchoolKid, releaseRideProp, BALEN_OP_WAGEN, WAGON_BAR, KIND_SCHAAL } from './sidejobprops3d.js';
import { buildingStops, farmChain, nearestOfType, FARM_TYPES, SCHOOL_TYPES, FACTORY_TYPES, hitchOf, pullTrailer, trailerBehind, baleDrop, towStop } from './ridespots.js';
import { animatePersonWalk } from './models3d_people.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { taxiAan, taxiUit, TAXIBORD } from './taxibord.js';
import { zetKlantAanBoord, ruimKlantOp } from './taxipassagier3d.js'; // #1535: de klant van de nachttaxi zit zichtbaar achterin
import { devWarn } from './devwarn.js';

const grond = (map, x, y) => { try { return (map.groundHeightAt && map.groundHeightAt(x, y, 0)) || 0; } catch (e) { return 0; } };
function zet(c, mesh, x, y, hoek = 0, z = 0) {
  mesh.position.set(x, grond(c.world.map, x, y) + z, y);
  mesh.rotation.y = -hoek;
}
const straat = (c, x, y, drivable, rMin = 220, rMax = 520) => randomStreetPoint(c.world.map, x, y, rMin, rMax, { drivable }) || { x: x + rMin + 40, y };
// The pavement beside a street point, or the point itself.
function stoep(c, p) {
  const hit = nearestOnRoads(c.world.map, p.x, p.y, 25);
  if (!hit || !hit.road) return { x: p.x, y: p.y, hoek: 0 };
  const k = kerbSide(c.world.map, hit, 1.2);
  return { x: k.x, y: k.y, hoek: Math.atan2(hit.y - k.y, hit.x - k.x) }; // facing the road
}
// The live context per ride, for the guest props (one entry per running ride of any player).
const lopend = new Set();
function verwijderMeshes(c, lijst) {
  for (const m of lijst) { if (!m) continue; c.removeMesh(m); releaseRideProp(m); }
  lijst.length = 0;
}

// ------------------------------------------------------------------------------------------ fietssoep
function taxiBord() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.17, 0.28), new THREE.MeshBasicMaterial({ color: TAXIBORD.kleur }));
  m.position.set(TAXIBORD.voor, TAXIBORD.hoogte, 0);
  return m;
}
function soepPan() {
  const g = buildSoupPot();
  g.position.set(-0.64, 0.86, 0);
  return g;
}

const fietssoep = {
  doelen(c, d, n) {
    const uit = [];
    let x = c.vehicle.x, y = c.vehicle.y;
    for (let k = 0; k < n; k++) {
      const p = straat(c, x, y, false);
      const deur = doorSpot(c.world.map, p.x, p.y);
      uit.push(deur ? { x: deur.x, y: deur.y, face: deur.face } : { x: p.x, y: p.y });
      x = p.x; y = p.y;
    }
    return uit;
  },
  ronde(c, d) {
    d.klanten = d.doelen.map((q) => (Number.isFinite(q.face) ? c.track(spawnPed(c.world, q.x, q.y, q.face + Math.PI, { bag: false })) : null));
  },
  gebeurtenis(c, d, e) {
    if (e.type !== 'drop') return;
    const ped = d.klanten && d.klanten[e.n - 1];
    if (ped && pedAlive(c.world, ped)) { say(c.world, ped, 'Lekker, dank je wel!', 2.5); freePed(ped, 2); }
  },
  tik(c, d) {
    if (c.vehicle) decorateVehicle(c.vehicle, 'soep', soepPan);
    const v = c.vehicle;
    for (const ped of d.klanten || []) if (ped && ped.jobPed && pedAlive(c.world, ped) && v) holdPed(ped, v.x, v.y);
  },
  rekwisieten(c) {
    const v = c.vehicle; if (!v) return [];
    return [{ soort: 'soeppan', id: 1, x: v.x - Math.cos(v.angle) * 0.64, y: v.y - Math.sin(v.angle) * 0.64, z: 0.86, hoek: v.angle }];
  },
};

// ------------------------------------------------------------------------------------------ taxinacht
const taxinacht = {
  doelen(c, d) {
    const v = c.vehicle;
    const op = straat(c, v.x, v.y, true, 150, 400);
    const len = d.ronde.s.tripLen;
    const af = straat(c, op.x, op.y, true, len * 0.75, len * 1.1);
    return [op, af];
  },
  ronde(c, d) {
    const s = stoep(c, d.doelen[0]);
    d.klant = c.track(spawnPed(c.world, s.x, s.y, s.hoek, { bag: true }));
    d.klantStoep = s;
    taxiAan(c); // het dakbord ook bij de gasten (taxibord.js, S4b); ritUit meldt hem af
  },
  gebeurtenis(c, d, e) {
    if (e.type === 'ingestapt') { if (d.klant) removePed(c.world, d.klant); d.klant = null; d.aanBoord = true; }
    if (e.type === 'done') {
      d.aanBoord = false; zetKlantAanBoord(c, false);
      const s = stoep(c, d.doelen[1]);
      const ped = c.track(spawnPed(c.world, s.x, s.y, s.hoek + Math.PI, { bag: true }));
      say(c.world, ped, 'Bedankt, fijne avond nog!', 2.5);
      freePed(ped, 2);
    }
  },
  tik(c, d) {
    if (c.vehicle) decorateVehicle(c.vehicle, 'sign', taxiBord);
    const v = c.vehicle;
    zetKlantAanBoord(c, !!d.aanBoord); // #1535: tussen instappen en uitstappen zit de klant achterin
    if (d.klant && pedAlive(c.world, d.klant) && v) {
      holdPed(d.klant, v.x, v.y);
      if (!d.gezwaaid && Math.hypot(v.x - d.klant.x, v.y - d.klant.y) < 40) { d.gezwaaid = true; say(c.world, d.klant, 'Taxi! Hier!', 2.5); }
    }
  },
};

// ------------------------------------------------------------------------------------------ balenrit
const balenrit = {
  doelen(c) {
    const v = c.vehicle;
    const boer = buildingStops(c.world.map, FARM_TYPES, v, 350, 900, { max: 4 });
    if (boer.length) return [{ x: boer[0].x, y: boer[0].y, label: 'Naar de boerderij' }];
    return [straat(c, v.x, v.y, true)];
  },
  ronde(c, d) {
    const v = c.vehicle;
    if (!d.wagen) d.wagen = c.addMesh(buildHayWagon(BALEN_OP_WAGEN));
    d.trailer = trailerBehind(v, WAGON_BAR);
    setWagonBales(d.wagen, BALEN_OP_WAGEN);
    verwijderMeshes(c, d.gevallen || (d.gevallen = []));
    d.gevallenPlek = [];
    if (c.round > 0) c.msg('De wagen is weer vol geladen: tien balen.', 2.4);
  },
  gebeurtenis(c, d, e) {
    if (e.type !== 'baalWeg' || !d.trailer) return;
    const p = baleDrop(d.trailer, d.draai >= 0 ? -1 : 1, d.gevallen.length);
    const b = c.addMesh(buildFallenBale(0.2 + (d.gevallen.length % 3) * 0.15));
    const hoek = d.trailer.angle + 0.6 * (d.gevallen.length % 2 ? 1 : -1);
    zet(c, b, p.x, p.y, hoek);
    d.gevallen.push(b);
    d.gevallenPlek.push({ x: p.x, y: p.y, hoek });
  },
  tik(c, d) {
    const v = c.vehicle;
    if (!v || !d.wagen || !d.trailer) return;
    pullTrailer(d.trailer, hitchOf(v), WAGON_BAR);
    zet(c, d.wagen, d.trailer.x, d.trailer.y, d.trailer.angle);
    if (d.ronde) setWagonBales(d.wagen, d.ronde.s.bales);
  },
  rekwisieten(c) {
    const d = c.data; if (!d.trailer || !d.ronde) return [];
    const uit = [{ soort: 'balenwagen', id: 1, x: d.trailer.x, y: d.trailer.y, hoek: d.trailer.angle, staat: d.ronde.s.bales }];
    (d.gevallenPlek || []).forEach((p, k) => uit.push({ soort: 'hooibaal', id: 10 + k, x: p.x, y: p.y, hoek: p.hoek }));
    return uit;
  },
};

// ------------------------------------------------------------------------------------------ berging
const WRAK_MODEL = { name: 'sedan', len: 4.3, wid: 1.8, maxSpeed: 30, accel: 8, brake: 22, turnRate: 2.4 };
const WRAK_KLEUREN = ['#7d8a96', '#8c2f2a', '#3d5a80', '#c9b37e', '#2f3b33'];
function wegMetWrak(c, d) {
  const w = d.wrak; if (!w) return;
  const i = c.vehicles.indexOf(w);
  if (i >= 0) c.vehicles.splice(i, 1);
  releaseVehicle(c.world, w);
  removeVehicle(c.world, w);
  d.wrak = null;
}
const berging = {
  doelen(c, d) {
    const v = c.vehicle;
    const p = straat(c, v.x, v.y, true);
    wegMetWrak(c, d);
    const w = spawnJobVehicle(c.world, p.x, p.y, { kind: 'car', model: { ...WRAK_MODEL, color: WRAK_KLEUREN[c.round % WRAK_KLEUREN.length] } });
    if (!w) return [p, straat(c, p.x, p.y, true)];
    // a stranded car: nobody gets in (a scenario driver who is out), it does not drive, it has a flat tyre
    w.driver = 'owner'; w.driverOut = true; w.flat = true; w.speed = 0; w.road = null; w.jobWreck = true;
    c.vehicles.push(w);
    d.wrak = w;
    const stop = towStop(w, v.model ? v.model.len : 5.4);
    return [{ x: stop.x, y: stop.y, label: 'Naar het wrak' }, straat(c, w.x, w.y, true)];
  },
  ronde(c, d) { d.wrakTrailer = null; },
  gebeurtenis(c, d, e) {
    if (e.type === 'done' && d.wrak) { d.wrak.ghost = false; d.wrak.speed = 0; d.wrakTrailer = null; } // left at the garage
  },
  tik(c, d) {
    const v = c.vehicle, w = d.wrak;
    if (!v || !w || !d.ronde || !d.ronde.s.hooked || d.ronde.over) return;
    if (!d.wrakTrailer) { d.wrakTrailer = { x: w.x, y: w.y, angle: w.angle }; w.ghost = true; }
    pullTrailer(d.wrakTrailer, hitchOf(v, 0.4), w.model.len / 2 + 0.9);
    w.x = d.wrakTrailer.x; w.y = d.wrakTrailer.y; w.angle = d.wrakTrailer.angle; w.speed = 0; w.road = null;
  },
  stop(c, d) { d.wrak = null; }, // the context removes its vehicles itself (sidejobs.js cleanup)
};

// ------------------------------------------------------------------------------------------ schoolrit
const KIND_LOOP = 1.4; // m/s
function maakKinderen(c, d, k, plek, aantal) {
  for (let i = 0; i < aantal; i++) {
    const seed = c.round * 31 + k * 7 + i;
    const mesh = c.addMesh(buildSchoolKid(seed));
    const nx = -Math.sin(plek.hoek), ny = Math.cos(plek.hoek);
    const x = plek.x + nx * (i - (aantal - 1) / 2) * 0.7, y = plek.y + ny * (i - (aantal - 1) / 2) * 0.7;
    const kind = { mesh, seed, x, y, hoek: plek.hoek, halte: k, fase: 'wacht', doel: null };
    zet(c, mesh, x, y, plek.hoek);
    d.kinderen.push(kind);
  }
}
function busDeur(v) {
  // the front door on the kerb side (right of the heading)
  const f = (v.model ? v.model.len : 11) / 2 - 1.4, nx = Math.sin(v.angle), ny = -Math.cos(v.angle);
  return { x: v.x + Math.cos(v.angle) * f + nx * 1.6, y: v.y + Math.sin(v.angle) * f + ny * 1.6 };
}
function loop(c, kind, doel, dt) {
  const dx = doel.x - kind.x, dy = doel.y - kind.y, dd = Math.hypot(dx, dy);
  if (dd < 0.4) { animatePersonWalk(kind.mesh.userData.person, 0, dt); return true; }
  const st = Math.min(dd, KIND_LOOP * dt);
  kind.x += dx / dd * st; kind.y += dy / dd * st; kind.hoek = Math.atan2(dy, dx);
  zet(c, kind.mesh, kind.x, kind.y, kind.hoek);
  animatePersonWalk(kind.mesh.userData.person, KIND_LOOP / KIND_SCHAAL, dt);
  return false;
}
const schoolrit = {
  doelen(c, d, n) {
    const uit = [];
    let x = c.vehicle.x, y = c.vehicle.y;
    for (let k = 0; k < n; k++) {
      if (k === n - 1) {
        const school = nearestOfType(c.world.map, SCHOOL_TYPES, { x, y }, 1600, 200);
        if (school) { uit.push({ x: school.x, y: school.y, school: school.gebouw, label: 'Naar de school' }); break; }
      }
      const p = straat(c, x, y, true);
      uit.push(p);
      x = p.x; y = p.y;
    }
    return uit;
  },
  ronde(c, d) {
    // the children who got out at the school last round walk on for a moment; the rest of the old round goes
    const oud = (d.kinderen || []).filter((k) => k.fase === 'uit');
    for (const k of d.kinderen || []) if (k.fase !== 'uit') { c.removeMesh(k.mesh); releaseRideProp(k.mesh); }
    d.kinderen = oud;
    d.inBus = 0;
    const n = d.doelen.length;
    for (let k = 0; k < n - 1; k++) maakKinderen(c, d, k, stoep(c, d.doelen[k]), 2 + ((c.round + k) % 3));
  },
  gebeurtenis(c, d, e) {
    if (e.type !== 'halte') return;
    const k = e.n - 1, n = d.doelen.length, v = c.vehicle;
    if (k < n - 1) {
      for (const kind of d.kinderen) if (kind.halte === k && kind.fase !== 'in') { kind.fase = 'in'; kind.mesh.visible = false; d.inBus++; }
      return;
    }
    // the school: everybody out, towards the door
    const deur = v ? busDeur(v) : { x: d.doelen[k].x, y: d.doelen[k].y };
    const naar = d.doelen[k].school || { x: deur.x + 20, y: deur.y };
    for (const kind of d.kinderen) {
      if (kind.fase !== 'in') continue;
      kind.fase = 'uit'; kind.x = deur.x; kind.y = deur.y; kind.doel = naar; kind.weg = c.world.time + 9; kind.mesh.visible = true;
      zet(c, kind.mesh, kind.x, kind.y, 0);
    }
  },
  tik(c, d, dt) {
    const v = c.vehicle; if (!d.kinderen) return;
    const s = d.ronde && d.ronde.s;
    const deur = v ? busDeur(v) : null;
    const halte = s ? s.at : -1;
    const stil = v && vehicleSpeed(v) < 0.6 && s && halte < d.doelen.length - 1 && Math.hypot(v.x - d.doelen[halte].x, v.y - d.doelen[halte].y) < 12;
    for (let i = d.kinderen.length - 1; i >= 0; i--) {
      const kind = d.kinderen[i];
      if (kind.fase === 'in') continue;
      if (kind.fase === 'uit') {
        if (loop(c, kind, kind.doel, dt) || c.world.time > kind.weg) { c.removeMesh(kind.mesh); releaseRideProp(kind.mesh); d.kinderen.splice(i, 1); }
        continue;
      }
      if (stil && kind.halte === halte && deur) { kind.fase = 'loop'; if (loop(c, kind, deur, dt)) kind.mesh.visible = false; }
      else {
        if (kind.fase === 'loop') { kind.fase = 'wacht'; kind.mesh.visible = true; } // the bus drove off before everyone was in: they wait for it
        animatePersonWalk(kind.mesh.userData.person, 0, dt);
      }
    }
  },
  rekwisieten(c) {
    return (c.data.kinderen || []).filter((k) => k.mesh.visible && k.fase !== 'in').map((k) => ({ soort: 'schoolkind', id: k.seed & 0xffff, x: k.x, y: k.y, hoek: k.hoek, staat: k.fase === 'wacht' ? 0 : 1 }));
  },
};

// ------------------------------------------------------------------------------------------ melkrit
const melkrit = {
  doelen(c, d, n) {
    const v = c.vehicle;
    const farms = n - 1;
    const boer = farmChain(c.world.map, v, farms, (m) => (c.round + 1) % Math.min(3, m));
    const uit = boer.map((b) => ({ x: b.x, y: b.y, gebouw: b.gebouw, label: 'Naar de boerderij' }));
    let x = uit.length ? uit[uit.length - 1].x : v.x, y = uit.length ? uit[uit.length - 1].y : v.y;
    while (uit.length < farms) { const p = straat(c, x, y, true); uit.push({ ...p, label: 'Naar de boerderij' }); x = p.x; y = p.y; }
    const fabriek = nearestOfType(c.world.map, FACTORY_TYPES, { x, y }, 2500, 300);
    uit.push(fabriek ? { x: fabriek.x, y: fabriek.y, label: 'Naar de zuivelfabriek' } : { ...straat(c, x, y, true), label: 'Naar de zuivelfabriek' });
    return uit;
  },
  ronde(c, d) {
    verwijderMeshes(c, d.bussen || (d.bussen = []));
    d.busPlek = [];
    const farms = d.doelen.length - 1;
    for (let k = 0; k < farms; k++) {
      const q = d.doelen[k];
      let p;
      if (q.gebouw) {
        const dx = q.gebouw.x - q.x, dy = q.gebouw.y - q.y, l = Math.hypot(dx, dy) || 1;
        p = { x: q.x + dx / l * 4.5, y: q.y + dy / l * 4.5, hoek: Math.atan2(-dy, -dx) };
        [p.x, p.y] = c.world.map.escapeBuilding(p.x, p.y, 0.6);
      } else p = stoep(c, q);
      const g = c.addMesh(buildChurnGroup(3));
      zet(c, g, p.x, p.y, p.hoek + Math.PI / 2);
      d.bussen.push(g);
      d.busPlek.push({ x: p.x, y: p.y, hoek: p.hoek + Math.PI / 2 });
    }
  },
  gebeurtenis(c, d, e) {
    if (e.type !== 'boerderij') return;
    const g = d.bussen && d.bussen[e.n - 1];
    if (g) { g.visible = false; d.busPlek[e.n - 1] = null; }
  },
  rekwisieten(c) {
    const uit = [];
    (c.data.busPlek || []).forEach((p, k) => { if (p) uit.push({ soort: 'melkbus', id: 20 + k, x: p.x, y: p.y, hoek: p.hoek, staat: 3 }); });
    return uit;
  },
};

export const RIT_WERELD = { fietssoep, taxinacht, balenrit, berging, schoolrit, melkrit };

// sidejob_bijbaan.js registers each running ride here (start) and removes it (stop): the guest props come from all of them.
export function ritAan(c) { lopend.add(c); }
export function ritUit(c) {
  lopend.delete(c);
  taxiUit(c);
  ruimKlantOp(c);
  const d = c.data || {};
  const W = RIT_WERELD[c.job && c.job.id];
  if (W && W.stop) { try { W.stop(c, d); } catch (e) { /* tidy-up only */ devWarn('sidejob_rideworld', e); } }
  for (const k of d.kinderen || []) releaseRideProp(k.mesh);
  for (const g of [...(d.bussen || []), ...(d.gevallen || [])]) releaseRideProp(g);
}
// The temporary props of every running ride, for the guests (coopbronnen.js registers this with coopextra.js).
export function ritRekwisieten() {
  const uit = [];
  for (const c of lopend) {
    if (c.ended) { lopend.delete(c); continue; }
    const W = RIT_WERELD[c.job && c.job.id];
    if (!W || !W.rekwisieten) continue;
    // ids per player: two players on the same ride do not share a prop
    try { for (const r of W.rekwisieten(c)) uit.push({ ...r, id: ((r.id | 0) + (c.owner | 0) * 4096) & 0xffff }); } catch (e) { /* a prop list never stops the ride */ devWarn('sidejob_rideworld', e); }
  }
  return uit;
}
