import { releaseCamera } from './camerahouder.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, prewarmStreamAt } from './scene3d.js';
import { Vehicle } from './vehicle.js';
import { attachPlane, makeStrip } from './planecontrol.js';
import { PLANE_MODEL } from './planeflight.js';
import { makeHeli, HELI_MODEL, helipadById } from './heliflight.js';
import { standActivity } from './standactivity.js';
import { hoofdspeler } from './players.js';
import { createBoard, mgThema, key, stopPressed } from './minigamekit.js';
import { gameUi } from './minigamekit.js';
import { fitCard } from './hudtext.js';
import { unlockAchievement, recordChallengeResult, getChallengeRecord, recordStat, MEDALS } from './achievements.js';
import { getSettings } from './settings.js';
import { cleanDifficulty, difficultyRecordKey } from './difficulty.js'; // #800
import { loopbaanVerdien, loopbaanTel } from './loopbaanlive.js';
import { medailleBedrag } from './medalrules.js';
import { assistGate, assistTime } from './assistlive.js';
import { pointInPolygon, WATER_Y } from './util.js';
import { waterAt } from './waterlevels.js';
import { canvasTex } from './canvastex.js';
import * as R from './vliegschoolrules.js';
import { registreerGastReset } from './gastreset.js';
import { bestuurInstappenIn, bestuurLos, lichaamVan } from './coopbestuur.js'; // Samen spelen (#1568): een gast krijgt zijn eigen lesvliegtuig

// Vliegschool De Windwijzer bij Groningen Airport Eelde (#397), naast Rotor Roelf: twintig korte lessen met het
// vliegtuig (Kist Kees) en de helikopter (de Wieken Wubbo), met een medaille en een beloning per les, en punten in het
// vak Lucht van de Loopbaan. De regels, banen en het oordeel staan in vliegschoolrules.js (getest, met het arcade-
// vliegtuig door elke les); de gemeten plekken (water, velden, molens, openingen tussen hoge gebouwen) in
// game/vliegplekken.json (scripts/world/vliegplekken.mjs). Dit bestand is de lijm: de lesvliegtuigen, de ringen en
// markeringen, het bord en de uitslag. Het toestel wordt gevlogen door de gewone vlieg-code (player.update): de les
// kijkt alleen mee. Een crash kost niets (het toestel is van de school) en eindigt de les.
// `window.__vliegschool` (debug): stand(), lesSpot(), start(id), state(), finish(), quit(), lessen().
const ACCENT = mgThema('vliegschool').accent; // één bron voor het HUD-thema: minigamekit.js (#453)
const DEALER = { x: 1764.51, y: 9959.94 };
// De ingang van het veld aan de Machlaan; de kiosk van Rotor Roelf staat er direct naast (shops.js). Hier komt
// de speler het terrein op, dus hier hoort de balie met het waypoint — niet op de strip waar de leskisten staan.
const MACHLAAN = { x: 1758.3, y: 9967.9 };
const INTRO_S = 4.5;
const SCHOOL_HEALTH = 400;

let worldRef = null;
let plekken = null;
let game = null;       // { fase: 'menu'|'intro'|'vlieg', ... }
let board = null;
let lesCache = null;   // de plek van de leskist (het platform)
let balieCache = null; // de plek van de balie (de ingang)
let menu = { kist: null, cursor: 0 };

// --- de gemeten plekken -----------------------------------------------------------------------------------------
function laadPlekken() {
  if (plekken || typeof fetch === 'undefined' || typeof location === 'undefined') return;
  fetch(new URL('vliegplekken.json', location.href).href).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.v === 1) plekken = j; }).catch(() => {});
}

// --- de plek van de school ---------------------------------------------------------------------------------------
// De afstand van een punt tot de dichtstbijzijnde autoweg (m), of 99 als de tegels er (nog) niet zijn.
function wegAfstand(map, x, y) {
  let best = 99;
  for (const r of map.roadsNear ? map.roadsNear(x, y, 40) : []) {
    if (!(r.cat === 'major' || r.cat === 'normal' || r.cat === 'minor') || r.tunnel) continue;
    const P = r.pts, hw = (r.width || 6) / 2;
    for (let i = 0; i < P.length - 1; i++) {
      const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], L2 = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - P[i][0]) * dx + (y - P[i][1]) * dy) / L2));
      best = Math.min(best, Math.hypot(P[i][0] + dx * t - x, P[i][1] + dy * t - y) - hw);
    }
  }
  return best;
}

// De balie van de school: bij de ingang van de Machlaan, naast de kiosk. De balie is het waypoint van de
// activiteit (standactivity.js) en de plek waar de speler na een les terugkomt, dus hij moet begaanbaar zijn:
// openSpotNear schuift hem een paar meter op als er toch een gebouw, hek of water staat. Hij hangt niet aan
// de baan en wordt daarom één keer gekozen (de ingang ligt vast).
export function baliePlek(w = worldRef) {
  const m = w && w.map;
  if (balieCache && (balieCache.zeker || !m)) return balieCache;
  const q = { x: MACHLAAN.x + 3, y: MACHLAAN.y }; // drie meter het veld op, tussen de kiosk en het platform
  const o = (m && m.openSpotNear && m.openSpotNear(q.x, q.y)) || (m && m.findOpenSpawn && m.findOpenSpawn(q.x, q.y, 40)) || q;
  balieCache = { x: o.x, y: o.y, zeker: !!m };
  return balieCache;
}

// De plek van de leskist: een open plek naast de baan, ruim van de weg. De eerste keer als de speler er in de
// buurt is (dan zijn de tegels er) opnieuw gekozen. Dit is bewust niet de balie: het toestel blijft op het
// platform staan, ook al staat het waypoint bij de ingang.
export function lesPlek(w = worldRef) {
  const s = w && w.planeStrip;
  const dichtbij = !!(w && hoofdspeler(w) && s && Math.hypot(hoofdspeler(w).x - s.x, hoofdspeler(w).y - s.y) < 250);
  if (lesCache && (lesCache.zeker || (lesCache.strip && !dichtbij) || !s)) return lesCache;
  const kand = s ? [] : [{ x: DEALER.x + 22, y: DEALER.y - 14 }];
  if (s) for (const langs of [10, 30, 60]) for (const dwars of [-18, 18, -26, 26]) kand.push(s.point(langs, dwars));
  let beste = null;
  for (const q of kand) {
    const o = (w && w.map && w.map.findOpenSpawn && w.map.findOpenSpawn(q.x, q.y, 12)) || q;
    const weg = dichtbij && w.map ? wegAfstand(w.map, o.x, o.y) : 99;
    const score = Math.min(weg, 30) * 3 - Math.hypot(o.x - (s ? s.x : DEALER.x), o.y - (s ? s.y : DEALER.y)) * 0.1;
    if (!beste || score > beste.score) beste = { x: o.x, y: o.y, score };
  }
  lesCache = { x: beste.x, y: beste.y, strip: !!s, zeker: dichtbij };
  return lesCache;
}

// De oude naam, voor de bestaande aanroepers en `window.__vliegschool.spot()`: de school staat bij de balie.
// Wie de leskist bedoelt, gebruikt lesPlek().
function stand() { return baliePlek(); }

// --- het bordje bij de balie --------------------------------------------------------------------------------------------
let balie = null;
function bouwBalie(w) {
  const scene = getScene();
  if (!scene) return null;
  const st = baliePlek(w);
  const grp = new THREE.Group();
  grp.name = 'vliegschool-balie';
  const hout = new THREE.MeshStandardMaterial({ color: 0x6a4a2c, roughness: 0.9 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), hout);
  mast.position.y = 1.6;
  grp.add(mast);
  // het bord heeft twee kanten, elk goed leesbaar
  const tekst = canvasTex(512, 192, (g) => {
    // #622: één identiteit in UI en wereld: de schoolse cream/groene sfeer, geen blauw bordje.
    g.fillStyle = '#0c140e'; g.fillRect(0, 0, 512, 192);
    g.strokeStyle = '#d9d4be'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 176);
    g.fillStyle = '#f0ede4'; g.font = 'bold 54px Arial'; g.textAlign = 'center';
    g.fillText('VLIEGSCHOOL', 256, 84); g.fillStyle = '#d9d4be'; g.font = 'bold 44px Arial'; g.fillText('De Windwijzer', 256, 142);
  });
  for (const kant of [1, -1]) {
    const bord = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.3), new THREE.MeshBasicMaterial({ map: tekst }));
    bord.position.set(0, 2.9, 0.12 * kant);
    bord.rotation.y = kant > 0 ? 0 : Math.PI;
    grp.add(bord);
  }
  // een windzak aan een tweede mast, oranje en wit
  const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 5, 6), new THREE.MeshStandardMaterial({ color: 0xcfcfcf }));
  mast2.position.set(4, 2.5, 0);
  grp.add(mast2);
  const zak = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a2a, side: THREE.DoubleSide }));
  zak.rotation.z = Math.PI / 2;
  zak.position.set(5.3, 4.9, 0);
  grp.add(zak);
  // drie meter van de speler af, zodat niemand in de paal staat; het bord staat dwars op de striprichting.
  // De balie staat niet meer aan de baan, dus die richting is alleen nog een voorkeur: staat er toch een
  // gebouw of water, dan schuift openSpotNear het bordje naar de eerstvolgende vrije plek.
  const s = w.planeStrip;
  const h = s ? s.heading : 0;
  const q = { x: st.x + Math.cos(h) * 3.5, y: st.y + Math.sin(h) * 3.5 };
  const plek = (w.map && w.map.openSpotNear && w.map.openSpotNear(q.x, q.y)) || q;
  grp.position.set(plek.x, groundAt(w.map)(plek.x, plek.y), plek.y);
  grp.rotation.y = -h;
  scene.add(grp);
  return grp;
}
function updateBalie(w) {
  if (!w || !hoofdspeler(w)) return;
  const st = baliePlek(w);
  const d = Math.hypot(hoofdspeler(w).x - st.x, hoofdspeler(w).y - st.y);
  if (!balie && d < 600) balie = bouwBalie(w);
  if (balie) balie.visible = d < 800;
}

// --- de omgeving voor de regels -----------------------------------------------------------------------------------------
const groundAt = (map) => (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0);

function roofAtFn(map) {
  return (x, y) => {
    let top = 0;
    for (const b of map.buildingsNear ? map.buildingsNear(x, y, 1) : []) {
      const [x0, y0, x1, y1] = b.bounds;
      if (x < x0 || x > x1 || y < y0 || y > y1 || !pointInPolygon(x, y, b.pts)) continue;
      top = Math.max(top, Number.isFinite(b.hm) ? b.hm : (b.h || 3) * 3.1);
    }
    return top;
  };
}

// De hoogte van de ondergrond onder het toestel: het wateroppervlak boven open water, anders de grond.
function surfaceZ(map, x, y) {
  const wq = waterAt(map, x, y);
  return wq ? wq.level : groundAt(map)(x, y);
}

function makeEnv(w) {
  const strip = w.planeStrip || null;
  const pad = helipadById('eelde');
  return {
    plekken: plekken || {}, eelde: (plekken && plekken.eelde) || DEALER, strip,
    pad: pad ? { x: pad.x, y: pad.y, r: pad.r, z: pad.z } : null,
    ground: groundAt(w.map), roofAt: roofAtFn(w.map),
  };
}

// --- records, medailles ---------------------------------------------------------------------------------------------------
const recId = (id) => 'vlieg-' + id;
const recKey = (id) => difficultyRecordKey(cleanDifficulty(getSettings().difficulty), recId(id)); // #800: record per stand
const besteMedaille = (id) => { const r = getChallengeRecord(recKey(id)); return r ? r.medal || 0 : 0; };
function stand_van_zaken() {
  let gehaald = 0, goud = 0;
  for (const id of R.LES_IDS) { const m = besteMedaille(id); if (m > 0) gehaald++; if (m === 3) goud++; }
  return { gehaald, goud, totaal: R.LES_IDS.length };
}
function recText() {
  const s = stand_van_zaken();
  return s.gehaald ? `Lessen: ${s.gehaald} van ${s.totaal} gehaald${s.goud ? ` · ${s.goud}× goud` : ''}` : null;
}

// --- de 3D-markeringen ---------------------------------------------------------------------------------------------------
const mat = (color, opacity = 0.85) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false });
const KLEUR = { volgende: 0xffc21a, later: 0xffe9a0, goed: 0x5dff7a, fout: 0xff5a3c, rand: 0x3ad0ff };

function ringMesh(g, r, kleur) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(0.5, r * 0.05), 8, 44), mat(kleur, 0.9));
  m.position.set(g.x, g.z, g.y);
  m.rotation.y = Math.atan2(g.nx, g.ny);
  m.frustumCulled = false;
  return m;
}

function bouwMarkeringen(w, baan) {
  const scene = getScene();
  if (!scene) return null;
  const grp = new THREE.Group();
  grp.name = 'vliegschool';
  const gh = groundAt(w.map);
  const lijst = { ringen: [], palen: [], doel: null };
  const kolom = (x, y, hoogte, straal, kleur, opacity = 0.35) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(straal, straal, hoogte, 14, 1, true), mat(kleur, opacity));
    m.position.set(x, gh(x, y) + hoogte / 2, y);
    m.frustumCulled = false;
    grp.add(m);
    return m;
  };
  const vlak = (x, y, breedte, lengte, hoek, kleur, hoogte, opacity = 0.4) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(lengte, breedte), mat(kleur, opacity));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = hoek;
    m.position.set(x, hoogte, y);
    m.frustumCulled = false;
    grp.add(m);
    return m;
  };
  switch (baan.soort) {
    case 'ringen':
      baan.ringen.forEach((g, i) => { const m = ringMesh(g, g.r, i === 0 ? KLEUR.volgende : KLEUR.later); grp.add(m); lijst.ringen.push(m); });
      break;
    case 'landen': {
      const m = baan.merk;
      if (baan.kist === 'vliegtuig') {
        const s = baan.baan;
        vlak(m.x, m.y, s.width * 0.9, 4, -s.heading, 0xffd23f, gh(m.x, m.y) + 0.25, 0.85);
        vlak(m.x, m.y, s.width * 0.9, 60, -s.heading, 0xffd23f, gh(m.x, m.y) + 0.2, 0.18);
      } else {
        const schijf = new THREE.Mesh(new THREE.CircleGeometry(m.r * 1.1, 40), mat(0xffd23f, 0.3));
        schijf.rotation.x = -Math.PI / 2;
        schijf.position.set(m.x, (m.z === undefined ? gh(m.x, m.y) : m.z) + 0.3, m.y);
        schijf.frustumCulled = false;
        grp.add(schijf);
      }
      kolom(m.x, m.y, 200, 3, 0xffd23f, 0.3);
      break;
    }
    case 'water': {
      const c = baan.corridor, wq = waterAt(w.map, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2);
      const niveau = wq ? wq.level : WATER_Y;
      const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
      vlak(mx, my, c.breed * 2, c.lengte, -c.hoek, KLEUR.goed, niveau + baan.band.lo, 0.22);
      vlak(mx, my, c.breed * 2, c.lengte, -c.hoek, KLEUR.volgende, niveau + baan.band.hi, 0.2);
      kolom(c.a.x, c.a.y, 120, 3, KLEUR.goed, 0.3);
      kolom(c.b.x, c.b.y, 120, 3, KLEUR.volgende, 0.3);
      break;
    }
    case 'slalom':
      baan.molens.forEach((m) => {
        const k = kolom(m.x, m.y, baan.kist === 'vliegtuig' ? 260 : 160, 4, m.kant > 0 ? KLEUR.goed : KLEUR.rand, 0.28);
        lijst.palen.push(k);
      });
      break;
    case 'nood': {
      const v = baan.veld;
      vlak(v.x, v.y, v.breed, v.lengte, -v.heading, 0xffd23f, gh(v.x, v.y) + 0.3, 0.3);
      vlak(v.x, v.y, 3, v.lengte, -v.heading, 0xffd23f, gh(v.x, v.y) + 0.35, 0.8);
      kolom(v.x, v.y, 180, 3, 0xffd23f, 0.3);
      break;
    }
    case 'opening':
      baan.poorten.forEach((g) => {
        const gz = gh(g.x, g.y);
        const t = { x: -g.ny, y: g.nx };
        const hoek = Math.atan2(-g.nx, -g.ny);
        const balk = (b, h, d, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), mat(0xffc21a, 0.9)); m.position.set(px, pz, py); m.rotation.y = hoek; m.frustumCulled = false; grp.add(m); };
        balk(g.breedte, 0.6, 0.6, g.x, g.y, gz + g.hi);
        for (const zij of [-1, 1]) balk(0.6, g.hi, 0.6, g.x + t.x * zij * g.breedte / 2, g.y + t.y * zij * g.breedte / 2, gz + g.hi / 2);
        lijst.palen.push(kolom(g.x, g.y, g.hi + 120, 2.5, KLEUR.volgende, 0.22));
      });
      break;
    case 'opstijgen': {
      const sb = baan.baan, mid = sb.point(sb.length / 2, 0);
      vlak(mid.x, mid.y, 1.6, sb.length, -sb.heading, 0xffd23f, gh(mid.x, mid.y) + 0.25, 0.8);
      const eind = sb.point(sb.length + 260, 0);
      grp.add(ringMesh({ x: eind.x, y: eind.y, z: gh(eind.x, eind.y) + baan.hoogte, nx: Math.cos(sb.heading), ny: Math.sin(sb.heading) }, 30, KLEUR.volgende));
      kolom(eind.x, eind.y, baan.hoogte, 2, KLEUR.volgende, 0.25);
      break;
    }
    case 'koers': {
      const c = baan.corridor, ux = Math.cos(c.hoek), uy = Math.sin(c.hoek);
      const stapP = baan.kist === 'vliegtuig' ? 150 : 75, hoogteP = baan.kist === 'vliegtuig' ? 130 : 50;
      for (let m = 0; m <= c.lengte + 1; m += stapP) for (const zij of [-1, 1]) {
        kolom(c.a.x + ux * m - uy * c.breed * zij, c.a.y + uy * m + ux * c.breed * zij, hoogteP, 0.9, zij < 0 ? KLEUR.goed : KLEUR.rand, 0.5);
      }
      const mx = c.a.x + ux * c.lengte / 2, my = c.a.y + uy * c.lengte / 2;
      if (baan.band) {
        vlak(mx, my, c.breed * 2, c.lengte, -c.hoek, KLEUR.goed, gh(mx, my) + baan.band.lo, 0.2);
        vlak(mx, my, c.breed * 2, c.lengte, -c.hoek, KLEUR.volgende, gh(mx, my) + baan.band.hi, 0.2);
      }
      kolom(c.a.x + ux * c.lengte, c.a.y + uy * c.lengte, hoogteP * 2, 3, KLEUR.volgende, 0.3);
      break;
    }
    case 'hoveren': {
      const k = baan.cirkel;
      const schijf = new THREE.Mesh(new THREE.CircleGeometry(k.r, 40), mat(0xffd23f, 0.45));
      schijf.rotation.x = -Math.PI / 2;
      schijf.position.set(k.x, gh(k.x, k.y) + 0.3, k.y);
      schijf.frustumCulled = false;
      grp.add(schijf);
      const cil = new THREE.Mesh(new THREE.CylinderGeometry(k.r, k.r, baan.band.hi, 24, 1, true), mat(0xffd23f, 0.12));
      cil.position.set(k.x, gh(k.x, k.y) + baan.band.hi / 2, k.y);
      cil.frustumCulled = false;
      grp.add(cil);
      break;
    }
    default: break;
  }
  scene.add(grp);
  lijst.grp = grp;
  return lijst;
}

function ruimMarkeringenOp(m) {
  if (!m || !m.grp) return;
  const scene = getScene();
  if (scene) scene.remove(m.grp);
  m.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
}

// De ringen worden groen of rood zodra ze gehad zijn, de eerstvolgende is geel.
function kleurRingen(g) {
  const m = g.marks, st = g.st;
  if (!m || !m.ringen.length) return;
  m.ringen.forEach((r, i) => {
    const kleur = i < st.i ? (g.gehad[i] === 'goed' ? KLEUR.goed : KLEUR.fout) : i === st.i ? KLEUR.volgende : KLEUR.later;
    if (r.material.color.getHex() !== kleur) r.material.color.setHex(kleur);
  });
}

// --- de toestellen ---------------------------------------------------------------------------------------------------------
function maakKist(w, les, baan) {
  const s = baan.start;
  let v;
  if (les.kist === 'vliegtuig') {
    v = new Vehicle(s.x, s.y, s.heading, { ...PLANE_MODEL });
    v.isPlane = true;
    v.name = 'Schoolkist';
    attachPlane(v, s.x, s.y, s.z, s.heading);
    const p = v.plane;
    p.onGround = !!s.grond; p.speed = s.speed; p.throttle = s.grond ? 0 : baan.gas || 0.6;
    v.planeCtl.thr = s.grond ? 0 : baan.gas || 0.6;
    v.speed = s.speed; v.onGround = !!s.grond; v.airborne = !s.grond;
    v.groundZ = groundAt(w.map)(s.x, s.y);
  } else {
    v = makeHeli(s.x, s.y, s.z, s.heading, { ...HELI_MODEL, color: '#e8e6e0' });
    v.name = 'Schoolheli';
    v.onGround = false; v.rotor = 1; v.groundZ = groundAt(w.map)(s.x, s.y);
  }
  v.missionCar = true;
  v.playerOwned = false;
  v.schoolKist = true;
  v.schoolLes = les.id; // planeassist.js assistFor: de eerste lessen volgen de vlieginstelling van de speler
  v.health = SCHOOL_HEALTH;
  w.vehicles.push(v);
  return v;
}

function steekIn(w, v) {
  const p = hoofdspeler(w);
  p.x = v.x; p.y = v.y; p.angle = v.angle; p.vx = p.vy = 0;
  p.enterVehicle(v, w);
  w.camYaw = v.angle;
  w.input.reset();
}

// --- een les starten -------------------------------------------------------------------------------------------------------
function startLes(w, id) {
  const les = R.lesVan(id);
  if (!les || !game) return false;
  if (w.coopRole === 'client') { // een gast: de gastheer zet het toestel neer en rekent (gastStartLes)
    if (!w.coopVliegVraag) return false;
    game.fase = 'wacht'; game.wachtT = 8; game.melding = '';
    return w.coopVliegVraag({ a: 'start', id, d: cleanDifficulty(getSettings().difficulty) });
  }
  if (!plekken) { w.addMessage('De lesplekken laden nog, een momentje', 2.5); return false; }
  const env = makeEnv(w);
  const why = R.beschikbaar(les, env);
  if (why) { w.addMessage(why, 3); return false; }
  const baan = R.bouwBaan(les, env);
  if (!baan) { w.addMessage('Deze les kan hier niet', 3); return false; }
  const v = maakKist(w, les, baan);
  const g = game;
  g.les = les; g.baan = baan; g.st = R.nieuweStaat(les, baan);
  g.v = v; g.fase = 'intro'; g.t = 0; g.hint = ''; g.flash = null; g.gehad = []; g.vorigOnGround = false;
  g.vorigeStrip = w.planeStrip || null;
  if (les.kist === 'vliegtuig') {
    v.lesStrip = stripVoorBaan(les, baan); // ook per toestel (#1607)
    if (baan.soort === 'landen' || baan.soort === 'opstijgen') w.planeStrip = baan.baan;
    else if (baan.soort === 'nood') w.planeStrip = makeStrip({ x: baan.veld.x - Math.cos(baan.veld.heading) * baan.veld.lengte / 2, y: baan.veld.y - Math.sin(baan.veld.heading) * baan.veld.lengte / 2, heading: baan.veld.heading, length: baan.veld.lengte, width: baan.veld.breed });
    else w.planeStrip = null;
  }
  g.marks = bouwMarkeringen(w, baan);
  prewarmStreamAt(baan.start.x, baan.start.y, 8);
  const d0 = R.doel(les, baan, g.st, makeEnv(w));
  if (d0) prewarmStreamAt(d0.x, d0.y, 8);
  steekIn(w, v);
  const s = baliePlek(w); // de instructeur blijft bij de balie waar de les begon, niet op het platform
  w.companionHold = { x: s.x, y: s.y, face: 0 };
  menuSluit();
  gameUi.showCard(w, { kind: 'tip', kicker: R.INSTRUCTEUR, title: les.titel, body: fitCard(R.LIJNEN[id].uitleg), duration: 10, key: 'vliegschool-' + id, voice: false }); // #622: hooguit veertien woorden
  return true;
}

// --- het einde van een les --------------------------------------------------------------------------------------------------
function opruimen(w, { naarSchool = true } = {}) {
  const g = game;
  if (!g) return;
  if (g.marks) ruimMarkeringenOp(g.marks);
  const v = g.v;
  const p = hoofdspeler(w);
  if (v) {
    v.driver = null; v.passenger = null;
    const i = w.vehicles.indexOf(v);
    if (i >= 0) w.vehicles.splice(i, 1);
    if (p.inVehicle === v) p.inVehicle = null;
  }
  if (g.vorigeStrip !== undefined && g.les && g.les.kist === 'vliegtuig') w.planeStrip = g.vorigeStrip;
  if (naarSchool) {
    const s = baliePlek(w); // terug bij de balie, waar de speler de les begon
    p.x = s.x; p.y = s.y; p.vx = p.vy = 0; p.z = 0; p.vz = 0; p.speed = 0; p.moving = false;
    p.gz = groundAt(w.map)(s.x, s.y);
    p.angle = 0;
    p.water = null; p.swimming = false; p.climb = null;
    w.camYaw = p.angle;
  }
  w.companionHold = null;
  releaseCamera(w); // whoever holds it: this module only ends a camera, it never claims one (camerahouder.js)
  w.input.reset();
  g.v = null; g.marks = null; g.les = null; g.baan = null; g.st = null;
}

function eindig(w, { afgebroken = false } = {}) {
  const g = game;
  if (!g) return;
  if (g.fase === 'menu' || !g.les) { sluitAlles(w); return; }
  const les = g.les, baan = g.baan, st = g.st;
  const stand = cleanDifficulty(getSettings().difficulty);
  const uit = R.beoordeel(les, baan, st, stand);
  const eerder = besteMedaille(les.id);
  let geld = 0, rec = null, betaal = null;
  if (!afgebroken) {
    rec = recordChallengeResult(w, difficultyRecordKey(stand, recId(les.id)), { value: uit.punten, medal: uit.medaille });
    recordStat(w, 'vliegschoolLessen');
    const b = R.beloning(uit.medaille, eerder);
    betaal = b;
    if (uit.medaille > 0) {
      geld = loopbaanVerdien(w, 'lucht', b.geld, { xp: b.xp, n: 1, uniek: 'vliegschool-' + les.id, rubriek: 'Overig inkomsten' });
      unlockAchievement(w, 'vlieg_geslaagd');
      if (uit.medaille === 3) unlockAchievement(w, 'vlieg_goud');
      // G16: het brevet ontgrendelt korting op een eigen helikopter (shops.js); dat zeggen we één keer, als het brevet nieuw is
      if (R.LES_IDS.every((x) => x === les.id ? true : besteMedaille(x) > 0) && unlockAchievement(w, 'vlieg_brevet')) w.addMessage(R.BREVET_MELDING, 8, { kind: 'tip', key: 'vlieg-brevet' });
    } else loopbaanTel(w, 'lucht', { n: 0, xp: 2 }); // #1460: een gezakte les geeft een beetje ervaring, maar telt niet als klus (Duizendpoot)
  }
  opruimen(w);
  const regels = [...uit.regels];
  if (uit.medaille) regels.push(['Medaille', medailleBedrag('vliegschool', uit.medaille, { geld, xp: betaal ? betaal.xp : 0, eerste: !afgebroken && uit.medaille > eerder }).tekst]); // #672: bedrag en punten erbij
  if (rec && rec.newBest) regels.push(['Record', 'Nieuw!']);
  const zin = uit.medaille === 3 ? R.LIJNEN.eind.goud : uit.medaille === 2 ? R.LIJNEN.eind.zilver : uit.medaille === 1 ? R.LIJNEN.eind.brons : R.LIJNEN.eind.geen;
  if (afgebroken) w.addMessage('Les gestopt', 2.5);
  else gameUi.showBanner({ kind: uit.medaille ? 'pass' : 'fail', title: uit.medaille === 3 ? 'GOUD IN DE LUCHT' : uit.medaille ? les.titel.toUpperCase() + ' GEHAALD' : 'NOG EVEN OEFENEN', reason: uit.medaille ? `${R.INSTRUCTEUR}: ${zin[Math.floor(Math.random() * zin.length)]}` : (uit.reden ? `${uit.reden}. ${zin[0]}` : zin[0]), reward: geld, stats: regels });
  game.fase = 'menu';
  menu.kist = les.kist;
  menu.cursor = R.lessenVan(les.kist).findIndex((l) => l.id === les.id);
  openMenu(w);
}

// De gast zonder host (golf 4, audit B1): een les die de host niet meer afmaakt, stopt hier lokaal; het toestel was van de host en is weg.
function gastReset(w) {
  if (!game || !(game.fase === 'gvlucht' || game.fase === 'wacht')) return;
  if (game.marks) ruimMarkeringenOp(game.marks);
  game.marks = null; game.les = null; game.baan = null; game.st = null;
  game.fase = 'menu';
  w.coopVliegVraag = null;
  sluitAlles(w);
  w.addMessage('De les is gestopt: de verbinding met de groep is weg', 3.5);
}
registreerGastReset('vliegschool', gastReset);

function sluitAlles(w) {
  if (!game) return;
  if (w.coopRole === 'client' && (game.fase === 'gvlucht' || game.fase === 'wacht') && w.coopVliegVraag) w.coopVliegVraag({ a: 'stop' });
  // midden in een les (een geladen spel, een respawn): eerst het toestel weg en de speler terug op de grond bij de balie
  if (game.fase !== 'menu' && game.les) opruimen(w);
  else opruimen(w, { naarSchool: false });
  game = null;
  menuSluit();
  if (board) board.hide();
  w.activityGame = null;
}

// --- het menu ---------------------------------------------------------------------------------------------------------------
function openMenu(w) {
  if (!board) board = createBoard('vliegschool');
  board.show();
  w.companionHold = w.companionHold || (() => { const s = baliePlek(w); return { x: s.x, y: s.y, face: 0 }; })();
}
function menuSluit() { /* het bord blijft staan voor het vliegen */ }

const medaljeTekst = (m) => (m ? '★'.repeat(m) : '');
function tekenMenu() {
  if (!board || !game || game.fase !== 'menu') return;
  if (!menu.kist) {
    const s = stand_van_zaken();
    board.set({
      row: `<span>${R.INSTRUCTEUR}: moi, welkom! Kies een toestel</span><span>Lessen gehaald <b>${s.gehaald}/${s.totaal}</b></span>`,
      cells: [{ t: '1 Vliegtuig', key: '1', cls: 'on' }, { t: '2 Helikopter', key: '2', cls: 'on' }],
      flash: '', help: `${key('1')} ${key('2')} of ${key('A')} ${key('D')} kiezen · ${key('BACKSPACE')} sluiten`,
    });
    return;
  }
  const lessen = R.lessenVan(menu.kist);
  const les = lessen[menu.cursor] || lessen[0];
  const m = besteMedaille(les.id);
  const r = getChallengeRecord(recKey(les.id));
  board.set({
    row: `<span><b>${les.titel}</b> · ${les.kort}</span>${r && r.best != null ? `<span>Beste <b>${Math.round(r.best)}</b> punten</span>` : ''}${m ? `<span>${R.MEDAL_NAMEN[m]}</span>` : ''}`,
    // #622: korte cellen (nummer + stempel) zodat tien lessen op 1280x720 leesbaar blijven; het rapport staat ernaast.
    cells: lessen.map((l, i) => ({ t: `${i + 1} ${medaljeTekst(besteMedaille(l.id))}`.trim(), key: i < 9 ? String(i + 1) : '', cls: i === menu.cursor ? 'on' : besteMedaille(l.id) ? 'good' : '' })),
    extra: `<span class="vs-groep">${menu.kist === 'vliegtuig' ? 'Vliegtuig' : 'Helikopter'} · lessen 1-${lessen.length}</span><span class="vs-rapport">Rapport: ${les.titel} · stempel: ${m ? ['', 'brons', 'zilver', 'goud'][m] : 'open'}</span>`,
    flash: game.melding || '',
    bad: !!game.melding,
    help: `${key('1')}-${key(String(Math.min(9, lessen.length)))} of ${key('A')}${key('D')} en ${key('ENTER')} kiezen · ${key('BACKSPACE')} terug`,
  });
}
const korteNaam = (l) => ({ ringen: 'Ringen', landen: 'Landen', water: 'Water', slalom: 'Slalom', nood: 'Nood', opening: 'Opening', hoveren: 'Hoveren', opstijgen: 'Opstijgen', peiling: 'Bochten', rondje: 'Rondje', plek: 'Plek' }[l.soort] || ({ 'vt-recht': 'Recht', 'vt-hoogte': 'Hoogte', 'hk-vooruit': 'Voren' }[l.id]) || l.titel);

function updateMenu(w, dt) {
  const g = game, input = w.input;
  if (g.melding) { g.meldingT -= dt; if (g.meldingT <= 0) g.melding = ''; }
  if (stopPressed(input)) { if (menu.kist) { menu.kist = null; menu.cursor = 0; } else sluitAlles(w); return; }
  const pressed = (k) => { if (input.wasPressed(k)) { input.consume(k); return true; } return false; };
  if (!menu.kist) {
    // met een controller zijn er geen cijfers: links is het vliegtuig, rechts de helikopter
    if (pressed('1') || pressed('a') || pressed('arrowleft')) { menu.kist = 'vliegtuig'; menu.cursor = 0; }
    else if (pressed('2') || pressed('d') || pressed('arrowright')) { menu.kist = 'heli'; menu.cursor = 0; }
    return;
  }
  const lessen = R.lessenVan(menu.kist);
  for (let i = 0; i < Math.min(9, lessen.length); i++) {
    if (pressed(String(i + 1))) { menu.cursor = i; return startMelding(w, lessen[i]); }
  }
  if (pressed('a') || pressed('arrowleft')) menu.cursor = (menu.cursor + lessen.length - 1) % lessen.length;
  else if (pressed('d') || pressed('arrowright')) menu.cursor = (menu.cursor + 1) % lessen.length;
  else if (pressed('enter') || pressed(' ') || pressed('e')) startMelding(w, lessen[menu.cursor]);
}
function startMelding(w, les) {
  if (w.coopRole === 'client') { startLes(w, les.id); return; }
  const env = makeEnv(w);
  const why = plekken ? R.beschikbaar(les, env) : 'De lesplekken laden nog';
  if (why) { game.melding = why; game.meldingT = 3; return; }
  startLes(w, les.id);
}

// --- vliegen -------------------------------------------------------------------------------------------------------------------
function monster(w, g) {
  const v = g.v, map = w.map;
  const surf = surfaceZ(map, v.x, v.y);
  const plane = !!v.isPlane;
  const speed = plane ? v.speed : Math.hypot(v.vx || 0, v.vy || 0);
  let touchdown = null;
  if (plane) { if (v.plane && v.plane.landing) touchdown = v.plane.landing; }
  else if (v.onGround && !g.vorigOnGround && v.surfaceKind !== 'water') touchdown = v.health >= (g.hp0 === undefined ? v.health : g.hp0) - 1 ? 'zacht' : 'hard';
  g.vorigOnGround = !!v.onGround;
  const strip = plane ? (g.baan.soort === 'landen' ? g.baan.baan : (v.lesStrip !== undefined ? v.lesStrip : w.planeStrip)) : null;
  return {
    x: v.x, y: v.y, z: v.z, agl: v.z - surf, speed, vz: v.vz || 0, heading: v.angle, onGround: !!v.onGround,
    // #1460: ook een kapotte heli is mislukt ('Hard neergekomen' was dode tekst: crashed was voor de heli altijd false)
    touchdown, crashed: !!(v.wrecked || (plane && v.plane && v.plane.crashed)), opBaan: strip ? strip.contains(v.x, v.y) : false,
  };
}

function updateVlucht(w, dt) {
  const g = game, p = hoofdspeler(w), v = g.v;
  if (stopPressed(w.input)) { eindig(w, { afgebroken: true }); return; }
  if (p.inVehicle !== v || !w.vehicles.includes(v)) { eindig(w, { afgebroken: true }); return; }
  if (g.fase === 'intro') {
    g.t += dt;
    // het toestel hangt stil tot de tegels er zijn
    const s = g.baan.start;
    if (v.isPlane) { v.plane.x = s.x; v.plane.y = s.y; v.plane.z = s.z; v.plane.speed = s.speed; v.plane.vz = 0; v.x = s.x; v.y = s.y; v.z = s.z; }
    else { v.x = s.x; v.y = s.y; v.z = s.z; v.vx = v.vy = v.vz = 0; v.speed = 0; v.onGround = false; v.rotor = 1; }
    g.flash = { t: 1, text: `Over ${Math.max(0, Math.ceil(INTRO_S - g.t))}...` };
    if (g.t >= INTRO_S) { g.fase = 'vlieg'; g.t = 0; g.flash = null; if (v.isPlane) { v.plane.speed = s.speed; } }
    return;
  }
  const assist = { widen: assistGate({ r: 1, lo: 0, hi: 0 }).r, timeK: assistTime(100) / 100 };
  if (!v.isPlane) { v.health = Math.max(v.health, SCHOOL_HEALTH - 150); g.hp0 = v.health; } // de school betaalt een stuk rotor
  if (v.isPlane && g.baan.gas && v.planeCtl) v.planeCtl.thr = Math.min(v.planeCtl.thr, g.baan.gas);
  p.update(dt, w);
  if (p.inVehicle !== v) { eindig(w, { afgebroken: true }); return; }
  if (v.isPlane && g.baan.gas && v.planeCtl) v.planeCtl.thr = Math.min(v.planeCtl.thr, g.baan.gas);
  const c = monster(w, g);
  // een crash is van de school: het toestel is zo weer heel, de les is voorbij
  if (v.isPlane && (v.wrecked || v.plane.crashed)) { v.plane.crashed = false; v.wrecked = false; v.health = SCHOOL_HEALTH; v.plane.speed = 0; v.speed = 0; }
  g.t += dt;
  const ev = R.stap(g.les, g.baan, g.st, c, dt, assist);
  for (const e of ev) meld(w, g, e);
  kleurRingen(g);
  if (g.st.fase !== 'vlieg') eindig(w);
}

function meld(w, g, e) {
  const lijnen = R.LIJNEN[g.les.id] || {};
  const echt = e.i !== undefined && e.i >= 0;
  const zeg = (arr) => { g.nLijn = (g.nLijn || 0) + 1; const l = arr && arr.length ? arr[g.nLijn % arr.length] : ''; return l ? `${e.tekst} · ${R.INSTRUCTEUR_KORT}: ${l}` : e.tekst; };
  if (e.k === 'goed') { g.flash = { t: 2.6, text: echt ? zeg(lijnen.goed) : e.tekst }; if (echt) g.gehad[e.i] = 'goed'; }
  else if (e.k === 'fout') { g.flash = { t: 2.8, text: echt ? zeg(lijnen.fout) : e.tekst, bad: true }; if (echt) g.gehad[e.i] = 'fout'; }
  else if (e.k === 'info') g.flash = { t: 2.5, text: e.tekst };
  else if (e.k === 'mislukt') g.flash = { t: 3, text: e.tekst, bad: true };
}

// --- het bord tijdens het vliegen ----------------------------------------------------------------------------------------------
function tekenVlucht(w, dt) {
  const g = game;
  if (!g || !board) return;
  if (g.flash && (g.flash.t -= dt) <= 0) g.flash = null;
  const les = g.les, baan = g.baan, st = g.st;
  const rij = R.bordRij(les, baan, st).map(([k, val]) => `<span>${k} <b>${val}</b></span>`);
  const d = R.doel(les, baan, st, makeEnv(w));
  if (d && g.v) {
    const dist = Math.round(Math.hypot(d.x - g.v.x, d.y - g.v.y));
    const dh = R.hoekVerschil(Math.atan2(d.y - g.v.y, d.x - g.v.x), g.v.angle);
    const kant = Math.abs(dh) < 0.2 ? 'recht vooruit' : dh > 0 ? 'rechts' : 'links'; // +hoek is rechtsom (zoals hudgps.js; D rolt naar +hoek)
    rij.push(`<span>${d.label} <b>${dist} m · ${kant}</b></span>`);
  }
  // #622: alleen de toetsen van deze les, geen acht keycaps.
  const hulp = les.kist === 'vliegtuig'
    ? `${key('W')}${key('S')} gas · ${key('A')}${key('D')} rollen · ${key('SPATIE')}${key('CTRL')} neus op/neer · ${key('BACKSPACE')} stoppen`
    : `${key('W')}${key('S')} gas · ${key('A')}${key('D')} draaien · ${key('SPATIE')}${key('CTRL')} omhoog/omlaag · ${key('BACKSPACE')} stoppen`;
  board.set({ row: rij.join(''), flash: g.flash ? g.flash.text : '', bad: !!(g.flash && g.flash.bad), help: hulp });
}

// --- Samen spelen (#1568): elke speler volgt de lessen --------------------------------------------------------------------------
// Een gast kiest zijn les in zijn eigen menu (zelfde bord, zijn eigen medailles en records) en vraagt hem aan bij de gastheer. De gastheer
// heeft de wereld: hij zet een eigen lesvliegtuig of -heli voor die gast neer (maakKist), zet hem erin (bestuurInstappenIn, zijn eigen
// besturing loopt via coopbestuur.js) en beoordeelt de les met dezelfde regels (vliegschoolrules.js), per speler (gastSessies). De gast
// krijgt het bord, de baan voor de markeringen en uiteindelijk de uitslag; medaille, record, geld en loopbaan zijn van hemzelf. Wie het
// spel opende kan tegelijk zijn eigen les doen (game); de sessies delen alleen w.planeStrip.
const gastSessies = new Map(); // slot -> sessie van de gastheerkant
const GAST_HUD_S = 0.2;
export const gastLesActief = (slot) => gastSessies.has(slot);
export const gastSessie = (slot) => gastSessies.get(slot) || null; // voor de gasttest
export const gastFase = () => (game ? game.fase : null) || null; // idem: de fase van het eigen menu of de eigen les
const gastNaar = (w, slot, body) => { if (w.coopVliegNaar) w.coopVliegNaar(slot, body); };

// De baan als gewone data voor het net; een strip (planecontrol.js makeStrip) heeft methoden en wordt aan de ontvangende kant herbouwd.
export const baanNaarNet = (b) => JSON.parse(JSON.stringify(b));
export function baanUitNet(o) {
  if (Array.isArray(o)) return o.map(baanUitNet);
  if (o && typeof o === 'object') {
    for (const k of Object.keys(o)) o[k] = baanUitNet(o[k]);
    if (typeof o.heading === 'number' && typeof o.length === 'number' && typeof o.width === 'number' && typeof o.x === 'number' && typeof o.y === 'number' && !o.contains) return makeStrip(o);
  }
  return o;
}
function stripVoorBaan(les, baan) {
  if (les.kist !== 'vliegtuig') return null;
  if (baan.soort === 'landen' || baan.soort === 'opstijgen') return baan.baan;
  if (baan.soort === 'nood') return makeStrip({ x: baan.veld.x - Math.cos(baan.veld.heading) * baan.veld.lengte / 2, y: baan.veld.y - Math.sin(baan.veld.heading) * baan.veld.lengte / 2, heading: baan.veld.heading, length: baan.veld.lengte, width: baan.veld.breed });
  return null;
}

// Gastheer: een gast vraagt een les aan ({ a: 'start', id, d: stand } of { a: 'stop' }, coopnet.js 'vlieg').
export function gastVerzoek(w, slot, b) {
  if (!b || !(slot > 0)) return false;
  if (b.a === 'stop') { if (gastSessies.has(slot)) gastEindig(w, slot, true); return true; }
  if (b.a === 'start' && typeof b.id === 'string') return gastStartLes(w, slot, b.id, b.d);
  return false;
}

function gastStartLes(w, slot, id, stand) {
  const les = R.lesVan(id);
  const nee = (tekst) => { gastNaar(w, slot, { a: 'nee', tekst }); return false; };
  if (!les || !w.vehicles || gastSessies.has(slot)) return false;
  if (!plekken) return nee('De lesplekken laden nog, een momentje');
  const env = makeEnv(w);
  const why = R.beschikbaar(les, env);
  if (why) return nee(why);
  const baan = R.bouwBaan(les, env);
  if (!baan) return nee('Deze les kan hier niet');
  const v = maakKist(w, les, baan);
  const r = bestuurInstappenIn(w, slot, v);
  if (!r || !r.gedaan || v.coopBestuurder !== slot) {
    const i = w.vehicles.indexOf(v); if (i >= 0) w.vehicles.splice(i, 1);
    return nee('Instappen lukt nu niet, probeer het zo nog eens');
  }
  const g = { slot, les, baan, st: R.nieuweStaat(les, baan), v, fase: 'intro', t: 0, gehad: [], flash: null, vorigOnGround: false, stand: cleanDifficulty(stand), zend: 0, nLijn: 0 };
  g.strip = stripVoorBaan(les, baan);
  if (les.kist === 'vliegtuig') v.lesStrip = g.strip; // de baan hoort bij dit toestel, niet bij de wereld: twee lessen tegelijk wisselen elkaar niet uit (#1607, audit B7)
  gastSessies.set(slot, g);
  const d0 = R.doel(les, baan, g.st, makeEnv(w));
  if (d0) prewarmStreamAt(d0.x, d0.y, 8);
  gastNaar(w, slot, { a: 'start', id: les.id, baan: baanNaarNet(baan) });
  return true;
}

function gastEindig(w, slot, afgebroken) {
  const g = gastSessies.get(slot);
  if (!g) return;
  gastSessies.delete(slot);
  const uit = afgebroken ? null : R.beoordeel(g.les, g.baan, g.st, g.stand);
  bestuurLos(w, slot); // de stoel komt vrij; het lesvliegtuig is van de school en verdwijnt
  const i = w.vehicles.indexOf(g.v); if (i >= 0) w.vehicles.splice(i, 1);
  g.v.driver = null; g.v.passenger = null; g.v.coopBestuurder = null;
  const f = lichaamVan(w, slot);
  if (f && w.map) { const s = baliePlek(w); f.x = s.x; f.y = s.y; f.vx = f.vy = 0; f.z = 0; f.gz = groundAt(w.map)(s.x, s.y); }
  gastNaar(w, slot, { a: 'eind', id: g.les.id, afgebroken: !!afgebroken, uit: uit ? { punten: uit.punten, medaille: uit.medaille, regels: uit.regels, reden: uit.reden || '' } : null });
}

// De gastheer stuurt het bord: de rij met cijfers en de laatste flits, met de stand van de ringen voor de kleuren.
function gastBord(w, g) {
  const rij = R.bordRij(g.les, g.baan, g.st).map(([k, val]) => `<span>${k} <b>${val}</b></span>`);
  const d = R.doel(g.les, g.baan, g.st, makeEnv(w));
  if (d && g.v) {
    const dist = Math.round(Math.hypot(d.x - g.v.x, d.y - g.v.y));
    const dh = R.hoekVerschil(Math.atan2(d.y - g.v.y, d.x - g.v.x), g.v.angle);
    rij.push(`<span>${d.label} <b>${dist} m · ${Math.abs(dh) < 0.2 ? 'recht vooruit' : dh > 0 ? 'rechts' : 'links'}</b></span>`);
  }
  return rij.join('');
}

// Gastheer, elk beeld: elke lopende gastles een stap (zoals updateVlucht, maar het toestel wordt gevlogen door de besturing van de gast).
function gastTick(w, dt) {
  for (const [slot, g] of [...gastSessies]) {
    const v = g.v, f = lichaamVan(w, slot);
    if (!f || f.inVeh !== v || !w.vehicles.includes(v)) { gastEindig(w, slot, true); continue; } // uitgestapt, weggevallen of het toestel is weg
    if (g.fase === 'intro') {
      g.t += dt;
      const s = g.baan.start;
      if (v.isPlane) { v.plane.x = s.x; v.plane.y = s.y; v.plane.z = s.z; v.plane.speed = s.speed; v.plane.vz = 0; v.x = s.x; v.y = s.y; v.z = s.z; }
      else { v.x = s.x; v.y = s.y; v.z = s.z; v.vx = v.vy = v.vz = 0; v.speed = 0; v.onGround = false; v.rotor = 1; }
      g.flash = { t: 1, text: `Over ${Math.max(0, Math.ceil(INTRO_S - g.t))}...` };
      if (g.t >= INTRO_S) { g.fase = 'vlieg'; g.t = 0; g.flash = null; if (v.isPlane) v.plane.speed = s.speed; }
    } else {
      const assist = { widen: assistGate({ r: 1, lo: 0, hi: 0 }).r, timeK: assistTime(100) / 100 };
      if (!v.isPlane) { v.health = Math.max(v.health, SCHOOL_HEALTH - 150); g.hp0 = v.health; }
      if (v.isPlane && g.baan.gas && v.planeCtl) v.planeCtl.thr = Math.min(v.planeCtl.thr, g.baan.gas);
      const c = monster(w, g);
      if (v.isPlane && (v.wrecked || v.plane.crashed)) { v.plane.crashed = false; v.wrecked = false; v.health = SCHOOL_HEALTH; v.plane.speed = 0; v.speed = 0; }
      g.t += dt;
      for (const e of R.stap(g.les, g.baan, g.st, c, dt, assist)) meld(w, g, e);
      if (g.st.fase !== 'vlieg') { gastEindig(w, slot, false); continue; }
    }
    if (g.flash && (g.flash.t -= dt) <= 0) g.flash = null;
    g.zend -= dt;
    if (g.zend <= 0) {
      g.zend = GAST_HUD_S;
      gastNaar(w, slot, { a: 'hud', fase: g.fase, row: g.fase === 'vlieg' ? gastBord(w, g) : '', flash: g.flash ? g.flash.text : '', bad: !!(g.flash && g.flash.bad), i: g.st.i | 0, gehad: g.gehad.map((x) => (x === 'goed' ? 1 : x === 'fout' ? 2 : 0)) });
    }
  }
}

// Gast: wat de gastheer meldt. 'start' zet de baan en de markeringen, 'hud' het bord, 'eind' de uitslag (met de beloning in je eigen save).
export function gastBericht(w, b) {
  if (!b || typeof b !== 'object') return false;
  worldRef = w;
  if (!game) game = { fase: 'menu', les: null, melding: '', meldingT: 0 };
  const g = game;
  if (b.a === 'nee') { g.fase = 'menu'; g.melding = String(b.tekst || '').slice(0, 80); g.meldingT = 3; return true; }
  if (b.a === 'start') {
    const les = R.lesVan(b.id);
    if (!les || !b.baan) { g.fase = 'menu'; return false; }
    if (g.marks) ruimMarkeringenOp(g.marks);
    g.les = les; g.baan = baanUitNet(b.baan); g.st = { i: 0 }; g.gehad = []; g.row = ''; g.flash = null; g.fase = 'gvlucht'; g.hint = '';
    g.marks = bouwMarkeringen(w, g.baan);
    gameUi.showCard(w, { kind: 'tip', kicker: R.INSTRUCTEUR, title: les.titel, body: fitCard(R.LIJNEN[les.id].uitleg), duration: 10, key: 'vliegschool-' + les.id, voice: false });
    return true;
  }
  if (!g.les) return false;
  if (b.a === 'hud') {
    g.row = typeof b.row === 'string' ? b.row.slice(0, 600) : '';
    g.flash = b.flash ? { t: 1, text: String(b.flash).slice(0, 160), bad: !!b.bad } : null;
    g.st.i = b.i | 0;
    g.gehad = Array.isArray(b.gehad) ? b.gehad.map((x) => (x === 1 ? 'goed' : x === 2 ? 'fout' : undefined)) : [];
    kleurRingen(g);
    return true;
  }
  if (b.a === 'eind') {
    const les = g.les;
    if (g.marks) ruimMarkeringenOp(g.marks);
    g.marks = null; g.les = null; g.baan = null; g.st = null; g.row = ''; g.flash = null;
    g.fase = 'menu'; menu.kist = les.kist; menu.cursor = Math.max(0, R.lessenVan(les.kist).findIndex((l) => l.id === les.id));
    if (!b.afgebroken && b.uit) gastUitslag(w, les, b.uit); else w.addMessage('Les gestopt', 2.5);
    openMenu(w);
    return true;
  }
  return false;
}

// Gast: de beloning van een les in je eigen save, zoals eindig() dat solo doet.
function gastUitslag(w, les, uit) {
  const stand = cleanDifficulty(getSettings().difficulty);
  const eerder = besteMedaille(les.id);
  const rec = recordChallengeResult(w, difficultyRecordKey(stand, recId(les.id)), { value: uit.punten, medal: uit.medaille });
  recordStat(w, 'vliegschoolLessen');
  const b = R.beloning(uit.medaille, eerder);
  let geld = 0;
  if (uit.medaille > 0) {
    geld = loopbaanVerdien(w, 'lucht', b.geld, { xp: b.xp, n: 1, uniek: 'vliegschool-' + les.id, rubriek: 'Overig inkomsten' });
    unlockAchievement(w, 'vlieg_geslaagd');
    if (uit.medaille === 3) unlockAchievement(w, 'vlieg_goud');
    if (R.LES_IDS.every((x) => x === les.id ? true : besteMedaille(x) > 0) && unlockAchievement(w, 'vlieg_brevet')) w.addMessage(R.BREVET_MELDING, 8, { kind: 'tip', key: 'vlieg-brevet' });
  } else loopbaanTel(w, 'lucht', { n: 0, xp: 2 });
  const regels = [...(uit.regels || [])];
  if (uit.medaille) regels.push(['Medaille', medailleBedrag('vliegschool', uit.medaille, { geld, xp: b.xp, eerste: uit.medaille > eerder }).tekst]);
  if (rec && rec.newBest) regels.push(['Record', 'Nieuw!']);
  const zin = uit.medaille === 3 ? R.LIJNEN.eind.goud : uit.medaille === 2 ? R.LIJNEN.eind.zilver : uit.medaille === 1 ? R.LIJNEN.eind.brons : R.LIJNEN.eind.geen;
  gameUi.showBanner({ kind: uit.medaille ? 'pass' : 'fail', title: uit.medaille === 3 ? 'GOUD IN DE LUCHT' : uit.medaille ? les.titel.toUpperCase() + ' GEHAALD' : 'NOG EVEN OEFENEN', reason: uit.medaille ? `${R.INSTRUCTEUR}: ${zin[0]}` : (uit.reden ? `${uit.reden}. ${zin[0]}` : zin[0]), reward: geld, stats: regels });
}

// Gast: het bord tijdens de les (de gastheer rekent, de gast vliegt) en de stoptoets.
function updateGastVlucht(w, dt) {
  const g = game;
  if (g.fase === 'wacht') { // de gastheer antwoordt met 'start' of 'nee'; zonder antwoord terug naar het menu
    g.wachtT -= dt;
    if (g.wachtT <= 0 || stopPressed(w.input)) { g.fase = 'menu'; g.melding = g.wachtT <= 0 ? 'Geen antwoord, probeer het opnieuw' : ''; g.meldingT = 3; }
    return;
  }
  if (stopPressed(w.input)) { if (w.coopVliegVraag) w.coopVliegVraag({ a: 'stop' }); else gastReset(w); } // zonder verbinding sluit Backspace de les lokaal (audit B1)
}
function tekenGastVlucht(w, dt) {
  const g = game;
  if (!g || !board) return;
  if (g.fase === 'wacht') { board.set({ row: '<span>Je les wordt klaargezet.</span>', flash: '', help: '' }); return; }
  if (g.flash && (g.flash.t -= dt) <= 0) g.flash = null;
  const les = g.les;
  const hulp = les.kist === 'vliegtuig'
    ? `${key('W')}${key('S')} gas · ${key('A')}${key('D')} rollen · ${key('SPATIE')}${key('CTRL')} neus op/neer · ${key('BACKSPACE')} stoppen`
    : `${key('W')}${key('S')} gas · ${key('A')}${key('D')} draaien · ${key('SPATIE')}${key('CTRL')} omhoog/omlaag · ${key('BACKSPACE')} stoppen`;
  board.set({ row: g.row || '', flash: g.flash ? g.flash.text : '', bad: !!(g.flash && g.flash.bad), help: hulp });
}

// De haken voor coopnet.js (de gastheer luistert naar verzoeken, de gast naar berichten); elk beeld gezet, want de wereld kan wisselen.
function zetGastHaken(w) {
  w.coopVliegVerzoek = (slot, b) => gastVerzoek(w, slot, b);
  w.coopVliegBericht = (b) => gastBericht(w, b);
}

// --- de activiteit ----------------------------------------------------------------------------------------------------------------
function start(w) {
  if (game) return false;
  worldRef = w;
  laadPlekken();
  game = { fase: 'menu', les: null, melding: '', meldingT: 0 };
  menu = { kist: null, cursor: 0 };
  const p = hoofdspeler(w);
  if (p.inVehicle && p.exitVehicle) p.exitVehicle(w.map, w);
  openMenu(w);
  w.input.reset();
  return true;
}

function glyph(ctx) {
  ctx.fillStyle = '#f2ede0';
  ctx.beginPath();
  ctx.moveTo(0, -3.6); ctx.lineTo(0.8, -1.4); ctx.lineTo(3.6, 0.6); ctx.lineTo(3.6, 1.6); ctx.lineTo(0.8, 0.8);
  ctx.lineTo(0.6, 2.6); ctx.lineTo(1.8, 3.4); ctx.lineTo(1.8, 4); ctx.lineTo(0, 3.5); ctx.lineTo(-1.8, 4); ctx.lineTo(-1.8, 3.4);
  ctx.lineTo(-0.6, 2.6); ctx.lineTo(-0.8, 0.8); ctx.lineTo(-3.6, 1.6); ctx.lineTo(-3.6, 0.6); ctx.lineTo(-0.8, -1.4);
  ctx.closePath(); ctx.fill();
}

export const VLIEGSCHOOL = standActivity({
  id: 'vliegschool',
  name: 'Vliegschool De Windwijzer',
  label: 'Vliegschool',
  note: 'vliegschool op Eelde: lessen voor het vliegtuig en de helikopter, met medailles',
  accent: ACCENT,
  stand: () => baliePlek(),
  origin: () => baliePlek(),
  useRadius: 3.4,
  labelRadius: 220,
  sub: 'Twintig lessen met vliegtuig en helikopter · gratis',
  hint: 'Loop naar de balie bij de ingang en druk {E}',
  ubboSub: 'vlieglessen met het vliegtuig en de helikopter, gratis',
  where: 'de vliegschool bij Rotor Roelf op Eelde',
  recText,
  glyph,
  isActive: () => !!game,
  start,
  quit: (w) => { if (game) sluitAlles(w); },
  update: (dt, w) => {
    if (!game) return;
    if (game.fase === 'menu') updateMenu(w, dt); else if (game.fase === 'wacht' || game.fase === 'gvlucht') updateGastVlucht(w, dt); else updateVlucht(w, dt);
  },
  gastBestuurt: () => !!game && (game.fase === 'gvlucht' || game.fase === 'wacht'), // een gast in zijn les: zijn invoer is voor het toestel
  tick(dt, w) {
    worldRef = w;
    zetGastHaken(w);
    if (!plekken) laadPlekken();
    updateBalie(w);
    if (gastSessies.size && w.coopRole !== 'client') gastTick(w, dt);
    if (!game) return;
    if (game.fase === 'menu') tekenMenu(); else if (game.fase === 'wacht' || game.fase === 'gvlucht') tekenGastVlucht(w, dt); else tekenVlucht(w, dt);
  },
  camera: () => {},
  debug: (w) => {
    worldRef = w;
    return {
      spot: () => ({ ...stand() }),
      lesSpot: () => ({ ...lesPlek() }),
      lessen: () => R.LES_IDS.slice(),
      geladen: () => !!plekken,
      start: (id) => { if (!game) start(w); if (!id) return !!game; menu.kist = (R.lesVan(id) || {}).kist || null; return startLes(w, id); },
      state: () => {
        if (!game) return null;
        if (game.fase === 'menu' || !game.les) return { fase: 'menu', kist: menu.kist };
        const c = monster(w, { ...game, vorigOnGround: true });
        return { fase: game.fase, les: game.les.id, st: { ...game.st, p: undefined }, baan: game.baan, c, soort: game.baan.soort };
      },
      finish: () => { if (!game || !game.st || game.fase === 'menu') return false; game.st.fase = 'klaar'; game.st.goed = 99; eindig(w); return true; },
      quit: () => { if (!game) return false; sluitAlles(w); return true; },
      status: () => ({ stand: stand_van_zaken() }),
    };
  },
});


