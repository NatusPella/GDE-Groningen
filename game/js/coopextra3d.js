// Samen spelen (#428): de rest van de wereld van de host bij een gast, getekend. Voetgangers met het echte uiterlijk, lopen,
// groeten, feesten en praten; dieren in de buurt; de verkeerslichten van de host; kapotte en omgevallen objecten.
// De gegevens komen uit world.coopExtra (coopextra.js, gevuld door coopnet.js); de plekken van voetgangers uit de snapshot
// (world.coopHost.voetgangers). De host blijft leidend: de gast leest alleen. Alleen three.js en bestaande bouwers.
import { leeftijdVanCode } from './leeftijd.js';
import { npcLookVoorLeeftijd } from './leeftijdkleding.js';
import { wctxLees } from './coopextra.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, disposeObject } from './scene3d.js';
import { buildPersonMesh, animatePersonWalk, waveOverlay, juichOverlay, setHeldWeapon, applyAttackPose, applyHitReaction } from './models3d_people.js';
import { attachCarry, carryPose } from './streetlife3d.js';
import { juichHoek } from './vrijgezellen.js';
import { buildWildlifeMesh3D, animateWildlifeMesh3D } from './wildlife.js';
import { buildAnimalModel } from './animalmodels.js';
import { getTrafficControllers, updateTrafficLights } from './trafficlights.js';
import { breakPropByKey, restorePropByKey, isPropBroken } from './breakables.js';
import { isHuisdierHond, DIER_MAX_SCHAAL, veiligeDierSchaal, VOGEL_HOOGTE, SEAL_STATES, WOLF_STATES_NET, V_GROET, V_FEEST, V_WAPEN, V_AANVAL, V_GERAAKT, V_LIGT, lichtVerschil, standVers, standKapotslag, MISC_KERMIS, MISC_STUNT, MISC_PUNTEN, MISC_PEDS, MISC_WERELD, MISC_SPREKERS, leesStunt, leesPunten, leesPeds, leesWereld, leesSprekers, WERELD_BRUG, WERELD_SLUIS, WERELD_GARAGE, standRekwisieten, standDuif, standAanhanger, standKarren, standBallonnen } from './coopextra.js';
import { bouwKar } from './aanhangerlive.js';
import { buildAtmTrailer } from './introkitchen3d.js';
import { SPIKE_SPAN, SPIKE_DEPTH } from './roadshards.js';
import { getMovableBridges, BRIDGE_TIMING, syncRiderDecks } from './movablebridges.js';
import { getSluizen, signalOf } from './sluizen.js';
import { LOCK_TIMING } from './locks.js';
import { zetGaragePoortVanHost } from './home.js';
import { KERMIS, setKermisOverride } from './kermis.js';
import { buildPigeonBird, posePigeonBird } from './pigeonmode.js';
import { stuntPropMesh } from './stuntavond.js';
import { buildWaypointDotMesh3D } from './missionmarker3d.js';
import { gastOverwegen } from './railway.js';
import { queueAnimalHit, WOLF_BITE } from './provinceanimals.js';
import { vcMaterial, markShared } from './pixelart3d.js';
import { propGeometry } from './propmodels3d.js';
import { buildHayWagon, setWagonBales, buildFallenBale, buildChurnGroup, buildSchoolKid, buildSoupPot, releaseRideProp } from './sidejobprops3d.js';
import { hoofdspeler } from './spelersregister.js';
import { devWarn } from './devwarn.js';
import { bouwKlantFiguur } from './taxipassagier3d.js';
import { gastBallonnenTik } from './multiplayerballon.js'; // de ballonmanden van de gastheer (G19)
import { lieLift } from './ragdollrest.js';

const EEND = ['drake', 'hen', 'swan', 'goose'];
const hex = (s) => parseInt(String(s).replace('#', ''), 16);
const grond = (world, x, y) => { try { return world.map && world.map.groundHeightAt && world.map.elev && world.map.elev.has ? world.map.groundHeightAt(x, y) : 0; } catch (e) { return 0; } };
const verwijder = (scene, m) => { scene.remove(m); disposeObject(m); }; // dezelfde opruiming als voor de voetgangers en dieren van het eigen spel (gedeelde geometrie en materialen blijven)

// ----------------------------------------------------------- voetgangers
const pop = new Map(); // id -> { mesh, sig, v, vorig }
const wacht = new Map(); // id -> sinds wanneer we op het uiterlijk wachten
const SHIRT_TERUG = 0xcaa46a, HUID_TERUG = 0xe0b48a;
const NIET_LANGER_WACHTEN = 1.0; // s: zolang wachten we op het uiterlijk voor we een eenvoudig poppetje bouwen

function bouwPop(p, ui) {
  const seed = ui ? ui.zaad : p.id * 3.7 + 11;
  // een voetganger met een rol (gewone straatmens): dezelfde outfit als bij de gastheer, uit zaad, rol, leeftijd en kleding-context (geen lokaal weer of instellingen)
  const cat = ui && leeftijdVanCode(ui.lf) ? leeftijdVanCode(ui.lf).cat : 'volwassen';
  if (ui && ui.rol && !ui.look) { const n = npcLookVoorLeeftijd(seed, ui.rol, { ...(wctxLees(ui.wctx) || {}), hair: true, body: true, old: cat === 'bejaard', leeftijd: cat }, {}, cat); ui = { ...ui, look: n.look }; }
  const opts = ui && ui.look ? { seed, look: ui.look } : { seed, ...(leeftijdVanCode(ui && ui.lf) ? { ageCat: leeftijdVanCode(ui.lf).cat } : {}) };   // de categorie van de gastheer (leeftijd.js)
  const m = buildPersonMesh(ui ? hex(ui.kleding) : p.agent ? 0x1c3fae : SHIRT_TERUG, ui ? hex(ui.huid) : HUID_TERUG, opts);
  m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  if (ui && ui.draagt) { try { attachCarry(m, ui.draagt); } catch (e) { devWarn('coopextra3d', e); } }
  return m;
}
const sigVan = (ui) => (ui ? `${ui.kleding}|${ui.huid}|${ui.zaad}|${ui.draagt || ''}|${ui.lf || 0}|${ui.look ? JSON.stringify(ui.look) : ''}` : 'terug');

export function syncGastVoetgangers(world, lijst, dt) {
  const scene = getScene(); if (!scene) return { echt: 0, rest: 0, ligt: 0, wapen: 0, vecht: 0 };
  const stand = world.coopExtra, vers = stand && standVers(stand, world.time);
  const nu = world.time || 0;
  const gezien = new Set();
  const mp = vers ? stand.misc.get(MISC_PEDS) : null; // wie een wapen draagt of vecht (wapen, soort slag)
  const pedX = mp ? (mp.lijst || (mp.lijst = leesPeds(mp.data) || new Map())) : null;
  let ligt = 0, wapens = 0, vecht = 0;
  for (const p of lijst || []) {
    gezien.add(p.id);
    const ui = vers ? stand.uiterlijk.get(p.id) : null, vs = vers ? stand.voetgangers.get(p.id) : null;
    let e = pop.get(p.id);
    if (!e) {
      if (!ui && vers) { // nog geen uiterlijk: even wachten, daarna een eenvoudig poppetje (het echte volgt zodra het binnen is)
        if (!wacht.has(p.id)) wacht.set(p.id, nu);
        if (nu - wacht.get(p.id) < NIET_LANGER_WACHTEN) continue;
      }
      wacht.delete(p.id);
      let m = null; try { m = bouwPop(p, ui); } catch (er) { m = null; }
      if (!m) continue;
      scene.add(m);
      e = { mesh: m, sig: sigVan(ui), v: 0, vorig: null, eerste: true }; pop.set(p.id, e);
    } else if (ui && e.sig !== sigVan(ui)) { // het uiterlijk kwam later binnen (of veranderde): opnieuw bouwen, op dezelfde plek
      let m = null; try { m = bouwPop(p, ui); } catch (er) { m = null; }
      if (m) { m.position.copy(e.mesh.position); m.rotation.copy(e.mesh.rotation); verwijder(scene, e.mesh); scene.add(m); e.mesh = m; e.sig = sigVan(ui); }
    }
    const m = e.mesh;
    const afstand = e.vorig ? Math.hypot(p.x - e.vorig.x, p.y - e.vorig.y) : 0;
    const snel = dt > 0 ? afstand / dt : 0; e.vorig = { x: p.x, y: p.y };
    const doel = vs ? vs.speed : Math.min(snel, 12);
    e.v += (doel - e.v) * Math.min(1, dt * 6);
    if (vs && (vs.flags & V_LIGT)) { // dood of omgevallen: achterover vallen en liggen, zoals bij de host (scene3d.js)
      if (e.lig == null) e.lig = e.eerste ? nu - 1 : nu;
      const val = Math.min(1, (nu - e.lig) / 0.3);
      m.position.set(p.x, 0.14 * val + grond(world, p.x, p.y), p.y); m.rotation.set(0, -p.angle, val * val * Math.PI / 2);
      try { animatePersonWalk(m, 0, dt); } catch (er) { devWarn('coopextra3d', er); }
      if (val >= 1) { try { m.position.y += lieLift(m, world.map); } catch (er) { devWarn('coopextra3d', er); } } // rust op de ondergrond (ragdollrest.js), net als bij de host
      e.eerste = false; ligt++;
      continue;
    }
    if (e.lig != null) { e.lig = null; m.rotation.set(0, -p.angle, 0); m.userData.lieLift = undefined; }
    e.eerste = false;
    m.position.set(p.x, grond(world, p.x, p.y), p.y); m.rotation.y = -p.angle;
    try { animatePersonWalk(m, Math.min(e.v, 8), dt); } catch (er) { devWarn('coopextra3d', er); }
    const ui2 = ui || (stand && stand.uiterlijk.get(p.id));
    if (ui2 && ui2.draagt) { try { carryPose(m, ui2.draagt); } catch (er) { devWarn('coopextra3d', er); } }
    if (vs) { // een wapen in de hand en een vechtbeweging, een klap die aankomt
      const wp = pedX ? pedX.get(p.id) : null;
      const wapen = (vs.flags & V_WAPEN) && wp ? wp.wapen : '';
      if (wapen !== (e.wapen || '')) { e.wapen = wapen; try { setHeldWeapon(m, wapen || null); } catch (er) { devWarn('coopextra3d', er); } }
      const slaat = !!((vs.flags & V_AANVAL) && wp && wp.fx);
      if (slaat) { if (!e.fx || nu - e.fx.start > 0.8) e.fx = { type: wp.fx, swing: wp.swing || undefined, start: nu }; } else e.fx = null;
      if (wapen || e.fx) { try { applyAttackPose(m, e.fx, nu, null); } catch (er) { devWarn('coopextra3d', er); } }
      if (wapen) wapens++; if (slaat) vecht++;
      if (vs.flags & V_GERAAKT) { if (!e.klap || nu - e.klap > 0.8) e.klap = nu; }
      if (e.klap && nu - e.klap < 0.6) { try { applyHitReaction(m, { t: e.klap, dx: Math.cos(p.angle), dy: Math.sin(p.angle), k: 0.7 }, nu, p.angle); } catch (er) { devWarn('coopextra3d', er); } }
    }
    if (vs) {
      if (vs.flags & V_GROET) { try { waveOverlay(m, nu + p.id * 0.37, 1); } catch (er) { devWarn('coopextra3d', er); } }
      if (vs.flags & V_FEEST) { try { const h = juichHoek(nu + p.id * 0.37, 1); juichOverlay(m, nu, h.links, h.rechts, h.spring, 1); } catch (er) { devWarn('coopextra3d', er); } }
    }
  }
  for (const [id, e] of pop) if (!gezien.has(id)) { verwijder(scene, e.mesh); pop.delete(id); }
  for (const id of wacht.keys()) if (!gezien.has(id)) wacht.delete(id);
  let terug = 0; for (const e of pop.values()) if (e.sig === 'terug') terug++;
  return { echt: pop.size - terug, rest: terug, ligt, wapen: wapens, vecht };
}

// Wat voetgangers zeggen: als tekstballon (scene3d.js syncSpeechBubbles leest world.extraSpeakers)
const sprekers = new Map(); // id -> { x, y, h, speechText, speechUntil }
export function syncGastSpraak(world, lijst) {
  const stand = world.coopExtra; if (!stand || !standVers(stand, world.time)) return;
  const nu = world.time || 0;
  if (!world.extraSpeakers) world.extraSpeakers = [];
  const plek = new Map(); for (const p of lijst || []) plek.set(p.id, p);
  for (const [id, s] of stand.spraak) {
    const p = plek.get(id); if (!p || nu - s.at > 0.8) continue;
    let o = sprekers.get(id);
    if (!o || o.speechText !== s.tekst) { o = { x: p.x, y: p.y, h: 2.1, speechText: s.tekst, speechUntil: nu + 0.9 }; sprekers.set(id, o); }
    o.x = p.x; o.y = p.y; o.speechUntil = Math.max(o.speechUntil, nu + 0.9);
    if (!world.extraSpeakers.includes(o)) world.extraSpeakers.push(o);
  }
  for (const [id, o] of sprekers) if (nu > o.speechUntil + 3) sprekers.delete(id);
  // wie praat zonder voetganger te zijn (een opdrachtgever, een kermisbaas): met naam, zoals bij de host
  const ms = stand.misc.get(MISC_SPREKERS), sl = ms && nu - ms.at < 2 ? (ms.lijst || (ms.lijst = leesSprekers(ms.data) || [])) : [];
  for (const s of sl) {
    const sleutel = s.naam + '|' + s.tekst;
    let o = losSprekers.get(sleutel);
    if (!o) { o = { x: s.x, y: s.y, h: s.h || 2.1, female: s.vrouw, speechName: s.naam || undefined, speechText: s.tekst, speechUntil: nu + 1 }; losSprekers.set(sleutel, o); }
    o.x = s.x; o.y = s.y; o.speechUntil = nu + 1;
    if (!world.extraSpeakers.includes(o)) world.extraSpeakers.push(o);
  }
  for (const [k, o] of losSprekers) if (nu > o.speechUntil + 3) losSprekers.delete(k);
}
const losSprekers = new Map(); // naam|tekst -> { x, y, h, female, speechName, speechText, speechUntil }

// ----------------------------------------------------------- dieren
const dieren = new Map(); // id -> { mesh, a }
function dierData(d) {
  const a = { kind: d.soort, x: d.x, y: d.y, z: 0, angle: d.hoek, speed: d.speed, stride: 0, bobSeed: d.bob, flapSeed: d.bob, dead: d.dood, state: 'walk', gast: true };
  if (VOGEL_HOOGTE.has(d.soort)) a.lift = (Number(d.aux) || 0) / 10; // de echte hoogte van de host (dieren-aux, coopextra.js): een vliegende vogel of een duif op een dak (#428)
  if (d.soort === 'cow' && d.var === 1) a.variant = 'red';
  else if (d.soort === 'duck') a.variant = EEND[d.var] || 'hen';
  else if (d.soort === 'cat') a.variant = d.var;
  else if (d.soort === 'dog') { a.breed = d.var; a.color = d.aux / 255; }
  return a;
}
const hoekLerp = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
export function syncGastDieren(world, dt) {
  const scene = getScene(); if (!scene) return 0;
  const stand = world.coopExtra, vers = stand && standVers(stand, world.time);
  const nu = world.time || 0;
  const k = Math.min(1, dt * 8);
  if (vers) for (const [id, d] of stand.dieren) {
    let e = dieren.get(id);
    if (!e || e.a.kind !== d.soort) {
      if (e) verwijder(scene, e.mesh);
      if (veiligeDierSchaal(d.soort, 1) == null) continue; // onbekende soort: niet tekenen
      const a = dierData(d); let m = null; try { m = isHuisdierHond(d) ? buildAnimalModel('hond') : buildWildlifeMesh3D(a); } catch (er) { m = null; } // F3e: de hond van wie het spel opende is zijn eigen model (pets.js)
      if (!m) continue;
      m.userData.dierSchaal = veiligeDierSchaal(d.soort, m.scale.x); m.scale.setScalar(m.userData.dierSchaal);
      m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(m); e = { mesh: m, a, doel: d }; dieren.set(id, e);
    }
    const a = e.a; e.doel = d;
    if (Math.hypot(d.x - a.x, d.y - a.y) > 15) { a.x = d.x; a.y = d.y; } else { a.x += (d.x - a.x) * k; a.y += (d.y - a.y) * k; }
    a.angle = hoekLerp(a.angle, d.hoek, k); a.speed = d.speed; a.dead = d.dood; a.stride += d.speed * dt;
    if (VOGEL_HOOGTE.has(d.soort)) a.lift = (Number(d.aux) || 0) / 10;
    const m = e.mesh;
    if (m.scale.x !== m.userData.dierSchaal || m.scale.y !== m.userData.dierSchaal || m.scale.z !== m.userData.dierSchaal) m.scale.setScalar(m.userData.dierSchaal); // nooit groter dan de eigen bouw (#433)
    // Een vogel boven de grond staat op de hoogte van de host (absolute z, net als wildlife.js); zit hij op de grond, dan
    // op de grond van de kaart. Zo blijft een duif op een dak of een meeuw in de vlucht waar de host hem heeft (#428).
    // a.z is wat animateWildlifeMesh3D zelf op het model zet, dus die zetten we op dezelfde hoogte.
    const vogel = VOGEL_HOOGTE.has(d.soort);
    const y = vogel && a.lift > 0.3 ? a.lift : grond(world, a.x, a.y);
    a.z = y;
    if (vogel) a.state = a.lift > 0.3 ? 'fly' : 'ground'; // een vogel op de grond vouwt zijn vleugels, net als bij de host
    else if (d.soort === 'zeehond') a.state = SEAL_STATES[d.aux] || 'rust'; // on the shore or in the water, as on the host
    else if (d.soort === 'wolf') {
      // the host's wolf attacks: if it is right next to this guest, the guest takes the bite in its own game (ADR 0042)
      a.state = WOLF_STATES_NET[d.aux] || 'zwerf';
      const me = hoofdspeler(world);
      e.biteT = Math.max(0, (e.biteT || 0) - dt);
      if (a.state === 'aanval' && me && Math.hypot(me.x - a.x, me.y - a.y) < 1.7 && e.biteT <= 0) { e.biteT = 1.1; queueAnimalHit(world, WOLF_BITE); }
    }
    m.position.set(a.x, y, a.y); m.rotation.y = -a.angle;
    try { animateWildlifeMesh3D(m, a, nu); } catch (er) { devWarn('coopextra3d', er); }
  }
  for (const [id, e] of dieren) {
    if (!vers || !stand.dieren.has(id)) { verwijder(scene, e.mesh); dieren.delete(id); }
  }
  // de katten en honden die de gast ziet, om te aaien (aaien.js aaiDieren; S15, #1474): lokaal, de stand van de host blijft
  const aai = world.gastDieren || (world.gastDieren = []);
  aai.length = 0;
  for (const e of dieren.values()) if (e.a.kind === 'cat' || e.a.kind === 'dog') aai.push(e.a);
  return dieren.size;
}

// ----------------------------------------------------------- verkeerslichten
// De gast laat de klokken zelf lopen (soepel) en volgt de host zodra die meer dan 0,4 s afwijkt.
export function syncGastLichten(world, dt) {
  try { updateTrafficLights(dt, world); } catch (e) { return 0; }
  const stand = world.coopExtra; if (!stand || !standVers(stand, world.time)) return 0;
  const cs = getTrafficControllers(); const nu = world.time || 0;
  let n = 0;
  for (const [i, l] of stand.lichten) {
    const c = cs[i]; if (!c || nu - l.at > 1.5) continue;
    const verschil = lichtVerschil(c.t, l.t + (nu - l.at), c.cycle);
    if (Math.abs(verschil) > 0.4) { c.t = ((c.t + verschil) % c.cycle + c.cycle) % c.cycle; n++; }
  }
  if (n) try { updateTrafficLights(0, world); } catch (e) { devWarn('coopextra3d', e); }
  return n;
}

// ----------------------------------------------------------- kapotte en omgevallen objecten
const mijnKapot = new Set();
let kapotT = 0;
export function syncGastKapot(world, dt) {
  const stand = world.coopExtra; if (!stand || !standVers(stand, world.time)) return;
  kapotT -= dt; if (kapotT > 0) return; kapotT = 0.5;
  const nu = new Set();
  const slagen = standKapotslag(stand, world.time);
  for (const b of stand.kapot) {
    nu.add(b.key);
    if (isPropBroken(b.key)) { mijnKapot.add(b.key); continue; }
    const h = (b.x10 * 73856093 ^ b.y10 * 19349663) >>> 0, hoek = (h % 628) / 100;
    const r = slagen && slagen.get(b.key); // de richting en snelheid van de host (golf5-h1); zonder die de vaste hash-richting en 3 m/s
    if (breakPropByKey(b.key, b.x10 / 10, b.y10 / 10, r ? r.nx : Math.cos(hoek), r ? r.ny : Math.sin(hoek), r ? r.speed : 3)) mijnKapot.add(b.key);
  }
  for (const key of [...mijnKapot]) if (!nu.has(key)) { restorePropByKey(key); mijnKapot.delete(key); }
}

// ----------------------------------------------------------- bruggen en sluizen die de host beweegt
// updateMovableBridges en updateSluizen draaien niet bij een gast: de toestand komt van de host (MISC_WERELD) en de gast laat de delen zelf naar die
// toestand lopen, op de snelheid van de host (BRIDGE_TIMING, LOCK_TIMING). Een brug die niet meer gemeld wordt, is dicht.
const gedreven = new Set();
const stapNaar = (b, k, doel, d) => { const v = b[k] || 0; b[k] = Math.abs(doel - v) <= d ? doel : v + Math.sign(doel - v) * d; };
const dichtstbij = (lijst, x, y, max) => { let best = null, bd = max; for (const o of lijst || []) { const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } } return best; };
export function syncGastWereld(world, dt) {
  const stand = world.coopExtra, m = stand && standVers(stand, world.time) ? stand.misc.get(MISC_WERELD) : null;
  const lijst = m ? (m.lijst || (m.lijst = leesWereld(m.data) || [])) : [];
  const nu = new Set(); let n = 0, garage = 0;
  for (const e of lijst) {
    if (e.soort === WERELD_GARAGE) { garage = e.a > 0.5 ? 1 : 0; n++; continue; }
    if (e.soort === WERELD_BRUG) {
      const b = dichtstbij(getMovableBridges(), e.x, e.y, 4); if (!b) continue;
      nu.add(b); gedreven.add(b); n++;
      b.state = e.staat; b.warn = true; b.t = (b.t || 0) + dt; b.flash = (b.flash || 0) + dt;
      stapNaar(b, 'open', e.a, dt / BRIDGE_TIMING.MOVE_S * 1.5); stapNaar(b, 'boom', e.b, dt / BRIDGE_TIMING.BOOMS_S * 1.5);
      if (b.r) b.r._open = e.staat === 'opening' || e.staat === 'open' || e.staat === 'closing';
    } else if (e.soort === WERELD_SLUIS) {
      const l = dichtstbij(getSluizen(), e.x, e.y, 6); if (!l || !l.gate) continue;
      n++; l.state = e.staat; l.at = e.kant; l.clock = (l.clock || 0) + dt;
      stapNaar(l.gate, 0, e.a, dt / LOCK_TIMING.GATE_S * 1.5); stapNaar(l.gate, 1, e.b, dt / LOCK_TIMING.GATE_S * 1.5);
      stapNaar(l, 'level', e.peil, Math.max(0.05, LOCK_TIMING.FILL_MS * 3) * dt);
      l.t = e.staat === 'opening' ? l.gate[1 - l.at] * LOCK_TIMING.GATE_S : e.staat === 'closing' ? (1 - l.gate[l.at]) * LOCK_TIMING.GATE_S : l.t || 0;
      if (l.sig) { l.sig[0] = signalOf(l, 0); l.sig[1] = signalOf(l, 1); }
    }
  }
  for (const b of [...gedreven]) if (!nu.has(b)) { b.state = 'closed'; b.open = 0; b.boom = 0; b.warn = false; b.snapped = null; if (b.r) b.r._open = false; gedreven.delete(b); }
  syncRiderDecks();
  zetGaragePoortVanHost(garage); // de garagepoort volgt de host (staat hij dicht of is er geen bericht, dan dicht)
  return n;
}

// ----------------------------------------------------------- kermis, stuntavond en de punten van een opdracht (misc)
// De kermis staat of staat niet zoals bij de host (de tijd van de dag is al gelijk, de kalender niet altijd); de rest van de kermis draait de gast zelf.
let kermisAan = false;
export function syncGastKermis(world, dt) {
  const stand = world.coopExtra, m = stand && standVers(stand, world.time) ? stand.misc.get(MISC_KERMIS) : null;
  if (m) { kermisAan = true; setKermisOverride(m.data[0] === 1); } else if (kermisAan) { kermisAan = false; setKermisOverride(null); }
  if (m) { try { KERMIS.tick(dt, world); } catch (e) { devWarn('coopextra3d', e); } }
}
const stunt = { groep: null, meshes: [], sig: '' };
export function syncGastStunt(world) {
  const scene = getScene(); if (!scene) return 0;
  const stand = world.coopExtra, m = stand && standVers(stand, world.time) ? stand.misc.get(MISC_STUNT) : null;
  const s = m ? leesStunt(m.data) : null;
  if (!s) { if (stunt.groep) { verwijder(scene, stunt.groep); stunt.groep = null; stunt.meshes = []; stunt.sig = ''; } return 0; }
  const sig = s.x + ',' + s.y + ',' + s.props.length;
  if (sig !== stunt.sig) { // een nieuwe avond: opnieuw opbouwen
    if (stunt.groep) verwijder(scene, stunt.groep); // de oude avond: ook zijn geometrie en materialen vrijgeven
    stunt.groep = new THREE.Group(); stunt.groep.name = 'stuntavond-gast'; stunt.meshes = []; stunt.sig = sig;
    s.props.forEach((p, i) => { const mesh = stuntPropMesh(p.kind, i); mesh.position.set(p.x, grond(world, p.x, p.y), p.y); stunt.groep.add(mesh); stunt.meshes.push(mesh); });
    scene.add(stunt.groep);
  }
  s.props.forEach((p, i) => { if (stunt.meshes[i]) stunt.meshes[i].visible = p.alive; });
  return stunt.meshes.length;
}
const punten = { meshes: [], sig: '' };
export function syncGastPunten(world) {
  const scene = getScene(); if (!scene) return 0;
  const stand = world.coopExtra, m = stand && standVers(stand, world.time) ? stand.misc.get(MISC_PUNTEN) : null;
  const l = m ? leesPunten(m.data) : null;
  const sig = l ? l.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(';') : '';
  if (sig === punten.sig) return punten.meshes.length;
  for (const mesh of punten.meshes) scene.remove(mesh);
  punten.meshes = []; punten.sig = sig;
  for (const p of l || []) { let mesh = null; try { mesh = buildWaypointDotMesh3D(); } catch (e) { mesh = null; } if (mesh) { mesh.position.set(p.x, 0.4 + p.z, p.y); scene.add(mesh); punten.meshes.push(mesh); } }
  return punten.meshes.length;
}

// ----------------------------------------------------------- tijdelijke rekwisieten van de host (#452, MISC_REKWISIETEN)
// Eenvoudige low-poly vormen per soort, gebouwd uit gedeelde geometrieën en materialen (hier gecachet en bij clearExtra vrijgegeven; de
// groepjes zelf bezitten niets, dus opruimen is scene.remove). De gast tekent alleen wat de host meldt; de host blijft leidend.
const HEIST_HOGEN = [[0.35, 0.8, 1.25, 1.7], [1.12, 1.55], [0.35, 0.8, 1.25, 1.7], [0.28]]; // gelijk aan HEIST_LASER_HOGEN (heist.js), zonder heist.js in te laden
const LASER_LENGTE = 10.4;
let rGeo = null; const rMat = new Map();
const rekwGeo = () => rGeo || (rGeo = {
  doos: new THREE.BoxGeometry(1, 1, 1), laser: new THREE.BoxGeometry(LASER_LENGTE, 0.035, 0.035), plank: new THREE.PlaneGeometry(1, 1),
  bus: new THREE.CylinderGeometry(0.1, 0.1, 0.32, 6), pijl: new THREE.ConeGeometry(0.06, 0.55, 5), ring: new THREE.TorusGeometry(0.45, 0.04, 4, 10).rotateX(Math.PI / 2),
  tand: new THREE.ConeGeometry(0.05, 0.16, 4), mat: new THREE.BoxGeometry(SPIKE_SPAN, 0.04, SPIKE_DEPTH * 1.6),
});
const rekwMat = (kleur, basis = false, opts = {}) => {
  const sleutel = (basis ? 'b' : 'l') + kleur + (opts.transparent ? 't' : '') + (opts.side ? 's' : '');
  let m = rMat.get(sleutel);
  if (!m) { m = basis ? new THREE.MeshBasicMaterial({ color: kleur, ...opts }) : new THREE.MeshLambertMaterial({ color: kleur, ...opts }); rMat.set(sleutel, m); }
  return m;
};
const rDoos = (g, w, h, d, kleur, x, y, z, basis = false, opts = {}) => { const m = new THREE.Mesh(rekwGeo().doos, rekwMat(kleur, basis, opts)); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); return m; };

// Elke bouwer geeft een groep terug; werk(g, r, nu) zet de toestand (aan, uit, open, lont)
const REKW_BOUW = {
  laser(r) {
    const g = new THREE.Group(); g.userData.balken = [];
    const hs = HEIST_HOGEN[r.staat & 3] || HEIST_HOGEN[0];
    for (const h of hs) { const m = new THREE.Mesh(rekwGeo().laser, rekwMat(0xff3a2a, true)); m.position.y = h; g.add(m); g.userData.balken.push(m); }
    for (const kant of [-1, 1]) rDoos(g, 0.08, hs[hs.length - 1] + 0.3, 0.12, 0x1c1f22, kant * (LASER_LENGTE / 2 + 0.02), (hs[hs.length - 1] + 0.3) / 2, 0);
    return g;
  },
  zekering() { const g = new THREE.Group(); rDoos(g, 0.12, 1.2, 0.12, 0x3a3d42, 0, 0.6, 0); rDoos(g, 0.7, 0.95, 0.3, 0x7d8388, 0, 1.45, 0); rDoos(g, 0.08, 0.08, 0.04, 0x33ff66, 0.22, 1.8, 0.16, true); return g; },
  kluis() {
    const g = new THREE.Group(); rDoos(g, 1, 1, 1, 0xd9d4c7, 0, 0.5, 0); rDoos(g, 0.46, 0.08, 0.46, 0x9c1628, 0, 1.04, 0);
    g.userData.glas = rDoos(g, 0.9, 0.75, 0.9, 0xf3e6c4, 0, 1.4, 0, true, { transparent: true, opacity: 0.6 }); return g;
  },
  vlag(r) {
    const g = new THREE.Group(); const b = Math.max(2, r.staat);
    const doek = new THREE.Mesh(rekwGeo().plank, rekwMat(0xf4f2ea, true, { side: THREE.DoubleSide })); doek.scale.set(b, b * 1.5, 1); g.add(doek);
    const streep = new THREE.Mesh(rekwGeo().plank, rekwMat(0x2553a6, true, { side: THREE.DoubleSide })); streep.scale.set(b, b * 0.3, 1); streep.position.z = 0.02; g.add(streep);
    return g;
  },
  carbid() { const g = new THREE.Group(); const m = new THREE.Mesh(rekwGeo().bus, rekwMat(0xd9a31a)); m.rotation.z = Math.PI / 2; g.add(m); return g; },
  raket() { const g = new THREE.Group(); const m = new THREE.Mesh(rekwGeo().pijl, rekwMat(0xd23a2a)); m.rotation.z = -Math.PI / 2; g.add(m); return g; },
  wapendrop() { const g = new THREE.Group(); g.add(new THREE.Mesh(rekwGeo().ring, rekwMat(0xffd23f, true))); rDoos(g, 0.5, 0.08, 0.1, 0x6b4a2a, 0, 0.1, 0); return g; },
  spijkermat() {
    const g = new THREE.Group(); g.add(new THREE.Mesh(rekwGeo().mat, rekwMat(0x24262a)));
    for (let i = 0; i < 12; i++) for (const rij of [-0.2, 0.2]) { const t = new THREE.Mesh(rekwGeo().tand, rekwMat(0xc9ced4)); t.position.set(-SPIKE_SPAN / 2 + 0.3 + (i / 11) * (SPIKE_SPAN - 0.6), 0.1, rij); g.add(t); }
    return g;
  },
  // de props van een straatgebeurtenis van de host (streeteventlive.js, #1316): dezelfde geometrie uit het propregister
  kraampje: () => propRekwisiet('kraampje'),
  ijscokar: () => propRekwisiet('ijscokar'),
  gitaarkoffer: () => propRekwisiet('gitaarkoffer'),
  // de props van de levende vignetten van de host (vignettenlive.js): dezelfde geometrie uit het propregister
  picknickkleed: () => propRekwisiet('picknickkleed'), wegwerpbarbecue: () => propRekwisiet('wegwerpbarbecue'), rolkoffer: () => propRekwisiet('rolkoffer'),
  fietskrat: () => propRekwisiet('fietskrat'), terrastafel: () => propRekwisiet('terrastafel'), podium: () => propRekwisiet('podium'),
  groenwitvlag: () => propRekwisiet('groenwitvlag'), snackkraamgw: () => propRekwisiet('snackkraamgw'), fietszwart: () => propRekwisiet('fietszwart'), bank: () => propRekwisiet('bank'),
  // de ritten van de host (sidejob_rideworld.js, #1481): dezelfde bouwers als bij de host
  balenwagen: (r) => buildHayWagon(r.staat),
  hooibaal: () => buildFallenBale(),
  melkbus: (r) => buildChurnGroup(Math.max(1, Math.min(4, r.staat || 3))),
  schoolkind: (r) => buildSchoolKid(r.id),
  soeppan: () => buildSoupPot(),
  // het dakbord van een taxi van de host (taxibord.js, S4b): gedeelde doos en kleur uit de rekwisietenvoorraad
  taxibord() { const g = new THREE.Group(); rDoos(g, 0.55, 0.17, 0.28, 0xf2b705, 0, 0, 0, true); return g; },
  // de klant op de achterbank van de taxi van de host (taxipassagier3d.js, #1535): staat = stoelhoogte in cm
  taxiklant: (r) => bouwKlantFiguur(r.id, (r.staat || 50) / 100),
};
const RIT_REKW = new Set(['balenwagen', 'hooibaal', 'melkbus', 'schoolkind', 'soeppan', 'taxiklant']); // bezitten (deels) eigen geometrie: releaseRideProp bij het weghalen
let propRekwMat = null;
function propRekwisiet(id) {
  const g = new THREE.Group();
  if (!propRekwMat) propRekwMat = markShared(vcMaterial({ roughness: 0.75 }));
  g.add(new THREE.Mesh(propGeometry(id), propRekwMat));
  return g;
}
const REKW_OP_GROND = new Set(['wapendrop', 'spijkermat', 'kraampje', 'ijscokar', 'gitaarkoffer', 'taxibord', 'picknickkleed', 'wegwerpbarbecue', 'rolkoffer', 'fietskrat', 'terrastafel', 'podium', 'groenwitvlag', 'snackkraamgw', 'fietszwart', 'bank', ...RIT_REKW]); // de rest meldt zijn eigen hoogte (binnen, in de lucht)
const rekw = new Map(); // soort|id -> { groep, soort }
// Geluid van straatscènes bij de gast (#1316): de host stuurt geen geluid, maar de rekwisieten van de scène komen wel mee. De gast speelt zelf,
// lokaal, het muziekje bij een gitaarkoffer en het belletje bij een ijscokar, met dezelfde pauzes als bij wie het spel opende. Zo is er niets
// wat alleen de eerste speler hoort.
const gastKlank = new Map();
function gastStraatgeluid(world, r, nu) {
  if (r.soort !== 'gitaarkoffer' && r.soort !== 'ijscokar') return;
  const me = hoofdspeler(world); if (!me) return;
  const sleutel = r.soort + '|' + r.id;
  if (Math.hypot(r.x - me.x, r.y - me.y) > (r.soort === 'ijscokar' ? 60 : 40) || nu < (gastKlank.get(sleutel) || 0)) return;
  const q = world.audioEvents || (world.audioEvents = []);
  if (r.soort === 'gitaarkoffer') { gastKlank.set(sleutel, nu + 7 + Math.random() * 6); q.push({ kind: 'busker', x: r.x, y: r.y, pat: Math.floor(Math.random() * 3), duo: false }); }
  else { gastKlank.set(sleutel, nu + 14 + Math.random() * 18); q.push({ kind: 'bell', x: r.x, y: r.y }); }
}
export function syncGastRekwisieten(world) {
  const scene = getScene(); if (!scene) return 0;
  const stand = world.coopExtra, nu = world.time || 0;
  const lijst = stand && standVers(stand, nu) ? standRekwisieten(stand, nu) : [];
  const gezien = new Set();
  for (const r of lijst) {
    const sleutel = r.soort + '|' + r.id; gezien.add(sleutel);
    let e = rekw.get(sleutel);
    if (!e) {
      let g = null; try { g = REKW_BOUW[r.soort](r); } catch (er) { g = null; }
      if (!g) continue;
      scene.add(g); e = { groep: g, soort: r.soort, laser: r.soort === 'laser' ? r.staat & 3 : 0 }; rekw.set(sleutel, e);
    } else if (r.soort === 'laser' && e.laser !== (r.staat & 3)) { scene.remove(e.groep); rekw.delete(sleutel); continue; }
    gastStraatgeluid(world, r, nu);
    const g = e.groep;
    g.position.set(r.x, (REKW_OP_GROND.has(r.soort) ? grond(world, r.x, r.y) + (r.soort === 'wapendrop' ? 0.5 : 0.03) : 0) + r.z, r.y);
    g.rotation.y = -r.hoek;
    if (r.soort === 'laser') for (const m of g.userData.balken) m.visible = !!(r.staat & 128);
    else if (r.soort === 'kluis') g.userData.glas.visible = r.staat !== 1;
    else if (r.soort === 'carbid') g.rotation.x = r.staat * 0.2;
    else if (r.soort === 'wapendrop') g.rotation.y = nu * 1.5;
    else if (r.soort === 'spijkermat') g.rotation.y = -(r.hoek + Math.PI / 2);
    else if (r.soort === 'balenwagen') setWagonBales(g, r.staat);
  }
  for (const [sleutel, e] of rekw) if (!gezien.has(sleutel)) { scene.remove(e.groep); if (RIT_REKW.has(e.soort)) releaseRideProp(e.groep); rekw.delete(sleutel); }
  return rekw.size;
}
function ruimRekwisieten() {
  const scene = getScene();
  if (scene) for (const e of rekw.values()) scene.remove(e.groep);
  for (const e of rekw.values()) if (RIT_REKW.has(e.soort)) releaseRideProp(e.groep);
  rekw.clear();
  if (rGeo) { for (const g of Object.values(rGeo)) g.dispose(); rGeo = null; }
  for (const m of rMat.values()) m.dispose();
  rMat.clear();
}

// ----------------------------------------------------------- de duif van de gastheer (#525)
// De gastheer vliegt in de duifmodus (M04, M24) en de gast ziet die duif: dezelfde vogel als in pigeonmode.js, op de
// plek uit het bericht. De gast bestuurt niets; zonder bericht (of met een leeg stukje) verdwijnt de duif weer.
let duif = null;
function syncGastDuif(world, dt) {
  const scene = getScene(); if (!scene) return 0;
  const stand = world.coopExtra, nu = world.time || 0;
  const p = stand && standVers(stand, nu) ? standDuif(stand, nu) : null;
  if (!p) { if (duif) { verwijder(scene, duif.groep); duif = null; } return 0; }
  if (!duif) {
    let bird = null; try { bird = buildPigeonBird('pigeon', null); } catch (e) { bird = null; }
    if (!bird) return 0;
    duif = { groep: bird, fase: 0 };
    scene.add(bird);
  }
  const g = duif.groep;
  g.position.set(p.x, p.z, p.y);
  g.rotation.y = -p.hoek;
  // de vleugels: stil op de grond, klappend in de lucht
  duif.fase += dt * (p.soort === 'fly' ? 9 : 2.5);
  try { posePigeonBird(g, { flapPhase: duif.fase, amp: p.soort === 'fly' ? 1 : 0.15, fold: p.soort === 'fly' ? 0 : 0.8, grounded: p.soort !== 'fly', walkPhase: duif.fase * 0.5, peck: 0 }); } catch (e) { devWarn('coopextra3d', e); }
  return 1;
}
// De duif is per gast opgebouwd, dus zijn geometrie mag weg; de materialen komen uit de cache van pigeonmode.js
// (cmat) en blijven staan, want de duiven van de duiventillen gebruiken dezelfde.
function ruimDuif() {
  const scene = getScene();
  if (!scene || !duif) return;
  scene.remove(duif.groep);
  duif.groep.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  duif = null;
}

// ----------------------------------------------------------- de aanhanger van de gastheer (#1342)
// De bestelbus met de pinautomaat van 'Even pinnen' is van het spel van de host; de gast ziet de aanhanger op de plek uit het bericht
// (alleen beeld, geen botsvorm). Zonder bericht (of met een leeg stukje) verdwijnt hij weer.
let aanhanger = null;
function syncGastAanhanger(world, dt) {
  const scene = getScene(); if (!scene) return 0;
  const stand = world.coopExtra, nu = world.time || 0;
  const p = stand && standVers(stand, nu) ? standAanhanger(stand, nu) : null;
  if (!p) { ruimAanhanger(); return 0; }
  if (!aanhanger) {
    let mesh = null; try { mesh = buildAtmTrailer(); } catch (e) { devWarn('coopextra3d', e); }
    if (!mesh) return 0;
    mesh.name = 'aanhanger-pinautomaat';
    scene.add(mesh);
    aanhanger = { mesh, x: p.x, y: p.y, hoek: p.hoek };
  }
  const k = Math.min(1, dt * 12), a = aanhanger; // de berichten komen een paar keer per seconde: glijd er naartoe, spring bij een verre sprong
  if (Math.hypot(p.x - a.x, p.y - a.y) > 15) { a.x = p.x; a.y = p.y; a.hoek = p.hoek; } else {
    a.x += (p.x - a.x) * k; a.y += (p.y - a.y) * k;
    a.hoek += Math.atan2(Math.sin(p.hoek - a.hoek), Math.cos(p.hoek - a.hoek)) * k;
  }
  a.mesh.position.set(a.x, p.z, a.y);
  a.mesh.rotation.y = -a.hoek;
  return 1;
}
function ruimAanhanger() {
  if (!aanhanger) return;
  aanhanger.mesh.removeFromParent();
  for (const o of (aanhanger.mesh.userData.own || [])) o.dispose();
  aanhanger = null;
}

// ----------------------------------------------------------- de platte karren achter trekker en quad (#1628)
const karren = [];
function syncGastKarren(world) {
  const scene = getScene(); if (!scene) return 0;
  const stand = world.coopExtra, nu = world.time || 0;
  const lijst = stand && standVers(stand, nu) ? standKarren(stand, nu) : [];
  while (karren.length > lijst.length) { const m = karren.pop(); m.removeFromParent(); disposeObject(m); }
  lijst.forEach((k, i) => {
    if (!karren[i]) { karren[i] = bouwKar(); scene.add(karren[i]); }
    karren[i].position.set(k.x, k.z, k.y);
    karren[i].rotation.y = -k.hoek;
  });
  return karren.length;
}

export function clearExtra() {
  const scene = getScene();
  if (scene) { for (const e of pop.values()) verwijder(scene, e.mesh); for (const e of dieren.values()) verwijder(scene, e.mesh); }
  pop.clear(); wacht.clear(); dieren.clear(); sprekers.clear(); losSprekers.clear();
  for (const b of gedreven) { b.state = 'closed'; b.open = 0; b.boom = 0; b.warn = false; if (b.r) b.r._open = false; }
  syncRiderDecks();
  gedreven.clear(); zetGaragePoortVanHost(null);
  if (scene) { if (stunt.groep) verwijder(scene, stunt.groep); for (const m of punten.meshes) scene.remove(m); }
  stunt.groep = null; stunt.meshes = []; stunt.sig = ''; punten.meshes = []; punten.sig = '';
  if (kermisAan) { kermisAan = false; setKermisOverride(null); }
  ruimRekwisieten();
  ruimDuif();
  ruimAanhanger();
  while (karren.length) { const m = karren.pop(); m.removeFromParent(); disposeObject(m); }
  for (const key of mijnKapot) restorePropByKey(key);
  mijnKapot.clear();
}
export const hasExtra = () => pop.size > 0 || dieren.size > 0 || mijnKapot.size > 0 || !!stunt.groep || punten.meshes.length > 0 || rekw.size > 0 || kermisAan || !!duif || !!aanhanger;

// Elke frame (main.js), alleen op een gast
export function syncExtra(world, dt) {
  // een gast draait de wereld niet: wat hij zelf bij het laden aan voetgangers en dieren kreeg, stond stil en was niet die van de host
  if (world.pedestrians && world.pedestrians.length) world.pedestrians.length = 0;
  if (world.wildlife && world.wildlife.length) world.wildlife.length = 0;
  const lijst = (world.coopHost && world.coopHost.voetgangers) || [];
  const r = syncGastVoetgangers(world, lijst, dt);
  syncGastSpraak(world, lijst);
  const nd = syncGastDieren(world, dt);
  syncGastLichten(world, dt);
  try { gastOverwegen(dt, world); } catch (e) { devWarn('coopextra3d', e); }
  syncGastKapot(world, dt);
  const nw = syncGastWereld(world, dt);
  syncGastKermis(world, dt);
  const ns = syncGastStunt(world), np = syncGastPunten(world), nr = syncGastRekwisieten(world);
  const ng = syncGastDuif(world, dt);
  syncGastAanhanger(world, dt);
  syncGastKarren(world); // #1628
  try { const st = world.coopExtra, nu = world.time || 0, n = world.coopNet; gastBallonnenTik(world, st && standVers(st, nu) ? standBallonnen(st, nu) : [], n && n.session ? n.session.slot : null, dt); } catch (e) { devWarn('coopextra3d', e); } // G19: de manden van de gastheer staan en vliegen ook bij de gast
  let doodDier = 0; for (const e of dieren.values()) if (e.a.dead) doodDier++;
  world.coopExtraDbg = { ligt: r.ligt, wapen: r.wapen, vecht: r.vecht, wereld: nw, sprekers: losSprekers.size, doodDier }; // voor de testbank
  world.coopExtraMeshes = [r.echt, nd, stand0(world), ns, np, kermisAan ? 1 : 0, nr, ng ? 1 : 0]; // voor de testbank: [voetgangers met hun echte uiterlijk, dieren, kapotte objecten, stuntdingen, punten, kermis, tijdelijke rekwisieten, de duif van de gastheer]
  if (Array.isArray(world.coopHostMeshes)) { world.coopHostMeshes[2] = r.echt; world.coopHostMeshes[3] = r.rest; } // zelfde plekken als vroeger: [voertuigen echt, blokken, voetgangers echt, eenvoudig]
}
const stand0 = (world) => mijnKapot.size;
