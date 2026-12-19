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
import { newTrailer, couple, uncouple, stepTrailer, fifthWheel, koppelHulp } from './semitrailer.js';
import { findDock, trailerAtDock, trailerHitsBuilding, trailerBody, dockHulp, KP_FRONT } from './freightdock.js';
import { laadTijd, losTijd, helpLaadTijd, HELP_STAP_S } from './vrachtmarkt.js';
import { ritKosten, eigenTruckHook } from './vrachtkosten.js';
import { showroomOf, showroomTip, SHOWROOM_RESPECT } from './tuningpurpose.js'; // G38: een mooie eigen truck geeft meer fooi
import { recordShowroomRide } from './reputationlive.js';
import { noteMoney } from './finance.js';
import { betaalBanenUitgave, isGastWereld } from './sidejobwereld.js';
// Vrachtwagenchauffeur (#1570 tot en met #1574): de rit komt van de vrachtbeurs per rang, met rij- en rusttijden, brandstof, boetes en schade.
import { rangHook } from './truckcareer.js';
import { planRun, roadStep, runHandling } from './vrachtrit.js';
import { settle, KIND_NAMES } from './vrachtbeurs.js';
import { getSettings } from './settings.js';
import { newDriver, applyRealism, refuel, addFine, addDamage, damageSpeedFactor, crashCost, fatigue, inspect, BREAK_S, DRIVE_MAX_S } from './vrachtrijden.js';
import { signLabel } from './vrachtnav.js';
import { urgentie, etappeStand, etappeMelding, ritKaartje, rijtijdVan, insteekBeoordeling, moeMelding, konvooiKlok } from './freighthud.js'; // #1630, #1687
import { toonRitkaartje, tikVrachtschermen, ruimVrachtschermen } from './vrachtschermen.js'; // #1687: het ritkaartje als scherm en de rand bij vermoeidheid
import { sfxEvent } from './sfx/haken.js'; // #1687: de zucht bij vermoeidheid
import { worldPlaceAt, worldPlaceNamed } from './worldplaces.js';
import { vracht, takeChosen, takeTakeover } from './vrachtstaat.js'; // het wagenpark, de tachograaf en de tank bewaren in de save (#1575)
import { truckStats } from './vrachtbedrijf.js';
import { routeBetween } from './truckpathing.js';
import { follow, needsReroute, announceLevel } from './vrachtnav.js';
import { reverseAdvice, shockDamage, ASSIST } from './vrachtgedrag.js';
import { afleverStaat, staatTekst } from './afleverstaat.js'; // golf4-g1 (vracht 8)
import { konvooiBonusVoorRit, konvooiRitEinde, convoySnelheden } from './vrachtkonvooinet.js';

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

// De weg per beeld (#1573): de tachograaf en de tank van deze dienst, een boete voor een flitser en een lege tank. Alles komt uit vrachtrit.js;
// hier worden alleen het voertuig en het geld bijgewerkt.
// De navigatie (#1574): de route over het wegennet naar de bestemming, de aanwijzing en een nieuwe route als je er drie seconden naast zit.
function navStap(dt, c) {
  const d = c.data, v = c.vehicle;
  if (!d.nav) { d.nav = routeBetween(v.x, v.y, d.dest.x, d.dest.y); d.navS = 0; d.navText = ''; return; }
  const st = follow(d.nav.route, { x: v.x, y: v.y }, { speed: Math.abs(v.speed), lastS: d.navS });
  if (st.ok) d.navS = st.s;
  d.navText = st.text || '';
  d.offS = st.offRoute ? d.offS + dt : 0;
  if (needsReroute(st, d.offS)) { d.nav = routeBetween(v.x, v.y, d.dest.x, d.dest.y); d.navS = 0; d.offS = 0; d.announce = 0; c.msg('Nieuwe route berekend.', 2); return; }
  const lvl = st.next ? announceLevel(st.next.dist) : 0;
  if (lvl > d.announce) { d.announce = lvl; if (lvl >= 1) c.msg(st.text, 2.4); } else if (!st.next || lvl === 0) d.announce = 0;
}

// De achteruithulp (#1572): bij de laaddeur van de klant stuurt de hulp mee zolang je achteruit rijdt; met "tips" alleen de tekst (de stand in vrachtstaat.js, assist).
function assistStap(dt, c) {
  const d = c.data, v = c.vehicle, tr = d.tr, level = vracht().assist;
  d.hulpTekst = '';
  if (!d.dock || !tr || level < ASSIST.hints || Math.hypot(v.x - d.dock.x, v.y - d.dock.y) > 45) return;
  const a = reverseAdvice(v, tr, d.dock, level);
  d.hulpTekst = a.text;
  if (level >= ASSIST.steer && v.speed < -0.3 && !a.done) v.angle += (v.speed / 4) * Math.tan(0.55 * a.steer) * dt * 0.7; // de hulp is een zetje bovenop jouw stuur
}

function wegStap(dt, c) {
  const { world } = c, d = c.data, v = c.vehicle;
  navStap(dt, c);
  assistStap(dt, c);
  d.haulS = (d.haulS || 0) + dt; // #1687: een etappe is een stuk rijtijd; de melding op de grens wijst naar een pauze
  const st = etappeStand(rijtijdVan(d.order), d.haulS), em = etappeMelding(d.etappeNu || 1, st);
  if (st.nu) d.etappeNu = st.nu;
  if (em) c.msg(em, 4);
  const moe = moeMelding(d.moeTrede || 0, fatigue(d.driver)); // #1687: een zucht en een melding per trede van vermoeidheid
  d.moeTrede = moe.trede;
  tikVrachtschermen(dt, fatigue(d.driver), world.time || 0); // #1687: de rand wordt donkerder naarmate je moeier wordt
  if (moe.tekst) { c.msg(moe.tekst, 4); sfxEvent(world, moe.geluid, v.x, v.y); }
  const placeXY = (name) => { const p = worldPlaceNamed(name); return p && Number.isFinite(p.x) ? { x: p.x, y: p.y } : null; };
  const out = roadStep(d.road, { dt, speed: v.speed, x: v.x, y: v.y, placeXY, own: !!c.ownVehicle });
  for (const e of out.events) {
    c.msg(e.text, 3.5);
    if (e.euro) { betaalBanenUitgave(world, e.euro, 'Overige uitgaven', noteMoney); addFine(d.driver, e.euro); d.fines += e.euro; }
  }
  const traag = damageSpeedFactor(d.driver); // een beschadigde truck is trager: tot 70 procent van zijn topsnelheid
  const top = (v.model && v.model.maxSpeed || 0) * traag;
  if (traag < 1 && top > 0 && v.speed > top) v.speed = Math.max(top, v.speed - 6 * dt);
  if (out.sway) v.angle += out.sway * dt * 2;
  if (out.dry) v.speed *= Math.max(0, 1 - 1.5 * dt);
  if (out.refuel) {
    const r = refuel(d.driver, out.refuel.factor, null, world.money || 0);
    if (r.litres > 0) { betaalBanenUitgave(world, r.cost, 'Overige uitgaven', noteMoney); c.msg(`Getankt bij ${out.refuel.stop.name}: ${r.litres} l voor €${r.cost}.`, 3); d.refuelBroke = false; }
    else if (!d.refuelBroke) { d.refuelBroke = true; c.msg('Je hebt te weinig geld om te tanken.', 3); }
  }
}

// #1687: de konvooiklok in de voortgangsregel, alleen in een konvooi met rijdende leden (elke speler rekent hem zelf uit de gedeelde posities)
function konvooiRegel(c) {
  const sp = convoySnelheden(c.world), d = c.data;
  if (!sp || !d.dest) return '';
  const k = konvooiKlok(sp, Math.hypot(d.dest.x - v0(c).x, d.dest.y - v0(c).y));
  return k.tekst ? ` · ${k.tekst}` : '';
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
    // de tachograaf en de tank horen bij de speler en staan in de save (vrachtstaat.js); de onderdelen van zijn eerste truck uit het wagenpark
    // (vrachtbedrijf.js) tellen mee voor optrekken, remmen, tank en rust
    const staat = vracht();
    c.data.driver = staat.driver;
    applyRealism(c.data.driver, !!getSettings().truckRealistic); // #1572: de schakelaar Vrachtwagen realistischer
    const stats = truckStats(staat.fleet.trucks[0], c.data.base, 400);
    Object.assign(c.data.base, stats.handling);
    Object.assign(v.model, c.data.base);
    c.data.driver.tankL = stats.tankL; c.data.driver.restFactor = stats.restFactor;
    if (c.data.driver.fuelL > stats.tankL) c.data.driver.fuelL = stats.tankL;
    return true;
  },

  needsVehicle: () => true,

  round(c) {
    const d = c.data, v = c.vehicle, map = c.world.map;
    clearTrailer(c);
    // Vrachtbeurs (#1571): de opdracht komt van het bord van jouw rang; de bestemming is de echte plaats uit de wereld, of (zonder die plaats)
    // een straatpunt in de buurt met een opnieuw berekende opdracht (vrachtrit.js planRun).
    const rank = Math.max(1, Math.min(6, rangHook.haal(c.world) || 1));
    const placeXY = (name) => { const p = worldPlaceNamed(name); return p && Number.isFinite(p.x) ? { x: p.x, y: p.y } : null; };
    // een opdracht uit het beursscherm of een oplegger die een andere speler aan je overdroeg gaat voor het bord; de overname betaalt wat er van de prijs over is
    const overname = takeTakeover();
    const forced = overname ? { ...overname.order, price: overname.priceLeft } : takeChosen();
    d.overname = overname || null;
    const plan = planRun({
      seed: (vracht().boardSeed + c.round) * 7919 + Math.round(v.x / 50) * 31 + Math.round(v.y / 50), rank, round: c.round, x: v.x, y: v.y,
      forced,
      w: {
        placeAt: (x, y) => { const q = worldPlaceAt(x, y); return q && q.place ? q.place.name || q.place : null; },
        placeXY,
        snap: (x, y) => { const rp = map.nearestRoadPoint(x, y, 400, true); return rp ? { x: rp.x, y: rp.y } : null; },
        fallback: () => randomStreetPoint(map, v.x, v.y, 450, 1300, { cats: ['normal'] }) || { x: v.x + 600, y: v.y, name: streetNameAt(map, v.x + 600, v.y) || 'Hereweg' },
      },
    });
    const dest = { x: plan.dest.x, y: plan.dest.y, name: plan.dest.name };
    const dist = Math.hypot(dest.x - v.x, dest.y - v.y);
    const order = plan.order;
    const contract = { type: order.kind, naam: order.what, trailer: order.trailer, klant: order.client, vracht: order.what, afstandKm: order.km, tariefPerKm: Math.round(order.price / Math.max(1, order.km)), laadSeconden: order.loadS, losSeconden: order.unloadS, toeslag: 0 };
    d.order = order;
    d.haulS = 0; d.etappeNu = 1; d.klappen = 0; d.inklappers = 0; // #1687: etappes, en wat het insteken straks beoordeelt
    d.bruto = order.price;
    d.startT = c.world.time;
    d.fines = 0;
    if (!d.driver) d.driver = vracht().driver;
    d.nav = null; d.navT = 0; d.offS = 0; d.announce = 0;
    d.road = { driver: d.driver, order, t: 0, lastSpeed: null }; // de toestand van de weg (vrachtrit.js roadStep)
    d.tNow = 0;
    // Elke rit kost tol en een APK/onderhoudsdeel (#492); de brandstof zit er niet meer bij: die tank je zelf bij een truckstop (vrachtrijden.js).
    const kosten = ritKosten(dist / 1000, !!c.ownVehicle);
    kosten.totaal -= kosten.brandstof; kosten.brandstof = 0;
    d.kosten = kosten;
    const betaald = betaalRitkosten(c.world, kosten);
    const bruto = order.price;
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
    // de deadline van de opdracht telt voor het loon (te laat kost een deel); de klus zelf mislukt pas ruim daarna, met de verplichte pauzes erbij
    c.timeLeft = 120 + order.deadlineS * 1.7 + BREAK_S * (1 + Math.floor(order.deadlineS / DRIVE_MAX_S));
    c.msg(`Klus: ${order.what} naar ${contract.klant}${plan.real ? ` (${dest.name}, ${order.km} km)` : ''}${order.kind !== 'normal' ? `, ${KIND_NAMES[order.kind]}${order.label ? ` (${order.label})` : ''}` : ''}, ${order.tons} t, binnen ${Math.ceil(order.deadlineS / 60)} min, €${order.price}. Rij achteruit onder de oplegger.`, 5);
    toonRitkaartje(ritKaartje(order)); // #1687: het kaartje staat een paar seconden in beeld (alleen bij wie de rit rijdt)
    const kaart = ritKaartje(order).rijen.find((r) => r.l === 'Etappes'); // #1687: een lange rit in etappes, met een pauze als grens
    if (kaart) c.msg(`Lange rit: ${kaart.n}. Op elke grens past een pauze.`, 4);
    if (isGastWereld(c.world)) c.msg(`Ritkosten €${kosten.totaal}: tol €${kosten.tol}, onderhoud €${kosten.onderhoud}; diesel tank je zelf bij een truckstop. Die kosten gaan niet van jouw geld af in deze rit; het loon van de rit komt per ronde binnen.`, 5.5);
    else c.msg(`Ritkosten €${kosten.totaal}: tol €${kosten.tol}, ${c.ownVehicle ? 'APK en onderhoud' : 'onderhoud leen-truck'} €${kosten.onderhoud}. Van €${verwacht} bruto blijft ongeveer €${netto} over (zonder fooi en diesel)${betaald < kosten.totaal ? ` (je kon maar €${betaald} betalen)` : ''}.`, 5.5);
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
        Object.assign(v.model, runHandling(d.base, d.order)); // massa van de lading, snelheidslimiet voor gevaarlijke en overmaatse lading (vrachtgedrag.js)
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
        d.klappen = (d.klappen || 0) + 1;
        fx(world, 'bridge_clunk', tr.kx, tr.ky, { gain: 1, rate: 0.6 });
        c.msg('De oplegger raakt de gevel (' + d.cargo + '% heel)', 2.6);
      }
    } else d.prev = { x: v.x, y: v.y, angle: v.angle, kx: tr.kx, ky: tr.ky, ta: tr.angle, jack: tr.jackknifed };
    poseTrailer(tr, v);
    d.road.t += dt;
    // wat de schermen en de overdracht van een oplegger (vrachtkonvooinet.js) van deze rit moeten weten
    world.vrachtJob = { order: d.order, doneFrac: d.nav && d.nav.route && d.nav.route.length > 0 ? Math.min(1, (d.navS || 0) / d.nav.route.length) : 0, leg: d.overname ? d.overname.leg : 0, priceLeft: d.order.price, speed: Math.abs(v.speed), phase: d.phase };
    if (d.phase === 'haul') wegStap(dt, c); // de weg: rijtijden, diesel, flitser (vrachtrit.js roadStep)
    if (tr.jackknifed && !d.jack) {
      d.jack = true;
      d.cargo = Math.max(0, d.cargo - 15);
      d.hadJack = true;
      d.inklappers = (d.inklappers || 0) + 1;
      fx(world, 'rail_squeal', tr.kx, tr.ky, { gain: 0.8 });
      c.msg('Inklapper! Dat voel je in de lading (-15%)', 2.8);
    } else if (!tr.jackknifed) d.jack = false;
    if (p.inVehicle === v) {
      if (d.prevSpeed != null && d.prevSpeed - v.speed > CRASH_DROP && d.prevSpeed > 5 && world.time - d.hitAt > 1) {
        d.hitAt = world.time;
        const kost = crashCost(d.prevSpeed - v.speed, d.order && d.order.kind, Math.random, shockDamage); // breekbaar telt dubbel (audit vracht #3)
        d.cargo = Math.max(0, d.cargo - kost.cargo);
        addDamage(d.driver, kost.truck); // de schade aan de trekker zelf: repareren in het wagenpark kost nu iets
        d.bumped = true;
        fx(world, 'bridge_clunk', v.x, v.y, { gain: 1, rate: 0.6 });
        c.msg(`Boem! De lading schuift (${d.cargo}% heel)`, 2.6);
      }
      d.prevSpeed = v.speed;
    } else d.prevSpeed = null;
    // een andere speler nam je oplegger over (vrachtkonvooinet.js): jouw deel is al geboekt; de rit eindigt hier zonder verdere betaling
    if (world.vrachtOverdragen && d.order && world.vrachtOverdragen.orderId === d.order.id) {
      world.vrachtOverdragen = null;
      uncouple(tr);
      c.complete({ base: 0, tip: 0, text: 'Je oplegger is overgedragen.', flawless: false });
      return;
    }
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
          d.navFrom = { x: v.x, y: v.y };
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
      if (d.dock) { const hh = dockHulp(tr, d.dock), ib = insteekBeoordeling({ dist: hh.dist, hoek: hh.hoek, klappen: d.klappen, inklappers: d.inklappers }); d.insteek = ib; c.msg(`Insteken: ${ib.cijfer}/10. ${ib.tekst}`, 4); } // #1687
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
          if (whole && c.data.order && c.data.order.kind === 'fragile') c.msg('Geen barst in het glas.', 2);
          c.msg(whole ? pick(THANKS) : pick(BUMPY), 3.5);
          // Het loon komt uit het contract (vrachtmarkt.js); laadschade kort hetzelfde deel af als voorheen.
          // Vrachtbeurs (#1571): prijs min een deel voor te laat en voor schade; een controle na afloop kijkt naar je tachograaf (vrachtrijden.js inspect).
          const uitslag = settle(d.order, { timeS: d.road.t, damagePct: 100 - d.cargo });
          const kbonus = konvooiBonusVoorRit(world, uitslag.pay, d.order.id); // een konvooi met een medespeler betaalt extra, per speler en één keer (vrachtkonvooinet.js)
          if (kbonus > 0) c.msg(`Konvooibonus: €${kbonus}.`, 3);
          const base = uitslag.pay + kbonus;
          vracht().runs++;
          konvooiRitEinde(world);
          const controle = inspect(d.driver, { payloadT: d.order.tons });
          for (const f of controle) { betaalBanenUitgave(world, f.euro, 'Overige uitgaven', noteMoney); addFine(d.driver, f.euro); c.msg(`Controle: ${f.text}. Boete €${f.euro}.`, 4); }
          // golf4-g1 (audit vracht 8): één afleverstaat in plaats van losse meldingen; de boetes van de controle staan er al in
          const staat = afleverStaat(uitslag, { prijs: d.order.price, kbonus, controle: controle.reduce((a, f) => a + f.euro, 0), schadePct: 100 - d.cargo, urgentie: d.order.urgentie });
          c.msg(staatTekst(staat), 7);
          c.msg(staat.zin, 4);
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
      return { help, regels, marker: { x: d.dock.x, y: d.dock.y }, progress: `Rit ${c.streak + 1} · laaddeur · ${Math.round(h.dist)} m, ${d.hulpTekst || h.tip}`, goal: { label: `Achteruit tegen de laaddeur van ${d.contract.klant}`, desc: `${d.dest.street} · ${d.contract.vracht}` } };
    }
    return { help, regels, marker: { x: d.dock ? d.dock.x : d.dest.x, y: d.dock ? d.dock.y : d.dest.y }, progress: `Rit ${c.streak + 1} · ${d.order.what} · ${d.order.tons} t · ${urgentie({ deadlineS: d.order.deadlineS, verstrekenS: d.road && d.road.t }).tekst || 'onderweg'} · tank ${Math.round((d.driver.fuelL / d.driver.tankL) * 100)}% · moe ${Math.round(fatigue(d.driver) * 100)}%${konvooiRegel(c)}`, goal: { label: `Naar ${d.contract.klant}`, desc: `${signLabel(d.dest.street, d.nav && d.nav.route ? Math.max(0, d.nav.route.length - (d.navS || 0)) : Math.hypot(v0(c).x - d.dest.x, v0(c).y - d.dest.y))} · ${d.navText || d.contract.vracht}` } };
  },

  stop(c) {
    ruimVrachtschermen();
    if (c.world && c.world.vrachtJob) c.world.vrachtJob = null;
    if (c.vehicle && c.data.base) Object.assign(c.vehicle.model, c.data.base); // de eigen truck houdt zijn eigen prestaties (#492)
    clearTrailer(c);
  },
};


