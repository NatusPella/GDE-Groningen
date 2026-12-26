import { hoofdspeler } from './players.js';
// Het werk met je eigen machines in de wereld (#415, stap 2): je erf (huis, schuur, silo, dieselvat) met je trekkers, maaidorser en laadmachine op de
// machineplekken, de werktuigen ernaast, koppelen met E (in de trekker of ernaast), aftakas aan of uit met G, hef omhoog of omlaag met T, ontkoppelen
// met X, diesel bijtanken met R bij het dieselvat van je erf of bij een pomp, en het veldwerk op je percelen: de rijen veranderen zichtbaar per
// fase (kleur en strepen), per cel van vijf meter terwijl je werkt (werktuigen.js heeft de regels). De regels, het geld en de opslag zitten in
// machines.js, werktuigen.js en boerderijlive.js; dit bestand zet ze in de wereld. Eén erf of perceel wordt alleen gebouwd als je er dichtbij bent.
//
// De machines zijn gewone voertuigen (playerOwned, nooit diefstal): instappen met E zoals altijd. Een trekker zonder diesel of een versleten machine
// kruipt nog naar het erf. Samen spelen: een gast ziet en bestuurt dit niet (zijn eigen bedrijf staat in zijn eigen spel, #429).
import { stapArm, armInvoer } from './laadarm.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { Vehicle, MACHINE_MODELLEN } from './vehicle.js';
import { getScene, getCamera } from './scene3d.js';
import { wisGrasCellen } from './grass.js';
import { nearestFacility } from './facilities.js';
import { wgsToWorld } from './rdnew.js';
import { akkerRijen, rijPositie, RIJ_AFSTAND } from './bietenrules.js';
import { fieldConflicts, fieldHalf } from './fieldsite.js';
import { veldMaat, STANDAARD_MAAT } from './werkgang.js';
import { DAY_LENGTH_S } from './daynight.js';
import { isInWater } from './util.js';
import { euro } from './geldtekst.js';
import { harvestReadyLine } from './harvestnotice.js';
import * as B from './boerderij.js';
import * as PC from './percelen.js';
import * as M from './machines.js';
import * as WT from './werktuigen.js';
import * as W3 from './werktuigen3d.js';
import { farmSpeed, shortLine, characterForActivity, trackActivity, personaLine } from './karakterbonus.js';
import { getBoerderij, getBedrijf, neemTaak, rondAf, draaiMachine, tankMachine, zetVeldPositie, wisVeldPositie, leverLading, erfNaarSchuur, schuurNaarErf, zetBoerderijTodoBron } from './boerderijlive.js';
import { loopbaanDeel } from './loopbaanlive.js';
import { setErfOogst } from './bezithooks.js';
import { koppelBoerHandel } from './loopbaanhandelboer.js';
import { erfOogstKlaar, oogstInzet } from './careercrewround.js';
import { getBezit, doeDierklus, dierklusAanbod } from './bezitlive.js';
import { herdsOf } from './livestock.js';
import { herdCenter } from './herdview.js';
import { metGroepsbonus, groepsbonus } from './groepsbonus.js';
import { reducedMotion } from './motion.js';
import { sfxLinks, farmWageHook } from './latehooks.js';
import { sfxEvent } from './sfx/haken.js';
import { registreerVelden, standVelden, registreerWerktuigen, standWerktuigen, registreerRigs, standRig, registreerDoelen, WERKTUIG_SOORTEN } from './coopextra.js';
import { dichtstbijzijndeAfnemer, afnemerPlekken as afnemerPlekkenKaart, stadiumVan, statusIdVan, veldStatus, STATUS_IDS, GEWAS_INDEX, zetMachinePlekken, zetAfnemerPlekken, zetGastVeldPlekken } from './farmstatus.js';
import { plantGeometrie, plantMateriaal, plantLayout, stoppelGeometrie, voorGeometrie } from './farmcrops3d.js';
import { maakVeldMarker, tikVeldMarker } from './farmmarker3d.js';
import { boerderijHudKlaar, boerderijHudTik } from './farmhud.js';
import { gidsLijn } from './werkgids.js';
import { akkerRand } from './akkerrand.js';
import { mergeGeometries } from './geomerge.js';
import { nieuwStof, stofStap } from './werkstof.js';
import { spawnFxPuff } from './fx3d.js';
import { zetGids } from './werkgids3d.js';
import { nieuweZwerm, zwermStap } from './meeuwzwerm.js'; // #1633: de zwerm meeuwen boven de ploeg
import { zetMeeuwen } from './meeuwzwerm3d.js';

import { devWarn } from './devwarn.js';
import { dsWereld } from './worldpalette.js';
export const SPAWN_R = 230;            // zo dichtbij worden erf, machines en velden gebouwd
export const DESPAWN_R = 330;          // zo ver weg gaan ze weer weg
export const KOPPEL_R = 6.5;           // m van het koppelpunt van de trekker tot het werktuig
export const KOPPEL_VOET_R = 3.6;      // m van jou tot het werktuig als je te voet koppelt
export const VEL_R = 75;               // m van het midden van het perceel: daarbinnen werk je op dat veld (een groter veld: tot zijn hoeken, veldStraal)
// De maat van het veld van een perceel (#1476): meer en langere rijen naarmate het perceel groter is (werkgang.veldMaat). Een onbekend id: vier rijen van 100 m.
export const maatVan = (id) => { const d = PC.perceelDef(id); return d ? veldMaat(d.ha) : STANDAARD_MAAT; };
const veldStraal = (maat) => { const h = fieldHalf(maat); return Math.max(VEL_R, Math.hypot(h.hl, h.hw) + 5); };
const rijenVan = (pos, maat) => akkerRijen({ x: pos.x, y: pos.y }, pos.a, { rijen: maat.rijen, len: maat.len });
export const AFLEVER_R = 22;           // m van de afnemer
const isLaadmachine = (m) => PC.MACHINE_CATALOGUS[m.type]?.type === 'laadmachine';
export const TOETS = { pto: 'G', hef: 'T', los: 'X', tank: 'R', armOp: 'Z', armNeer: 'X', bakIn: 'komma', bakUit: 'punt' };
const UREN_PER_S = 24 / DAY_LENGTH_S;  // een speluur is een minuut
const GROND = { braak: 0x9aa05a, geploegd: 0x5b3e22, cult: 0x7a5a36, gezaaid: 0x6d4c2c, mest: 0x4f3a24, spuit: 0x6a5f38, stoppel: 0xcdb061 };
// De afnemers staan bij Hoogkerk, op een weg vlakbij (de plek wordt bij de eerste rit op de dichtstbijzijnde weg gelegd). Verzonnen bedrijven.
const AFNEMER_PLEK = { aardappelen: [53.2388, 6.5106], bieten: [53.2301, 6.4923], graan: [53.2419, 6.4808], gras: [53.2262, 6.5019], uien: [53.2350, 6.5005], fruit: [53.2468, 6.4045] };   // fruit: Fruitveiling De Bongerd (verzonnen) bij Zuidhorn, in de boomgaardstreek van het Westerkwartier
// Een tweede afnemer per akkergewas in het Hogeland (landbouwaudit 09-12): vanaf de hoeve bij Warffum was elke rit ruim 20 km. Verzonnen namen.
// Je levert bij de dichtstbijzijnde; de kaart toont ze allebei.
export const AFNEMER_HOGELAND = {
  aardappelen: ['Aardappelloods Wadkant', [53.4062, 6.6645]], bieten: ['Bietenkade Usquert', [53.3998, 6.6072]], graan: ['Graanpakhuis De Wierde', [53.3898, 6.5655]],
  gras: ['Hooimarkt Baflo', [53.3612, 6.5148]], uien: ['Uienschuur Wadkant', [53.4031, 6.6290]],
};
// Alle afnemers van een gewas: [{ i, naam, ll }] (i 0 is die bij Hoogkerk).
export const afnemersVan = (gewas) => {
  const g = B.GEWASSEN[gewas];
  if (!g || !AFNEMER_PLEK[gewas]) return [];
  const uit = [{ i: 0, naam: g.afnemer, ll: AFNEMER_PLEK[gewas] }];
  if (AFNEMER_HOGELAND[gewas]) uit.push({ i: 1, naam: AFNEMER_HOGELAND[gewas][0], ll: AFNEMER_HOGELAND[gewas][1] });
  return uit;
};
// De naam van de afnemer van dit gewas die het dichtst bij (x, y) ligt (ook bij een gast, zonder wegen: op de ruwe plek).
export function afnemerNaamBij(gewas, x, y) {
  let best = null, bd = Infinity;
  for (const a of afnemersVan(gewas)) { const [ax, ay] = wgsToWorld(a.ll[0], a.ll[1]); const d = Number.isFinite(x) ? dist(ax, ay, x, y) : a.i; if (d < bd) { bd = d; best = a; } }
  return best ? best.naam : 'De afnemer';
}

const nieuweStaat = () => ({
  erven: new Map(), erfMeshes: new Map(), voertuigen: new Map(), werktuigen: new Map(), rigs: new Map(), pose: new Map(), velden: new Map(),
  werk: new Map(), boeren: new Map(), openGemeld: new Map(), huidig: null, t: 0, sync: -9, zoek: new Set(), meld: {}, prompt: null, afnemers: new Map(), losplekken: new Map(),
});
let S = nieuweStaat();
// S.werk: per perceel het werk dat er loopt ({ taak, id, werk, door, betaald, loon, t }), zodat twee machines op twee percelen elkaar niet stilzetten (#1476).
// S.boeren: per speler (plek 0 is wie het spel opende) wanneer hij voor het laatst een cel bewerkte: wie samen boert, telt mee voor de groepsbonus.
const werkOp = (id) => S.werk.get(id) || null;
const werkVan = (id) => { const ws = werkOp(id); return ws ? ws.werk : null; };

export function resetBoerderijWereld() {
  for (const e of S.erfMeshes.values()) ruimGroep(e);
  for (const e of S.losplekken.values()) ruimGroep(e);
  for (const v of S.velden.values()) ruimVeld(v);
  for (const w of S.werktuigen.values()) W3.ruimWerktuig(w.group);
  ruimGastVelden();
  S = nieuweStaat();
}

const sceneAdd = (g) => { const sc = getScene(); if (sc && g) sc.add(g); };
function ruimGroep(g) {
  if (!g) return;
  if (g.parent) g.parent.remove(g);
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
}
setErfOogst((w, bedrag, deelnemers) => erfOogstKlaar(w, bedrag, oogstInzet(w, deelnemers)));   // het gezelschap op het erf deelt de teambonus van een levering (#1380)
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
// Samen spelen (#1476): erf, machines, werktuigen en velden worden gebouwd bij wie het spel opende en bij elke gast (een gast boert ook als de host elders is).
function dichtste(w, x, y) {
  const p = hoofdspeler(w);
  let d = p ? dist(p.x, p.y, x, y) : Infinity;
  if (w.coopFigures) for (const f of Object.values(w.coopFigures)) if (f && Number.isFinite(f.x) && Number.isFinite(f.y)) d = Math.min(d, dist(f.x, f.y, x, y));
  return d;
}
const grond = (w, x, y) => (w.map && w.map.groundHeightAt ? w.map.groundHeightAt(x, y, 0) || 0 : 0);
const hoekVerschil = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// Een melding: aan wie in de machine zit die nu aan de beurt is. Een gast (samen spelen) krijgt hem via zijn eigen melding, anders de speler.
function bericht(w, tekst, dur = 4) {
  const v = S.huidig;
  if (v && v.coopBestuurder > 0 && w.coopMeld) { w.coopMeld(v.coopBestuurder, tekst); return; }
  if (w && w.addMessage) w.addMessage(tekst, dur);
}
// zeg iets hooguit eens per `s` seconden (per sleutel, per machine)
function zeg(w, sleutel, tekst, s = 6, dur = 4) {
  const k = S.huidig ? sleutel + S.huidig.id : sleutel;
  if (S.meld[k] && S.t - S.meld[k] < s) return;
  S.meld[k] = S.t;
  bericht(w, tekst, dur);
}

// --- het erf ---------------------------------------------------------------------------------

// Een vrije plek voor het erf bij de plaats van het erf: geen gebouw en geen water in de buurt.
function vindErfPlek(w, x, y) {
  const map = w.map;
  const vrij = (px, py) => {
    try { if (isInWater(map, px, py)) return false; } catch (e) { /* geen waterlaag: dan is het droog */ }
    return !(map.buildingsNear && map.buildingsNear(px, py, 28).length);
  };
  for (const r of [0, 45, 90, 140]) {
    for (let k = 0; k < (r ? 8 : 1); k++) {
      const a = (k / 8) * Math.PI * 2;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (vrij(px, py)) return { x: px, y: py };
    }
  }
  return { x, y };
}

function erfPlek(w, erfId) {
  if (S.erven.has(erfId)) return S.erven.get(erfId);
  const d = PC.erfDef(erfId);
  if (!d) return null;
  const [x, y] = wgsToWorld(d.lat, d.lon);
  if (dichtste(w, x, y) > SPAWN_R) return null;     // de wereld hier is nog niet geladen: later
  const p = vindErfPlek(w, x, y);
  S.erven.set(erfId, p);
  return p;
}

const doos = (g, x, y, z, bx, by, bz, kleur) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(bx, by, bz), new THREE.MeshLambertMaterial({ color: kleur }));
  m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
};
function dak(g, x, y, z, br, di, kleur) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(br * 0.75, 2.2, 4), new THREE.MeshLambertMaterial({ color: kleur }));
  m.rotation.y = Math.PI / 4; m.scale.set(1, 1, di / br); m.position.set(x, y, z); m.castShadow = true; g.add(m);
}

// Het erf zelf: een grindvlak, het huis, de schuur, een silo als die er is en het dieselvat (daar tank je). Laag-poly, zonder tekst.
function bouwErf(w, erfId, pos) {
  const d = PC.erfDef(erfId);
  const g = new THREE.Group();
  g.name = 'boerderij-erf-' + erfId;
  const vloer = new THREE.Mesh(new THREE.PlaneGeometry(56, 62), new THREE.MeshLambertMaterial({ color: dsWereld(0x9b9486) }));
  vloer.rotation.x = -Math.PI / 2; vloer.position.set(0, 0.05, 17);
  g.add(vloer);
  doos(g, -11, 2, -9, 9, 4, 7, 0xd2bfa0); dak(g, -11, 5.1, -9, 9, 7, 0x8a3b2e);
  doos(g, 8, 3, -10, 14, 6, 9, 0xa3452f); dak(g, 8, 7.1, -10, 14, 9, 0x4a4540);
  if (d.silo) { const s = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 11, 10), new THREE.MeshLambertMaterial({ color: dsWereld(0xb5b8bb) })); s.position.set(-21, 5.5, -9); s.castShadow = true; g.add(s); }
  const vat = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.6, 10), new THREE.MeshLambertMaterial({ color: dsWereld(0x2c5a8f) }));
  vat.rotation.z = Math.PI / 2; vat.position.set(0, 0.9, 3); vat.castShadow = true; g.add(vat);
  doos(g, 0, 0.45, 3, 1.8, 0.1, 1.2, 0x3a3d40);
  g.position.set(pos.x, grond(w, pos.x, pos.y), pos.y);
  sceneAdd(g);
  return g;
}

// Waar de machines en werktuigen van een erf staan: rijen zuidelijk van de gebouwen.
function slotPlek(pos, i, machine) {
  // de machines in een eigen, ruime rij (ze moeten er zonder botsen uit kunnen), de werktuigen een stuk daarachter zodat je er met de trekker heen kunt rijden
  if (machine) return { x: pos.x - 18 + (i % 5) * 9, y: pos.y + 14 + Math.floor(i / 5) * 11, angle: Math.PI / 2 };
  return { x: pos.x - 20 + (i % 6) * 7, y: pos.y + 32 + Math.floor(i / 6) * 8, angle: Math.PI / 2 };
}
export const dieselvatPlek = (pos) => ({ x: pos.x, y: pos.y + 3 });

// --- machines en werktuigen in de wereld --------------------------------------------------------------

function itemsVan(bd) {
  const uit = [];
  for (const erfId of Object.keys(bd.erven)) {
    const op = PC.machinesOp(bd, erfId).slice().sort((a, b) => (a.uid < b.uid ? -1 : 1));
    const teller = { machine: 0, werktuig: 0 };
    for (const m of op) {
      const machine = PC.MACHINE_CATALOGUS[m.type].soort === 'machine';
      uit.push({ m, erfId, slot: teller[machine ? 'machine' : 'werktuig']++, machine });
    }
  }
  return uit;
}

function maakVoertuig(w, m, pos) {
  const model = { ...(MACHINE_MODELLEN[PC.MACHINE_CATALOGUS[m.type].type === 'trekker' ? m.type : PC.MACHINE_CATALOGUS[m.type].type]) };
  if (!model.name) return null;
  const v = new Vehicle(pos.x, pos.y, pos.angle, model);
  v.z = w.map.spawnZ ? w.map.spawnZ(pos.x, pos.y) : 0;
  v.playerOwned = true;
  v.farm = m.uid;
  v.speed = 0;
  w.vehicles.push(v);
  S.voertuigen.set(m.uid, v);
  if (!S.rigs.has(m.uid)) S.rigs.set(m.uid, WT.nieuweRig(m.uid));
  return v;
}

function haalVoertuigWeg(w, uid) {
  const v = S.voertuigen.get(uid);
  if (!v) return;
  const i = w.vehicles.indexOf(v);
  if (i >= 0) w.vehicles.splice(i, 1);
  S.voertuigen.delete(uid);
}

function maakWerktuig(w, m, pos) {
  const type = PC.MACHINE_CATALOGUS[m.type].type;
  const group = W3.bouwWerktuig(type);
  const imp = { uid: m.uid, type, group, x: pos.x, y: pos.y, hoek: pos.angle };
  S.werktuigen.set(m.uid, imp);
  zetWerktuigPose(w, imp, false);
  sceneAdd(group);
  return imp;
}

function zetWerktuigPose(w, imp, omlaag) {
  imp.omlaag = !!omlaag;
  imp.group.position.set(imp.x, grond(w, imp.x, imp.y), imp.y);
  imp.group.rotation.y = -imp.hoek + Math.PI / 2;
  W3.zetHef(imp.group, omlaag);
}

// Hostwissel (G4, 10-12): een machine van de boerderij uit de momentopname van de vorige gastheer. Is hij van jouw eigen boerderij, dan staat hij weer op die
// plek en hangt zijn werktuig er nog aan (de rig en S.pose blijven in deze module; syncWereld bouwt trekker en werktuig daar op). Is hij van een ander, dan hoort
// hij bij diens boerderij (bezit per speler, #429) en komt hij hier niet als kale auto terug: 'ander'. Geeft 'eigen' of 'ander'.
export function machineUitOverdracht(uid, x, y, hoek = 0) {
  const bd = getBedrijf();
  const m = bd && bd.machinepark ? [...bd.machinepark.machines, ...bd.machinepark.werktuigen].find((q) => String(q.uid) === String(uid)) : null;
  if (!m || !Number.isFinite(x) || !Number.isFinite(y)) return 'ander';
  S.pose.set(m.uid, { x, y, angle: Number.isFinite(hoek) ? hoek : 0 });
  const v = S.voertuigen.get(m.uid);
  if (v && !v.driver) { v.x = x; v.y = y; v.angle = Number.isFinite(hoek) ? hoek : v.angle; v.speed = 0; }
  return 'eigen';
}

// Hostwissel (#1474, #1476): de stand van de eigen boerderij in de wereld voor de momentopname: wat aan welke trekker hangt en waar de werktuigen staan.
// Alleen wat nu in de wereld is (S); het geld, de percelen en de machines zelf staan in de eigen opslag van de speler (bezit per speler, #429).
export function leesBoerStandVoorOverdracht() {
  const rigs = [...S.rigs.values()].filter((r) => r.werktuig || r.pto || r.hef === 'omlaag' || (r.lading && r.lading.kg > 0))
    .map((r) => ({ uid: String(r.machine), werktuig: r.werktuig == null ? null : String(r.werktuig), pto: !!r.pto, hef: r.hef, lading: r.lading ? { ...r.lading } : null }));
  const werktuigen = [];
  for (const [uid, imp] of S.werktuigen) if (!rigVan(uid)) werktuigen.push({ uid: String(uid), x: imp.x, y: imp.y, hoek: imp.hoek });
  const bd = getBedrijf(), eigenWerktuigen = bd && bd.machinepark ? bd.machinepark.werktuigen : []; // een werktuig dat ver weg staat (geen beeld) heeft alleen nog zijn plek
  for (const [uid, p] of S.pose) if (!S.werktuigen.has(uid) && !rigVan(uid) && eigenWerktuigen.some((q) => q.uid === uid)) werktuigen.push({ uid: String(uid), x: p.x, y: p.y, hoek: p.angle });
  return { rigs, werktuigen };
}
// De nieuwe host zet de stand terug voor wat van zijn eigen boerderij is; van een ander (bezit per speler) blijft het weg. Geeft { eigen, ander }.
// Een werktuig dat de nieuwe host zelf niet heeft, of een trekker zonder die rig, wordt overgeslagen: er ontstaat nooit iets uit niets.
export function zetBoerStandNaOverdracht(stand) {
  const uit = { eigen: 0, ander: 0 };
  if (!stand || typeof stand !== 'object') return uit;
  const bd = getBedrijf();
  const alle = bd && bd.machinepark ? [...bd.machinepark.machines, ...bd.machinepark.werktuigen] : [];
  const heeft = (uid) => alle.some((q) => String(q.uid) === String(uid));
  for (const r of Array.isArray(stand.rigs) ? stand.rigs : []) {
    if (!r || !heeft(r.uid)) { uit.ander++; continue; }
    const rig = S.rigs.get(r.uid) || S.rigs.get(Number(r.uid));
    const sleutel = rig ? rig.machine : (alle.find((q) => String(q.uid) === String(r.uid)) || {}).uid;
    const nieuw = rig || WT.nieuweRig(sleutel);
    const wt = r.werktuig != null && heeft(r.werktuig) ? alle.find((q) => String(q.uid) === String(r.werktuig)).uid : null;
    nieuw.werktuig = wt; nieuw.pto = !!r.pto && !!wt; nieuw.hef = r.hef === 'omlaag' && wt ? 'omlaag' : 'omhoog';
    nieuw.lading = r.lading && r.lading.kg > 0 && wt ? { ...r.lading } : null;
    S.rigs.set(sleutel, nieuw); uit.eigen++;
  }
  for (const q of Array.isArray(stand.werktuigen) ? stand.werktuigen : []) {
    if (!q || !heeft(q.uid) || !Number.isFinite(q.x) || !Number.isFinite(q.y)) { uit.ander++; continue; }
    const m = alle.find((z) => String(z.uid) === String(q.uid));
    S.pose.set(m.uid, { x: q.x, y: q.y, angle: Number.isFinite(q.hoek) ? q.hoek : 0 }); uit.eigen++;
  }
  return uit;
}

// Wie het werktuig nu meeneemt (een rig) of null.
const rigVan = (uid) => { for (const r of S.rigs.values()) if (r.werktuig === uid) return r; return null; };

function syncWereld(w) {
  const b = getBoerderij(), bd = b.bedrijf;
  const items = itemsVan(bd);
  const heeft = new Set(items.map((i) => i.m.uid));
  // wat niet meer van jou is (terug naar de verhuurder, verkocht) gaat uit de wereld, behalve een machine waar je nog in zit
  for (const uid of [...S.voertuigen.keys()]) {
    if (heeft.has(uid)) continue;
    const v = S.voertuigen.get(uid);
    if (v && v.driver === 'player') continue;
    haalVoertuigWeg(w, uid); S.rigs.delete(uid); S.pose.delete(uid);
  }
  for (const uid of [...S.werktuigen.keys()]) {
    if (heeft.has(uid)) continue;
    const imp = S.werktuigen.get(uid);
    W3.ruimWerktuig(imp.group); S.werktuigen.delete(uid); S.pose.delete(uid);
    for (const r of S.rigs.values()) if (r.werktuig === uid) { r.werktuig = null; r.pto = false; r.hef = 'omhoog'; }
  }
  for (const r of [...S.rigs.keys()]) if (!heeft.has(r) && !S.voertuigen.has(r)) S.rigs.delete(r);
  // de erven: bouwen als je dichtbij bent, weghalen als je ver weg bent
  for (const erfId of Object.keys(bd.erven)) {
    const pos = erfPlek(w, erfId);
    if (pos && !S.erfMeshes.has(erfId) && dichtste(w, pos.x, pos.y) < SPAWN_R) S.erfMeshes.set(erfId, bouwErf(w, erfId, pos));
  }
  for (const [erfId, g] of [...S.erfMeshes]) {
    const pos = S.erven.get(erfId);
    if (!bd.erven[erfId] || !pos || dichtste(w, pos.x, pos.y) > DESPAWN_R) { ruimGroep(g); S.erfMeshes.delete(erfId); }
  }
  // de machines en werktuigen: op hun plek (laatste stand, anders hun plek op het erf) bouwen als je dichtbij bent
  for (const it of items) {
    const uid = it.m.uid;
    const pose = S.pose.get(uid);
    let pos = pose;
    if (!pos) { const erf = S.erven.get(it.erfId); if (erf) pos = slotPlek(erf, it.slot, it.machine); }
    if (it.machine) {
      const v = S.voertuigen.get(uid);
      if (v) {
        S.pose.set(uid, { x: v.x, y: v.y, angle: v.angle });
        if (v.driver !== 'player' && dichtste(w, v.x, v.y) > DESPAWN_R) haalVoertuigWeg(w, uid);
      } else if (pos && dichtste(w, pos.x, pos.y) < SPAWN_R) maakVoertuig(w, it.m, pos);
    } else {
      const imp = S.werktuigen.get(uid);
      const rig = rigVan(uid);
      if (imp) {
        if (!rig && dichtste(w, imp.x, imp.y) > DESPAWN_R) { S.pose.set(uid, { x: imp.x, y: imp.y, angle: imp.hoek }); W3.ruimWerktuig(imp.group); S.werktuigen.delete(uid); }
      } else if (rig) {
        const tv = S.voertuigen.get(rig.machine);
        if (tv) { maakWerktuig(w, it.m, { x: tv.x, y: tv.y, angle: tv.angle }); }
      } else if (pos && dichtste(w, pos.x, pos.y) < SPAWN_R) maakWerktuig(w, it.m, pos);
    }
  }
  // een werktuig dat aan een trekker hangt die ver weg is: stopt met bestaan als de trekker weggaat, het is dan niet meer in beeld
  for (const [uid, imp] of [...S.werktuigen]) {
    const rig = rigVan(uid);
    if (rig && !S.voertuigen.has(rig.machine)) { S.pose.set(uid, { x: imp.x, y: imp.y, angle: imp.hoek }); W3.ruimWerktuig(imp.group); S.werktuigen.delete(uid); }
  }
  // een rig zonder trekker in de wereld hangt nog wel aan zijn werktuig: bij het terugkomen komt het weer mee (pose van de trekker)
  syncVelden(w);
}

// Elke beeld: de werktuigen die aan een trekker hangen volgen hem.
function volgWerktuigen(w, dt) {
  for (const [muid, rig] of S.rigs) {
    if (!rig.werktuig) continue;
    const v = S.voertuigen.get(muid), imp = S.werktuigen.get(rig.werktuig);
    if (!v || !imp) continue;
    const d = WT.WERKTUIG[imp.type];
    const trailer = !!d.vervoer;
    if (trailer) imp.hoek += hoekVerschil(v.angle, imp.hoek) * Math.min(1, dt * 3.5); else imp.hoek = v.angle;
    // het koppelpunt achter de trekker; het werktuig hangt daar met zijn voorkant en het midden ligt `achter` verder
    const hx = v.x - Math.cos(v.angle) * (v.model.len / 2 + 0.3), hy = v.y - Math.sin(v.angle) * (v.model.len / 2 + 0.3);
    imp.x = hx - Math.cos(imp.hoek) * (d.achter - 0.3 + (trailer ? 0.2 : 0));
    imp.y = hy - Math.sin(imp.hoek) * (d.achter - 0.3 + (trailer ? 0.2 : 0));
    zetWerktuigPose(w, imp, rig.hef === 'omlaag');
    // bewegende delen, hoe vol (de zaaimachine loopt leeg naarmate het veld af is) en kapot (de trekker is total loss)
    const set = WT.werkSet(rig, recFrom(getBedrijf(), muid), recFrom(getBedrijf(), imp.uid));
    const ws = v._werkVeld ? werkOp(v._werkVeld) : null;
    W3.zetKapot(imp.group, !!v.wrecked);
    W3.animeerWerktuig(imp.group, dt, { snelheid: v.speed, werkt: !!set && WT.werktNu(set, rig), rustig: reducedMotion() });
    if (ws && ws.werk && set && ws.taak === set.taak) W3.zetVulling(imp.group, 1 - WT.aandeelKlaar(ws.werk));
    if (trailer) W3.zetLading(imp.group, rig.lading ? rig.lading.kg / WT.AANHANGER_KG : 0, rig.lading && rig.lading.gewas);
  }
}

// --- koppelen ---------------------------------------------------------------------------------------

const koppelPunt = (v) => ({ x: v.x - Math.cos(v.angle) * (v.model.len / 2 + 1.6), y: v.y - Math.sin(v.angle) * (v.model.len / 2 + 1.6) });
const bezetUids = () => [...S.rigs.values()].map((r) => r.werktuig).filter(Boolean);
const recFrom = (bd, uid) => M.vind(bd, uid);

// Wat kan er nu gekoppeld worden: { trekker (voertuig), imp, rig } of null. In een trekker: het werktuig dichtbij het koppelpunt. Te voet: het werktuig
// vlakbij jou, aan de trekker die er het dichtst bij staat (en vrij is).
// De trekker (voertuig) die nu een werktuig kan koppelen: het werktuig het dichtst bij zijn koppelpunt, of null.
export function koppelKandidaatVoor(w, v) {
  const bd = getBedrijf();
  const m = recFrom(bd, v.farm), rig = S.rigs.get(v.farm);
  if (!rig || rig.werktuig || !m || PC.MACHINE_CATALOGUS[m.type].type !== 'trekker') return null;
  const k = koppelPunt(v);
  let best = null, bd2 = KOPPEL_R;
  for (const i of S.werktuigen.values()) {
    if (rigVan(i.uid) || !WT.werktuigDef(recFrom(bd, i.uid))) continue;
    const d = dist(i.x, i.y, k.x, k.y);
    if (d < bd2) { bd2 = d; best = i; }
  }
  return best ? { trekker: v, imp: best, rig } : null;
}

export function koppelKandidaat(w) {
  const p = hoofdspeler(w), bd = getBedrijf();
  const vrijeImp = [...S.werktuigen.values()].filter((i) => !rigVan(i.uid) && WT.werktuigDef(recFrom(bd, i.uid)));
  const inV = p.inVehicle && p.inVehicle.farm ? p.inVehicle : null;
  const vrijeRig = (v) => { const r = S.rigs.get(v.farm); const m = recFrom(bd, v.farm); return r && !r.werktuig && m && PC.MACHINE_CATALOGUS[m.type].type === 'trekker' ? r : null; };
  if (inV) return koppelKandidaatVoor(w, inV);
  if (p.inVehicle) return null;
  let best = null, bdist = KOPPEL_VOET_R;
  for (const i of vrijeImp) { const d = dist(i.x, i.y, p.x, p.y); if (d < bdist) { bdist = d; best = i; } }
  if (!best || bdist >= machineAfstand(p)) return null;     // staat er een machine dichterbij dan het werktuig, dan stapt E in die machine
  let tr = null, td = 9;
  for (const v of S.voertuigen.values()) {
    if (v.driver) continue;
    if (!vrijeRig(v)) continue;
    const k = koppelPunt(v), d = dist(best.x, best.y, k.x, k.y);
    if (d < td) { td = d; tr = v; }
  }
  return tr ? { trekker: tr, imp: best, rig: S.rigs.get(tr.farm) } : null;
}

// Te voet gaat E naar wat het dichtst bij is: de afstand tot de dichtstbijzijnde machine zonder bestuurder (tot zijn romp).
function machineAfstand(p) {
  let d = Infinity;
  for (const v of S.voertuigen.values()) if (!v.driver) d = Math.min(d, Math.max(0, dist(v.x, v.y, p.x, p.y) - v.model.len / 2 - v.model.wid / 4));
  return d;
}

// Te voet kan een gekoppeld werktuig ook los: de trekker staat stil en jij staat bij het werktuig.
function losKandidaat(w) {
  const p = hoofdspeler(w);
  if (p.inVehicle) return null;
  for (const [muid, rig] of S.rigs) {
    if (!rig.werktuig) continue;
    const imp = S.werktuigen.get(rig.werktuig), v = S.voertuigen.get(muid);
    if (imp && v && !v.driver && dist(imp.x, imp.y, p.x, p.y) - 1 < Math.min(KOPPEL_VOET_R, machineAfstand(p)) && Math.abs(v.speed) < 0.3) return { rig, imp, v };
  }
  return null;
}

function doeKoppel(w, c) {
  const bd = getBedrijf();
  const r = WT.koppel(c.rig, recFrom(bd, c.trekker.farm), recFrom(bd, c.imp.uid), bezetUids());
  if (!r.ok) { zeg(w, 'koppel', r.reden, 2, 3.5); return false; }
  const d = WT.WERKTUIG[c.imp.type];
  const hint = d.vervoer ? 'Laad de oogst bij je erf met {E}' : [d.hef ? `{${TOETS.hef}} = hef` : null, d.pto ? `{${TOETS.pto}} = aftakas` : null].filter(Boolean).join(', ');
  sfxEvent(w, 'gate_latch', c.imp.x, c.imp.y);   // SFX ronde 6: de koppeling klikt vast
  bericht(w, `${r.naam} gekoppeld.${hint ? ' ' + hint + '.' : ''}`, 5);
  return true;
}

function doeLos(w, rig, tractorUid) {
  const bd = getBedrijf();
  const werkUid = rig.werktuig;
  const r = WT.ontkoppel(rig);
  if (!r.ok) { zeg(w, 'los', r.reden, 2, 3.5); return false; }
  const imp = S.werktuigen.get(werkUid);
  if (imp) { zetWerktuigPose(w, imp, true); S.pose.set(werkUid, { x: imp.x, y: imp.y, angle: imp.hoek }); }
  const m = recFrom(bd, werkUid);
  bericht(w, `${WT.naamVan(m)} losgekoppeld.`, 3.5);
  return true;
}

// --- diesel -------------------------------------------------------------------------------------------

// Waar kun je tanken: bij het dieselvat van een erf van jou (goedkoper) of bij een pomp. { plek, tekst } of null.
function tankPlekBij(w, v) {
  const bd = getBedrijf();
  for (const erfId of Object.keys(bd.erven)) {
    const pos = S.erven.get(erfId);
    if (!pos) continue;
    const vat = dieselvatPlek(pos);
    if (dist(v.x, v.y, vat.x, vat.y) < 10) return { plek: 'erf', x: vat.x, y: vat.y };
  }
  const f = nearestFacility('fuel', v.x, v.y, { maxD: 16 });
  if (f) return { plek: 'pomp', x: f.x, y: f.y };
  return null;
}

// --- de afnemers ---------------------------------------------------------------------------------------

// De plek van afnemer i van een gewas, op de dichtstbijzijnde weg: { x, y, naam, gewas, i }.
function afnemerPlekI(w, gewas, a) {
  const key = gewas + ':' + a.i;
  if (S.afnemers.has(key)) return S.afnemers.get(key);
  const [x, y] = wgsToWorld(a.ll[0], a.ll[1]);
  let p = { x, y, naam: a.naam, gewas, i: a.i };
  try { const rp = w.map.nearestRoadPoint(x, y, 260, true); if (rp && dist(rp.x, rp.y, x, y) < 300) p = { ...p, x: rp.x, y: rp.y }; } catch (e) { /* geen wegen geladen: de ruwe plek */ }
  S.afnemers.set(key, p);
  return p;
}
// De afnemer van dit gewas: de dichtstbijzijnde bij (x, y), zonder plek die bij Hoogkerk.
export function afnemerPlek(w, gewas, x, y) {
  const lijst = afnemersVan(gewas);
  if (!lijst.length) return null;
  if (!Number.isFinite(x)) return afnemerPlekI(w, gewas, lijst[0]);
  let best = null, bd = Infinity;
  for (const a of lijst) { const p = afnemerPlekI(w, gewas, a); const d = dist(p.x, p.y, x, y); if (d < bd) { bd = d; best = p; } }
  return best;
}

// De losplek bij een afnemer (landbouwaudit 09-12: het was een punt op de weg): een betonvlak met de afleverkring en een paal met een geel bord,
// laag-poly en zonder tekst (de naam staat in het prompt en op de kaart). Op de weg-plek zelf, dus niets dat de weg blokkeert: alleen de paal staat opzij.
function bouwLosplek(w, p) {
  const g = new THREE.Group();
  g.name = 'boerderij-losplek-' + p.gewas + '-' + p.i;
  const vlak = new THREE.Mesh(new THREE.CircleGeometry(AFLEVER_R * 0.8, 24), new THREE.MeshLambertMaterial({ color: dsWereld(0xb9b4a8), transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }));
  vlak.rotation.x = -Math.PI / 2; vlak.position.y = 0.06; g.add(vlak);
  const rand = new THREE.Mesh(new THREE.RingGeometry(AFLEVER_R * 0.8 - 0.5, AFLEVER_R * 0.8, 32), new THREE.MeshLambertMaterial({ color: dsWereld(0xe8c547), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false }));
  rand.rotation.x = -Math.PI / 2; rand.position.y = 0.07; g.add(rand);
  const px = AFLEVER_R * 0.8 + 1.5;
  doos(g, px, 2.2, 0, 0.18, 4.4, 0.18, 0x5a5d60);
  doos(g, px, 4.6, 0, 0.15, 1.3, 2.4, 0xe8c547);
  doos(g, px - 0.1, 4.6, 0, 0.05, 0.5, 1.6, 0x3a3d40);   // het pictogram: een donkere band op het bord
  g.position.set(p.x, grond(w, p.x, p.y), p.y);
  sceneAdd(g);
  return g;
}
// De losplekken bouwen als iemand dichtbij is, weghalen als niemand meer in de buurt is. Alleen voor de gewassen die je teelt of op een aanhanger hebt.
function syncLosplekken(w) {
  const b = getBoerderij(), gewassen = new Set();
  if (b.schuur.gewas) gewassen.add(b.schuur.gewas);
  for (const id of Object.keys(b.bedrijf.percelen || {})) { const v = B.veldStand(b, id); if (v && v.gewas) gewassen.add(v.gewas); }
  for (const r of S.rigs.values()) if (r.lading && r.lading.gewas) gewassen.add(r.lading.gewas);
  const wil = new Set();
  for (const gewas of gewassen) {
    for (const a of afnemersVan(gewas)) {
      const [ax, ay] = wgsToWorld(a.ll[0], a.ll[1]);
      if (dichtste(w, ax, ay) > SPAWN_R + 300) continue;
      const p = afnemerPlekI(w, gewas, a), key = p.naam;
      if (dichtste(w, p.x, p.y) > SPAWN_R) continue;
      wil.add(key);
      if (!S.losplekken.has(key)) S.losplekken.set(key, bouwLosplek(w, p));
    }
  }
  for (const [key, g] of [...S.losplekken]) {
    if (wil.has(key)) continue;
    const p = g.position;
    if (dichtste(w, p.x, p.z) > DESPAWN_R || !gewassen.size) { ruimGroep(g); S.losplekken.delete(key); }
  }
}

// --- velden --------------------------------------------------------------------------------------------


async function zoekVeld(w, id) {
  if (S.zoek.has(id)) return;
  S.zoek.add(id);
  try {
    const { vindAkker } = await import('./sidejob_bieten.js');         // uitgesteld geladen: een vaste import maakte een kring met de bijbanen
    const d = PC.perceelDef(id);
    const [x, y] = wgsToWorld(d.lat, d.lon);
    const a = vindAkker(w.map, { x, y }, id === PC.START_PERCEEL ? [140, 220, 320, 450] : [0, 70, 150, 260, 380, 520, 700, 950, 1300], Math.random, maatVan(id));   // een perceel in een dorp zoekt verder naar open land
    if (a) zetVeldPositie(id, { x: a.center.x, y: a.center.y, a: a.angle });
    else S.meld['geenveld' + id] = S.t;
  } catch (e) { /* de wereld hier is nog niet geladen: later opnieuw */ }
  S.zoek.delete(id);
}

// Het veld wordt gezocht zodra je in de buurt komt, maar het water rond het veld staat dan soms nog niet in de kaart (beeldrun 20-11: de trekker zonk
// in een sloot midden op de rijen). Daarom wordt de plek opnieuw gekeurd zodra je er echt bent: ligt er water op de rijen en is het veld nog onbewerkt,
// dan vervalt de plek en zoekt het spel een andere (hoogstens HERZOEK_MAX keer per veld).
const HERZOEK_MAX = 4, herzoek = new Map(), gekeurd = new Set();
export function veldNatOpRijen(map, pos, maat = STANDAARD_MAAT) {
  try {
    for (const r of rijenVan(pos, maat)) {
      for (let l = -8; l <= r.len + 8; l += 3) if (isInWater(map, r.ax + r.ux * l, r.ay + r.uy * l)) return true;
    }
  } catch (e) { /* geen waterlaag: dan is het droog */ }
  // een smalle sloot langs of tussen de rijen (de bemonstering hierboven mist hem): exact tegen het hele veld, ook voor een plek uit een oude save
  try { if (fieldConflicts(map, pos, pos.a, { maat }).water > 0) return true; } catch (e) { /* geen waterlaag */ devWarn('boerderijwereld', e); }
  return false;
}
// Past het veld met deze maat niet op de plek: een weg of een gebouw op het werkveld (een plek uit een save van voor #1476 was gezocht voor vier rijen
// van 100 m; een groter perceel heeft nu een groter veld).
function veldBotst(map, pos, maat) {
  try { const c = fieldConflicts(map, pos, pos.a, { maat }); return c.road + c.building > 0; } catch (e) { devWarn('boerderijwereld', e); return false; }
}
export function _herkeurVeld(w, id, pos) {
  const maat = maatVan(id);
  const sl = id + ':' + Math.round(pos.x) + ',' + Math.round(pos.y) + ':' + maat.rijen + 'x' + maat.len;
  if (gekeurd.has(sl)) return false;
  gekeurd.add(sl);
  const b = getBoerderij();
  if ((herzoek.get(id) || 0) >= HERZOEK_MAX) return false;
  const groter = maat.rijen !== STANDAARD_MAAT.rijen || maat.len !== STANDAARD_MAAT.len;
  // onbewerkt: elke botsing (nat, weg, gebouw) geeft een nieuwe plek. Bewerkt: alleen als het veld is gegroeid en de oude plek van vier rijen wel paste;
  // het gewas hoort bij het perceel, niet bij de plek, dus het verhuist mee.
  const nat = veldNatOpRijen(w.map, pos, maat), botst = veldBotst(w.map, pos, maat);
  if (!nat && !botst) return false;
  if (!B.veldOnbewerkt(b, id) && !(groter && !veldNatOpRijen(w.map, pos) && !veldBotst(w.map, pos, STANDAARD_MAAT))) return false;
  herzoek.set(id, (herzoek.get(id) || 0) + 1);
  wisVeldPositie(id);
  return true;
}

// Het gras blijft van je akkers af: map.reservedAt (zoals bij het padel- en kermisterrein) houdt gras en rekwisieten weg van de rijen van je percelen, en de al
// gemaakte gras-cellen eronder worden eenmalig weggegooid zodra het veld voor het eerst in beeld komt.
function opEenVeld(x, y) {
  const b = getBoerderij();
  for (const id of Object.keys(b.bedrijf.percelen)) {
    const pos = B.veldPositie(b, id);
    if (!pos) continue;
    const dx = x - pos.x, dy = y - pos.y;

    const maat = maatVan(id), R = veldStraal(maat);
    if (dx * dx + dy * dy > R * R) continue;
    const ux = Math.cos(pos.a), uy = Math.sin(pos.a);
    if (Math.abs(dx * ux + dy * uy) <= maat.len / 2 + 4 && Math.abs(-dx * uy + dy * ux) <= (maat.rijen * RIJ_AFSTAND) / 2 + 4) return true;
  }
  return false;
}
function installeerVeldGat(map) {
  if (!map || map._boerderijGat) return;
  map._boerderijGat = true;
  const prev = map.reservedAt;
  map.reservedAt = (x, y) => (prev ? prev(x, y) : false) || opEenVeld(x, y);
}
const grasGewist = new Set();
function wisGrasBijVeld(id, pos, maat) {   // true bij een nieuwe plek (dan telt map.veldVersie op: het decor van de percelen eronder wordt opnieuw gekeurd)
  if (grasGewist.has(id + ':' + Math.round(pos.x) + ',' + Math.round(pos.y))) return false;
  grasGewist.add(id + ':' + Math.round(pos.x) + ',' + Math.round(pos.y));
  const r = Math.hypot(maat.len / 2 + 4, (maat.rijen * RIJ_AFSTAND) / 2 + 4) + 2;
  try { wisGrasCellen(pos.x - r, pos.y - r, pos.x + r, pos.y + r); } catch (e) { /* het gras is er nog niet */ }
  return true;
}

const tmpKleur = new THREE.Color();
function kleurVan(stand, werk, ri, c) {
  if (werk && werk.cellen[ri][c] > 0) {
    return { ploegen: GROND.geploegd, cultiveren: GROND.cult, zaaien: GROND.gezaaid, bemesten: GROND.mest, spuiten: GROND.spuit, oogsten: GROND.braak }[werk.taak] || GROND.gezaaid;
  }
  if (stand.fase === 'braak') return stand.stoppel ? GROND.stoppel : GROND.braak;
  if (stand.fase === 'geploegd') return stand.cult > 0 ? GROND.cult : GROND.geploegd;
  return stand.mest > 0 ? GROND.mest : stand.spuit > 0 ? GROND.spuit : GROND.gezaaid;
}

let streepTex = null;
function streepTextuur() {
  if (streepTex) return streepTex;
  const data = new Uint8Array(16 * 4);
  for (let i = 0; i < 16; i++) { const lichter = (i >> 1) % 2 === 0; const v = lichter ? 255 : 196; data.set([v, v, v, 255], i * 4); }
  streepTex = new THREE.DataTexture(data, 1, 16, THREE.RGBAFormat);
  streepTex.magFilter = THREE.NearestFilter; streepTex.minFilter = THREE.NearestFilter; streepTex.needsUpdate = true;
  return streepTex;
}

const sleutelVan = (b, id) => { const v = B.veldStand(b, id); return [v.fase, v.gewas, Math.round(Math.min(1, v.gezaaidOp == null ? 0 : (b.uren - v.gezaaidOp) / (B.GEWASSEN[v.gewas] ? B.GEWASSEN[v.gewas].groeiUren : 1)) * 10), v.cult > 0 ? 1 : 0, v.spuit > 0 ? 1 : 0, v.mest > 0 ? 1 : 0, v.stoppel || ''].join('|'); };

function bouwVeldMesh(w, id, pos, b, sv = null) {   // sv: de stand van een veld van de gastheer bij een gast (uren, stand en maat), anders uit je eigen boerderij
  const maat = sv && sv.maat ? sv.maat : maatVan(id), RIJEN = maat.rijen, N = maat.cellen;
  if (wisGrasBijVeld(id, pos, maat) && w && w.map) w.map.veldVersie = (w.map.veldVersie || 0) + 1;
  const rijen = rijenVan(pos, maat);
  const stand = sv ? sv.stand : B.veldStand(b, id);
  const uren = sv ? sv.uren : b.uren;
  const group = new THREE.Group();
  group.name = 'boerderijveld-' + id;
  const werk = werkVan(id);
  const cellen = new THREE.InstancedMesh(new THREE.PlaneGeometry(WT.CEL, RIJ_AFSTAND), new THREE.MeshLambertMaterial({ map: streepTextuur(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), RIJEN * N);
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), sc = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  const qc = new THREE.Quaternion(), qt = new THREE.Quaternion(), omhoog = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
  rijen.forEach((r, ri) => {
    q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -Math.atan2(r.uy, r.ux)));
    for (let c = 0; c < N; c++) {
      const along = (c + 0.5) * WT.CEL, x = r.ax + r.ux * along, y = r.ay + r.uy * along;
      // de cel volgt de helling van de grond en ligt boven zijn hoeken (#1476: een groot veld ligt over meer reliëf, en een vlakke cel op de
      // hoogte van zijn midden verdween op een glooiend stuk Hogeland half onder de grond)
      const t = celTilt(w, x, y, r);
      p3.set(x, t.h + 0.05, y);
      qt.setFromUnitVectors(omhoog, nrm.set(-t.gx, 1, -t.gy).normalize());
      m.compose(p3, qc.multiplyQuaternions(qt, q), sc);
      cellen.setMatrixAt(ri * N + c, m);
      cellen.setColorAt(ri * N + c, tmpKleur.setHex(kleurVan(stand, werk, ri, c)));
    }
  });
  cellen.instanceMatrix.needsUpdate = true;
  if (cellen.instanceColor) cellen.instanceColor.needsUpdate = true;
  group.add(cellen);
  // de hoekpalen
  const paal = new THREE.CylinderGeometry(0.12, 0.12, 1.7, 5), palenMat = new THREE.MeshLambertMaterial({ color: dsWereld(0xc8a96a) });
  { // de vier hoekpalen als een InstancedMesh (een knoop)
    const hoeken = [[rijen[0].ax, rijen[0].ay], [rijen[RIJEN - 1].ax, rijen[RIJEN - 1].ay], [rijen[0].bx, rijen[0].by], [rijen[RIJEN - 1].bx, rijen[RIJEN - 1].by]];
    const palen = new THREE.InstancedMesh(paal, palenMat, hoeken.length), pmx = new THREE.Matrix4();
    hoeken.forEach(([x, y], i) => palen.setMatrixAt(i, pmx.makeTranslation(x, grond(w, x, y) + 0.85, y)));
    palen.instanceMatrix.needsUpdate = true;
    palen.computeBoundingSphere();
    group.add(palen);
  }
  // de rand van de akker (#1633, akkerrand.js): een graskant rondom en lage hekpalen langs de lange kanten, buiten de rijen
  {
    const rand = akkerRand(pos, maat, RIJ_AFSTAND);
    const kant = new THREE.MeshLambertMaterial({ color: dsWereld(0x6f8f4a), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    // de stroken in een samengevoegde geometrie en de palen als InstancedMesh: twee knopen per akker (meshloopscan_test)
    const strook = new THREE.Object3D();
    const delen = rand.stroken.map((st) => {
      strook.rotation.set(-Math.PI / 2, 0, -st.hoek); strook.position.set(st.x, grond(w, st.x, st.y) + 0.03, st.y); strook.updateMatrix();
      return new THREE.PlaneGeometry(st.lengte, st.breedte).applyMatrix4(strook.matrix);
    });
    if (delen.length) { group.add(new THREE.Mesh(mergeGeometries(delen), kant)); for (const d of delen) d.dispose(); }
    const hek = new THREE.CylinderGeometry(0.07, 0.08, 1, 5), hekMat = new THREE.MeshLambertMaterial({ color: dsWereld(0x8a6a3e) });
    if (rand.palen.length) {
      const hekken = new THREE.InstancedMesh(hek, hekMat, rand.palen.length), hm = new THREE.Matrix4();
      rand.palen.forEach((pp, i) => hekken.setMatrixAt(i, hm.makeTranslation(pp.x, grond(w, pp.x, pp.y) + 0.5, pp.y)));
      hekken.instanceMatrix.needsUpdate = true;
      hekken.computeBoundingSphere();
      group.add(hekken);
    }
  }
  // de voren (geploegd en cultiveren), het gewas per stadium en het stoppelveld: allemaal InstancedMesh, per cel te tonen of te verbergen (#985)
  const g = B.GEWASSEN[stand.gewas];
  const statusId = statusIdVan(stand, uren);
  const lay = plantLayout(stand.gewas), lijnen = lay.lijnen, stap = lay.stap;
  const per = Math.floor(maat.len / stap);
  const yaw = new THREE.Quaternion(), asY = new THREE.Vector3(0, 1, 0);
  const hash = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
  // voren: vijf lage ruggen per cel in elke rij; zichtbaar op een geploegd veld en terwijl je ploegt, kleiner onder een jong gewas
  const vBanen = 5;
  const voren = new THREE.InstancedMesh(voorGeometrie(WT.CEL), new THREE.MeshLambertMaterial({ vertexColors: true, color: dsWereld(0x4a321b), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), RIJEN * N * vBanen);
  const vorenItems = [];
  {
    const toon = stand.fase === 'geploegd' || (stand.fase === 'gezaaid' && stadiumVan(Math.min(1, Math.max(0, (uren - stand.gezaaidOp) / (g ? g.groeiUren : 1)))) === 0);
    const hoogS = stand.fase === 'geploegd' ? 1 : 0.55;
    rijen.forEach((r, ri) => {
      const nx = -r.uy, ny = r.ux, hoek = Math.atan2(r.uy, r.ux);
      q.setFromEuler(new THREE.Euler(0, -hoek, 0));
      for (let c = 0; c < N; c++) {
        const along = (c + 0.5) * WT.CEL;
        for (let k = 0; k < vBanen; k++) {
          const off = (k - 2) * 1.35, x = r.ax + r.ux * along + nx * off, y = r.ay + r.uy * along + ny * off;
          const n = (ri * N + c) * vBanen + k;
          vorenItems.push({ n, ri, cel: c, x, y, q: q.clone() });
          if (toon) { p3.set(x, grond(w, x, y), y); m.compose(p3, q, sc.set(1, hoogS, 1)); voren.setMatrixAt(n, m); } else voren.setMatrixAt(n, NUL);
        }
      }
    });
    sc.set(1, 1, 1);
  }
  voren.instanceMatrix.needsUpdate = true;
  group.add(voren);
  // het gewas: de vorm hangt van gewas en stadium af (farmcrops3d.js); de plantjes staan op vaste plekken in de rij
  let planten = null;
  if (stand.fase === 'gezaaid' && g) {
    const gr = Math.min(1, Math.max(0, (uren - stand.gezaaidOp) / g.groeiUren));
    const stad = stadiumVan(gr);
    const frac = stad === 3 ? 1 : (gr - stad / 3) * 3;
    const mesh = new THREE.InstancedMesh(plantGeometrie(stand.gewas, g, stad), plantMateriaal(), RIJEN * per * lijnen.length);
    const items = [];
    let n = 0;
    const s = 0.85 + 0.15 * Math.max(0, Math.min(1, frac));
    rijen.forEach((r, ri) => {
      const nx = -r.uy, ny = r.ux;
      for (const off of lijnen) {
        for (let i = 0; i < per; i++) {
          const along = (i + 0.5) * stap, x = r.ax + r.ux * along + nx * off, y = r.ay + r.uy * along + ny * off;
          yaw.setFromAxisAngle(asY, hash(n + 1) * 6.28);
          p3.set(x, grond(w, x, y) + 0.05, y);
          m.compose(p3, yaw, sc.set(s * lay.schaal, s * lay.schaal * (0.9 + 0.2 * hash(n + 7)), s * lay.schaal));
          mesh.setMatrixAt(n, m);
          items.push({ n, ri, cel: Math.min(N - 1, Math.floor(along / WT.CEL)), x, y, weg: false });
          n++;
        }
      }
    });
    sc.set(1, 1, 1);
    mesh.instanceMatrix.needsUpdate = true;
    planten = { mesh, items };
    group.add(mesh);
  }
  // het stoppelveld: na het oogsten blijft het staan tot je ploegt; tijdens het oogsten verschijnt het per cel achter de maaidorser
  const stopItems = [];
  const stopPer = Math.floor(maat.len / 2.5);
  const stopMesh = statusId === 'stoppel' || statusId === 'rijp' ? new THREE.InstancedMesh(stoppelGeometrie(), plantMateriaal(), RIJEN * stopPer * 5) : null;   // alleen waar stoppel is of komt
  if (stopMesh) {
    let n = 0;
    rijen.forEach((r, ri) => {
      const nx = -r.uy, ny = r.ux;
      for (const off of [-2.8, -1.4, 0, 1.4, 2.8]) {
        for (let i = 0; i < stopPer; i++) {
          const along = (i + 0.5) * 2.5, x = r.ax + r.ux * along + nx * off, y = r.ay + r.uy * along + ny * off;
          yaw.setFromAxisAngle(asY, hash(n + 3) * 6.28);
          p3.set(x, grond(w, x, y) + 0.05, y);
          m.compose(p3, yaw, sc.set(2.2, 1.6, 2.2));
          stopItems.push({ n, ri, cel: Math.min(N - 1, Math.floor(along / WT.CEL)), mat: m.clone() });
          stopMesh.setMatrixAt(n, statusId === 'stoppel' ? m : NUL);
          n++;
        }
      }
    });
    sc.set(1, 1, 1);
  }
  if (stopMesh) { stopMesh.instanceMatrix.needsUpdate = true; group.add(stopMesh); }
  // de markering op de hoek van het veld: vlag in de kleur van de status, vorm bovenop, een lichtkolom bij oogstklaar
  const hoekPunt = { x: rijen[0].ax - rijen[0].ux * 3 + rijen[0].uy * 4, y: rijen[0].ay - rijen[0].uy * 3 - rijen[0].ux * 4 };
  const groei = stand.fase === 'gezaaid' && g && Number.isFinite(stand.gezaaidOp) ? (uren - stand.gezaaidOp) / g.groeiUren : null;
  const marker = maakVeldMarker(statusId, hoekPunt.x, hoekPunt.y, grond(w, hoekPunt.x, hoekPunt.y), groei);
  group.add(marker.group);
  sceneAdd(group);
  return { id, w, pos, maat, rijen, group, cellen, planten, voren, vorenItems, stopMesh, stopItems, marker, sleutel: sv ? sv.sleutel : sleutelVan(b, id), werkRef: werk, vuil: false };
}

function ruimVeld(v) { if (v) ruimGroep(v.group); }

// De ligging van een cel (5 m langs de rij, RIJ_AFSTAND breed) op de grond: de helling (gx, gy: m per m in x en y) uit de hoogte aan weerszijden, en
// de hoogte van het midden opgetild tot geen hoek of randmidden boven het schuine vlak uitsteekt. Puur op grond(): ook te testen met een nepkaart.
export function celTilt(w, x, y, r) {
  const hl = WT.CEL / 2, hb = RIJ_AFSTAND / 2, nx = -r.uy, ny = r.ux;
  const H = (a, b) => grond(w, x + r.ux * a + nx * b, y + r.uy * a + ny * b);
  const h0 = H(0, 0);
  const sA = (H(hl, 0) - H(-hl, 0)) / (2 * hl), sB = (H(0, hb) - H(0, -hb)) / (2 * hb);   // helling langs en dwars op de rij
  let lift = 0;
  for (const [a, b] of [[hl, hb], [hl, -hb], [-hl, hb], [-hl, -hb], [hl, 0], [-hl, 0], [0, hb], [0, -hb]]) lift = Math.max(lift, H(a, b) - (h0 + sA * a + sB * b));
  return { h: h0 + Math.min(lift, 1.5), gx: sA * r.ux + sB * nx, gy: sA * r.uy + sB * ny };
}

const NUL = new THREE.Matrix4().makeScale(0, 0, 0);
const m4 = new THREE.Matrix4(), p4 = new THREE.Vector3(), sc1 = new THREE.Vector3(1, 1, 1);

function syncVelden(w) {
  const b = getBoerderij(), bd = b.bedrijf;
  installeerVeldGat(w.map);
  for (const id of Object.keys(bd.percelen)) {
    const pos = B.veldPositie(b, id);
    if (!pos) {
      const d = PC.perceelDef(id);
      const [x, y] = wgsToWorld(d.lat, d.lon);
      if (dichtste(w, x, y) < SPAWN_R + 150) zoekVeld(w, id);
      continue;
    }
    if (dichtste(w, pos.x, pos.y) < SPAWN_R && !werkOp(id) && _herkeurVeld(w, id, pos)) continue;   // volgende beeld zoekt hij een droge plek
    const v = S.velden.get(id);
    const dichtbij = dichtste(w, pos.x, pos.y) < SPAWN_R;
    const key = sleutelVan(b, id);
    const werk = werkVan(id);
    if (v && (!dichtbij && dichtste(w, pos.x, pos.y) > DESPAWN_R)) { ruimVeld(v); S.velden.delete(id); continue; }
    if (v && (v.sleutel !== key || v.werkRef !== werk)) { ruimVeld(v); S.velden.set(id, bouwVeldMesh(w, id, pos, b)); continue; }
    if (!v && dichtbij) S.velden.set(id, bouwVeldMesh(w, id, pos, b));
  }
  for (const [id, v] of [...S.velden]) if (!bd.percelen[id]) { ruimVeld(v); S.velden.delete(id); }
}

// Een cel is bewerkt: de kleur van die cel past zich aan en bij het oogsten verdwijnen de planten in die cel.
function celKlaar(veld, ri, c, b) {
  const werk = werkVan(veld.id);
  veld.cellen.setColorAt(ri * veld.maat.cellen + c, tmpKleur.setHex(kleurVan(B.veldStand(b, veld.id), werk, ri, c)));
  veld.vuil = true;
  if (werk && werk.taak === 'ploegen') { for (const it of veld.vorenItems) if (it.ri === ri && it.cel === c) { p4.set(it.x, grond(veld.w, it.x, it.y), it.y); m4.compose(p4, it.q, sc1.set(1, 1, 1)); veld.voren.setMatrixAt(it.n, m4); } veld.voren.instanceMatrix.needsUpdate = true; }
  if (werk && werk.taak === 'oogsten' && veld.stopMesh) { for (const it of veld.stopItems) if (it.ri === ri && it.cel === c) veld.stopMesh.setMatrixAt(it.n, it.mat); veld.stopMesh.instanceMatrix.needsUpdate = true; }
  if (veld.planten && werk && werk.taak === 'oogsten') {
    for (const it of veld.planten.items) if (!it.weg && it.ri === ri && it.cel === c) { veld.planten.mesh.setMatrixAt(it.n, NUL); it.weg = true; }
    veld.planten.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Een AI-werker (farmworkers3d.js) is net door een cel gereden: dezelfde celkleur als bij het handwerk (kleurVan met de taak), geen tweede simulatie.
export function paintWorkerCell(id, taak, ri, c) {
  const veld = S.velden.get(id);
  if (!veld || !(ri >= 0 && ri < veld.maat.rijen && c >= 0 && c < veld.maat.cellen)) return false;
  const stub = { taak, cellen: [] };
  stub.cellen[ri] = []; stub.cellen[ri][c] = 1;
  veld.cellen.setColorAt(ri * veld.maat.cellen + c, tmpKleur.setHex(kleurVan(B.veldStand(getBoerderij(), id), stub, ri, c)));
  if (veld.cellen.instanceColor) veld.cellen.instanceColor.needsUpdate = true;
  return true;
}

// --- het werk ------------------------------------------------------------------------------------------

const WERK_TEKST = {
  ploegen: (f) => `Geploegd: ${pct(f)} netjes.`,
  cultiveren: (f) => `Gecultiveerd: ${pct(f)}. De zaaibedgrond ligt fijn: iets meer opbrengst.`,
  zaaien: (f, uit) => `${B.GEWASSEN[uit.gewas] ? B.GEWASSEN[uit.gewas].naam : 'Het gewas'} gezaaid (${pct(f)}). Nu groeit het in speltijd.`,
  bemesten: (f) => `Bemest: ${pct(f)}. Dat geeft meer opbrengst.`,
  spuiten: (f) => `Gespoten: ${pct(f)}. Het onkruid blijft weg: iets meer opbrengst.`,
  oogsten: (f, uit) => `Geoogst: ${uit.kg} kg. ${uit.opgeslagen ? `De vorige oogst (${uit.opgeslagen.kg} kg) ligt nu in de opslag van je erf. ` : ''}Laad de oogst op de aanhanger (bij je erf) of laat de loonwerker afleveren.`,
};
const pct = (f) => `${Math.round(f * 100)}%`;
const NAAM = { ploegen: 'ploegen', cultiveren: 'cultiveren', zaaien: 'zaaien', bemesten: 'bemesten', spuiten: 'spuiten', oogsten: 'oogsten' };

// Het punt van het werktuig: bij de maaidorser de maaitafel voorin, anders het midden van het werktuig achter de trekker.
function werkPunt(v, set, imp) {
  if (set.bron === 'machine') return { x: v.x + Math.cos(v.angle) * (v.model.len / 2 - 0.5), y: v.y + Math.sin(v.angle) * (v.model.len / 2 - 0.5) };
  return imp ? { x: imp.x, y: imp.y } : null;
}

function veldBij(w, punt) {
  const b = getBoerderij();
  let best = null, bd = Infinity;
  for (const id of Object.keys(b.bedrijf.percelen)) {
    const pos = B.veldPositie(b, id);
    if (!pos) continue;
    const d = dist(punt.x, punt.y, pos.x, pos.y);
    if (d < bd && d < veldStraal(maatVan(id))) { bd = d; best = id; }
  }
  return best;
}

// --- samen boeren: loon per strook en de groepsbonus (#1476) -----------------------------------------------------------
// Een gast die op de akker van de gastheer werkt, krijgt per strook (een rij van het veld) zijn deel van wat de loonwerker voor de klus zou vragen,
// niet pas bij "klaar": valt hij weg of wisselt de host, dan is hooguit één strook niet betaald. Wie samen boert (de laatste BOER_SAMEN_S een cel
// bewerkte), telt mee voor 1+1=3: het loon van de gasten en de opbrengst van de oogst gaan met de groepsbonus omhoog. Alleen deelnemers: wie elders
// rondloopt, telt niet mee en krijgt niets.
export const BOER_SAMEN_S = 300;
export function boerDeelnemers(nu = S.t) {
  const uit = [];
  for (const [slot, t] of S.boeren) if (nu - t <= BOER_SAMEN_S) uit.push(slot);
  return uit.sort((a, b) => a - b);
}
// Een strook is een rij van dit veld: bij een groter perceel zijn er meer en langere rijen (werkgang.veldMaat), dus meer stroken om samen te verdelen.
const celWaarde = (ws) => M.loonwerkKosten(ws.taak, PC.perceelDef(ws.id).ha) / (WT.KLAAR_AANDEEL * WT.totaalCellen(ws.werk));
export const strookCellen = (ws) => (ws && ws.werk && ws.werk.perRij) || WT.CELLEN;
// Betaal een gast wat hij op dit werk verdiende en nog niet kreeg. alles: ook een halve strook (bij klaar). Geeft het betaalde bedrag.
function betaalStrook(w, ws, slot, alles = false) {
  const door = ws.door.get(slot) || 0, al = ws.betaald.get(slot) || 0;
  const open = door - al, strook = strookCellen(ws);
  if (!(open > 0) || (!alles && open < strook)) return 0;
  const cellen = alles ? open : Math.floor(open / strook) * strook;
  ws.betaald.set(slot, al + cellen);
  const ruw = Math.round(cellen * celWaarde(ws));
  if (!(ruw > 0) || !w.coopDeel) return 0;
  const n = Math.max(1, boerDeelnemers().length);
  const bedrag = metGroepsbonus(ruw, n);
  w.coopDeel(bedrag, { ...loopbaanDeel('landbouw', bedrag, Math.max(1, Math.round(cellen / strook) * 2)), ...(n > 1 ? { groepsbasis: ruw, groepsn: n } : {}), slots: [slot] });
  ws.loon.set(slot, (ws.loon.get(slot) || 0) + bedrag);
  return bedrag;
}

// Hostwissel en wegvallen (G11, #1460): de halve strook hoort bij de gast die hem reed. Wat nog open staat (gewerkt, niet betaald) meldt de host aan die
// gast (w.coopOpenLoon, coopnet.js 'boeropen') zodra het een hele euro verandert. Stopt de host netjes (spel stoppen of overdragen), dan betaalt hij
// het open stuk eerst uit (betaalOpenLoon via farmWageHook); valt hij weg, dan boekt de gast het laatst gemelde bedrag zelf in zijn eigen geld.
export function openLoon(slot) {
  let ruw = 0, stroken = 0;
  for (const ws of S.werk.values()) {
    const open = (ws.door.get(slot) || 0) - (ws.betaald.get(slot) || 0);
    if (open > 0) { ruw += open * celWaarde(ws); stroken += open / strookCellen(ws); }
  }
  ruw = Math.round(ruw);
  if (!(ruw >= 1)) return { geld: 0, xp: 0 };
  return { geld: metGroepsbonus(ruw, Math.max(1, boerDeelnemers().length)), xp: Math.max(1, Math.round(stroken * 2)) };
}
function meldOpen(w, slot) {
  if (!(slot > 0) || !w || typeof w.coopOpenLoon !== 'function') return;
  const o = openLoon(slot);
  if (S.openGemeld.get(slot) === o.geld) return;
  S.openGemeld.set(slot, o.geld);
  w.coopOpenLoon(slot, o.geld, o.xp);
}
// Betaal het open loon uit (ook een halve strook), voor één gast of voor allemaal. Geeft het totaal.
export function betaalOpenLoon(w, slot = null) {
  let som = 0;
  const slots = new Set();
  for (const ws of S.werk.values()) for (const s of ws.door.keys()) if (slot == null || s === slot) { som += betaalStrook(w, ws, s, true); slots.add(s); }
  for (const s of slots) meldOpen(w, s);
  return som;
}
// Een gast verliet de sessie: zijn open stuk boekt hij zelf (coopnet.js stopCoopNet); de volgende speler op deze plek erft het niet.
export function vergeetBoerSlot(slot) {
  for (const ws of S.werk.values()) { ws.door.delete(slot); ws.betaald.delete(slot); ws.loon.delete(slot); }
  S.boeren.delete(slot); S.openGemeld.delete(slot);
}
farmWageHook.payOpen = (w, slot) => betaalOpenLoon(w, slot);
farmWageHook.forget = (slot) => vergeetBoerSlot(slot);

// Stof, kluiten en een roepende meeuw bij het werk (#1633, werkstof.js): alleen de eigen machine van wie het spel hier speelt, alleen beeld en geluid.
function stofTik(dt, w, v, rig, m, imp) {
  const impRec = imp ? recFrom(getBedrijf(), imp.uid) : null;
  const set = WT.werkSet(rig, m, impRec);
  if (!set || !set.taak) return;
  const opVeld = Number.isFinite(v._opVeldT) && S.t - v._opVeldT < 0.6;
  const ws = opVeld && v._werkVeld ? werkOp(v._werkVeld) : null;
  const voortgang = ws && ws.taak === set.taak ? Math.min(1, ws.werk.gedaan / (WT.KLAAR_AANDEEL * WT.totaalCellen(ws.werk))) : 0;
  const u = stofStap(v._stof || (v._stof = nieuwStof()), dt, { taak: set.taak, speed: v.speed, werkt: opVeld && WT.werktNu(set, rig), voortgang, stil: reducedMotion() });
  const ca = Math.cos(v.angle), sa = Math.sin(v.angle), half = (v.model && v.model.len ? v.model.len : 4) / 2, gy = grond(w, v.x, v.y);
  for (const k of u.wolkjes) {
    const x = v.x - ca * (half + k.achter - 2.5) - sa * k.zij, y = v.y - sa * (half + k.achter - 2.5) + ca * k.zij;
    spawnFxPuff(x, gy + k.hoog, y, -ca * k.snelheid, 0.5, -sa * k.snelheid, k.leven, k.s0, k.s1, k.kleur[0], k.kleur[1], k.kleur[2], k.alpha, 1.5, 0.25);
  }
  // de zwerm in beeld (#1633): alleen als er geploegd of gecultiveerd wordt en er al een stuk is gedaan; afstandsbegrensd tot de camera
  const cam = getCamera && getCamera();
  const afstand = cam ? Math.hypot(cam.position.x - v.x, cam.position.z - v.y) : 0;
  S.zwermV = true;
  zetMeeuwen(getScene(), zwermStap(S.zwerm || (S.zwerm = nieuweZwerm()), dt, { werkt: !!u.meeuwActief, midden: { x: v.x, y: v.y }, afstandTotCamera: afstand, stil: reducedMotion() }), (x, y) => grond(w, x, y));
  if (u.meeuw) (w.audioEvents || (w.audioEvents = [])).push({ kind: 'caw', x: v.x + (Math.random() - 0.5) * 30, y: v.y + (Math.random() - 0.5) * 30, strength: 0.35 });
}

// De gidslijn (#1633) voor de machine van wie het spel hier speelt: de rij die je nu rijdt, alleen op het eigen scherm en met een werktuig dat werk heeft.
function gidsTik(w, v, rig, m, imp) {
  const impRec = imp ? recFrom(getBedrijf(), imp.uid) : null;
  const set = WT.werkSet(rig, m, impRec);
  if (!set || !set.taak) return;
  const punt = werkPunt(v, set, imp);
  const id = punt ? veldBij(w, punt) : null;
  const pos = id ? B.veldPositie(getBoerderij(), id) : null;
  if (!pos) return;
  const g = gidsLijn(rijenVan(pos, maatVan(id)), punt, v.angle);
  S.gidsV = true;
  zetGids(getScene(), g, (x, y) => grond(w, x, y), (WT.BANDEN[set.taak] || { tol: 2.4 }).tol);
}

function werkStapWereld(dt, w, v, rig, m, imp, slot = 0) {
  const b = getBoerderij();
  const impRec = imp ? recFrom(getBedrijf(), imp.uid) : null;
  const set = WT.werkSet(rig, m, impRec);
  if (!set || !set.taak) return;
  const punt = werkPunt(v, set, imp);
  if (!punt) return;
  const id = veldBij(w, punt);
  if (!id) { return; }
  const speed = Math.abs(v.speed);
  const werkt = WT.werktNu(set, rig);
  const pos = B.veldPositie(b, id), maat = maatVan(id);
  const rijen = rijenVan(pos, maat);
  const posRijen = rijen.map((r) => rijPositie(r, punt.x, punt.y));
  const bonus = WT.machineBonus(m, impRec);   // meer pk en een breder werktuig: meer hectare per uur, per machine (ook die van een gast)
  const tol = (WT.BANDEN[set.taak] || { tol: 2.4 }).tol + 0.4 + bonus.tol;
  const binnen = posRijen.some((q) => Math.abs(q.across) <= tol && q.along >= 0 && q.along <= maat.len);
  if (!binnen) return;
  v._werkVeld = id;
  v._opVeldT = S.t;   // werkcruise (#1633): zo lang dit recent is, staat de machine op het veld
  // Het werk geldt voor het perceel waar de machine rijdt, niet voor het actieve perceel van het bedrijf: de host ploegt perceel A, een gast oogst
  // perceel B. Vroeger zette elke machine het actieve perceel om ("De boerderij werkt nu op ...") en kwam geen van beiden verder.
  B.metVeld(b, id, () => werkOpVeld(dt, w, v, rig, set, id, posRijen, speed, werkt, slot, bonus));
}

function werkOpVeld(dt, w, v, rig, set, id, posRijen, speed, werkt, slot, bonus = null) {
  const b = getBoerderij();
  const taak = set.taak;
  const mag = B.magTaak(b, taak, Infinity, { vrij: true });          // het geld voor het materiaal gaat bij het begin van het werk (neemTaak)
  const past = WT.pastBij(set, taak, b.veld.gewas);
  let ws = werkOp(id);
  if (!mag.ok) {
    const reden = taak === 'oogsten' && !B.schuurKanOver(b) ? 'De schuur en de opslag van je erven zijn vol: laad de oogst op de aanhanger bij je erf, of laat de loonwerker afleveren (menu: Boerderij > Perceel).' : mag.reden === 'Dat kan nu niet.' ? nietNuTekst(b, taak) : mag.reden;
    if (werkt && speed >= 1) zeg(w, 'mag-' + taak, reden, 7);
    if (ws && ws.taak === taak) { for (const s of ws.door.keys()) betaalStrook(w, ws, s, true); S.werk.delete(id); for (const s of ws.door.keys()) meldOpen(w, s); } // wat een gast al reed, blijft van hem (G11)
    return;
  }
  if (taak === 'oogsten' && !past.ok) { if (werkt && speed >= 1) zeg(w, 'past', past.reden, 7); return; }
  if (!ws || ws.taak !== taak) {
    // Een andere klus loopt hier nog (een medespeler zaait terwijl jij wilt cultiveren): niet zijn werk weggooien, maar zeggen wat er gebeurt.
    if (ws && ws.werk.gedaan > 0 && S.t - ws.t < 20) { if (werkt && speed >= 1) zeg(w, 'bezet', `Op dit veld wordt nu al ge${NAAM_DEELW[ws.taak] || ws.taak}. Wacht tot dat klaar is, of neem een ander veld.`, 8); return; }
    if (!werkt || speed < (WT.BANDEN[taak] || { vMin: 2 }).vMin) { zegUitleg(w, set, rig, speed); return; }
    const nm = neemTaak(w, taak, { vrij: true });
    if (!nm.ok) { zeg(w, 'neem', nm.reden, 6); return; }
    const kar = characterForActivity('farm');   // boeren doe je als Tessa (karakterbonus.js)
    ws = { taak, id, werk: WT.nieuwWerk(taak, { eigen: true, snelheid: farmSpeed(kar), maat: maatVan(id) }), door: new Map(), betaald: new Map(), loon: new Map(), t: S.t };
    S.werk.set(id, ws);
    const k = nm.kosten;
    bericht(w, `${cap(NAAM[taak])} begonnen${k.materiaal ? ` (${taak === 'zaaien' ? 'zaaigoed' : taak === 'spuiten' ? 'spuitmiddel' : 'mest'} €${k.materiaal})` : ''}. Rij de rijen netjes recht, niet te hard.${bonus && bonus.rijen > 1 ? ' Dit werktuig is breed: rij tussen twee rijen en je doet ze allebei.' : ''}`, 5);
    const persona = personaLine(Math.random() < 0.3 ? 'land' : 'farm', { nu: S.t });   // af en toe een regel over haar achtergrond (kans en cooldown), alleen tekst
    if (persona) bericht(w, persona, 5);
    const veld = S.velden.get(id);
    if (veld) veld.sleutel = null;            // bouwt opnieuw, met het werk erbij
    return;
  }
  const werkS = ws.werk;
  const ev = WT.werkStap(werkS, posRijen, speed, werkt, dt, bonus);
  const veld = S.velden.get(id);
  for (const e of ev) {
    if (e.type === 'cel') {
      if (veld) celKlaar(veld, e.rij, e.cel, b);
      ws.t = S.t;
      S.boeren.set(slot, S.t);
      if (slot === 0 && werkGeluidNu(ws, taak, S.t)) sfxEvent(w, WERK_GELUID[taak]);   // #1005: het werk klinkt onderweg, niet alleen aan het eind (bestaande clips, geen nieuwe bestanden)
      if (slot > 0) { ws.door.set(slot, (ws.door.get(slot) || 0) + (e.hard ? 0.5 : 1)); betaalStrook(w, ws, slot); meldOpen(w, slot); }
    }
    else if (e.type === 'tehard') zeg(w, 'tehard', 'Te hard: het werk wordt slordig (de helft van die meters telt). Gas terug.', 3, 2.5);
    else if (e.type === 'scheef') zeg(w, 'scheef', 'Blijf in de rij.', 3, 2);
    else if (e.type === 'klaar') {
      const f = WT.fractieWerk(werkS);
      const uit = rondAf(w, taak, f, { vrij: true });
      // De gasten die meewerkten krijgen het laatste stuk van hun loon (de rest kwam al per strook); alleen wie reed, niet elke verbonden gast.
      for (const s of ws.door.keys()) betaalStrook(w, ws, s, true);
      S.werk.delete(id);
      for (const s of ws.door.keys()) meldOpen(w, s);
      bericht(w, (WERK_TEKST[taak] || (() => 'Klaar.'))(f, uit) + (slot > 0 && ws.loon.get(slot) ? ` Je loonwerk: ${euro(ws.loon.get(slot))}.` : ''), 6);
      boerderijHudKlaar(taak, f, uit);
      sfxEvent(w, taak === 'oogsten' ? 'harvest_cut' : taak === 'afleveren' || taak === 'bemesten' ? 'grain_pour' : 'dig_soil');   // SFX ronde 5: de klus klinkt (afsnijden, graan, spitten)
      if (veld) veld.sleutel = null;
      return;
    }
  }
  if (veld && veld.vuil) {
    if (veld.cellen.instanceColor) veld.cellen.instanceColor.needsUpdate = true;
    veld.vuil = false;
  }
}
// Werkgeluiden onderweg (#1005): per klus één bestaand geluid uit sfxmap.js (de klus klonk eerst alleen bij het afronden). Hoogstens elke WERK_GELUID_GAP seconden per veld,
// zodat een rij cellen geen machinegeweer wordt; de sfx-laag houdt daarnaast zijn eigen gap per geluid aan. Spuiten heeft geen eigen clip en blijft stil.
// Samen spelen: alleen het eigen werk van wie het stuur heeft (slot 0) klinkt hier; wat een medespeler op het veld doet hoort hij zelf, de wereld-laag van sfxmap regelt de rest.
export const WERK_GELUID = { ploegen: 'dig_soil', cultiveren: 'dig_soil', zaaien: 'dig_soil', oogsten: 'harvest_cut', bemesten: 'grain_pour' };
export const WERK_GELUID_GAP = 1.2;
export function werkGeluidNu(ws, taak, nu) {
  if (!ws || !WERK_GELUID[taak] || !Number.isFinite(nu)) return false;
  if (Number.isFinite(ws.geluidT) && nu - ws.geluidT < WERK_GELUID_GAP && nu >= ws.geluidT) return false;
  ws.geluidT = nu;
  return true;
}
const NAAM_DEELW = { ploegen: 'ploegd', cultiveren: 'cultiveerd', zaaien: 'zaaid', bemesten: 'mest', spuiten: 'spoten', oogsten: 'oogst' };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Op het veld met een werktuig dat hier nu niets te doen heeft: zeg wat wel de volgende stap is, in plaats van een kale weigering (beeldrun 09-12).
const VOLGEND_WERKTUIG = { ploegen: 'de ploeg', cultiveren: 'de cultivator', zaaien: 'de zaaimachine', bemesten: 'de mestwaaier', spuiten: 'de spuit', oogsten: 'de maaidorser (gras: de maaier)', afleveren: 'de aanhanger' };
export function nietNuTekst(b, taak) {
  const o = B.opties(b, { vrij: true }).map((x) => x.taak).filter((t) => t !== taak);
  const klaar = `${cap(NAAM[taak] || taak)} kan hier nu niet.`;
  return o.length ? `${klaar} Volgende stap: ${NAAM[o[0]] || o[0]}, met ${VOLGEND_WERKTUIG[o[0]] || 'een ander werktuig'}.` : `${klaar} Het gewas groeit: kom terug als het oogstklaar is.`;
}

// Op het veld, het werk nog niet begonnen: zeg wat er ontbreekt (een keer per zoveel seconden).
function zegUitleg(w, set, rig, speed) {
  const nodig = WT.ontbreekt(set, rig, TOETS);
  if (nodig.length) zeg(w, 'ontbreekt', `Nog nodig om te werken: ${nodig.join(' en ')}.`, 8);
  else if (speed < (WT.BANDEN[set.taak] || { vMin: 2 }).vMin) zeg(w, 'trager', 'Rij iets sneller: te langzaam werkt niet.', 8);
}

// --- elk beeld ---------------------------------------------------------------------------------------------

export function updateBoerderijWereld(dt, w) {
  if (w && w.boerWerkBand !== werkBandVoor) w.boerWerkBand = werkBandVoor;   // werkcruise (#1633): player.js vraagt de werkband van de machine van de bestuurder
  if (w && typeof w.coopBoerDeelnemers !== 'function') w.coopBoerDeelnemers = () => boerDeelnemers(); // wie het erf recent bewerkte, voor de teambonus van een gezelschap (careercrewround.js)
  if (!w || !w.map || !hoofdspeler(w) || w.coopRole === 'client' || !(dt > 0)) return;
  S.t += dt;
  S.wereld = w;
  const b = getBoerderij();
  // de staat van het bedrijf kan veranderen (kopen, huren, terug naar de verhuurder): synchroniseren
  if (S.t - S.sync > 0.5) { S.sync = S.t; syncWereld(w); syncLosplekken(w); }
  volgWerktuigen(w, dt);
  // elke machine met een bestuurder: de speler zelf, of (samen spelen) een gast die zijn eigen trekker op jouw akker bestuurt
  for (const v of S.voertuigen.values()) {
    if (v.driver !== 'player') continue;
    const rig = S.rigs.get(v.farm), m = recFrom(b.bedrijf, v.farm);
    if (!rig || !m) continue;
    S.huidig = v;
    const imp = rig.werktuig ? S.werktuigen.get(rig.werktuig) : null;
    const gast = v.coopBestuurder > 0;
    if (!gast && isLaadmachine(m)) v.laadArm = stapArm(v.laadArm, armInvoer(w.input), dt);
    if (gast) autoBediening(w, v, rig, m, imp);
    rijdt(dt, w, v, m, rig, imp);
    werkStapWereld(dt, w, v, rig, m, imp, gast ? v.coopBestuurder : 0);
    if (!gast) { gidsTik(w, v, rig, m, imp); stofTik(dt, w, v, rig, m, imp); } else S.gidsV = null;
    lading(dt, w, v, rig, m);
    S.huidig = null;
  }
  if (!S.zwermV && S.zwerm) { zwermStap(S.zwerm, dt, { werkt: false }); zetMeeuwen(getScene(), null); }   // geen eigen machine aan het werk: de zwerm vliegt weg
  S.zwermV = false;
  if (!S.gidsV) zetGids(getScene(), null);   // gidslijn (#1633): geen eigen machine aan het werk, dan geen lijn
  S.gidsV = null;
  for (const veld of S.velden.values()) if (veld.marker) tikVeldMarker(veld.marker, S.t, reducedMotion());
  { const pl = hoofdspeler(w); if (pl && w.coopRole !== 'client') trackActivity(w, 'farm', aanHetBoeren(pl), dt); }   // boeren doe je als Tessa: wissel bij instappen, terug als je van het werk wegloopt
  boerderijHudTik(dt, boerderijHudStand(w));
  if (S.t - (S.oogstT || 0) >= MELD_OOGST_S) { S.oogstT = S.t; meldOogstklaar(w, b); }   // #804: Object.keys en veldStand per perceel hoeven niet elk beeld; een oogstklaar veld mag een halve seconde later gemeld worden
  S.prompt = bepaalPrompt(w);
  if (!w.handelOpslag) koppelBoerHandel(w);   // #1380: de opslag van je erven is de voorraad van de handel tussen spelers
  if (w.coopMachineGebruik !== gastHaak(w)) w.coopMachineGebruik = gastHaak(w);   // coopnet.js: de E van een gast in een machine van de boerderij
}

// Ben je aan het boeren? In een machine van de boerderij, of te voet vlak bij een machine of werktuig (koppelen, tanken, laden). Zo wisselt het personage
// één keer als je aan het werk gaat en één keer als je wegloopt, niet bij elk in- en uitstappen (landbouwaudit 09-12: acht keer in één ronde).
export const BOER_TE_VOET_R = 30;
function aanHetBoeren(pl) {
  if (pl.inVehicle) return !!pl.inVehicle.farm;
  const w = BOER_TE_VOET_R;
  for (const v of S.voertuigen.values()) if (Math.abs(v.x - pl.x) < w && Math.abs(v.y - pl.y) < w && dist(v.x, v.y, pl.x, pl.y) < w) return true;
  for (const i of S.werktuigen.values()) if (Math.abs(i.x - pl.x) < w && Math.abs(i.y - pl.y) < w && dist(i.x, i.y, pl.x, pl.y) < w) return true;
  return false;
}

// Een veld dat net oogstklaar werd: één melding en het geluid, waar je ook bent (de gewassen groeien in speltijd, ook als je wegrijdt of slaapt).
export const MELD_OOGST_S = 0.5;
const vorigeStand = new Map();
function meldOogstklaar(w, b) {
  const nieuw = [];
  for (const id of Object.keys(b.bedrijf.percelen)) {
    const nu = statusIdVan(B.veldStand(b, id), b.uren), was = vorigeStand.get(id);
    vorigeStand.set(id, nu);
    if (nu === 'rijp' && was && was !== 'rijp') {
      const v = B.veldStand(b, id), g = B.GEWASSEN[v.gewas];
      nieuw.push({ gewas: g ? g.naam : '', plek: PC.perceelDef(id).naam });
    }
  }
  if (!nieuw.length) return;
  bericht(w, harvestReadyLine(nieuw), 6);              // meer velden tegelijk: één samenvatting en één geluid
  try { sfxLinks.uiFx('ui_verzameld'); } catch (e) { /* geen geluid is geen ramp */ }
}

// Een gast kan alleen sturen en remmen (zijn toetsen gaan niet naar jouw wereld): koppelen, de hef en de aftakas gaan voor hem vanzelf. Een werktuig dat
// vlak achter zijn trekker staat koppelt hij zodra hij stilstaat; op het veld gaat de hef omlaag en de aftakas aan als het werk dat vraagt, ernaast weer uit.
function autoBediening(w, v, rig, m, imp) {
  const bd = getBedrijf();
  if (!rig.werktuig) {
    if (Math.abs(v.speed) < 0.6) {
      const k = koppelKandidaatVoor(w, v);
      if (k && dist(k.imp.x, k.imp.y, koppelPunt(v).x, koppelPunt(v).y) < 3.2) doeKoppel(w, k);
    }
    return;
  }
  const impRec = imp ? recFrom(bd, imp.uid) : null;
  const set = WT.werkSet(rig, m, impRec);
  if (!set) return;
  const punt = werkPunt(v, set, imp);
  const opVeld = !!punt && !!veldBij(w, punt);
  rig.hef = opVeld && set.hef ? 'omlaag' : 'omhoog';
  rig.pto = opVeld && set.pto && M.kanStarten(m).ok;
}

// Diesel, slijtage en de topsnelheid van de machine waar je in zit.
function rijdt(dt, w, v, m, rig, imp) {
  const speed = Math.abs(v.speed);
  const set = WT.werkSet(rig, m, imp ? recFrom(getBedrijf().bedrijf ? getBedrijf() : getBedrijf(), imp.uid) : null);
  const werkend = !!set && WT.werktNu(set, rig) && !!set.taak;
  const top = M.topSnelheid(m);
  const basis = MACHINE_MODELLEN[PC.MACHINE_CATALOGUS[m.type].type === 'trekker' ? m.type : PC.MACHINE_CATALOGUS[m.type].type];
  const wens = M.kanStarten(m).ok ? Math.max(0.6, top) : 0.6;
  if (basis && Math.abs(v.model.maxSpeed - wens) > 0.05) v.model = { ...v.model, maxSpeed: wens };
  // per machine: rijden de host en een gast tegelijk, dan telt de klok niet dubbel en verbruikt elke machine zijn eigen diesel
  v._draaiT = (v._draaiT || 0) + dt;
  if (v._draaiT >= 0.5) {
    const uren = v._draaiT * UREN_PER_S;
    v._draaiT = 0;
    const belasting = speed > 0.4 ? (werkend ? 2 : 1) : rig.pto ? 1 : 0;
    const vorigPct = M.brandstofPct(m);
    const r = draaiMachine(v.farm, uren, belasting);
    if (r.leeg) { zeg(w, 'leeg', `${PC.MACHINE_CATALOGUS[m.type].naam} staat zonder diesel. Rij naar het dieselvat op je erf of naar een pomp en tank bij met {${TOETS.tank}}.`, 20, 6); rig.pto = false; }
    else if (vorigPct > 0.15 && M.brandstofPct(m) <= 0.15) zeg(w, 'laag', 'De diesel is bijna op: tank bij met {' + TOETS.tank + '} bij het dieselvat of een pomp.', 30, 5);
    if (r.kapot) zeg(w, 'kapot', `${PC.MACHINE_CATALOGUS[m.type].naam} is versleten en kruipt nog. Een onderhoudsbeurt kan in het menu: Boerderij > Machines.`, 30, 6);
    else if (m.slijtage >= 60 && !S.meld.slijt) { S.meld.slijt = S.t; zeg(w, 'slijt', `${PC.MACHINE_CATALOGUS[m.type].naam} slijt (${Math.round(m.slijtage)}%): rijdt trager en gebruikt meer diesel. Een onderhoudsbeurt helpt.`, 60, 6); }
  }
}

// De aanhanger: aan de afnemer leveren (stil staan binnen de afleverkring) en laden bij je erf.
function lading(dt, w, v, rig, m) {
  const l = rig.lading;
  if (!l || !(l.kg > 0)) return;
  const speed = Math.abs(v.speed);
  const prev = Number.isFinite(v._ladingV) ? v._ladingV : speed;   // per machine: twee aanhangers tegelijk remmen elkaar niet
  const decel = Math.max(0, (prev - speed) / dt);
  v._ladingV = speed;
  const mors = WT.rijdMetLading(rig, { decel, lat: 0, speed }, dt);
  if (mors) zeg(w, 'mors', 'Rustig: de oogst rolt van de aanhanger.', 3, 2.5);
}

// Laden kan bij elk erf van jou, niet alleen thuis: wie de hoeve kreeg, oogst bij Warffum en laadt daar (de thuis blijft De Zonnehoek bij Hoogkerk).
function loadErf(w, v) {
  const bd = getBedrijf();
  for (const erfId of Object.keys(bd.erven)) {
    const pos = S.erven.get(erfId);
    if (pos && dist(v.x, v.y, pos.x, pos.y) < 45) return erfId;
  }
  return null;
}
const loadPlek = (w, v) => { const id = loadErf(w, v); return id ? S.erven.get(id) : null; };
// Wat er op dit erf in de opslag ligt om af te leveren (de oogst die overliep, of die je zelf opborg): { gewas, kg } of null.
function voorraadOp(erfId) {
  const o = (getBedrijf().opslag || {})[erfId] || {};
  for (const g of Object.keys(o)) if (B.GEWASSEN[g] && o[g] > 0) return { gewas: g, kg: o[g] };
  return null;
}
// Wat er bij dit erf te laden valt: eerst de schuur, anders de opslag van het erf. { bron, erf, gewas, kg } of null.
function laadBron(erfId) {
  const b = getBoerderij();
  if (!erfId) return null;
  if (b.schuur.kg > 0) return { bron: 'schuur', erf: erfId, gewas: b.schuur.gewas, kg: b.schuur.kg };
  const vr = voorraadOp(erfId);
  return vr ? { bron: 'opslag', erf: erfId, gewas: vr.gewas, kg: vr.kg } : null;
}
// Laad de aanhanger van rig uit de bron (laadBron): uit de opslag gaat het eerst naar de schuur (boerderijlive.erfNaarSchuur), wat niet past blijft daar.
function laadUit(rig, bron) {
  if (bron.bron === 'opslag') { const r = erfNaarSchuur(bron.erf, bron.gewas); if (!r.ok) return r; }
  return WT.laad(rig, getBoerderij().schuur);
}
// Een lege aanhanger aan een trekker vlak bij de laadmachine (de laadkabouter vult hem, ook als er niemand in de trekker zit).
function karBij(v) {
  let best = null, bd2 = 14;
  for (const [muid, rig] of S.rigs) {
    if (!rig.werktuig || (rig.lading && rig.lading.kg > 0)) continue;
    const imp = S.werktuigen.get(rig.werktuig), tv = S.voertuigen.get(muid);
    if (!imp || !tv || !WT.WERKTUIG[imp.type].vervoer) continue;
    const d = dist(imp.x, imp.y, v.x, v.y);
    if (d < bd2) { bd2 = d; best = { rig, imp }; }
  }
  return best;
}

// --- toetsen -------------------------------------------------------------------------------------------------

// De sleutels E, G, T, X en R in de trekker en E te voet bij een werktuig. Draait voor de rest van de E-afhandeling (slot 'pre' in main.js).
export function interactBoerderijWereld(w) {
  const input = w && w.input;
  if (!input || !w.map || w.coopRole === 'client') return false;
  const p = hoofdspeler(w);
  const v = p.inVehicle && p.inVehicle.farm ? p.inVehicle : null;
  const e = input.wasPressed('e') || input.wasPressed('f');
  const b = getBoerderij(), bd = b.bedrijf;
  const eat = () => { input.consume('e'); input.consume('f'); };
  if (e) {
    const k = koppelKandidaat(w);
    if (k) { eat(); doeKoppel(w, k); return true; }
    const l = losKandidaat(w);
    if (l) { eat(); doeLos(w, l.rig, l.v.farm); return true; }
    // laden bij het erf en leveren bij de afnemer met de aanhanger
    if (v && machineGebruik(w, v, 0)) { eat(); return true; }
    // te voet bij de kudde: voeren of melken
    if (!p.inVehicle && kuddeBij(p.x, p.y) && kuddeGebruik(w, p.x, p.y, 0)) { eat(); return true; }
  }
  // te voet: R tankt de machine naast je bij het dieselvat of een pomp (ook die van een gast, die zelf geen toets heeft)
  if (!p.inVehicle && input.wasPressed('r')) {
    let best = null, bdist = 6;
    for (const vv of S.voertuigen.values()) {
      const mm = recFrom(bd, vv.farm);
      const d = dist(vv.x, vv.y, p.x, p.y) + (mm && M.brandstofPct(mm) < 0.98 ? 0 : 3);       // een machine die diesel nodig heeft gaat voor
      if (d < bdist && tankPlekBij(w, vv)) { bdist = d; best = vv; }
    }
    if (best) {
      input.consume('r');
      const r = tankMachine(w, best.farm, tankPlekBij(w, best).plek);
      if (r.ok) bericht(w, `${Math.round(r.liter)} liter diesel getankt: €${r.kosten}.`, 4); else zeg(w, 'tank', r.reden, 2, 3.5);
      return true;
    }
  }
  if (v) {
    const rig = S.rigs.get(v.farm), m = recFrom(bd, v.farm);
    if (!rig || !m) return false;
    const imp = rig.werktuig ? S.werktuigen.get(rig.werktuig) : null;
    const impRec = imp ? recFrom(bd, imp.uid) : null;
    if (input.wasPressed('g')) {
      input.consume('g');
      const r = WT.wisselPto(rig, m, impRec);
      if (!r.ok) zeg(w, 'pto', r.reden, 2, 3);
      else if (r.aan && !M.kanStarten(m).ok) { rig.pto = false; bericht(w, M.kanStarten(m).reden, 4); }
      else bericht(w, r.aan ? 'Aftakas aan.' : 'Aftakas uit.', 2);
      return true;
    }
    if (input.wasPressed('t')) {
      input.consume('t');
      const r = WT.wisselHef(rig, m, impRec);
      if (!r.ok) zeg(w, 'hef', r.reden, 2, 3);
      else { bericht(w, r.omlaag ? 'Hef omlaag.' : 'Hef omhoog.', 2); if (imp) { zetWerktuigPose(w, imp, r.omlaag); } }
      return true;
    }
    if (input.wasPressed('x')) {
      input.consume('x');
      if (isLaadmachine(m)) return false; // bij de laadmachine laat X de arm zakken
      if (!rig.werktuig) { zeg(w, 'los', 'Er hangt niets achter.', 2, 3); return true; }
      if (Math.abs(v.speed) > 0.6) { zeg(w, 'los', 'Sta stil om los te koppelen.', 2, 3); return true; }
      doeLos(w, rig, v.farm);
      return true;
    }
    if (input.wasPressed('r')) {
      const plek = tankPlekBij(w, v);
      if (!plek) { zeg(w, 'tank', 'Rij naar het dieselvat op je erf (bij de schuur) of naar een pomp om bij te tanken.', 3, 4); input.consume('r'); return true; }
      if (Math.abs(v.speed) > 1) { zeg(w, 'tank', 'Sta stil om te tanken.', 3, 2.5); input.consume('r'); return true; }
      input.consume('r');
      const r = tankMachine(w, v.farm, plek.plek);
      if (r.ok) bericht(w, `${Math.round(r.liter)} liter diesel getankt${plek.plek === 'pomp' ? ' bij de pomp' : ' uit je dieselvat'}: €${r.kosten}.`, 4);
      else zeg(w, 'tank', r.reden, 2, 3.5);
      return true;
    }
  }
  return false;
}

// --- E in een machine: laden, lossen en (voor een gast) tanken en losmaken -------------------------------------------------
// Wat E nu doet in machine v: { soort: 'lossen' | 'stil' | 'laden' | 'tanken' | 'los', ... } of null. Dezelfde regels voor wie het spel opende en
// voor een gast (samen spelen, #1476): die laatste heeft geen G, T, X of R, dus voor hem doet E ook tanken (stilstaand bij het dieselvat of een pomp)
// en een werktuig losmaken op een erf (een tweede E stapt dan uit).
export function machineActie(w, v, slot = 0) {
  const b = getBoerderij(), bd = getBedrijf();
  const rig = S.rigs.get(v.farm), m = recFrom(bd, v.farm);
  if (!rig || !m) return null;
  const imp = rig.werktuig ? S.werktuigen.get(rig.werktuig) : null;
  if (imp && WT.WERKTUIG[imp.type].vervoer) {
    if (rig.lading && rig.lading.kg > 0) {
      const a = afnemerPlek(w, rig.lading.gewas, v.x, v.y);
      if (a && dist(v.x, v.y, a.x, a.y) < AFLEVER_R) return { soort: Math.abs(v.speed) > 1.5 ? 'stil' : 'lossen', x: a.x, y: a.y, afnemer: a.naam, kg: rig.lading.kg };
    } else {
      const bron = laadBron(loadErf(w, v));
      if (bron) return { soort: 'laden', x: v.x, y: v.y, kg: bron.kg, gewas: bron.gewas, bron };
    }
  }
  // De laadmachine (Laadkabouter L45) op een erf: hij laadt de aanhanger die naast hem staat, of zet de oogst uit de schuur in de opslag van het erf (dan is
  // de schuur vrij voor de volgende oogst). Zo heeft hij werk (landbouwaudit 09-12: hij deed niets).
  if (PC.MACHINE_CATALOGUS[m.type] && PC.MACHINE_CATALOGUS[m.type].type === 'laadmachine' && Math.abs(v.speed) < 1) {
    const erf = loadErf(w, v), bron = laadBron(erf), kar = bron ? karBij(v) : null;
    if (kar) return { soort: 'laden-kar', x: kar.imp.x, y: kar.imp.y, kg: bron.kg, gewas: bron.gewas, bron, kar };
    if (erf && b.schuur.kg > 0 && PC.opslagVrij(bd, erf) > 0) return { soort: 'opslaan', x: v.x, y: v.y, kg: Math.min(b.schuur.kg, PC.opslagVrij(bd, erf)), gewas: b.schuur.gewas, erf, naam: PC.erfDef(erf).naam };
  }
  if (slot > 0 && Math.abs(v.speed) < 1) {
    const tank = M.brandstofPct(m) < 0.9 ? tankPlekBij(w, v) : null;
    if (tank) return { soort: 'tanken', x: tank.x, y: tank.y, plek: tank.plek, kosten: M.volleTankKosten(m, tank.plek) };
    if (rig.werktuig && !(rig.lading && rig.lading.kg > 0) && loadPlek(w, v)) return { soort: 'los', x: v.x, y: v.y, naam: WT.naamVan(recFrom(bd, rig.werktuig)) };
  }
  return null;
}

// Voer de E van machine v uit. Geeft true als E hiervoor was; false: E is voor iets anders (uitstappen).
function machineGebruik(w, v, slot = 0) {
  const act = machineActie(w, v, slot);
  if (!act) return false;
  const b = getBoerderij(), rig = S.rigs.get(v.farm);
  S.huidig = v;                              // de melding gaat naar wie in deze machine zit
  try {
    if (act.soort === 'stil') { zeg(w, 'stil', 'Sta stil om te lossen.', 2, 2.5); return true; }
    if (act.soort === 'lossen') {
      S.boeren.set(slot, S.t);               // wie aflevert, boert mee
      const n = Math.max(1, boerDeelnemers().length);
      const vracht = WT.ledig(rig);
      const r = leverLading(w, vracht, 1, { groepsn: n });
      // de oogst is van wie het spel opende; een gast die hem wegbrengt krijgt wat de loonwerker voor het afleveren vraagt, met de groepsbonus
      let loon = 0;
      if (slot > 0 && w.coopDeel && r.bedrag > 0) {
        const ruw = Math.max(1, Math.round(r.bedrag * M.LOONWERK_AFLEVEREN));
        loon = metGroepsbonus(ruw, n);
        w.coopDeel(loon, { ...loopbaanDeel('landbouw', loon, 6), ...(n > 1 ? { groepsbasis: ruw, groepsn: n } : {}), slots: [slot] });
      }
      const samen = n > 1 ? ` Samen: x${String(groepsbonus(n)).replace('.', ',')}.` : '';
      bericht(w, slot > 0 ? `${act.afnemer}: ${r.kg} kg afgeleverd.${samen} Je loonwerk: ${euro(loon)}.` : `${act.afnemer}: ${r.kg} kg afgeleverd, +${euro(r.betaald)}.${samen}`, 6);
      return true;
    }
    if (act.soort === 'laden') {
      const r = laadUit(rig, act.bron);
      if (r.ok) {
        S.boeren.set(slot, S.t);
        bericht(w, `${r.kg} kg geladen${act.bron.bron === 'opslag' ? ' uit de opslag' : ''}. Rij naar ${afnemerPlek(w, rig.lading.gewas, v.x, v.y).naam}: ${slot > 0 ? 'hij staat op je kaart' : 'ik zet hem op je kaart'}.`, 6);
        if (!slot) zetWaypoint(w, rig.lading.gewas, v.x, v.y);
      } else zeg(w, 'laad', r.reden, 2, 3);
      return true;
    }
    if (act.soort === 'laden-kar') {
      const r = laadUit(act.kar.rig, act.bron);
      if (r.ok) { S.boeren.set(slot, S.t); bericht(w, `De laadkabouter zet ${r.kg} kg op de aanhanger. Koppel hem en rij naar ${afnemerPlek(w, act.kar.rig.lading.gewas, v.x, v.y).naam}.`, 6); } else zeg(w, 'laad', r.reden, 2, 3);
      sfxEvent(w, 'grain_pour', act.x, act.y);
      return true;
    }
    if (act.soort === 'opslaan') {
      const r = schuurNaarErf(act.erf);
      if (r.ok) { S.boeren.set(slot, S.t); bericht(w, `${r.kg} kg in de opslag van ${act.naam}. De schuur is vrij voor de volgende oogst.`, 5); } else zeg(w, 'opslaan', r.reden, 2, 3);
      sfxEvent(w, 'grain_pour', act.x, act.y);
      return true;
    }
    if (act.soort === 'tanken') {
      const r = tankMachine(w, v.farm, act.plek);
      if (r.ok) bericht(w, `${Math.round(r.liter)} liter diesel getankt${act.plek === 'pomp' ? ' bij de pomp' : ' uit het dieselvat'}.`, 4); else zeg(w, 'tank', r.reden, 2, 3.5);
      return true;
    }
    if (act.soort === 'los') {
      if (!doeLos(w, rig, v.farm)) return false;
      bericht(w, `${act.naam} staat los. Nog een keer {E} om uit te stappen.`, 4);
      return true;
    }
    return false;
  } finally { S.huidig = null; }
}

// Samen spelen (#1476): de E van een gast in een machine van de boerderij, bij de gastheer (coopnet.js, vóór het uitstappen). Geeft true als het
// laden, lossen, tanken of losmaken was; dan stapt hij niet uit.
export function gastMachineGebruik(w, slot) {
  if (!w || w.coopRole === 'client' || !(slot > 0)) return false;
  for (const v of S.voertuigen.values()) if (v.driver === 'player' && v.coopBestuurder === slot) return machineGebruik(w, v, slot);
  const f = w.coopFigures && w.coopFigures[slot];
  if (f && !f.inVeh && !f.inVehicle) return kuddeGebruik(w, f.x, f.y, slot);
  return false;
}

// --- de kudde: voeren en melken met E (medeboer, #1476) ---------------------------------------------------------------------
// Bij een weide met vee van wie het spel opende (de hoeve van Oom Hindrik) doet E de klus van vandaag: eerst voeren, dan melken (herdchores.js). Voor
// iedereen in de sessie: de bonus voor de kudde is van de host; de ervaring gaat naar wie de klus deed (een gast via coopDeel, met een klein klusloon,
// want coopDeel stuurt geen ervaring zonder bedrag). Het menu (Boerderij > Erf) blijft de terugval.
export const KUDDE_R = 60;             // m van het midden van de weide
export const KUDDE_KLUSLOON = 5;       // euro per ervaringspunt voor een gast
export function kuddeBij(x, y) {
  const bz = getBezit(), herds = herdsOf(bz);
  let best = null, bd2 = KUDDE_R;
  for (const id of Object.keys(herds)) {
    const c = herdCenter(id, bz.parcels[id]);
    if (!c) continue;
    const d = dist(c[0], c[1], x, y);
    if (d < bd2) { bd2 = d; best = { id, x: c[0], y: c[1] }; }
  }
  if (!best) return null;
  const open = dierklusAanbod(best.id).find((k) => !k.gedaan);
  return open ? { ...best, klus: open.id, naam: open.naam, xp: open.xp } : null;
}
function kuddeGebruik(w, x, y, slot = 0) {
  const k = kuddeBij(x, y);
  if (!k) return false;
  const r = doeDierklus(w, k.id, k.klus, { xp: !slot });
  if (!r.ok) { if (slot && w.coopMeld) w.coopMeld(slot, r.text); else zeg(w, 'kudde', r.text, 2, 3); return true; }
  if (slot) {
    if (w.coopDeel) w.coopDeel(KUDDE_KLUSLOON * r.xp, { ...loopbaanDeel('landbouw', KUDDE_KLUSLOON * r.xp, r.xp), slots: [slot] });
    if (w.coopMeld) w.coopMeld(slot, `${r.text} +${r.xp} ervaring in Landbouw.`);
    S.boeren.set(slot, S.t);
  } else bericht(w, `${r.text} +${r.xp} ervaring in Landbouw.`, 4);
  sfxEvent(w, 'cow_moo', k.x, k.y);
  return true;
}
const kuddePrompt = (k) => ({ id: 'kudde-' + k.id + '-' + k.klus, x: k.x, y: k.y, h: 2.4, key: 'E', label: k.klus === 'melken' ? 'Koeien melken' : 'Kudde voeren', sub: `Eén keer per speldag · +${k.xp} ervaring`, ring: false });
const gastHaak = (w) => w._boerGastHaak || (w._boerGastHaak = (slot) => gastMachineGebruik(w, slot));

async function zetWaypoint(w, gewas, x, y) {
  const a = afnemerPlek(w, gewas, x, y);
  if (!a) return;
  try { const r = await import('./routing.js'); r.setUserWaypoint(a.x, a.y, a.naam); } catch (e) { /* geen kaart: dan zonder doel */ }
}

// --- de aanwijzing in beeld -----------------------------------------------------------------------------------

const pctTxt = (x) => Math.round(x * 100) + '%';

// Het wereldprompt boven je machine of werktuig (prompts.js): wat E nu doet, of de stand van de rig terwijl je rijdt.
function bepaalPrompt(w) {
  const p = hoofdspeler(w), bd = getBedrijf();
  const k = koppelKandidaat(w);
  if (k) {
    const naam = WT.naamVan(recFrom(bd, k.imp.uid));
    return { id: 'koppel-' + k.imp.uid, x: k.imp.x, y: k.imp.y, h: 1.9, key: 'E', label: `${naam} koppelen`, sub: p.inVehicle ? 'Staat vlak achter je: koppel het aan de trekker' : 'Hang het achter de trekker die vlakbij staat', ring: true };
  }
  const l = losKandidaat(w);
  if (l) return { id: 'los-' + l.imp.uid, x: l.imp.x, y: l.imp.y, h: 1.9, key: 'E', label: `${WT.naamVan(recFrom(bd, l.imp.uid))} losmaken`, sub: 'Zet het werktuig neer', ring: true };
  const v = p.inVehicle && p.inVehicle.farm ? p.inVehicle : null;
  if (!v) { const kd = !p.inVehicle ? kuddeBij(p.x, p.y) : null; return kd ? kuddePrompt(kd) : null; }
  const rig = S.rigs.get(v.farm), m = recFrom(bd, v.farm);
  if (!rig || !m) return null;
  const imp = rig.werktuig ? S.werktuigen.get(rig.werktuig) : null;
  const impRec = imp ? recFrom(bd, imp.uid) : null;
  // leveren en laden: E
  const act = machineActie(w, v, 0);
  if (act) { const pr = actiePrompt(act, v.farm); if (pr) return pr; }
  const tank = M.brandstofPct(m) < 0.9 ? tankPlekBij(w, v) : null;
  if (tank && Math.abs(v.speed) < 1.5) return { id: 'tank-' + v.farm, x: tank.x, y: tank.y, h: 1.9, key: TOETS.tank, label: 'Diesel bijtanken', sub: `${tank.plek === 'pomp' ? 'Pomp' : 'Dieselvat'}: volle tank €${M.volleTankKosten(m, tank.plek)}`, ring: true };
  const bed = WT.bedienbaar(rig, m, impRec);
  const stand = [];
  if (bed.hef) stand.push(`hef ${rig.hef} (${TOETS.hef})`);
  if (bed.pto) stand.push(`aftakas ${rig.pto ? 'aan' : 'uit'} (${TOETS.pto})`);
  if (rig.werktuig) stand.push(`${TOETS.los} los`);
  if (isLaadmachine(m)) stand.push(`arm ${TOETS.armOp}/${TOETS.armNeer}`, `bak ${TOETS.bakIn}/${TOETS.bakUit}`);
  stand.push(`diesel ${pctTxt(M.brandstofPct(m))}`);
  if (m.slijtage >= 30) stand.push(`slijtage ${Math.round(m.slijtage)}%`);
  const naam = impRec ? WT.naamVan(impRec) : WT.naamVan(m);
  return { id: 'rig-' + v.farm, x: v.x, y: v.y, h: 3.6, key: bed.pto ? TOETS.pto : bed.hef ? TOETS.hef : TOETS.tank, label: naam, sub: stand.join(' · '), ring: false };
}

// Het prompt bij een actie van machineActie (ook voor een gast, uit zijn rig-stand: zelfde tekst).
export function actiePrompt(act, id = '') {
  if (!act) return null;
  if (act.soort === 'lossen' || act.soort === 'stil') return { id: 'lever-' + id, x: act.x, y: act.y, h: 3, key: 'E', label: 'Lading lossen', sub: `${act.afnemer}: ${Math.round(act.kg)} kg${act.soort === 'stil' ? ' · sta stil' : ''}`, ring: true };
  const gw = () => (B.GEWASSEN[act.gewas] ? B.GEWASSEN[act.gewas].naam.toLowerCase() : 'oogst');
  if (act.soort === 'laden') return { id: 'laad-' + id, x: act.x, y: act.y, h: 3, key: 'E', label: 'Aanhanger laden', sub: `${Math.round(act.kg)} kg ${gw()} uit de ${act.bron && act.bron.bron === 'opslag' ? 'opslag' : 'schuur'}`, ring: true };
  if (act.soort === 'laden-kar') return { id: 'laadkar-' + id, x: act.x, y: act.y, h: 3, key: 'E', label: 'Aanhanger laden', sub: `Met de laadmachine: ${Math.round(act.kg)} kg ${gw()}`, ring: true };
  if (act.soort === 'opslaan') return { id: 'opslaan-' + id, x: act.x, y: act.y, h: 3, key: 'E', label: 'Oogst opslaan', sub: `${Math.round(act.kg)} kg ${gw()} uit de schuur naar de opslag`, ring: true };
  if (act.soort === 'tanken') return { id: 'tank-' + id, x: act.x, y: act.y, h: 1.9, key: 'E', label: 'Diesel bijtanken', sub: `${act.plek === 'pomp' ? 'Pomp' : 'Dieselvat'}: volle tank €${act.kosten}`, ring: true };
  if (act.soort === 'los') return { id: 'los-' + id, x: act.x, y: act.y, h: 3, key: 'E', label: `${act.naam} losmaken`, sub: 'Zet het werktuig neer op het erf', ring: true };
  return null;
}

// Voor prompts.js: het prompt van dit beeld of null.
export function boerderijPrompt(w) {
  if (!w) return null;
  if (w.coopRole === 'client') return gastPrompt;          // een gast in een machine van de boerderij: wat E nu doet, uit zijn rig-stand (#1476)
  return S.prompt || null;
}

// De werkband en of de machine nu op het veld werkt, voor de werkcruise (werkcruise.js); null buiten een machine met werk. Per bestuurder.
export function werkBandVoor(v) {
  if (!v || !v.farm) return null;
  const st = hudStandVoor(v);
  return st && st.band ? { band: st.band, opVeld: Number.isFinite(v._opVeldT) && S.t - v._opVeldT < 0.6 } : null;
}
// Voor tests en de stand van de boerderij in de wereld.
// Voor de HUD-strook (farmhud.js): wat je nu doet met je machine, of null als je niet in een machine van je boerderij zit.
// taak, voortgang (0..1), snelheid met de band van de taak, diesel, lading en wat er nog nodig is.
export function boerderijHudStand(w) {
  if (!w || w.coopRole === 'client') return null;
  const p = hoofdspeler(w), v = p && p.inVehicle && p.inVehicle.farm ? p.inVehicle : null;
  return v ? hudStandVoor(v) : null;
}
// De stand van de HUD-strook voor machine v (de speler, of een gast in een machine van de boerderij: die krijgt hem via EXTRA, #1476).
function hudStandVoor(v) {
  const bd = getBedrijf(), rig = S.rigs.get(v.farm), m = recFrom(bd, v.farm);
  if (!rig || !m) return null;
  const imp = rig.werktuig ? S.werktuigen.get(rig.werktuig) : null;
  const impRec = imp ? recFrom(bd, imp.uid) : null;
  const set = WT.werkSet(rig, m, impRec);
  const ws = v._werkVeld ? werkOp(v._werkVeld) : null;
  const werk = ws && set && ws.taak === set.taak ? ws.werk : null;
  const band = set && set.taak ? WT.BANDEN[set.taak] || null : null;
  const lading = rig.lading && rig.lading.kg > 0 ? { kg: Math.round(rig.lading.kg), gewas: rig.lading.gewas } : null;
  const veldId = v._werkVeld || bd.actief;
  return {
    machine: PC.MACHINE_CATALOGUS[m.type] ? PC.MACHINE_CATALOGUS[m.type].naam : m.type,
    taak: set && set.taak ? set.taak : null, veldId, veld: PC.perceelDef(veldId) ? PC.perceelDef(veldId).naam : '',
    bezig: !!werk, voortgang: werk ? Math.min(1, werk.gedaan / (WT.KLAAR_AANDEEL * WT.totaalCellen(werk))) : 0, netjes: werk ? WT.fractieWerk(werk) : 0,
    snelheid: Math.abs(v.speed), band: band ? { ...band, vMax: band.vMax * farmSpeed(characterForActivity('farm')) * WT.machineBonus(m, impRec).snelheid } : null, bonus: shortLine(characterForActivity('farm'), 'farm'), diesel: M.brandstofPct(m), slijtage: m.slijtage || 0,
    grond: set && set.taak === 'zaaien' ? B.vruchtbaarheid(getBoerderij(), veldId) : null,   // vruchtbaarheid in de strook bij het zaaien (audit landbouw 0.70)
    afnemer: lading ? dichtstbijzijndeAfnemer(afnemerPlekkenKaart(), v.x, v.y, lading.gewas) : null, // de afleverroute in de strook (#1005)
    nodig: set ? WT.ontbreekt(set, rig, TOETS) : [], hef: rig.hef, pto: !!rig.pto, werktuig: !!rig.werktuig, lading, laadMax: imp && WT.WERKTUIG[imp.type] && WT.WERKTUIG[imp.type].vervoer ? 8000 : 0,
  };
}
export function boerderijWereldStand() {
  return { voertuigen: [...S.voertuigen.keys()], werktuigen: [...S.werktuigen.keys()], rigs: Object.fromEntries([...S.rigs].map(([k, r]) => [k, { ...r }])), erven: [...S.erven.keys()], velden: [...S.velden.keys()], werk: S.werk.size ? (([ws]) => ({ taak: ws.taak, id: ws.id, aandeel: WT.aandeelKlaar(ws.werk) }))([...S.werk.values()]) : null, werken: [...S.werk.values()].map((ws) => ({ taak: ws.taak, id: ws.id, aandeel: WT.aandeelKlaar(ws.werk) })) };
}
export const _staat = () => S;

// Eén kind voor activityhub.js: init, E-toetsen (slot 'pre') en tick (fase 'late').
// --- Samen spelen (#985): de velden van de gastheer zijn van wie het spel opende; een gast ziet ze via de EXTRA-tag MISC_VELDEN ------------------------
// De host meldt per veld in de buurt van een speler: plek, hoek, status, gewas en groei (coopextra.js codeert 12 bytes per veld). De gast bouwt dezelfde
// veldmesh (voren, gewas per stadium, stoppel, markering) uit die stand; hij werkt er niet: zijn eigen boerderij is zijn eigen spel (#429).
registreerVelden('boerderij', () => {
  const b = getBoerderij(), uit = [];
  for (const id of Object.keys(b.bedrijf.percelen)) {
    const pos = B.veldPositie(b, id);
    if (!pos) continue;
    const st = veldStatus(b, id), maat = maatVan(id);
    uit.push({ x: pos.x, y: pos.y, a: pos.a || 0, s: Math.max(0, STATUS_IDS.indexOf(st.statusId)), g: st.gewas ? Math.max(0, GEWAS_INDEX.indexOf(st.gewas)) : 0, f: Math.round(st.groei * 255), r: maat.rijen, c: maat.cellen });
  }
  return uit;
});
// de afnemers op de kaart (perceelmap.js): per afnemer één plek, de weg-plek zodra die bekend is en anders de verzonnen plek zelf
// Te doen (todo.js via boerderijlive.boerderijTodo): een rijp veld en een volle schuur, elk met een kaartdoel. Een gast ziet ze niet: de akker is van de host.
export function todoRegels(world) {
  if (!world || world.coopRole === 'client') return [];
  const b = getBoerderij(), uit = [];
  for (const id of Object.keys(b.bedrijf.percelen || {})) {
    const v = B.veldStand(b, id), d = PC.perceelDef(id);
    if (!d || !v || v.fase !== 'gezaaid' || statusIdVan(v, b.uren) !== 'rijp') continue;
    const pos = B.veldPositie(b, id) || (([x, y]) => ({ x, y }))(wgsToWorld(d.lat, d.lon));
    const gewas = B.GEWASSEN[v.gewas] ? B.GEWASSEN[v.gewas].naam.toLowerCase() : 'het gewas';
    uit.push({ key: 'bd-rijp:' + id, group: 'loopbanen', icon: 'landmark', title: `${d.naam} is oogstklaar`, status: '', medal: null, meta: `Oogst de ${gewas}`, record: '', x: pos.x, y: pos.y,
      goal: { kind: 'place', id: 'bd-veld:' + id, name: d.naam, sub: 'Oogstklaar', x: pos.x, y: pos.y },
      detail: { kicker: 'Boerderij', text: 'Pak de maaidorser of de rooier op je erf en oogst het veld. De oogst komt in de schuur.', rows: [['Gewas', gewas]] } });
  }
  if (b.schuur.kg > 0 && B.GEWASSEN[b.schuur.gewas]) {
    const p = hoofdspeler(world), erfPos = S.erven.get(b.bedrijf.thuis);
    const a = afnemerPlek(world, b.schuur.gewas, erfPos ? erfPos.x : p && p.x, erfPos ? erfPos.y : p && p.y);
    if (a) uit.push({ key: 'bd-schuur', group: 'loopbanen', icon: 'landmark', title: `Lever je oogst af: ${b.schuur.kg} kg`, status: '', medal: null, meta: a.naam, record: '', x: a.x, y: a.y,
      goal: { kind: 'place', id: 'bd-afnemer', name: a.naam, sub: 'Afnemer', x: a.x, y: a.y },
      detail: { kicker: 'Boerderij', text: 'Laad de aanhanger bij je erf en lever bij de afnemer, of laat de loonwerker afleveren (Land en bedrijf).', rows: [['In de schuur', `${b.schuur.kg} kg ${B.GEWASSEN[b.schuur.gewas].naam.toLowerCase()}`]] } });
  }
  return uit;
}
zetBoerderijTodoBron(todoRegels);

zetAfnemerPlekken(() => {
  const uit = [], gezien = new Set();
  for (const gewas of Object.keys(AFNEMER_PLEK)) {
    for (const a of afnemersVan(gewas)) {
      if (gezien.has(a.naam)) continue;
      gezien.add(a.naam);
      const p = S.afnemers.get(gewas + ':' + a.i) || (([x, y]) => ({ x, y }))(wgsToWorld(a.ll[0], a.ll[1]));
      uit.push({ naam: a.naam, gewas, x: p.x, y: p.y });
    }
  }
  return uit;
});
// je machines op de kaart (perceelmap.js): plek en dieselstand van wat nu in de wereld staat
zetMachinePlekken(() => {
  const bd = getBedrijf(), uit = [];
  for (const [uid, v] of S.voertuigen) { const m = recFrom(bd, uid); if (m && Number.isFinite(v.x) && Number.isFinite(v.y)) uit.push({ uid, x: v.x, y: v.y, naam: PC.MACHINE_CATALOGUS[m.type] ? PC.MACHINE_CATALOGUS[m.type].naam : m.type, diesel: M.brandstofPct(m) }); }
  return uit;
});
// --- Samen spelen (#1476): de werktuigen, de aanhanger met zijn lading en de rig-stand van een gast in een machine -------------------------------
// De host meldt de werktuigen in de buurt van een speler (coopextra.js MISC_WERKTUIGEN, 14 bytes per stuk) en per gast-bestuurder zijn rig: taak,
// voortgang, snelheid en band, diesel, lading en wat E nu doet (MISC_RIGS). De gast bouwt dezelfde werktuigen (werktuigen3d.js) en toont dezelfde
// HUD-strook (farmhud.js) en hetzelfde prompt (actiePrompt); zijn E gaat als 'trek' naar de host (gastMachineGebruik).
const wtIds = new Map(); let wtSeq = 0;
const wtId = (uid) => { let id = wtIds.get(uid); if (id == null) { id = wtSeq++ & 255; wtIds.set(uid, id); } return id; };
const gewasNr = (g) => (g ? GEWAS_INDEX.indexOf(g) + 1 : 0);
const gewasVanNr = (n) => GEWAS_INDEX[n - 1] || null;
registreerWerktuigen('boerderij', () => {
  const uit = [];
  for (const imp of S.werktuigen.values()) {
    const rig = rigVan(imp.uid);
    uit.push({ id: wtId(imp.uid), soort: imp.type, x: imp.x, y: imp.y, hoek: imp.hoek, omlaag: rig ? rig.hef === 'omlaag' : !!imp.omlaag, gekoppeld: !!rig, lading: rig && rig.lading ? rig.lading.kg / WT.AANHANGER_KG : 0, gewas: rig && rig.lading ? gewasNr(rig.lading.gewas) : 0 });
  }
  return uit;
});
registreerRigs('boerderij', () => {
  const w = S.wereld, uit = [];
  if (!w) return uit;
  for (const v of S.voertuigen.values()) {
    if (v.driver !== 'player' || !(v.coopBestuurder > 0)) continue;
    const st = hudStandVoor(v);
    if (!st) continue;
    const rig = S.rigs.get(v.farm), act = machineActie(w, v, v.coopBestuurder);
    const imp = rig && rig.werktuig ? S.werktuigen.get(rig.werktuig) : null;
    uit.push({
      slot: v.coopBestuurder, taak: st.taak, veld: st.veld, voortgang: st.voortgang, netjes: st.netjes, hef: st.hef, pto: st.pto, bezig: st.bezig, werktuig: !!(rig && rig.werktuig),
      laadMax: st.laadMax, lading: st.lading, gewas: st.lading ? gewasNr(st.lading.gewas) : 0, diesel: st.diesel, slijtage: st.slijtage, snelheid: st.snelheid, band: st.band,
      actie: act ? { soort: act.soort, x: act.x, y: act.y, waarde: act.soort === 'tanken' ? act.kosten : act.kg || 0, gewas: gewasNr(act.gewas || (rig.lading && rig.lading.gewas)), plek: act.soort === 'tanken' ? (act.plek === 'pomp' ? 1 : 0) : act.soort === 'los' && imp ? WERKTUIG_SOORTEN.indexOf(imp.type) : act.bron && act.bron.bron === 'opslag' ? 1 : 0 } : null,
    });
  }
  return uit;
});
// de afnemer als doel op de kaart van een gast die een geladen aanhanger rijdt (de host krijgt zijn eigen routepunt); en de kudde met een open klus
// voor een gast te voet in de buurt (hij ziet de koeien zelf niet: het vee leest de opslag van de host)
registreerDoelen('boerderij', () => {
  const w = S.wereld, uit = [];
  if (!w) return uit;
  for (const f of Object.values(w.coopFigures || {})) {
    if (!f || !(f.slot > 0) || f.inVeh || f.inVehicle) continue;
    const k = kuddeBij(f.x, f.y) || (() => { const bz = getBezit(); for (const id of Object.keys(herdsOf(bz))) { const c = herdCenter(id, bz.parcels[id]); if (c && dist(c[0], c[1], f.x, f.y) < 250) return kuddeBij(c[0], c[1]); } return null; })();
    if (k) uit.push({ id: 240 + (f.slot & 15), soort: 'klus', x: k.x, y: k.y, label: `Kudde: ${k.naam.toLowerCase()} voeren en melken` }); // geen toets in een kaartlabel (mapview.js toont hem als platte tekst; icon_sweep)
  }
  for (const v of S.voertuigen.values()) {
    if (v.driver !== 'player' || !(v.coopBestuurder > 0)) continue;
    const rig = S.rigs.get(v.farm);
    if (!rig || !rig.lading || !(rig.lading.kg > 0) || !B.GEWASSEN[rig.lading.gewas]) continue;
    const a = afnemerPlek(w, rig.lading.gewas, v.x, v.y);
    if (a) uit.push({ id: 200 + (v.coopBestuurder & 31), soort: 'klus', x: a.x, y: a.y, label: a.naam });
  }
  return uit;
});

// Bij de gast: de rig-stand uit EXTRA terug naar wat de HUD-strook en het prompt begrijpen.
const mijnSlot = (w) => (w && w.coopNet && w.coopNet.session ? w.coopNet.session.slot || 0 : 0);
export function gastHudStand(r) {
  if (!r) return null;
  const g = gewasVanNr(r.gewas);
  // een gast heeft geen T en G: de hef en de aftakas gaan op het veld vanzelf, dus er staat nooit "nog nodig" met een toets die hij niet heeft
  return { machine: '', taak: r.taak, veld: r.veld, bezig: r.bezig, voortgang: r.voortgang, netjes: r.netjes, snelheid: r.snelheid, band: r.band, bonus: '', diesel: r.diesel, slijtage: r.slijtage, nodig: [], hef: r.hef, pto: r.pto, werktuig: !!r.werktuig, lading: r.lading ? { kg: r.lading.kg, gewas: g } : null, laadMax: r.laadMax ? WT.AANHANGER_KG : 0 };
}
export function gastActie(r) {
  const a = r && r.actie;
  if (!a) return null;
  const gewas = gewasVanNr(a.gewas);
  if (a.soort === 'lossen' || a.soort === 'stil') return { soort: a.soort, x: a.x, y: a.y, afnemer: afnemerNaamBij(gewas, a.x, a.y), kg: a.waarde };
  if (a.soort === 'laden' || a.soort === 'laden-kar' || a.soort === 'opslaan') return { soort: a.soort, x: a.x, y: a.y, kg: a.waarde, gewas, bron: { bron: a.plek ? 'opslag' : 'schuur' } };
  if (a.soort === 'tanken') return { soort: 'tanken', x: a.x, y: a.y, plek: a.plek ? 'pomp' : 'erf', kosten: a.waarde };
  if (a.soort === 'los') { const d = WT.WERKTUIG[WERKTUIG_SOORTEN[a.plek]]; return { soort: 'los', x: a.x, y: a.y, naam: d ? cap(d.woord) : 'Werktuig' }; }
  return null;
}
let gastPrompt = null;
const gastWerktuigen = new Map();  // id:soort -> { group, x, y, hoek }
function syncGastWerktuigen(w, dt) {
  const lijst = standWerktuigen(w.coopExtra, w.time || 0);
  const nu = new Set(), k = Math.min(1, dt * 12);
  for (const q of lijst) {
    const sl = q.id + ':' + q.soort;
    nu.add(sl);
    let e = gastWerktuigen.get(sl);
    if (!e) { const group = W3.bouwWerktuig(q.soort); group.name = 'gast-werktuig-' + q.soort; sceneAdd(group); e = { group, x: q.x, y: q.y, hoek: q.hoek }; gastWerktuigen.set(sl, e); }
    // de berichten komen een paar keer per seconde: glijd er naartoe, spring bij een verre sprong (zoals de aanhanger van #1342)
    if (dist(q.x, q.y, e.x, e.y) > 15) { e.x = q.x; e.y = q.y; e.hoek = q.hoek; } else { e.x += (q.x - e.x) * k; e.y += (q.y - e.y) * k; e.hoek += hoekVerschil(q.hoek, e.hoek) * k; }
    e.group.position.set(e.x, grond(w, e.x, e.y), e.y);
    e.group.rotation.y = -e.hoek + Math.PI / 2;
    W3.zetHef(e.group, q.omlaag);
    const verzet = e.vorig ? Math.hypot(e.x - e.vorig.x, e.y - e.vorig.y) / Math.max(dt, 0.001) : 0;
    e.vorig = { x: e.x, y: e.y };
    W3.animeerWerktuig(e.group, dt, { snelheid: verzet, werkt: q.omlaag && verzet > 0.3, rustig: reducedMotion() });
    if (q.soort === 'aanhanger') W3.zetLading(e.group, q.lading, gewasVanNr(q.gewas));
  }
  for (const [sl, e] of [...gastWerktuigen]) if (!nu.has(sl)) { W3.ruimWerktuig(e.group); gastWerktuigen.delete(sl); }
}
function gastTik(dt, w) {
  syncGastVelden(w);
  syncGastWerktuigen(w, dt);
  const r = standRig(w.coopExtra, w.time || 0, mijnSlot(w));
  gastPrompt = r ? actiePrompt(gastActie(r), 'gast') : null;
  boerderijHudTik(dt, gastHudStand(r));
}
export const _gastWerktuigen = () => gastWerktuigen;

const gastVelden = new Map();      // sleutel plek -> { veld, sleutel }
// De stand van een veld bij de gast, teruggerekend naar iets wat bouwVeldMesh begrijpt: dezelfde statussen, een gezaaidOp die de groei geeft, en de maat
// van het veld van de gastheer (EXTRA-tag 16: rijen en cellen per rij, #1476); zonder maat vier rijen van 100 m.
export function gastStand(c) {
  const statusId = STATUS_IDS[c.s] || 'braak', gewas = GEWAS_INDEX[c.g] || null, g = B.GEWASSEN[gewas];
  const groei = Math.max(0, Math.min(1, c.f / 255));
  const stand = { ...B.nieuwVeld() };
  if (statusId === 'stoppel') stand.stoppel = gewas;
  else if (statusId === 'geploegd') stand.fase = 'geploegd';
  else if (['zaailing', 'groeiend', 'bijna', 'rijp'].includes(statusId) && g) { stand.fase = 'gezaaid'; stand.gewas = gewas; stand.gezaaidOp = 1000 - groei * g.groeiUren; }
  const maat = c.r > 0 && c.c > 0 ? { rijen: c.r, cellen: c.c, len: c.c * WT.CEL } : STANDAARD_MAAT;
  return { stand, uren: 1000, maat, sleutel: [statusId, gewas || '', Math.round(groei * 10), maat.rijen + 'x' + maat.cellen].join('|') };
}
function syncGastVelden(w) {
  const lijst = w.coopRole === 'client' ? standVelden(w.coopExtra, w.time || 0) : [];
  const nu = new Set();
  for (const c of lijst) {
    const sl = Math.round(c.x) + ',' + Math.round(c.y), sv = gastStand(c);
    nu.add(sl);
    const was = gastVelden.get(sl);
    if (was && was.sleutel === sv.sleutel) { if (was.veld.marker) tikVeldMarker(was.veld.marker, w.time || 0, reducedMotion()); continue; }
    if (was) ruimVeld(was.veld);
    gastVelden.set(sl, { veld: bouwVeldMesh(w, 'gast-' + sl, { x: c.x, y: c.y, a: c.a }, null, sv), sleutel: sv.sleutel, x: c.x, y: c.y, statusId: STATUS_IDS[c.s] || 'braak' });
  }
  for (const [sl, e] of [...gastVelden]) if (!nu.has(sl)) { ruimVeld(e.veld); gastVelden.delete(sl); }
}
// Na het einde van een sessie (de rol is niet meer gast) blijven de velden van de ander niet in de eigen wereld staan.
function ruimGastVelden() {
  for (const e of gastVelden.values()) ruimVeld(e.veld);
  gastVelden.clear();
  for (const e of gastWerktuigen.values()) W3.ruimWerktuig(e.group);
  gastWerktuigen.clear();
  gastPrompt = null;
}
export const _gastVelden = () => gastVelden;
// S13 (#1486): de minikaart van een gast was leeg op de boerderij van een medespeler: zijn eigen boerderij heeft geen velden. De velden die de
// host meldt (MISC_VELDEN) staan nu ook op zijn kaart en minikaart, met hun stand (perceelmap.js).
zetGastVeldPlekken(() => [...gastVelden.values()].map((e) => ({ x: e.x, y: e.y, statusId: e.statusId })));

export const BOERDERIJ_WERELD_KIND = { id: 'boerderijwereld', init: () => resetBoerderijWereld(), slot: 'pre', gastTick: true, interact: interactBoerderijWereld, tickPhase: 'late', tick: (dt, w) => { if (w && w.coopRole === 'client') gastTik(dt, w); else { if (gastVelden.size || gastWerktuigen.size || gastPrompt) ruimGastVelden(); updateBoerderijWereld(dt, w); } } };

