// De sfeerlaag in de wereld (v077, docs/SFEER-ONTWERP.md): per zone (binnenstad, station, museum, Noorderhaven, Noorderplantsoen) de lichtsnoeren,
// neonborden, verlichte torens, het Witte Paard met de fietsenstalling, de schepen, de loopbrug en de muziektent; wereldwijd de duiven en de rondvaartboot.
// Alles is geïnstanced of per zone samengevoegd (hooguit SFEER_BUDGET.drawCallsPerZone meshes per zone) en statisch en gebakken: emissieve vlakken
// met additieve blending, geen dynamisch licht en geen nieuw shaderprogramma (MeshBasic en de bestaande vertexkleurmaterialen).
//
// Bouwen: een zone bouwt als de speler binnen zone.r + BOUW_M komt en de tegels er staan (kaartKlaar), stap voor stap (één stap per frame, en alleen in
// een rustig frame: de plantijd van een stap blijft onder ~20 ms), en gaat weer weg voorbij zone.r + 2 * BOUW_M.
// Schakelaars: ?perfoff=sfeer (alles) of ?perfoff=<onderdeel> (SFEER_ONDERDELEN). Census: ambienceCensus() en window.__ambienceCensus().
//
// Samen spelen: de plaatsing hangt alleen af van de kaart (gezaaid, deterministisch): elke speler ziet dezelfde statische dingen; de duiven reageren
// lokaal op de eigen speler (cosmetisch); de rondvaartboot en het nachtlicht volgen de gezamenlijke speelklok (world.clock).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { vcMaterial, composeMatrix } from './pixelart3d.js';
import { propGeometry } from './propmodels3d.js';
import { hoofdspeler } from './players.js';
import { perfOff } from './devflags.js';
import { devWarn } from './devwarn.js';
import { WATER_Y } from './util.js';
import { updateConcertRigs, concertWarmers } from './concertlight3d.js';
import { horecazakenLijst } from './horecazaken.js';
import {
  ZONES, BOUW_M, SFEER_BUDGET, TORENS, RONDVAART, BOLLETJE_KLEUREN, DUIF, nachtGewichten, duifStap, routePositie, maakRnd, zaad,
} from './ambiencedata.js';
import {
  planFestoen, planTerras, planNeon, planBeeld, planFietsen, planLichtmasten, planDuiven, planSchepen, planRondvaart, planLoopbrug, planMuziektent, kaartKlaar,
} from './ambienceplan.js';
import {
  bolletjeGeometry, snoerGeometry, neonGeometrie, neonAtlas, haloTextuur, uplightGeometrie, uplightTextuur, witteHaardGeometrie, stallingFiets, hogeMast,
  schipGeometrie, rondvaartGeometrie, kielzogGeometrie, kielzogTextuur, loopbrugGeometrie, muziektentGeometrie, duifGeometrie, driehoeken,
} from './ambiencemodels.js';
import { dsWereld } from './worldpalette.js';

const STAP_MAX_DT = 0.034;   // een bouwstap draait alleen in een frame dat niet al lang duurt
const STAP_WACHT_MAX = 2.0;  // maar nooit langer dan zo lang wachten (s)
const RETRY_S = 3;           // een stap die nog niet kon (de horecalijst is er niet) probeert het zo vaak (s) opnieuw
const FIETS_KLEUREN = [0x1e1e1e, 0x23324a, 0x3a3b3f, 0x5a2a24, 0x2f4a3a, 0x8a8c90];
const DUIF_KLEUREN = [0xb3b7c0, 0xe4e1da, 0x80838c];

let scene = null, root = null, mats = null;
const zones = new Map();      // id -> { zone, groep, stappen, klaarOp, gebouwd, items, meshes, duiven }
let stapQueue = [];            // [{ z, naam, f }]
let wacht = 0, scanT = 0;
const rondvaarten = new Map(); // zone-id -> { groep, boot, kielzog, route, lengte, geos, fase }
let duivenMeshes = null, alleDuiven = [];
let lastFocus = { x: 0, y: 0 };
const prevPlayer = { x: NaN, y: NaN };
let speed = 0;

function maakMaterialen() {
  const tex = neonAtlas(), halo = haloTextuur(), up = uplightTextuur(), kz = kielzogTextuur();
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide };
  return {
    vc: vcMaterial(),
    vcTweezijdig: vcMaterial({ side: THREE.DoubleSide }),
    snoer: new THREE.MeshBasicMaterial({ color: dsWereld(0x1b1814) }),
    bol: new THREE.MeshBasicMaterial({ toneMapped: false }),
    neon: new THREE.MeshBasicMaterial({ ...add, map: tex, vertexColors: false }),
    halo: new THREE.MeshBasicMaterial({ ...add, map: halo, vertexColors: true }),
    uplight: new THREE.MeshBasicMaterial({ ...add, map: up, color: dsWereld(0xffcf8a) }),
    kielzog: new THREE.MeshBasicMaterial({ ...add, map: kz, color: dsWereld(0xdff3ff), opacity: 0.55, fog: true }),
    gloed: new THREE.MeshBasicMaterial({ ...add, map: halo, color: dsWereld(0xfff0c8) }),
    duif: new THREE.MeshLambertMaterial(),
  };
}

export function initAmbience(targetScene) {
  scene = targetScene;
  root = new THREE.Group();
  root.name = 'sfeer';
  root.matrixAutoUpdate = false;
  scene.add(root);
  mats = maakMaterialen();
  // de duiven: vijf standen, elk een InstancedMesh met het vaste maximum
  duivenMeshes = [0, 1, 2, 3, 4].map((st) => {
    const m = new THREE.InstancedMesh(duifGeometrie(st), mats.duif, SFEER_BUDGET.duiven);
    m.name = `sfeer-duif-${st}`; m.count = 0; m.frustumCulled = false; m.castShadow = false; m.userData.onderdeel = 'duiven';
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    root.add(m);
    return m;
  });
  zetWarmers();
  if (typeof window !== 'undefined') window.__ambienceCensus = ambienceCensus;
}

// Stand-ins: een piepklein, ver buiten beeld hangend object per materiaal en meshsoort van de laag. De prewarm-scan (scene3d/prewarm3d.js) loopt de
// scene af en compileert hun programma's in het laadscherm, zodat de eerste zone geen shaderlink midden in een beeld geeft.
let warmN = 0;
function tiny(metKleur) {
  const g = new THREE.OctahedronGeometry(0.01, 0);
  if (metKleur) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
}
function zetWarmers() {
  const lijst = [];
  const inst = (mat, kleur, kleurAttr) => { const m = new THREE.InstancedMesh(tiny(kleurAttr), mat, 1); if (kleur) m.setColorAt(0, new THREE.Color(1, 1, 1)); lijst.push(m); };
  lijst.push(new THREE.Mesh(tiny(true), mats.vc), new THREE.Mesh(tiny(true), mats.vcTweezijdig), new THREE.Mesh(tiny(false), mats.snoer));
  inst(mats.vc, true, true); inst(mats.bol, true, false); inst(mats.gloed, false, false);
  for (const k of ['neon', 'uplight', 'kielzog']) lijst.push(new THREE.Mesh(tiny(false), mats[k]));
  lijst.push(new THREE.Mesh(tiny(true), mats.halo));
  inst(mats.duif, true, false);
  lijst.push(...concertWarmers(tiny));
  for (const m of lijst) { m.position.set(0, -4000, 0); m.name = 'sfeer-warm'; m.castShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); root.add(m); }
  warmN = lijst.length;
}

// --- bouwen per onderdeel ----------------------------------------------------------------------------------------------------------------

const koppel = (z, mesh, onderdeel, extra = {}) => {
  mesh.userData.onderdeel = onderdeel;
  mesh.userData.zone = z.zone.id;
  Object.assign(mesh.userData, extra);
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  z.groep.add(mesh); z.meshes.push(mesh);
  return mesh;
};
const geoIn = (z, g) => { z.geos.push(g); return g; };

// Een lijst snoeren (lijn + bolletjes) als twee meshes: de samengevoegde draad en de geïnstancete bolletjes.
function bouwSnoeren(z, spans, onderdeel) {
  const sg = geoIn(z, snoerGeometry(spans));
  koppel(z, new THREE.Mesh(sg, mats.snoer), onderdeel);
  const bol = spans.flatMap((s) => s.bol);
  const im = new THREE.InstancedMesh(geoIn(z, bolletjeGeometry()), mats.bol, Math.max(1, bol.length));
  const c = new THREE.Color();
  bol.forEach((b, i) => { im.setMatrixAt(i, composeMatrix(b.x, b.y - 0.07, b.z)); im.setColorAt(i, c.setHex(BOLLETJE_KLEUREN[b.k % BOLLETJE_KLEUREN.length])); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  koppel(z, im, onderdeel, { nacht: 'bol' });
  return { spans: spans.length, bolletjes: bol.length };
}

function bouwFestoen(z, map) {
  const spans = planFestoen(map, z.zone);
  if (spans.length) z.items.festoen = bouwSnoeren(z, spans, 'festoen');
}

function bouwTerras(z, map) {
  const zaken = horecazakenLijst();
  if (!zaken.length) return false; // de lijst komt asynchroon (eatery3d.js): later opnieuw
  const spans = planTerras(map, zaken, z.zone);
  if (spans.length) z.items.terras = bouwSnoeren(z, spans, 'terras');
}

function bouwNeon(z, map) {
  const zaken = horecazakenLijst();
  if (!zaken.length) return false; // de lijst komt asynchroon (eatery3d.js): later opnieuw
  const items = planNeon(map, zaken, z.zone);
  if (!items.length) return;
  const g = neonGeometrie(items);
  geoIn(z, g.bord); geoIn(z, g.halo);
  koppel(z, new THREE.Mesh(g.bord, mats.neon), 'neon', { nacht: 'neon' });
  koppel(z, new THREE.Mesh(g.halo, mats.halo), 'neon', { nacht: 'neonHalo' });
  z.items.neon = { borden: items.length };
}

function bouwUplight(z) {
  const torens = TORENS.filter((t) => Math.hypot(t.x - z.zone.x, t.y - z.zone.y) < z.zone.r);
  if (!torens.length) return;
  koppel(z, new THREE.Mesh(geoIn(z, uplightGeometrie(torens)), mats.uplight), 'uplight', { nacht: 'uplight' });
  z.items.uplight = { torens: torens.length };
}

function bouwDuiven(z, map) {
  const ids = z.zone.id === 'station' ? ['station'] : ['grotemarkt', 'martinikerk', 'vismarkt'];
  const lijst = planDuiven(map, ids);
  z.duiven = [];
  for (const p of lijst) for (const d of p.duiven) {
    z.duiven.push({ x: d.x, y: d.y, thuis: d.thuis, thuisLijst: p.thuis, kleur: d.kleur, fase: d.fase, staat: 'lopen', rust: 1 + d.fase, ax: 1, ay: 0, h: 0, zone: z.zone.id, rnd: maakRnd(zaad('duif|' + p.id + '|' + d.x.toFixed(1))) });
  }
  alleDuiven = alleDuiven.filter((d) => d.zone !== z.zone.id).concat(z.duiven);
  z.items.duiven = { duiven: z.duiven.length };
}

function bouwBeeld(z, map) {
  const beeld = planBeeld(map);
  z.beeld = beeld;
  if (!beeld) return;
  const m = koppel(z, new THREE.Mesh(geoIn(z, witteHaardGeometrie()), mats.vc), 'beeld');
  m.matrix.copy(composeMatrix(beeld.x, beeld.g, beeld.y, 0, -beeld.hoek, 0)); m.matrixWorldNeedsUpdate = true;
  m.castShadow = true;
  z.items.beeld = { x: beeld.x, y: beeld.y };
}

function bouwFietsen(z, map) {
  const p = planFietsen(map, z.beeld);
  z.boxen = p.boxen;
  if (!p.fietsen.length) return;
  const im = new THREE.InstancedMesh(geoIn(z, stallingFiets(0xffffff)), mats.vc, p.fietsen.length);
  const c = new THREE.Color();
  p.fietsen.forEach((f, i) => { im.setMatrixAt(i, composeMatrix(f.x, 0, f.y, f.kant, -f.hoek, 0)); im.setColorAt(i, c.setHex(FIETS_KLEUREN[f.kleur % FIETS_KLEUREN.length])); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  koppel(z, im, 'fietsen');
  z.items.fietsen = { fietsen: p.fietsen.length, vakken: p.boxen.length };
}

function bouwMasten(z, map) {
  const masten = planLichtmasten(map, z.beeld, z.boxen || []);
  if (!masten.length) return;
  const im = new THREE.InstancedMesh(geoIn(z, hogeMast(11)), mats.vc, masten.length);
  masten.forEach((m, i) => im.setMatrixAt(i, composeMatrix(m.x, m.g, m.y, 0, i * 1.1, 0)));
  im.instanceMatrix.needsUpdate = true;
  koppel(z, im, 'lichtmasten');
  // de gloed bij de lampen: twee kruisende vlakken op kophoogte, additief; zichtbaar met het nachtgewicht van de bolletjes
  const gloed = new THREE.PlaneGeometry(5.5, 3.2);
  const kruis = new THREE.InstancedMesh(geoIn(z, gloed), mats.gloed, masten.length * 2);
  masten.forEach((m, i) => {
    kruis.setMatrixAt(i * 2, composeMatrix(m.x, m.g + 11.9, m.y, 0, 0, 0));
    kruis.setMatrixAt(i * 2 + 1, composeMatrix(m.x, m.g + 11.9, m.y, 0, Math.PI / 2, 0));
  });
  kruis.instanceMatrix.needsUpdate = true;
  koppel(z, kruis, 'lichtmasten', { nacht: 'gloed' });
  z.items.masten = { masten: masten.length };
}

function bouwSchepen(z, map) {
  const h = planSchepen(map, z.zone);
  z.havenPlan = h;
  if (h.schepen.length) {
    const geos = h.schepen.map((s) => schipGeometrie(s.type, s.len, s.wid, s.romp, s.zeil, s.mast).applyMatrix4(composeMatrix(s.x, WATER_Y + 0.35, s.y, 0, -s.hoek, 0)));
    // samengevoegd tot één mesh (vertexkleuren, één materiaal)
    let n = 0; for (const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint8Array(n * 3);
    let o = 0;
    for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const M = new THREE.BufferGeometry();
    M.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    M.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    M.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    koppel(z, new THREE.Mesh(geoIn(z, M), mats.vcTweezijdig), 'schepen');
  }
  if (h.bolders.length) {
    const im = new THREE.InstancedMesh(propGeometry('bolder'), mats.vc, h.bolders.length);
    h.bolders.forEach((b, i) => im.setMatrixAt(i, composeMatrix(b.x, b.g, b.y, 0, -b.hoek, 0)));
    im.instanceMatrix.needsUpdate = true;
    koppel(z, im, 'schepen');
  }
  z.items.schepen = { schepen: h.schepen.length, bolders: h.bolders.length };
}

function bouwRondvaart(z, map) {
  const r = planRondvaart(map, z.zone, z.havenPlan ? z.havenPlan.schepen : []);
  if (!r) return;
  const groep = new THREE.Group();
  groep.name = 'sfeer-rondvaart-' + z.zone.id; groep.userData.onderdeel = 'rondvaart';
  const bootGeo = rondvaartGeometrie(), kzGeo = kielzogGeometrie(16, 5.5);
  const boot = new THREE.Mesh(bootGeo, mats.vc), kz = new THREE.Mesh(kzGeo, mats.kielzog);
  kz.position.set(-RONDVAART.lengte / 2, 0.06, 0);
  boot.userData.onderdeel = kz.userData.onderdeel = 'rondvaart';
  groep.add(boot); groep.add(kz);
  root.add(groep);
  rondvaarten.set(z.zone.id, { groep, boot, kielzog: kz, route: r.route, lengte: r.lengte, geos: [bootGeo, kzGeo], fase: (zaad('rondvaart|' + z.zone.id) % 240) / 60 }); // de fase (in speelklokuren) houdt twee boten uit elkaars buurt
  z.items.rondvaart = { route: Math.round(r.lengte) };
}

function bouwLoopbrug(z, map) {
  const b = planLoopbrug(map, z.zone);
  if (!b) return;
  const m = koppel(z, new THREE.Mesh(geoIn(z, loopbrugGeometrie(b.lengte, b.eind, b.zij)), mats.vc), 'loopbrug');
  m.matrix.copy(composeMatrix(b.x, b.g, b.y, 0, -b.hoek, 0)); m.matrixWorldNeedsUpdate = true;
  z.items.loopbrug = { naam: b.naam, lengte: Math.round(b.lengte) };
}

function bouwMuziektent(z, map) {
  const t = planMuziektent(map);
  if (!t) return;
  const m = koppel(z, new THREE.Mesh(geoIn(z, muziektentGeometrie()), mats.vc), 'muziektent');
  m.matrix.copy(composeMatrix(t.x, t.g, t.y, 0, 0, 0)); m.matrixWorldNeedsUpdate = true;
  m.castShadow = true;
  z.items.muziektent = { x: Math.round(t.x), y: Math.round(t.y) };
}

const BOUWERS = {
  festoen: bouwFestoen, terras: bouwTerras, neon: bouwNeon, uplight: bouwUplight, duiven: bouwDuiven, beeld: bouwBeeld, fietsen: bouwFietsen, lichtmasten: bouwMasten,
  schepen: bouwSchepen, rondvaart: bouwRondvaart, loopbrug: bouwLoopbrug, muziektent: bouwMuziektent,
};

function startZone(zone) {
  const z = { zone, groep: new THREE.Group(), gebouwd: false, items: {}, meshes: [], geos: [], duiven: [] };
  z.groep.name = `sfeer-${zone.id}`; z.groep.matrixAutoUpdate = false;
  root.add(z.groep);
  zones.set(zone.id, z);
  // elk onderdeel is een stap; een onderdeel dat uit staat (perfoff) wordt overgeslagen
  for (const naam of zone.onderdelen) if (!perfOff('sfeer') && !perfOff(naam)) stapQueue.push({ z, naam, f: BOUWERS[naam], pogingen: 0, nietVoor: 0 });
  return z;
}

function dropZone(z) {
  stapQueue = stapQueue.filter((s) => s.z !== z);
  root.remove(z.groep);
  for (const g of z.geos) g.dispose();
  for (const m of z.meshes) if (m.isInstancedMesh) m.dispose();
  alleDuiven = alleDuiven.filter((d) => d.zone !== z.zone.id);
  const rv = rondvaarten.get(z.zone.id);
  if (rv) { root.remove(rv.groep); for (const g of rv.geos) g.dispose(); rondvaarten.delete(z.zone.id); }
  zones.delete(z.zone.id);
}

// --- elke frame ---------------------------------------------------------------------------------------------------------------------------

function stap(map, dt) {
  if (!stapQueue.length) return;
  wacht += dt;
  if (dt > STAP_MAX_DT && wacht < STAP_WACHT_MAX) return;
  const nu = performance.now();
  const i = stapQueue.findIndex((q) => q.nietVoor <= nu && kaartKlaar(map, q.z.zone.klaar));
  if (i < 0) return;
  wacht = 0;
  const s = stapQueue.splice(i, 1)[0];
  let klaar = true;
  try { klaar = s.f(s.z, map) !== false; } catch (e) { devWarn('ambience.build.' + s.naam, e); }
  if (!klaar && ++s.pogingen < 40) { s.nietVoor = nu + RETRY_S * 1000; stapQueue.push(s); } // bv. de horecalijst is er nog niet
  if (!stapQueue.some((q) => q.z === s.z)) s.z.gebouwd = true;
}

const afstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function animeerDuiven(dt, spelerPos) {
  const sp = { x: spelerPos.x, y: spelerPos.y, v: speed };
  const tel = [0, 0, 0, 0, 0];
  const t = performance.now() / 1000;
  const c = new THREE.Color();
  for (const d of alleDuiven) {
    if (Math.abs(d.x - lastFocus.x) > 170 || Math.abs(d.y - lastFocus.y) > 170) continue;
    duifStap(d, dt, sp, d.thuisLijst, d.rnd);
    const st = d.staat === 'vliegen' ? (Math.sin(t * 22 + d.fase) > 0 ? 3 : 4) : d.staat === 'picken' ? 2 : (Math.sin(t * 7 + d.fase) > 0.3 ? 1 : 0);
    const m = duivenMeshes[st], i = tel[st];
    if (i >= SFEER_BUDGET.duiven) continue;
    const ang = d.staat === 'vliegen' ? Math.atan2(d.y1 - d.y0, d.x1 - d.x0) : Math.atan2(d.ay, d.ax);
    m.setMatrixAt(i, composeMatrix(d.x, d.h, d.y, 0, -ang, 0));
    m.setColorAt(i, c.setHex(DUIF_KLEUREN[d.kleur % DUIF_KLEUREN.length]));
    tel[st]++;
  }
  duivenMeshes.forEach((m, i) => { m.count = tel[i]; m.instanceMatrix.needsUpdate = tel[i] > 0; if (m.instanceColor) m.instanceColor.needsUpdate = tel[i] > 0; });
}

function animeerRondvaart(rv, klok) {
  const p = routePositie(rv.route, rv.lengte, klok + rv.fase);
  const g = rv.groep;
  g.position.set(p.x, WATER_Y + 0.3 + Math.sin(klok * 400) * 0.03, p.y);
  g.rotation.y = -p.hoek;
  const tex = mats.kielzog.map;
  if (tex) tex.offset.x = -((klok * 60) % 1000) * 0.6 % 1;
}

export function updateAmbience(dt, world, focus, night = 0) {
  if (!scene || !world || !world.map) return;
  const aan = !perfOff('sfeer');
  root.visible = aan;
  if (!aan) return;
  lastFocus = focus;
  const map = world.map;
  const p = hoofdspeler(world);
  const sp = p ? (p.inVehicle || p) : focus;
  if (Number.isFinite(prevPlayer.x) && dt > 0) speed += (Math.hypot(sp.x - prevPlayer.x, sp.y - prevPlayer.y) / dt - speed) * Math.min(1, dt * 4);
  prevPlayer.x = sp.x; prevPlayer.y = sp.y;

  if ((scanT -= dt) <= 0) {
    scanT = 0.5;
    for (const zone of ZONES) {
      const d = Math.hypot(zone.x - focus.x, zone.y - focus.y), z = zones.get(zone.id);
      if (!z && d < zone.r + BOUW_M) startZone(zone);
      else if (z && d > zone.r + 2 * BOUW_M) dropZone(z);
    }
  }
  stap(map, dt);

  const w = nachtGewichten(night);
  mats.bol.color.setScalar(0.38 + 2.3 * w.bol);
  mats.neon.opacity = 0.12 + 0.88 * w.neon;
  mats.halo.opacity = 0.85 * w.neon;
  mats.uplight.opacity = 0.62 * w.uplight;
  mats.gloed.opacity = 0.7 * w.bol;
  const zon = (a) => (a === 'bol' ? w.bol : a === 'neon' || a === 'neonHalo' ? w.neon : a === 'uplight' ? w.uplight : a === 'gloed' ? w.bol : 1);
  for (const z of zones.values()) {
    const d = Math.hypot(z.zone.x - focus.x, z.zone.y - focus.y);
    z.groep.visible = d < z.zone.r + BOUW_M * 1.5;
    if (!z.groep.visible) continue;
    for (const m of z.meshes) m.visible = !perfOff(m.userData.onderdeel) && (!m.userData.nacht || zon(m.userData.nacht) > 0.01 || m.userData.nacht === 'neon');
  }
  updateConcertRigs(performance.now() / 1000, w.neon, perfOff('concert'));
  if (!perfOff('duiven') && alleDuiven.length) animeerDuiven(dt, sp); else for (const m of duivenMeshes) m.count = 0;
  for (const rv of rondvaarten.values()) {
    rv.groep.visible = !perfOff('rondvaart') && afstand(rv.route[0], focus) < 520;
    if (rv.groep.visible) animeerRondvaart(rv, typeof world.clock === 'number' ? world.clock : 0);
  }
}

// --- census ------------------------------------------------------------------------------------------------------------------------------

// Wat de laag aan de scene toevoegt: meshes (= draw calls), knopen, driehoeken en instanties per zone, plus de wereldwijde duiven en rondvaartboot.
export function ambienceCensus() {
  const out = { zones: {}, totaal: { meshes: 0, knopen: 0, driehoeken: 0, instanties: 0 }, duiven: alleDuiven.length, rondvaart: rondvaarten.size, wachtrij: stapQueue.length };
  const tel = (naam, meshes, extra = {}) => {
    let tri = 0, inst = 0;
    for (const m of meshes) { const n = m.isInstancedMesh ? m.count : 1; tri += driehoeken(m.geometry) * n; inst += m.isInstancedMesh ? m.count : 0; }
    out.zones[naam] = { meshes: meshes.length, knopen: meshes.length + 1, driehoeken: Math.round(tri), instanties: inst, items: extra };
    out.totaal.meshes += meshes.length; out.totaal.knopen += meshes.length + 1; out.totaal.driehoeken += Math.round(tri); out.totaal.instanties += inst;
  };
  for (const z of zones.values()) tel(z.zone.id, z.meshes, z.items);
  if (duivenMeshes) { out.totaal.meshes += duivenMeshes.length; out.totaal.knopen += duivenMeshes.length; }
  out.warmers = warmN;
  out.totaal.meshes += 2 * rondvaarten.size; out.totaal.knopen += 3 * rondvaarten.size;
  return out;
}

// Voor de proefspeler en de metingen: zet alle zones meteen klaar (zonder te wachten op de afstand), en geef de census.
export function ambienceForceZones(ids = null) {
  for (const zone of ZONES) if (!zones.has(zone.id) && (!ids || ids.includes(zone.id))) startZone(zone);
}
