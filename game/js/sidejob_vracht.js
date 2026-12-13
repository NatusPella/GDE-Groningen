import { hoofdspeler } from './players.js';
import { accentVan } from './sidejobprofiel.js';
import { devWarn } from './devwarn.js';
import { vrachtRegels } from './jobregels.js'; // #989
// Bijbaantje: vrachtwagenchauffeur voor "Hunze Vrachtvervoer". Eerst achteruit
// onder een oplegger koppelen, dan laden, de lading rustig naar de klant brengen en
// daar lossen: geen inklappers, geen harde klappen. De scharnierlogica staat in
// semitrailer.js, het contract (type, tarief, laad- en lostijd) in vrachtmarkt.js.
// Rijd je met je eigen truck (ownedvehicles.js), dan kost de rit brandstof, tol en
// onderhoud (vrachtkosten.js); anders staat de leen-truck klaar. De dienst draait
// altijd op de wereld van de host: een gast rijdt nooit de truck van een ander.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {
  pick, rand, nearestOnStreet, kerbSide, spawnJobVehicle, pointAlongRoad, randomStreetPoint, streetNameAt,
} from './sidejobkit.js';
import { newTrailer, couple, uncouple, stepTrailer, fifthWheel, loadedHandling, koppelHulp } from './semitrailer.js';
import { findDock, trailerAtDock, trailerHitsBuilding, trailerBody, dockHulp, KP_FRONT } from './freightdock.js';
import { maakAanbod, contractLoon, laadTijd, losTijd, helpLaadTijd, HELP_STAP_S } from './vrachtmarkt.js';
import { ritKosten, eigenTruckHook } from './vrachtkosten.js';
import { showroomOf, showroomTip, SHOWROOM_RESPECT } from './tuningpurpose.js'; // G38: een mooie eigen truck geeft meer fooi
import { recordShowroomRide } from './reputationlive.js';
import { noteMoney } from './finance.js';
import { betaalBanenUitgave, isGastWereld } from './sidejobwereld.js';

const TRACTOR = { name: 'truck', len: 6.6, wid: 2.5, maxSpeed: 24, accel: 3.6, brake: 12, turnRate: 1.5, color: '#2f5c8a' };
const KP_BACK = 1.6;
const ARRIVE_R = 14;
const ARRIVE_SPEED = 1.6;
const CRASH_DROP = 4.5;
const STIL_SPEED = 1.2;   // m/s: langzamer dan dit geldt als stilstaan bij de laaddeur of de losplaats
const HULP_R = 20;        // m: zo dicht bij de trekker moet een bijrijder staan om te helpen (coopbijbaan.js, #492)
const HIT_SPEED = 2;      // m/s: een klap van de oplegger tegen een gevel boven deze snelheid kost lading
const THANKS = ['Mooi gedaan, die oplegger staat er weer als een huis.', 'Niks gedeukt? Dan krijg je een bakkie van het huis.', 'Zo kennen we je: netjes, en niet te snel.'];
const BUMPY = ['Even de lading nakijken… Ach, het zal wel.', 'Een paar pallets staan scheef, maar goed.'];

function buildTrailerMesh(spec) {
  const g = new THREE.Group();
  const h = spec.len / 2 - KP_FRONT;
  const body = new THREE.Mesh(new THREE.BoxGeometry(spec.len, 2.7, spec.wid), new THREE.MeshLambertMaterial({ color: spec.color }));
  body.position.set(-h, 2.1, 0);
  g.add(body);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(spec.len, 0.3, spec.wid * 0.8), new THREE.MeshLambertMaterial({ color: 0x2b2b2e }));
  chassis.position.set(-h, 0.62, 0);
  g.add(chassis);
  const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1c });
  for (const dx of [-0.8, 0, 0.8]) {
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(-spec.axle + dx - 0.6, 0.5, side * (spec.wid / 2 - 0.1));
      g.add(w);
    }
  }
  return g;
}

function poseTrailer(tr, v) {
  // het AI-verkeer (vehicle/traffic.js) ziet de bak via de trekker: v.oplegger is zijn botsvolume (S11, #1478)
  v.oplegger = trailerBody(tr, v.oplegger || {});
  if (!tr.mesh) return;
  tr.mesh.position.set(tr.kx, v.gz || 0, tr.ky);
  tr.mesh.rotation.set(0, -tr.angle, 0);
}

// Geluid via de sfx-laag (fxbank): klik van het hulpstuk, piepen bij een inklapper.
function fx(world, name, x, y, extra = {}) {
  (world.audioEvents || (world.audioEvents = [])).push({ kind: 'fx', name, x, y, ...extra });
}

function clearTrailer(c) {
  const d = c.data;
  if (c.vehicle) c.vehicle.oplegger = null;
  if (d.tr && d.tr.mesh) { c.removeMesh(d.tr.mesh); d.tr.mesh = null; }
  d.tr = null;
}

// De rit kost brandstof, tol en onderhoud (#492). Dat gaat via de bestaande
// finance-haak (noteMoney + world.money), niet met een eigen kasboek. Heb je te
// weinig geld, dan kost de rit niet meer dan je hebt.
export function betaalRitkosten(world, kosten) {
  // via de haak: bij de host van zijn geld, bij een gast niet van het geld van de host (sidejobwereld.js)
  return betaalBanenUitgave(world, kosten.totaal, 'Overige uitgaven', noteMoney);
}

// De bijrijder kan alleen helpen als de trekker stilstaat en er nog iets te laden of te lossen is;
// bij het lossen moet hij ook bij de afnemer staan. Dezelfde regel voor de E-poort en de actie.
const v0 = (c) => c.vehicle || { x: Infinity, y: Infinity };

function kanHelpen(c) {
  const d = c && c.data, v = c && c.vehicle;
  if (!d || !v || Math.abs(v.speed) >= STIL_SPEED) return false;
  if (d.phase === 'load') return d.loadLeft > 0;
  if (d.phase === 'unload') return d.losLeft > 0 && (d.dock && d.tr ? dockHulp(d.tr, d.dock).ok : Math.hypot(v.x - d.dest.x, v.y - d.dest.y) <= ARRIVE_R);
  return false;
}

export default {
  id: 'vracht',
  name: 'Hunze Vrachtvervoer',
  color: accentVan('vracht'),
  glyph: 'vracht',
  boss: 'Planner Hunze Vrachtvervoer',
  vehicleWord: 'de trekker',
  blurb: 'Vrachtwagen met oplegger, lading bezorgen',
  tagline: 'Koppelen, rustig rijden, afleveren zonder inklapper.',
  intro: [
    'Welkom bij Hunze Vrachtvervoer. De trekker staat klaar, de oplegger staat bij de laaddeur van de loods.',
    'Rij er achteruit onder tot hij vastklikt. Rustig, anders vouwt hij zich om je heen.',
    'Bij de klant zet je de oplegger achteruit tegen de laaddeur. Harde klappen en inklappers kosten je.',
  ],
  sikkom: (c) => `Vrachtwagenchauffeur levert ${c.streak} opleggers af, rotondes officieel een beetje smaller`,

  anchor(map) {
    const s = nearestOnStreet(map, 'Eemshavenweg', 100, 900, 600) || nearestOnStreet(map, 'Hereweg', 191, 138, 900);
    return s ? kerbSide(map, s, 1.6) : null;
  },

  start(c) {
    const rp = c.world.map.nearestRoadPoint(c.spot.x, c.spot.y, 80, true);
    if (!rp) return 'Geen plek voor de trekker';
    const at = pointAlongRoad(rp.road, rp, 12);
    // Eigen truck (#492): heb je een geschikte vrachtwagen, dan rijdt de baan
    // daarmee; anders staat de leen-truck klaar. De oplegger, het koppelen en de
    // rest van de rit blijven precies hetzelfde (semitrailer.js). De garage zet de
    // eigen truck op de plek van de leen-truck (ownedvehicles.js, via de haak).
    const kerb = Math.max(0, (rp.road.width || 6) / 2 - TRACTOR.wid / 2 - 0.3);
    const px = at.x - Math.sin(at.angle) * kerb, py = at.y + Math.cos(at.angle) * kerb;
    const [qx, qy] = c.world.map.escapeBuilding(px, py, TRACTOR.wid * 0.6);
    let eigen = null;
    try { eigen = eigenTruckHook.haal(c.world, qx, qy, at.angle); } catch (e) { console.error(e); }
    const v = eigen || spawnJobVehicle(c.world, at.x, at.y, { model: TRACTOR });
    if (!v) return 'Geen trekker beschikbaar';
    c.vehicle = v;
    c.ownVehicle = !!eigen;
    if (eigen) c.vehicleWord = 'je eigen truck';
    if (!v._vrachtBase) v._vrachtBase = { maxSpeed: v.model.maxSpeed, accel: v.model.accel, brake: v.model.brake, turnRate: v.model.turnRate };
    Object.assign(v.model, v._vrachtBase); // een eerdere rit met oplegger mag de eigen truck niet traag achterlaten (#492)
    c.data.base = { ...v._vrachtBase };
    return true;
  },

  needsVehicle: () => true,

  round(c) {
    const d = c.data, v = c.vehicle, map = c.world.map;
    const dest = randomStreetPoint(map, v.x, v.y, 450, 1300, { cats: ['normal'] })
      || { x: v.x + 600, y: v.y, name: streetNameAt(map, v.x + 600, v.y) || 'Hereweg' };
    clearTrailer(c);
    const dist = Math.hypot(dest.x - v.x, dest.y - v.y);
    // Vrachtmarkt (#492): geen random klant meer, maar een contract met type, tarief per km
    // en laad-/lostijd. De markt zelf is deterministisch per seed; de afstand van de rit komt
    // uit de wereld en is dat niet, dus een nieuwe dienst geeft een nieuw aanbod. Van de drie
    // aanbiedingen van de markt neemt de rit er per ronde een, zodat elk type langskomt.
    const markt = maakAanbod((c.round + 1) * 7919 + Math.round(dist), dist / 1000, c.level);
    const contract = markt[c.round % markt.length];
    // Elke rit kost geld (#492): brandstof, tol en een APK/onderhoudsdeel. De kosten
    // gaan meteen van je geld af via de finance-haak; het loon komt pas bij het lossen
    // binnen (c.complete), dus bruto min kosten is wat je aan de rit overhoudt.
    const bruto = contractLoon(contract);
    const kosten = ritKosten(dist / 1000, !!c.ownVehicle);
    d.kosten = kosten;
    const betaald = betaalRitkosten(c.world, kosten);
    const verwacht = c.pay ? c.pay(bruto) : bruto;
    const netto = Math.max(0, verwacht - kosten.totaal);
    // De oplegger staat met zijn achterkant tegen de laaddeur van een loods in de buurt (S11b, #1478): koppelen is een
    // achteruitmanoeuvre, niet meer rechtdoor. Zonder loods of laaddeur de oude plek: 8 m recht achter de trekker.
    const fw = fifthWheel(v, KP_BACK);
    const gap = 8;
    d.tr = newTrailer(contract.trailer, fw.x - Math.cos(v.angle) * gap, fw.y - Math.sin(v.angle) * gap, v.angle);
    const laad = findDock(map, v.x, v.y, d.tr.spec, { radius: 160, hallsOnly: true, near: (q) => Math.hypot(q.x - v.x, q.y - v.y) > 18 });
    if (laad) { const t = trailerAtDock(laad, d.tr.spec); d.tr.kx = t.kx; d.tr.ky = t.ky; d.tr.angle = t.angle; }
    d.laadDeur = laad;
    // bij de klant: een laaddeur in een gevel vlak bij de straat; zonder deur lossen zoals vroeger (stilstaan bij de losplaats)
    d.dock = findDock(map, dest.x, dest.y, d.tr.spec, { radius: 60 });
    d.tr.mesh = c.addMesh(buildTrailerMesh(d.tr.spec));
    poseTrailer(d.tr, v);
    d.contract = contract;
    d.dest = { x: dest.x, y: dest.y, street: dest.name || streetNameAt(map, dest.x, dest.y) || 'de weg' };
    d.dist = dist;
    d.phase = 'hook';
    d.cargo = 100;
    d.jack = false;
    d.hadJack = false;
    d.bumped = false;
    d.hinted = false;
    d.wachtHint = false;
    d.loadLeft = laadTijd(contract);
    d.losLeft = losTijd(contract);
    d.prevSpeed = null;
    d.prev = null;
    d.hitAt = -Infinity;
    Object.assign(v.model, d.base);
    // Laden en lossen horen bij de rit: die tijd komt bovenop de limiet, zodat wachten bij de
    // laaddeur of de losplaats nooit de reden is dat de klus mislukt.
    c.timeLeft = 90 + (d.dist * 1.7) / 10 + d.loadLeft + d.losLeft;
    c.msg(`Klus: ${contract.vracht} naar ${contract.klant}. ${contract.naam}, €${contract.tariefPerKm} per km. Rij achteruit onder de oplegger.`, 4.5);
    if (isGastWereld(c.world)) c.msg(`Ritkosten €${kosten.totaal}: brandstof €${kosten.brandstof}, tol €${kosten.tol}, onderhoud €${kosten.onderhoud}. Die gaan niet van jouw geld af in deze rit; het loon van de rit komt per ronde binnen.`, 5.5);
    else c.msg(`Ritkosten €${kosten.totaal}: brandstof €${kosten.brandstof}, tol €${kosten.tol}, ${c.ownVehicle ? 'APK en onderhoud' : 'onderhoud leen-truck'} €${kosten.onderhoud}. Van €${verwacht} bruto blijft ongeveer €${netto} over (excl. fooi)${betaald < kosten.totaal ? ` (je kon maar €${betaald} betalen)` : ''}.`, 5.5);
  },

  timeout: (c) => {
    const phase = c.data.phase;
    if (phase === 'hook') return 'de oplegger is aan een andere chauffeur gegeven';
    if (phase === 'load') return 'de laadploeg stopte ermee: de vracht staat er nog';
    if (phase === 'unload') return 'de afnemer sloot de losplaats: de lading staat er nog';
    return 'de lading kwam te laat. De klant belt de directie';
  },

  // Samen spelen (#492): de bijrijder (een meespelende gast) helpt met E bij het laden en het
  // lossen. Alleen in die twee fasen, vlak bij de trekker en terwijl hij stilstaat; de resterende
  // tijd gaat met een vaste stap omlaag (vrachtmarkt.js helpLaadTijd). De lading, de time-out en
  // het loon blijven zoals ze zijn. Het tempo van E begrenst coopbijbaan.js (ACTIE_WACHT_S); de
  // host leest de korte melding, de gast ziet de voortgang op het bord.
  helperActie(c, h) {
    if (!kanHelpen(c)) return false;
    const d = c.data, v = c.vehicle;
    if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) return false;
    if (Math.hypot(h.x - v.x, h.y - v.y) > HULP_R) return false;
    const links = d.phase === 'load' ? d.loadLeft : d.losLeft;
    const rest = helpLaadTijd(links, HELP_STAP_S);
    if (!(rest < links)) return false; // de fase is al klaar
    if (d.phase === 'load') d.loadLeft = rest; else d.losLeft = rest;
    c.msg(`De bijrijder pakt mee: ${d.phase === 'load' ? 'laden' : 'lossen'} nog ${Math.ceil(rest)} s.`, 2.2);
    return true;
  },

  update(dt, c) {
    const { world } = c;
    const map = world.map;
    const d = c.data, v = c.vehicle, p = hoofdspeler(world), tr = d.tr;
    if (!tr) return;
    if (d.phase === 'hook') {
      poseTrailer(tr, v);
      if (p.inVehicle !== v) return;
      if (Math.abs(v.speed) < 3 && couple(v, tr, KP_BACK)) {
        tr.load = 1;
        Object.assign(v.model, loadedHandling(tr, d.base));
        d.phase = 'load';
        d.loadLeft = laadTijd(d.contract);
        d.wachtHint = false;
        fx(world, 'bridge_clunk', tr.kx, tr.ky, { gain: 0.9, rate: 0.75 });
        c.msg(`Gekoppeld! De laadploeg begint: ${Math.round(d.loadLeft)} s laden, blijf rustig staan.`, 3.5);
      } else if (!d.hinted && Math.hypot(v.x - tr.kx, v.y - tr.ky) < 14) {
        d.hinted = true;
        c.msg(d.laadDeur ? 'Zet de trekker recht voor de oplegger en rij er achteruit onder.' : 'Achteruit, rechtdoor onder de oplegger.', 2.4);
      }
      return;
    }
    stepTrailer(tr, v, Math.max(dt, 1e-3), KP_BACK);
    // Botsvorm (S11b): de bak gaat niet door een gevel. Raakt hij er een, dan gaan trekker en oplegger terug naar de stand van
    // het vorige vrije beeld en staat de trekker stil; een klap boven HIT_SPEED kost lading, zoals een klap van de trekker.
    if (d.prev && trailerHitsBuilding(map, tr)) {
      const klap = Math.abs(v.speed), q = d.prev;
      v.x = q.x; v.y = q.y; v.angle = q.angle; v.speed = 0; v.driftX = 0; v.driftY = 0; v.yawVel = 0;
      tr.kx = q.kx; tr.ky = q.ky; tr.angle = q.ta; tr.jackknifed = q.jack;
      if (klap > HIT_SPEED && world.time - d.hitAt > 1) {
        d.hitAt = world.time;
        d.cargo = Math.max(0, d.cargo - Math.round(rand(5, 10)));
        d.bumped = true;
        fx(world, 'bridge_clunk', tr.kx, tr.ky, { gain: 1, rate: 0.6 });
        c.msg('De oplegger raakt de gevel (' + d.cargo + '% heel)', 2.6);
      }
    } else d.prev = { x: v.x, y: v.y, angle: v.angle, kx: tr.kx, ky: tr.ky, ta: tr.angle, jack: tr.jackknifed };
    poseTrailer(tr, v);
    if (tr.jackknifed && !d.jack) {
      d.jack = true;
      d.cargo = Math.max(0, d.cargo - 15);
      d.hadJack = true;
      fx(world, 'rail_squeal', tr.kx, tr.ky, { gain: 0.8 });
      c.msg('Inklapper! Dat voel je in de lading (-15%)', 2.8);
    } else if (!tr.jackknifed) d.jack = false;
    if (p.inVehicle === v) {
      if (d.prevSpeed != null && d.prevSpeed - v.speed > CRASH_DROP && d.prevSpeed > 5 && world.time - d.hitAt > 1) {
        d.hitAt = world.time;
        d.cargo = Math.max(0, d.cargo - Math.round(rand(8, 16)));
        d.bumped = true;
        fx(world, 'bridge_clunk', v.x, v.y, { gain: 1, rate: 0.6 });
        c.msg(`Boem! De lading schuift (${d.cargo}% heel)`, 2.6);
      }
      d.prevSpeed = v.speed;
    } else d.prevSpeed = null;
    if (d.cargo <= 0) { c.fail('de lading is verloren'); return; }
    // Laden na het koppelen en lossen bij de afnemer: alleen terwijl de trekker stilstaat.
    // Rijd je weg, dan pauzeert de ploeg en verlies je niets; de klok loopt wel door, maar
    // de laad- en lostijd zitten al in c.timeLeft. Wachten kan een ronde dus nooit laten falen.
    if (d.phase === 'load') {
      if (Math.abs(v.speed) < STIL_SPEED) {
        d.wachtHint = false;
        d.loadLeft -= dt;
        if (d.loadLeft <= 0) {
          d.phase = 'haul';
          c.msg(`Geladen: ${d.contract.vracht}. Naar ${d.contract.klant}, ${d.dest.street}. Rustig in de bocht.`, 3.5);
        }
      } else if (!d.wachtHint) {
        d.wachtHint = true;
        c.msg('De laadploeg wacht tot je stilstaat.', 2.6);
      }
      return;
    }
    if (d.phase === 'haul' && (d.dock ? dockHulp(tr, d.dock).ok : Math.hypot(v.x - d.dest.x, v.y - d.dest.y) < ARRIVE_R) && Math.abs(v.speed) < ARRIVE_SPEED) {
      d.phase = 'unload';
      d.losLeft = losTijd(d.contract);
      d.wachtHint = false;
      c.msg(`Bij ${d.contract.klant}: ${Math.round(d.losLeft)} s lossen. Blijf staan ${d.dock ? 'tegen de laaddeur' : 'bij de losplaats'}.`, 3);
    }
    if (d.phase === 'unload') {
      // lossen mag alleen bij de afnemer: rijd je weg, dan wacht de ploeg en verlies je niets
      const bijAfnemer = d.dock ? dockHulp(tr, d.dock).ok : Math.hypot(v.x - d.dest.x, v.y - d.dest.y) <= ARRIVE_R;
      if (!bijAfnemer) {
        if (!d.wachtHint) {
          d.wachtHint = true;
          c.msg(d.dock ? 'Zet de oplegger weer tegen de laaddeur; de ploeg wacht.' : 'Rijd terug naar de losplaats; de ploeg wacht.', 2.8);
        }
        return;
      }
      if (Math.abs(v.speed) < STIL_SPEED) {
        d.wachtHint = false;
        d.losLeft -= dt;
        if (d.losLeft <= 0) {
          uncouple(tr);
          const whole = d.cargo >= 100 && !d.hadJack;
          c.msg(whole ? pick(THANKS) : pick(BUMPY), 3.5);
          // Het loon komt uit het contract (vrachtmarkt.js); laadschade kort hetzelfde deel af als voorheen.
          const base = contractLoon(d.contract) * (0.4 + 0.6 * d.cargo / 100);
          // G38: een eigen truck met uitstraling geeft meer fooi en respect (de ene reputatie)
          const flash = whole ? showroomOf(c.vehicle, !!c.ownVehicle) : 0;
          if (flash >= SHOWROOM_RESPECT && !c.owner) { try { recordShowroomRide(world); } catch (e) { devWarn('g38', e); /* de fooi staat al */ } }
          c.complete({ base, tip: whole ? showroomTip(rand(12, 28), flash) : 0, text: whole ? (flash >= SHOWROOM_RESPECT ? 'Lading ongeschonden afgeleverd! De afnemer fotografeert je truck.' : 'Lading ongeschonden afgeleverd!') : `Afgeleverd, ${d.cargo}% heel.`, flawless: whole });
        }
      } else if (!d.wachtHint) {
        d.wachtHint = true;
        c.msg('De afnemer wacht tot je stilstaat.', 2.6);
      }
      return;
    }
  },

  view(c) {
    const d = c.data, tr = d.tr;
    if (!tr) return { help: false };
    const help = kanHelpen(c); // de bijrijder kan nu met E helpen (#492)
    const regels = vrachtRegels(d.phase, d.phase === 'hook' ? NaN : d.cargo); // #989
    if (d.phase === 'hook') {
      const h = koppelHulp(c.vehicle, tr, KP_BACK);
      return { help, regels, marker: { x: tr.kx, y: tr.ky }, progress: `Rit ${c.streak + 1} · koppelen · ${Math.round(h.dist)} m, ${h.tip}`, goal: { label: `Koppel de ${tr.spec.name.toLowerCase()}`, desc: d.laadDeur ? 'Hij staat bij de laaddeur: draai en rij er achteruit onder' : 'Achteruit, rechtdoor onder de oplegger' } };
    }
    if (d.phase === 'load') {
      return { help, regels, marker: { x: tr.kx, y: tr.ky }, progress: `Rit ${c.streak + 1} · laden ${Math.max(0, Math.ceil(d.loadLeft))} s · lading ${d.cargo}% heel`, goal: { label: 'Laden bij de oplegger', desc: `${d.contract.vracht} · blijf staan, de laadploeg is bezig` } };
    }
    if (d.phase === 'unload') {
      return { help, regels, marker: { x: d.dock ? d.dock.x : d.dest.x, y: d.dock ? d.dock.y : d.dest.y }, progress: `Rit ${c.streak + 1} · lossen ${Math.max(0, Math.ceil(d.losLeft))} s · lading ${d.cargo}% heel`, goal: { label: `Lossen bij ${d.contract.klant}`, desc: `${d.dest.street} · ${d.contract.vracht}` } };
    }
    if (d.dock && Math.hypot(v0(c).x - d.dock.x, v0(c).y - d.dock.y) < 45) {
      const h = dockHulp(tr, d.dock);
      return { help, regels, marker: { x: d.dock.x, y: d.dock.y }, progress: `Rit ${c.streak + 1} · laaddeur · ${Math.round(h.dist)} m, ${h.tip}`, goal: { label: `Achteruit tegen de laaddeur van ${d.contract.klant}`, desc: `${d.dest.street} · ${d.contract.vracht}` } };
    }
    return { help, regels, marker: { x: d.dock ? d.dock.x : d.dest.x, y: d.dock ? d.dock.y : d.dest.y }, progress: `Rit ${c.streak + 1} · ${d.contract.naam} · €${d.contract.tariefPerKm} per km`, goal: { label: `Naar ${d.contract.klant}`, desc: `${d.dest.street} · ${d.contract.vracht}. Geen inklappers!` } };
  },

  stop(c) {
    if (c.vehicle && c.data.base) Object.assign(c.vehicle.model, c.data.base); // de eigen truck houdt zijn eigen prestaties (#492)
    clearTrailer(c);
  },
};


