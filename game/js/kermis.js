import { claimCamera, releaseCamera } from './camerahouder.js';
import { noteMoney } from './finance.js'; // #1460: elke post met een naam in het kasboek
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { volgendeTredeRij } from './medalrules.js';
import { getSettings } from './settings.js';
import { cleanDifficulty, difficultyRecordKey, scaleTimeLimit, scaleTimeLimitHelp, scaleTarget } from './difficulty.js'; // #800
import { toonStartkaart } from './startkaart.js';
import { canvasTex } from './canvastex.js';
import { bumperCarGeometry, bumperCarMaterial } from './bumpercar3d.js';
import { getScene, disposeObject } from './scene3d.js';
import { buildPersonMesh, animatePersonWalk, seatPerson, seatedY, TAMMO_APPEARANCE, ANITA_APPEARANCE } from './models3d_people.js';
import { showBanner } from './cinematics.js';
import { pushAudioEvent } from './pedgeom.js';
import { sfxLinks } from './latehooks.js';
import { unlockAchievement, recordChallengeResult, getChallengeRecord, recordStat, MEDALS } from './achievements.js';
import { showCard } from './hudcards.js';
import { onthullingScene } from './uitjescene.js';
import { notifyPhone } from './phonefeed.js';
import { spawnFxSpark } from './fx3d.js';
import { addStaticCollider, addProp, removeProp } from './breakables.js';
import { activityBlock, iconDisc } from './activitykit.js';
import { easeStep, mgThema } from './minigamekit.js';
import { simHudTik, simHudPop, uitlegGezien, zetUitlegGezien } from './simhud.js';
import { kermisHudModel, botsPop, UITLEG_ID } from './kermisstatus.js';
import { maakSimKolom, zetSimKolom } from './simkolom3d.js';
import { KERMIS_LINES, BOTS_BUMPED, BOTS_HIT, KERMIS_NEWS, KERMIS_TWINS } from './funlines.js';
import { DURK_LOOK, DOUWE_LOOK } from './storycast.js';
import { isToday } from './calendarday.js';
import { rand } from './rng.js';
import { loopbaanKermisGratis } from './loopbaanlive.js'; // #674: een meester in een werkvak rijdt gratis
import { KERMIS_TENT } from './roadaccess.js';
import { WHEEL_AT, R, AX as WHEEL_AX, N, OMEGA } from './reuzenradrules.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { hoofdspeler } from './players.js';
import { animateActor } from './actoranim.js';
import { stingen } from './sfx/stingen.js';
import { uitslagReactie, publiekAnim, tikReactie } from './kermis_uitslag.js'; // A2: het publiek reageert op de uitslag
import { registreerWedstrijd, zetWedGastHaken, wedNodigUit, wedNuStarten, wedLiveTik, wedHostLiveEind, wedGastVerlaat, wedGastReset } from './multiplayerwedstrijd.js'; // #1581: botsauto's tegen elkaar
import { maakBotsauto, maakBotsautoSpiegel, voerInBotsauto, tikBotsautoSpiegel, tikBotsauto, snapBotsauto, liveBotsauto, medailleVan, RIT_S as ONLINE_RIT_S, steer } from './botsautowedstrijd.js';
import { figuurLook } from './coopplayers.js';
import { euro } from './geldtekst.js';

// Kermis op de Grote Markt. The botsautotent of kermisbaas Jan stands on
// the south side of the square all the time (always open, €3 a ride);
// every evening from 19:00 to 01:00, and all day during the Zomerkermis
// (calendar.js: 21 to 30 augustus), the rest of the kermis joins it: a reuzenrad,
// stalls, coloured lights and a crowd. The ride: 75 s in a
// bumper car against five others (Tammo or Tessa in one of them), points
// for every bump you give, more for a fast one or one in a flank, a combo
// for quick ones in a row. `window.__kermis` debug.

const K = KERMIS_TENT; // (roadaccess.js: the painted bike route keeps off the tent too)
const HU = K.hu, HV = K.hv;
const CAR_R = 0.92;
const RIDE_S = 75;
const PRICE = 3;
const PRIZE = [0, 5, 12, 25];
const MEDAL_AT = [0, 60, 110, 160];
const USE_RADIUS = 2.4;
const DETAIL_M = 230;
// #627: het accent komt uit de ene MG_THEMA-tabel, niet meer uit een tweede hex hier.
const ACCENT = mgThema('kermis').accent;
const WHEEL = WHEEL_AT;
const STALLS = [
  { u: -9, v: -12.5, sign: 'EIERBALLEN', c: 0xc8261e },
  { u: -1.5, v: -12.5, sign: 'SUIKERSPIN', c: 0xe0457a },
  { u: 6, v: -12.5, sign: 'SCHIETTENT', c: 0x2f5f9a },
];
const CAR_COLORS = [0xd8262e, 0x2f6fd0, 0x2fa04a, 0xf2c230, 0x8a3ac8, 0xf07a1e];
const DRIVERS = [
  { name: 'Sjoerdje', shirt: 0x3fa0d0, variant: 'male', age: 'young' },
  { name: 'Trijntje', shirt: 0xe07ab0, variant: 'female', age: 'young' },
  { name: 'Opa Harm', shirt: 0x6a5a48, variant: 'male', age: 'old' },
  { name: 'Lieke', shirt: 0xf2e050, variant: 'female', age: 'adult' },
];

let game = null;
let built = null;
let fair = null;
let crowd = null;
let reactie = null; // de reactie van het publiek op de uitslag van de rit (kermis_uitslag.js)
let reactieT = 0;
let hud = null;
let lodT = 0;
let rides = 0;
let lastKermisDay = -1;
let announced = false;

const C = Math.cos(K.rot), S = Math.sin(K.rot);
const toW = (u, v) => ({ x: K.x + C * u - S * v, y: K.y + S * u + C * v });
const toL = (x, y) => ({ u: (x - K.x) * C + (y - K.y) * S, v: -(x - K.x) * S + (y - K.y) * C });
const BOOTH = toW(-HU - 1.6, 3.2);
const STAND = toW(-HU - 2.8, 0.8);
const JAN = toW(-HU - 1, 2.4);

sfxLinks.kermisPunt = (w) => (kermisOn(w) ? toW(0, 0) : null); // sfx/ambience.js (latehooks.js): het kermisgeluid op afstand

// The kermis frame, for reuzenrad.js: kermis-local (u, v) to map and back, and the frame's turn.
export const kermisFrame = { toW, toL, rot: K.rot };
// where the stalls and the wheel's legs stand (kermis-local to map), for the test of their colliders
export const kermisFairSpots = () => [...STALLS.map((st) => toW(st.u, st.v - 0.3)), ...[-1, 1].flatMap((k) => [-1.3, 1.3].map((sd) => toW(WHEEL.u + k * Math.tan(0.32) * 10, WHEEL.v + sd)))];

// The reuzenrad (reuzenrad.js rides it): its turn angle, or null while the fair is not standing.
export function kermisWheel() {
  return fair && fair.root.visible ? { rot: fair.wheel.rotation.z } : null;
}

// The kermis is in town this evening (or all day in the Zomerkermis).
// Samen spelen (#428): een gast volgt de host (coopextra3d.js); null = zelf bepalen
let kermisOverride = null;
export function setKermisOverride(v) { kermisOverride = v == null ? null : !!v; }
export function kermisOn(w) {
  if (kermisOverride != null) return kermisOverride;
  const h = ((w.clock % 24) + 24) % 24;
  if (h >= 19 || h < 1) return true;
  return isToday('kermis', w);
}

// Footprints the market stalls, clutter and parked cars stay out of.
function reserved(x, y) {
  const l = toL(x, y);
  if (Math.abs(l.u) < HU + 4.5 && Math.abs(l.v) < HV + 2.5) return true;
  for (const s of STALLS) if (Math.abs(l.u - s.u) < 3 && Math.abs(l.v - s.v) < 2.2) return true;
  return Math.abs(l.u - WHEEL.u) < 5.5 && Math.abs(l.v - WHEEL.v) < 3;
}

// The rim and the kassa of the tent are solid always; the stalls and the wheel's legs only while the fair stands there
// (kermis evenings): by day they were invisible obstacles on the square (#327), setFairColliders puts them in and out.
let fairProps = [];
let fairSolid = false;
export function setFairColliders(on) {
  if (on === fairSolid) return;
  fairSolid = on;
  for (const p of fairProps) { if (on) addProp(p); else removeProp(p); }
}
function addColliders() {
  const seg = (u0, v0, u1, v1, r = 0.2, own = null) => {
    const a = toW(u0, v0), b = toW(u1, v1);
    const p = addStaticCollider('garagewall', (a.x + b.x) / 2, (a.y + b.y) / 2, r, Math.hypot(b.x - a.x, b.y - a.y) / 2, Math.atan2(b.y - a.y, b.x - a.x));
    if (own) { removeProp(p); own.push(p); }
  };
  const e = 0.3;
  seg(-HU - e, -HV - e, HU + e, -HV - e); seg(-HU - e, HV + e, HU + e, HV + e);
  seg(-HU - e, -HV - e, -HU - e, HV + e); seg(HU + e, -HV - e, HU + e, HV + e);
  const b = toL(BOOTH.x, BOOTH.y);
  seg(b.u - 0.6, b.v - 0.1, b.u - 0.6, b.v + 0.9, 0.75);
  fairProps = [];
  for (const st of STALLS) seg(st.u - 1.7, st.v - 0.3, st.u + 1.7, st.v - 0.3, 0.55, fairProps);
  for (const k of [-1, 1]) for (const sd of [-1.3, 1.3]) {
    const p = toW(WHEEL.u + k * Math.tan(0.32) * 10, WHEEL.v + sd);
    const post = addStaticCollider('post', p.x, p.y, 0.3);
    removeProp(post);
    fairProps.push(post);
  }
  fairSolid = false;
}

// --- meshes ------------------------------------------------------------------------------

let mats = null;

function materials() {
  if (mats) return mats;
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
  const stripes = (a, b, n = 8) => canvasTex(128, 32, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((i * w) / n, 0, w / n + 1, h); } });
  const sign = (text, bg, fg = '#fff6d8') => canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
  const roof = stripes('#c8261e', '#f2e8d0', 12);
  roof.wrapS = THREE.RepeatWrapping;
  roof.repeat.set(3, 1);
  mats = {
    floor: std(0x3a3e44, { metalness: 0.6, roughness: 0.45 }), rim: std(0x1d1d1f, { roughness: 0.9 }), rimTop: std(0xf2c230),
    post: new THREE.MeshStandardMaterial({ map: stripes('#c8261e', '#f2e8d0', 6), roughness: 0.6 }),
    roof: new THREE.MeshStandardMaterial({ map: roof, roughness: 0.8, side: THREE.DoubleSide }),
    grid: new THREE.MeshStandardMaterial({ color: 0x9aa2a8, metalness: 0.8, roughness: 0.4, wireframe: true }),
    sign: new THREE.MeshBasicMaterial({ map: sign("BOTSAUTO'S", '#1d2a6a') }),
    kassa: new THREE.MeshBasicMaterial({ map: sign('KASSA €3', '#7a1e1e') }),
    booth: std(0xe9e0c8), boothRoof: std(0xc8261e),
    rubber: std(0x151515, { roughness: 0.95 }), pole: std(0x9aa2a8, { metalness: 0.8, roughness: 0.3 }), seat: std(0x1d1d1f),
    steel: std(0xd8dde2, { metalness: 0.7, roughness: 0.35 }), gondola: std(0xf2c230, { emissive: 0xf2c230, emissiveIntensity: 0 }),
    bulbA: new THREE.MeshBasicMaterial({ color: 0xffe6a0 }), bulbB: new THREE.MeshBasicMaterial({ color: 0xff7ab0 }),
    bulbOff: new THREE.MeshBasicMaterial({ color: 0x6a6258 }),
    stallSigns: STALLS.map((s) => new THREE.MeshBasicMaterial({ map: sign(s.sign, '#' + s.c.toString(16).padStart(6, '0')) })),
    awnings: STALLS.map((s) => new THREE.MeshStandardMaterial({ map: stripes('#' + s.c.toString(16).padStart(6, '0'), '#f2e8d0', 6), roughness: 0.8, side: THREE.DoubleSide })),
    counter: std(0x8a6a4a),
  };
  return mats;
}

function mesh(geo, mat, x, y, z, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// A row of bulbs as one instanced mesh; pts in the parent's frame.
function bulbs(pts, mat, parent, r = 0.09) {
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 6, 4), mat, pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m4); });
  im.instanceMatrix.needsUpdate = true;
  parent.add(im);
  return im;
}

function buildTent() {
  const M = materials();
  const root = new THREE.Group();
  root.position.set(K.x, 0, K.y);
  root.rotation.y = -K.rot;
  mesh(new THREE.BoxGeometry(HU * 2, 0.12, HV * 2), M.floor, 0, 0.06, 0, root, false);
  // the rubber rim with a yellow top
  for (const [w, d, x, z] of [[HU * 2 + 0.6, 0.3, 0, HV + 0.15], [HU * 2 + 0.6, 0.3, 0, -HV - 0.15], [0.3, HV * 2, HU + 0.15, 0], [0.3, HV * 2, -HU - 0.15, 0]]) {
    mesh(new THREE.BoxGeometry(w, 0.42, d), M.rim, x, 0.21, z, root);
    mesh(new THREE.BoxGeometry(w, 0.06, d), M.rimTop, x, 0.45, z, root, false);
  }
  // posts, ceiling grid and the striped roof
  const posts = [];
  for (const x of [-HU, -HU / 3, HU / 3, HU]) for (const z of [-HV, HV]) posts.push([x, z]);
  for (const [x, z] of posts) mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), M.post, x * 1.03, 2.2, z * 1.05, root);
  const grid = mesh(new THREE.PlaneGeometry(HU * 2, HV * 2, 20, 12).rotateX(Math.PI / 2), M.grid, 0, 4.15, 0, root, false);
  const roof = new THREE.Group();
  root.add(roof);
  const ridge = 6.6, eave = 4.4;
  for (const s of [-1, 1]) {
    const len = Math.hypot(HV + 0.6, ridge - eave);
    const p = mesh(new THREE.PlaneGeometry(HU * 2 + 1.2, len), M.roof, 0, (ridge + eave) / 2, s * (HV + 0.6) / 2, roof, false);
    p.rotation.x = Math.atan2(-s * (HV + 0.6), ridge - eave);
  }
  for (const s of [-1, 1]) {
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([s * (HU + 0.6), eave, -(HV + 0.6), s * (HU + 0.6), eave, HV + 0.6, s * (HU + 0.6), ridge, 0], 3));
    tri.computeVertexNormals();
    mesh(tri, M.roof, 0, 0, 0, roof, false);
  }
  // the sign over the long side and the bulbs along the eaves
  const sg = mesh(new THREE.PlaneGeometry(5, 1.25), M.sign, 0, 5.2, -(HV + 0.75), root, false);
  sg.rotation.y = Math.PI;
  const ptsA = [], ptsB = [];
  for (let i = 0; i <= 40; i++) {
    const x = -HU - 0.6 + (i / 40) * (HU * 2 + 1.2);
    for (const z of [-(HV + 0.62), HV + 0.62]) (i % 2 ? ptsA : ptsB).push([x, eave - 0.05, z]);
  }
  for (let i = 0; i <= 24; i++) {
    const z = -HV - 0.6 + (i / 24) * (HV * 2 + 1.2);
    for (const x of [-(HU + 0.62), HU + 0.62]) (i % 2 ? ptsA : ptsB).push([x, eave - 0.05, z]);
  }
  const lightsA = bulbs(ptsA, M.bulbA, root), lightsB = bulbs(ptsB, M.bulbB, root);
  // kassa
  const b = toL(BOOTH.x, BOOTH.y);
  mesh(new THREE.BoxGeometry(1.6, 2.2, 1.4), M.booth, b.u - 0.6, 1.1, b.v + 0.4, root);
  mesh(new THREE.BoxGeometry(1.9, 0.12, 1.7), M.boothRoof, b.u - 0.6, 2.26, b.v + 0.4, root);
  const ks = mesh(new THREE.PlaneGeometry(1.5, 0.38), M.kassa, b.u - 0.6, 1.85, b.v - 0.31, root, false);
  ks.rotation.y = Math.PI;
  getScene().add(root);
  // the bumper cars, parked along the rim
  const cars = CAR_COLORS.map((c, i) => buildCar(c, i));
  cars.forEach((car, i) => parkCar(car, i));
  // Jan at the kassa
  const jan = buildPersonMesh(0x2a2a2a, 0xe2b48c, { variant: 'male', seed: 6201, pants: 0x26262a, hairStyle: 'short', hair: 0x2a2018, look: { age: 'adult', build: 'heavy', top: 'jacket', bottom: 'trousers', hat: null, bag: null, umbrella: null } });
  const jp = JAN;
  jan.position.set(jp.x, 0, jp.y);
  jan.rotation.y = -(K.rot - Math.PI * 0.8);
  getScene().add(jan);
  return { root, roof, grid, cars, lightsA, lightsB, jan: { mesh: jan, x: jp.x, y: jp.y } };
}

function buildCar(color, i) {
  const g = new THREE.Group();
  // één samengevoegd model per kleur (bumpercar3d.js, #389): chassis, rubberen rand, motorkap, stoel, stuur en paal
  mesh(bumperCarGeometry(color), bumperCarMaterial(), 0, 0, 0, g);
  getScene().add(g);
  return { mesh: g, idx: i, u: 0, v: 0, a: 0, vu: 0, vv: 0, va: 0, driver: null, rider: null };
}

function parkCar(car, i) {
  const u = -HU + 1.6 + i * 2.2, v = HV - 1.3;
  car.u = u; car.v = v; car.a = -Math.PI / 2; car.vu = car.vv = car.va = 0;
  placeCar(car);
}

function placeCar(car) {
  const p = toW(car.u, car.v);
  car.mesh.position.set(p.x, 0.12, p.y);
  car.mesh.rotation.y = -(K.rot + car.a);
  if (car.rider) {
    const r = car.rider;
    const c = Math.cos(K.rot + car.a), s = Math.sin(K.rot + car.a);
    r.position.set(p.x - c * 0.2, seatedY(r, 0.98), p.y - s * 0.2);
    r.rotation.y = -(K.rot + car.a);
  }
}

// The rest of the kermis: the reuzenrad and the stalls.
function buildFair() {
  const M = materials();
  const root = new THREE.Group();
  root.position.set(K.x, 0, K.y);
  root.rotation.y = -K.rot;
  // reuzenrad: A-frame legs, two rims, spokes, gondolas
  const wheel = new THREE.Group();
  const AX = WHEEL_AX;
  wheel.position.set(WHEEL.u, AX, WHEEL.v);
  root.add(wheel);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      const leg = mesh(new THREE.CylinderGeometry(0.16, 0.2, AX / Math.cos(0.32), 8), M.steel, WHEEL.u + k * Math.tan(0.32) * AX / 2, AX / 2, WHEEL.v + s * 1.3, root);
      leg.rotation.z = k * 0.32;
    }
    mesh(new THREE.TorusGeometry(R, 0.09, 6, 48), M.steel, 0, 0, s * 1.2, wheel, false);
  }
  mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.2, 10).rotateX(Math.PI / 2), M.steel, 0, 0, 0, wheel);
  const spokes = N;
  const gondolas = [];
  const rimPts = [];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    for (const s of [-1.2, 1.2]) {
      const sp = mesh(new THREE.BoxGeometry(0.06, R, 0.06), M.steel, Math.cos(a) * R / 2, Math.sin(a) * R / 2, s, wheel, false);
      sp.rotation.z = a - Math.PI / 2;
    }
    const gd = new THREE.Group();
    mesh(new THREE.BoxGeometry(1.1, 0.8, 1.6), M.gondola, 0, -0.9, 0, gd);
    mesh(new THREE.BoxGeometry(1.2, 0.08, 1.7), M.steel, 0, -0.1, 0, gd, false);
    gd.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    wheel.add(gd);
    gondolas.push(gd);
    for (let k = 0; k < 4; k++) { const b = a + (k / 4) * (Math.PI * 2 / spokes); rimPts.push([Math.cos(b) * (R + 0.15), Math.sin(b) * (R + 0.15), 1.25], [Math.cos(b) * (R + 0.15), Math.sin(b) * (R + 0.15), -1.25]); }
  }
  const wheelA = bulbs(rimPts.filter((_, i) => i % 4 < 2), M.bulbA, wheel, 0.24);
  const wheelB = bulbs(rimPts.filter((_, i) => i % 4 >= 2), M.bulbB, wheel, 0.24);
  // stalls: counter, back wall, posts, a striped awning and the sign
  STALLS.forEach((st, i) => {
    const g = new THREE.Group();
    g.position.set(st.u, 0, st.v);
    root.add(g);
    mesh(new THREE.BoxGeometry(3.6, 1.05, 0.7), M.counter, 0, 0.52, -0.9, g);
    mesh(new THREE.BoxGeometry(3.6, 2.6, 0.12), M.booth, 0, 1.3, 1.1, g);
    for (const x of [-1.75, 1.75]) mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), M.steel, x, 1.35, -1.15, g);
    const aw = mesh(new THREE.PlaneGeometry(3.9, 2.6), M.awnings[i], 0, 2.75, 0, g, false);
    aw.rotation.x = -Math.PI / 2 + 0.25;
    const sg = mesh(new THREE.PlaneGeometry(3, 0.75), M.stallSigns[i], 0, 3.25, -1.25, g, false);
    sg.rotation.y = Math.PI;
    sg.rotation.x = 0.1;
  });
  getScene().add(root);
  return { root, wheel, gondolas, wheelA, wheelB };
}

const CROWD_SPOTS = [[-8.5, -15.5, 0.2], [-7.4, -15.8, 2.6], [-2.2, -15.6, 1.3], [-0.6, -16.2, -1.7], [6.2, -15.4, 0.6], [7.5, -16.1, 2.9],
  [-4, -7.4, 1.6], [3.5, -7.5, 1.4], [-11.8, -3.5, -0.4], [11.2, 2.5, 3.1], [-22, -45, 0.9], [-29, -44.6, 2.2]];

// A few visitors per call (the LOD tick), so the crowd doesn't build in one frame.
function buildCrowd(out = []) {
  const from = out.length;
  CROWD_SPOTS.forEach(([u, v, face], i) => {
    if (i < from || i >= from + 3) return;
    const f = i % 3 === 0;
    const m = buildPersonMesh([0x3f6ea8, 0xc8261e, 0x2f8a4a, 0xe0a526, 0x6a4a8a, 0x26262a][i % 6], [0xe2b48c, 0xd9a57c, 0x9a6a4a, 0xc89070][i % 4], { variant: f ? 'female' : 'male', seed: 6300 + i, role: 'feestganger' });
    const p = toW(u, v);
    m.position.set(p.x, 0, p.y);
    m.rotation.y = -(K.rot + face);
    getScene().add(m);
    out.push({ mesh: m, phase: Math.random() * 6 });
  });
  return out;
}

function disposeCrowd() {
  if (!crowd) return;
  for (const c of crowd) {
    getScene().remove(c.mesh);
    // #796: via de gewone opruimer, zodat de gedeelde rompgeometrie en het skelet teruggaan
    disposeObject(c.mesh);
  }
  crowd = null;
}

// --- map icon ----------------------------------------------------------------------------

function drawIcon(ctx, s) {
  iconDisc(ctx, s, ACCENT);
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = '#f2ede0';
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(0, -0.4, 2.6, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 2.6, -0.4 + Math.sin(a) * 2.6); ctx.lineTo(-Math.cos(a) * 2.6, -0.4 - Math.sin(a) * 2.6); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-2, 3.4); ctx.lineTo(0, -0.4); ctx.lineTo(2, 3.4); ctx.stroke();
  ctx.restore();
}

// --- prompt and start ----------------------------------------------------------------------

function nearStand(w) {
  const p = hoofdspeler(w);
  if (game || w.pigeonMode || w.heliRun || p.inVehicle || p.swimming) return false;
  return Math.hypot(p.x - STAND.x, p.y - STAND.y) < USE_RADIUS;
}

// The story step (storyarc.js r-kermis, storyfun.js sets world.storyActivity):
// Jan lets you in for free and Durk & Douwe ride along.
const storyRide = (w) => w.storyActivity === 'kermis';

function blockReason(w) {
  return activityBlock(w) || (!storyRide(w) && !loopbaanKermisGratis() && w.money < PRICE ? `Te weinig geld: een ritje kost €${PRICE}` : null);
}

function prompt(w) {
  if (!nearStand(w)) return null;
  const why = blockReason(w);
  const rec = getChallengeRecord(difficultyRecordKey(getSettings().difficulty, 'botsauto'));
  const sub = why || (storyRide(w) ? 'Gratis van Jan: Durk en Douwe rijden mee' : loopbaanKermisGratis() ? 'Gratis: je bent meester in een werkvak' : rec && rec.best != null ? `€${PRICE} · record: ${rec.best} punten${rec.medal ? ' · ' + MEDALS[rec.medal].toLowerCase() : ''}` : `€${PRICE} per ritje · ${kermisOn(w) ? 'kermisavond: dubbel prijzengeld' : 'botsen tegen Jan zijn vaste klanten'}`);
  return { id: 'botsauto', x: STAND.x, y: STAND.y, h: 2.2, key: 'E', label: "Botsauto's", sub, ring: true, dim: !!why };
}

function secondary(w) {
  if (game || hoofdspeler(w).inVehicle) return [];
  if (Math.abs(hoofdspeler(w).x - K.x) > 45 || Math.abs(hoofdspeler(w).y - K.y) > 45) return [];
  return [{ id: 'botsauto-2', x: STAND.x, y: STAND.y, h: 2.4, label: kermisOn(w) ? 'Kermis op de Grote Markt' : "Botsauto's", sub: 'Loop naar de kassa en druk {E}', kind: 'place' }];
}

function interact(w) {
  if (!nearStand(w)) return false;
  // samen spelen (#1581): met gasten eerst "Meedoen?", daarna het ritje met allemaal een eigen botsauto (gratis voor de groep); alleen is het het gewone ritje
  if (!storyRide(w) && !activityBlock(w)) {
    const uit = wedNodigUit(w, 'kermis');
    if (uit.ok) { if (uit.reden === 'wacht') wedNuStarten(w); return true; }
  }
  const why = blockReason(w);
  if (why) { w.addMessage(why, 2.5); return true; }
  start(w, { free: storyRide(w) || loopbaanKermisGratis() });
  return true;
}

// #1460: de onthulling speelt één keer per sessie, niet bij elke rit (zoals introPlayed in carbid.js)
let revealPlayed = false;

function start(w, { free = false, revealed = false } = {}) {
  if (game) return false;
  // #720: korte onthulling van de kermis vóór de botsauto's beginnen.
  if (!revealed && !revealPlayed) {
    revealPlayed = true;
    const ok = onthullingScene(w, {
      id: 'kermis-reveal', kicker: 'Kermis', title: 'Botsauto\u2019s',
      x: STAND.x, y: STAND.y, height: 8, radius: 22,
      lines: [{ speaker: '', text: 'De kermis is open. Een botsauto, een suikerspin en de hele avond voor je.' }],
      onEnd: () => start(w, { free, revealed: true }),
    });
    if (!ok) return start(w, { free, revealed: true });
    return true;
  }
  if (!built) built = buildTent();
  const p = hoofdspeler(w);
  if (p.inVehicle) p.exitVehicle(w.map, w);
  if (!free) { noteMoney('Vrije tijd'); w.money -= PRICE; }
  const story = storyRide(w);
  const meLook = p.character === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE;
  const mateLook = p.character === 'anita' ? TAMMO_APPEARANCE : ANITA_APPEARANCE;
  const bots = DRIVERS.map((d) => ({ name: d.name, look: { shirt: d.shirt, skin: 0xe2b48c, variant: d.variant, seed: 6400 + d.name.length, look: { age: d.age, hat: null, bag: null, umbrella: null } } }));
  if (story) bots.splice(0, 2, { name: 'Durk', twin: 'durk', look: DURK_LOOK }, { name: 'Douwe', twin: 'douwe', look: DOUWE_LOOK });
  const riders = [{ look: meLook, name: 'jij' }, { look: mateLook, name: p.character === 'anita' ? 'Tammo' : 'Tessa', mate: true }, ...bots];
  const cars = built.cars;
  const starts = [[-6, 0, 0], [6, 0, Math.PI], [-2, -3.5, 0.6], [2, 3.5, -2.4], [-2, 3.5, -0.6], [2, -3.5, 2.4]];
  cars.forEach((car, i) => {
    const r = riders[i];
    car.rider = buildPersonMesh(r.look.shirt, r.look.skin, r.look);
    seatPerson(car.rider, true);
    getScene().add(car.rider);
    car.name = r.name; car.mate = !!r.mate; car.player = i === 0; car.twin = r.twin || null;
    [car.u, car.v, car.a] = starts[i];
    car.vu = car.vv = car.va = 0;
    car.ai = { tx: rand(-HU + 2, HU - 2), ty: rand(-HV + 2, HV - 2), chase: 0, t: rand(1, 3) };
    car.hitT = -9;
    car.byMeT = -9;
    placeCar(car);
  });
  const mode = cleanDifficulty(getSettings().difficulty);
  game = { t: 0, phase: 'intro', phaseT: 2.2, score: 0, hits: 0, combo: 0, comboT: 0, best: 0, flash: null, lastSay: -9, cam: null, bonus: kermisOn(w), exit: { ...STAND }, mode, rideS: scaleTimeLimitHelp(RIDE_S, mode, getSettings()) };
  rides++;
  w.cinematicHidePlayers = true;
  if (built.roof) built.roof.visible = false;
  document.body.classList.add('kermis-on');
  toonStartkaart(w, 'kermis');
  janSay(w, story ? 'story' : 'start');
  return true;
}

// --- the ride ----------------------------------------------------------------------------------

function aiDrive(car, cars, dt, t) {
  const ai = car.ai;
  ai.t -= dt;
  const me = cars[0];
  if (ai.t <= 0) {
    ai.t = rand(1.5, 3.5);
    ai.chase = Math.random() < (car.mate ? 0.55 : 0.4) ? 1 : 0;
    ai.tx = rand(-HU + 2, HU - 2); ai.ty = rand(-HV + 2, HV - 2);
    if (!ai.chase && Math.random() < 0.5) { const o = cars[1 + Math.floor(Math.random() * (cars.length - 1))]; if (o !== car) { ai.tx = o.u; ai.ty = o.v; } }
  }
  const tx = ai.chase ? me.u + me.vu * 0.4 : ai.tx, ty = ai.chase ? me.v + me.vv * 0.4 : ai.ty;
  const want = Math.atan2(ty - car.v, tx - car.u);
  let da = want - car.a;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const turn = Math.max(-1, Math.min(1, da * 1.6));
  const thr = Math.abs(da) > 2.2 ? -0.4 : Math.hypot(tx - car.u, ty - car.v) < 1.5 ? 0.2 : 0.85;
  steer(car, thr, turn, dt, car.mate ? 4.8 : 4.3);
}

function collide(w, cars) {
  const g = game;
  for (const c of cars) {
    // the rim
    const lu = HU - CAR_R, lv = HV - CAR_R;
    if (Math.abs(c.u) > lu) { c.u = Math.sign(c.u) * lu; c.vu = -c.vu * 0.55; bumpSfx(w, c, Math.abs(c.vu)); }
    if (Math.abs(c.v) > lv) { c.v = Math.sign(c.v) * lv; c.vv = -c.vv * 0.55; bumpSfx(w, c, Math.abs(c.vv)); }
  }
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const du = b.u - a.u, dv = b.v - a.v;
      const d = Math.hypot(du, dv);
      if (d >= CAR_R * 2 || d < 1e-4) continue;
      const nu = du / d, nv = dv / d;
      const push = (CAR_R * 2 - d) / 2;
      a.u -= nu * push; a.v -= nv * push; b.u += nu * push; b.v += nv * push;
      const rel = (a.vu - b.vu) * nu + (a.vv - b.vv) * nv;
      if (rel <= 0) continue;
      // before the impulse: who drove into whom (n points from me to the other)
      const me = a.player ? a : b.player ? b : null, other = me === a ? b : a;
      const n0 = me === a ? nu : -nu, n1 = me === a ? nv : -nv;
      const myV = me ? me.vu * n0 + me.vv * n1 : 0, theirV = me ? -(other.vu * n0 + other.vv * n1) : 0;
      const imp = rel * 0.9;
      a.vu -= imp * nu; a.vv -= imp * nv; b.vu += imp * nu; b.vv += imp * nv;
      a.va += (Math.random() - 0.5) * rel; b.va += (Math.random() - 0.5) * rel;
      bumpSfx(w, a, rel);
      if (g.phase !== 'ride' || !me) continue;
      // points for the player's own bumps: speed into them, more in the flank or the back
      {
        const into = myV;
        if (into < 1.1 || into < theirV * 0.8 || g.t - me.hitT < 0.35 || g.t - (other.byMeT ?? -9) < 1.2) { if (theirV > 1.6) gotHit(w, other); continue; }
        me.hitT = g.t;
        other.byMeT = g.t;
        // along their heading: from behind; against it: head on; across: the flank
        const head = Math.cos(other.a) * n0 + Math.sin(other.a) * n1;
        const flank = Math.abs(head) < 0.55 ? 'flank' : head < 0 ? 'kop' : 'kont';
        g.combo = g.t - g.comboT < 2.2 ? g.combo + 1 : 1;
        g.comboT = g.t;
        const pts = Math.max(1, Math.round(into * 1.3 * (flank === 'flank' ? 1.8 : flank === 'kont' ? 1.4 : 0.7) * (1 + Math.min(4, g.combo - 1) * 0.25)));
        g.score += pts;
        g.hits++;
        { const q = toW(me.u, me.v); pushAudioEvent(w, { kind: 'fx', name: 'kermis_ding', x: q.x, y: q.y }); }
        g.best = Math.max(g.best, g.combo);
        { const pp = botsPop(flank, pts, g.combo); simHudPop(pp.tekst, pp.geluid); zetUitlegGezien(UITLEG_ID); } // #985
        g.flash = { text: `${flank === 'flank' ? 'In de flank' : flank === 'kont' ? 'Van achteren' : 'Kop op kop'}! +${pts}${g.combo > 1 ? ` · reeks ${g.combo}` : ''}`, t: 1.3 };
        w.lastImpact = { strength: Math.min(0.5, 0.12 + into * 0.07), time: w.time, x: hoofdspeler(w).x, y: hoofdspeler(w).y };
        botSay(w, other, BOTS_BUMPED);
      }
    }
  }
}

function gotHit(w, by) {
  w.lastImpact = { strength: 0.2, time: w.time, x: hoofdspeler(w).x, y: hoofdspeler(w).y };
  if (Math.random() < 0.4) botSay(w, by, BOTS_HIT);
}

function bumpSfx(w, c, k) {
  if (k < 0.6) return;
  const p = toW(c.u, c.v);
  pushAudioEvent(w, { kind: 'prop_hit', material: 'plastic', strength: Math.min(1, k / 4), x: p.x, y: p.y });
  if (k > 2) {
    const tp = toW(c.u - Math.cos(c.a) * 0.62, c.v - Math.sin(c.a) * 0.62);
    for (let i = 0; i < 6; i++) spawnFxSpark(tp.x, 4.12, tp.y, rand(-2, 2), rand(-1, 1), rand(-2, 2), 0.35);
  }
}

function updateRide(w, dt) {
  const g = game;
  const input = w.input;
  g.t += dt;
  g.dt = dt; // de camera rekent per seconde (#436)
  if (g.flash && (g.flash.t -= dt) <= 0) g.flash = null;
  if (input.wasPressed('backspace')) { input.consume('backspace'); end(w, { quit: true }); return; }
  const cars = built.cars;
  if (g.phase === 'intro') {
    g.phaseT -= dt;
    if (g.phaseT <= 0) { g.phase = 'ride'; g.phaseT = g.rideS; g.t = 0; pushAudioEvent(w, { kind: 'bumper', x: K.x, y: K.y, strength: 0.5 }); pushAudioEvent(w, { kind: 'bell', x: K.x, y: K.y }); }
  } else if (g.phase === 'ride') {
    g.phaseT -= dt;
    if (g.phaseT < 12 && !g.lastCall) { g.lastCall = true; janSay(w, 'last'); stingen.push(w, 'bijna'); }
    if (g.phaseT <= 0) { g.phase = 'outro'; g.phaseT = 2.2; janSay(w, 'end'); pushAudioEvent(w, { kind: 'bell', x: K.x, y: K.y }); }
  } else if (g.phase === 'outro') {
    g.phaseT -= dt;
    if (g.phaseT <= 0) { end(w); return; }
  }
  const live = g.phase === 'ride';
  const me = cars[0];
  const thr = live ? (input.isDown('w') || input.isDown('arrowup') ? 1 : 0) - (input.isDown('s') || input.isDown('arrowdown') ? 0.7 : 0) : 0;
  const turn = live ? (input.isDown('d') || input.isDown('arrowright') ? 1 : 0) - (input.isDown('a') || input.isDown('arrowleft') ? 1 : 0) : 0;
  steer(me, thr, turn, dt, 5.2);
  for (let i = 1; i < cars.length; i++) {
    if (live) aiDrive(cars[i], cars, dt, g.t);
    else steer(cars[i], 0, 0, dt);
  }
  for (const c of cars) { c.u += c.vu * dt; c.v += c.vv * dt; }
  collide(w, cars);
  for (const c of cars) {
    placeCar(c);
    if (live && Math.hypot(c.vu, c.vv) > 3.5 && Math.random() < dt * 3) {
      const tp = toW(c.u - Math.cos(c.a) * 0.62, c.v - Math.sin(c.a) * 0.62);
      spawnFxSpark(tp.x, 4.12, tp.y, rand(-1, 1), -0.5, rand(-1, 1), 0.3);
    }
  }
  const p = hoofdspeler(w);
  const mp = toW(me.u, me.v);
  p.x = mp.x; p.y = mp.y; p.angle = K.rot + me.a; p.speed = 0; p.moving = false;
}

function medalOf(score, mode = 'standaard') {
  const at = MEDAL_AT.map((v) => Math.round(scaleTarget(v, mode, false))); // punten: hoger is beter
  return score >= at[3] ? 3 : score >= at[2] ? 2 : score >= at[1] ? 1 : 0;
}

function end(w, { quit = false } = {}) {
  const g = game;
  if (!g) return;
  game = null;
  w.cinematicHidePlayers = false;
  releaseCamera(w, 'kermis');
  document.body.classList.remove('kermis-on');
  simHudTik(0, null);
  if (built.kolom) { getScene().remove(built.kolom); built.kolom.geometry.dispose(); built.kolom.material.dispose(); built.kolom = null; } // de scène is na de rit weer zoals ervoor
  if (built.roof) built.roof.visible = true;
  built.cars.forEach((car, i) => {
    if (car.rider) {
      getScene().remove(car.rider);
      disposeObject(car.rider); // #796: gedeelde rompgeometrie en skelet terug
      car.rider = null;
    }
    parkCar(car, i);
  });
  const p = hoofdspeler(w);
  p.x = g.exit.x; p.y = g.exit.y; p.angle = K.rot;
  if (w.extraSpeakers) w.extraSpeakers = w.extraSpeakers.filter((e) => !e.kermis);
  if (quit) { w.addMessage("Botsauto's: eruit gestapt", 2.5); return; }
  const gm = g.mode || cleanDifficulty(getSettings().difficulty);
  const medal = medalOf(g.score, gm);
  const rec = recordChallengeResult(w, difficultyRecordKey(gm, 'botsauto'), { value: g.score, medal });
  recordStat(w, 'botsautoRides');
  unlockAchievement(w, 'botsauto_klaar');
  if (medal >= 3) unlockAchievement(w, 'botsauto_goud');
  reactie = uitslagReactie(medal); reactieT = 0; // AAA akte 3 (A2): het publiek juicht mee met de medaille
  const prize = loopbaanVerdien(w, 'kermis', (PRIZE[medal] || 0) * (g.bonus ? 2 : 1), { xp: 12, n: 1, uniek: 'botsauto' }); // samen spelen (#365), loopbaan (#381)
  const stats = [['Punten', String(g.score)], ['Botsingen', String(g.hits)], ['Langste reeks', `${g.best}`]];
  if (medal) stats.push(['Medaille', MEDALS[medal]]);
  volgendeTredeRij(stats, MEDAL_AT.slice(1).map((v) => Math.round(scaleTarget(v, gm, false))), g.score, { medal, eenheid: 'punten', eenheid1: 'punt' });
  if (rec && rec.newBest) stats.push(['Record', 'Nieuw!']);
  showBanner({ kind: medal ? 'pass' : 'fail', title: medal ? 'KONING VAN DE BOTSAUTO\'S' : 'NOG EEN RONDJE?', reason: g.bonus && prize ? 'Kermisavond: dubbel prijzengeld' : '', reward: prize, stats });
}

// --- speech --------------------------------------------------------------------------------

function janSay(w, kind) {
  const list = KERMIS_LINES.Jan[kind];
  if (!list || !built) return;
  const text = list[Math.floor(Math.random() * list.length)];
  const sp = w.extraSpeakers || (w.extraSpeakers = []);
  for (let i = sp.length - 1; i >= 0; i--) if (sp[i].speechName === 'Kermisbaas Jan') sp.splice(i, 1);
  sp.push({ x: built.jan.x, y: built.jan.y, h: 2.3, female: false, speechName: 'Kermisbaas Jan', speechText: text, speechUntil: w.time + Math.max(2.8, 1.2 + text.length * 0.06), kermis: true });
}

function botSay(w, car, list) {
  const g = game;
  if (!g || car.player || car.mate || g.t - g.lastSay < 3.5 || Math.random() < 0.5) return;
  g.lastSay = g.t;
  const own = car.twin && KERMIS_TWINS[car.twin];
  if (own) list = list === BOTS_HIT ? own.hit : own.bumped;
  const text = list[Math.floor(Math.random() * list.length)];
  const pos = { get x() { return toW(car.u, car.v).x; }, get y() { return toW(car.u, car.v).y; } };
  const sp = w.extraSpeakers || (w.extraSpeakers = []);
  const female = DRIVERS.find((d) => d.name === car.name)?.variant === 'female';
  sp.push({ x: pos.x, y: pos.y, h: 2, follow: pos, female, speechName: own ? car.name : undefined, speechText: text, speechUntil: w.time + 2.4, kermis: true });
}

// --- per frame -------------------------------------------------------------------------------

function updateLod(w, dt) {
  const d = Math.hypot(hoofdspeler(w).x - K.x, hoofdspeler(w).y - K.y);
  const on = kermisOn(w);
  if (!built && d < DETAIL_M) built = buildTent();
  if (built) {
    const vis = d < DETAIL_M + 60 || !!game;
    built.root.visible = vis;
    for (const c of built.cars) c.mesh.visible = vis;
    built.jan.mesh.visible = vis;
  }
  if (on && !fair && d < DETAIL_M) fair = buildFair();
  if (fair) fair.root.visible = on && d < DETAIL_M + 200;
  setFairColliders(!!(fair && fair.root.visible));
  if (on && d < 140 && (!crowd || crowd.length < CROWD_SPOTS.length)) crowd = buildCrowd(crowd || []);
  else if (crowd && (!on || d > 180)) disposeCrowd();
  // the first kermis evening of the day gets a Kiekdoar item
  const day = w.flavour ? w.flavour.day : 0;
  if (on && day !== lastKermisDay && w.time > 20) {
    lastKermisDay = day;
    if (!announced || Math.random() < 0.35) notifyPhone(w, { from: 'Kiekdoar', app: 'sikkom', text: `KIEKDOAR: ${KERMIS_NEWS}` });
    announced = true;
  }
}

function sync3D(w, dt) {
  const night = (w.dayNight && w.dayNight.night) || 0;
  const blink = Math.floor(w.time * 2.5) % 2 === 0;
  const lit = night > 0.25;
  if (mats) mats.gondola.emissiveIntensity = lit ? 0.35 : 0;
  if (built) {
    built.lightsA.material = lit && blink ? mats.bulbA : lit ? mats.bulbOff : mats.bulbA;
    built.lightsB.material = lit && !blink ? mats.bulbB : lit ? mats.bulbOff : mats.bulbB;
    animatePersonWalk(built.jan.mesh, 0, dt);
  }
  if (fair && fair.root.visible) {
    fair.wheel.rotation.z += dt * OMEGA;
    for (const gd of fair.gondolas) gd.rotation.z = -fair.wheel.rotation.z;
    fair.wheelA.material = lit && blink ? mats.bulbA : lit ? mats.bulbOff : mats.bulbA;
    fair.wheelB.material = lit && !blink ? mats.bulbB : lit ? mats.bulbOff : mats.bulbB;
  }
  if (reactie) { reactieT += dt; reactie = tikReactie(reactie, dt); } // loopt ook zonder publiek af
  if (crowd) {
    crowd.forEach((c, i) => {
      const anim = reactie ? publiekAnim(reactie, i) : null;
      if (anim) animateActor(c.mesh, { anim, speed: 0, gaze: 0, t: reactieT, dt });
      else animatePersonWalk(c.mesh, 0, dt);
    });
  }
}

function camera(w) {
  const g = game;
  if (!g || !built) return;
  const me = built.cars[g.mine || 0];
  const a = K.rot + me.a;
  const mp = toW(me.u, me.v);
  // above and behind the car, kept inside the tent's footprint
  const back = toL(mp.x - Math.cos(a) * 6.5, mp.y - Math.sin(a) * 6.5);
  const cu = Math.max(-HU + 1, Math.min(HU - 1, back.u)), cv = Math.max(-HV + 1, Math.min(HV - 1, back.v));
  const cp = toW(cu, cv);
  const pos = { x: cp.x, y: cp.y, z: 6.2 }, at = { x: mp.x + Math.cos(a) * 2, y: mp.y + Math.sin(a) * 2, z: 0.6 };
  if (!g.cam) g.cam = { pos: { ...pos }, at: { ...at } };
  // per seconde, niet per beeld (#436): dezelfde tijd is dezelfde beweging, ook op een traag scherm
  const f = easeStep(0.1, g.dt), fa = easeStep(0.18, g.dt);
  for (const key of ['x', 'y', 'z']) { g.cam.pos[key] += (pos[key] - g.cam.pos[key]) * f; g.cam.at[key] += (at[key] - g.cam.at[key]) * fa; }
  claimCamera(w, 'kermis', { position: { ...g.cam.pos }, lookAt: { ...g.cam.at }, fov: 62, cut: true });
}

// --- HUD -------------------------------------------------------------------------------------

// #985: de gedeelde strook van de light sims in plaats van het bord, en een gele lichtkolom boven de dichtstbijzijnde tegenstander; het model is puur (kermisstatus.js)
function updateHud() {
  const g = game;
  if (!g) return;
  if (g.online) { updateHudOnline(); return; }
  const reeks = g.phase === 'ride' && g.t - g.comboT < 2.2 ? g.combo : 0;
  simHudTik(0, kermisHudModel({ fase: g.phase, links: g.phase === 'ride' ? g.phaseT : g.phase === 'intro' ? g.rideS : 0, duur: g.rideS, score: g.score, reeks, flash: '', slecht: false, uitleg: !uitlegGezien(UITLEG_ID) }));
  if (!built) return;
  if (!built.kolom) { built.kolom = maakSimKolom('kermiskolom'); getScene().add(built.kolom); }
  const me = built.cars[0];
  let dichtst = null, dd = Infinity;
  built.cars.forEach((c, i) => { if (i < 2) return; const d = Math.hypot(c.u - me.u, c.v - me.v); if (d < dd) { dd = d; dichtst = c; } }); // i = 1 is je maat, geen doelwit
  zetSimKolom(built.kolom, g.phase === 'ride' && dichtst ? toW(dichtst.u, dichtst.v) : null, 0, g.t, false);
}

// --- samen spelen (#1581, #443): botsauto's tegen elkaar --------------------------------------------------------------------
// Iedereen die ja zei rijdt zijn eigen botsauto in de tent; de rest van de zes plekken is AI (botsautowedstrijd.js). De gastheer rekent alle auto's
// uit met de invoer van elke speler en stuurt momentopnamen; een gast stuurt alleen zijn stick en tekent de spiegel. Het ritje is voor de groep
// gratis, de prijs is per speler naar zijn eigen punten en gaat in zijn eigen portemonnee en loopbaan.

function lookVoorAuto(a) {
  if (a.slot === null) {
    const d = DRIVERS.find((x) => x.name === a.naam) || DRIVERS[0];
    return { shirt: d.shirt, skin: 0xe2b48c, variant: d.variant, seed: 6400 + d.name.length, look: { age: d.age, hat: null, bag: null, umbrella: null } };
  }
  if (a.char === 'anita') return ANITA_APPEARANCE;
  if (a.char === 'tammo' || !a.char) return TAMMO_APPEARANCE;
  const fl = figuurLook(a.char);
  return fl ? { shirt: fl.shirt, skin: fl.skin, ...fl.opts } : TAMMO_APPEARANCE;
}

// sim: de wedstrijd van de gastheer, of de spiegel van een gast (beide hebben autos met slot, naam en char)
function startOnline(w, sim, online) {
  if (game) return false;
  if (!built) built = buildTent();
  const mine = online === 'gast' ? sim.mijn : Math.max(0, sim.autos.findIndex((c) => c.slot === 0));
  if (online === 'host') { const p = hoofdspeler(w); if (p.inVehicle) p.exitVehicle(w.map, w); }
  built.cars.forEach((car, i) => {
    const a = sim.autos[i];
    const l = lookVoorAuto(a);
    car.rider = buildPersonMesh(l.shirt, l.skin, l);
    seatPerson(car.rider, true);
    getScene().add(car.rider);
    car.name = a.naam; car.mate = false; car.player = i === mine; car.twin = null;
    car.u = a.u; car.v = a.v; car.a = a.a; car.vu = car.vv = car.va = 0;
    placeCar(car);
  });
  game = { online, sim, mine, phase: 'online', t: 0, dt: 0, cam: null, exit: { ...STAND }, flash: null };
  w.cinematicHidePlayers = true;
  if (built.roof) built.roof.visible = false;
  document.body.classList.add('kermis-on');
  janSay(w, 'start');
  rides++;
  return true;
}

// de toetsen van de gastheer zelf, in dezelfde vorm als een gast ze stuurt (my < 0 is vooruit)
function hostInvoerKermis(input) {
  const l = input.isDown('a') || input.isDown('arrowleft'), r = input.isDown('d') || input.isDown('arrowright');
  const u = input.isDown('w') || input.isDown('arrowup'), d = input.isDown('s') || input.isDown('arrowdown');
  return { mx: (r ? 1 : 0) - (l ? 1 : 0), my: (d ? 1 : 0) - (u ? 1 : 0), buttons: 0 };
}

function placeOnline(w, dt) {
  const g = game, sim = g.sim;
  g.dt = dt; g.t += dt;
  sim.autos.forEach((a, i) => {
    const car = built.cars[i];
    car.u = a.u; car.v = a.v; car.a = a.a;
    placeCar(car);
    if (Math.hypot(a.vu || 0, a.vv || 0) > 3.5 && Math.random() < dt * 3) {
      const tp = toW(a.u - Math.cos(a.a) * 0.62, a.v - Math.sin(a.a) * 0.62);
      spawnFxSpark(tp.x, 4.12, tp.y, rand(-1, 1), -0.5, rand(-1, 1), 0.3);
    }
  });
  if (g.online === 'host') { const p = hoofdspeler(w), mp = toW(built.cars[g.mine].u, built.cars[g.mine].v); p.x = mp.x; p.y = mp.y; p.angle = K.rot + built.cars[g.mine].a; p.speed = 0; p.moving = false; }
  camera(w);
}

function updateOnlineHost(w, dt) {
  const g = game, sim = g.sim, n = w.coopNet;
  w.minigameUntil = w.time + 0.25; // Spatie en de looptoetsen horen bij het ritje (player.js: niet springen)
  if (!n || !n.wed || n.wed.lv !== sim) { endOnline(w, { quit: true, extern: true }); return; } // de sessie is weg
  if (w.input.wasPressed('backspace')) { w.input.consume('backspace'); endOnline(w, { quit: true }); return; }
  const ev = wedLiveTik(w, sim, dt, () => hostInvoerKermis(w.input));
  let klaar = false;
  for (const e of ev) {
    if (e.type === 'bel') { pushAudioEvent(w, { kind: 'bumper', x: K.x, y: K.y, strength: 0.5 }); pushAudioEvent(w, { kind: 'bell', x: K.x, y: K.y }); }
    else if (e.type === 'laatste') { janSay(w, 'last'); stingen.push(w, 'bijna'); }
    else if (e.type === 'outro') { janSay(w, 'end'); pushAudioEvent(w, { kind: 'bell', x: K.x, y: K.y }); }
    else if (e.type === 'bump') bumpSfx(w, { u: e.u, v: e.v }, e.k);
    else if (e.type === 'stoot') {
      { const q = toW(e.u, e.v); pushAudioEvent(w, { kind: 'fx', name: 'kermis_ding', x: q.x, y: q.y }); }
      if (e.i === g.mine) { const pp = botsPop(e.flank, e.pts, e.combo); simHudPop(pp.tekst, pp.geluid); w.lastImpact = { strength: Math.min(0.5, 0.12 + e.into * 0.07), time: w.time, x: hoofdspeler(w).x, y: hoofdspeler(w).y }; }
    } else if (e.type === 'geraakt' && e.i === g.mine) w.lastImpact = { strength: 0.2, time: w.time, x: hoofdspeler(w).x, y: hoofdspeler(w).y };
    else if (e.type === 'klaar') klaar = true;
  }
  if (klaar) { endOnline(w); return; }
  placeOnline(w, dt);
  updateHudOnline();
}

// een gast: de gastheer startte het ritje en deze gast zei ja; het scherm loopt naast zijn lichaam, gevoed door de momentopnamen
function gastTik(w, dt) {
  if (!game || game.online !== 'gast') return false;
  w.minigameUntil = w.time + 0.25;
  if (!w.coopNet || w.coopRole !== 'client') { wedGastReset(w); endOnline(w, { quit: true, extern: true }); return true; } // de verbinding is weg
  if (w.input.wasPressed('backspace')) { w.input.consume('backspace'); wedGastVerlaat(w); endOnline(w, { quit: true, extern: true }); return true; } // de AI neemt zijn auto, de rest rijdt door
  const sp = game.sim, me = sp.autos[game.mine];
  tikBotsautoSpiegel(sp, dt);
  if (me && me.pts > 0) { simHudPop(`+${me.pts}${me.combo > 1 ? ` · reeks ${me.combo}` : ''}`, 'ui_verzameld'); me.pts = 0; }
  placeOnline(w, dt);
  updateHudOnline();
  return true;
}

// Beeldscene (#1581, window.__kermis.samenDemo): het scherm van een gast, gevoed door een lokaal gerekende tent met botmensen, zonder net.
function demoTik(w, dt) {
  const g = game, d = g.demo;
  d.t += dt;
  tikBotsauto(d.sim, dt, (slot) => ({ mx: Math.sin(d.sim.t * 1.3 + slot), my: -1, buttons: 0 }));
  if (++d.n % 5 === 0) voerInBotsauto(g.sim, snapBotsauto(d.sim, d.n));
  tikBotsautoSpiegel(g.sim, dt);
  placeOnline(w, dt);
  updateHudOnline();
  if (d.sim.fase === 'klaar') endOnline(w, { quit: true, extern: true });
}

function updateHudOnline() {
  const g = game;
  if (!g || !built) return;
  const sim = g.sim, me = sim.autos[g.mine] || sim.autos[0];
  const fase = sim.phase === 'klaar' ? 'outro' : sim.phase;
  simHudTik(0, kermisHudModel({ fase, links: fase === 'ride' ? sim.phaseT : fase === 'intro' ? ONLINE_RIT_S : 0, duur: ONLINE_RIT_S, score: me.score, reeks: me.combo, flash: '', slecht: false, uitleg: false }));
}

// Het ritje is voorbij of gestopt. quit: gestopt (door de gastheer voor iedereen, of door een gast voor zichzelf); extern: de andere kant weet het al
// (de verbinding is weg of het stopbericht kwam binnen). Bij een gewoon einde krijgt de gastheer de uitslag van wedHostLiveEind; de gasten krijgen
// hun uitslag en prijs van de gastheer.
function endOnline(w, { quit = false, extern = false } = {}) {
  const g = game;
  if (!g) return;
  game = null;
  let res = null;
  const mijnScore = (g.sim.autos[g.mine] || {}).score | 0;
  if (g.online === 'host' && !extern) res = wedHostLiveEind(w, g.sim, { gestopt: quit });
  w.cinematicHidePlayers = false;
  releaseCamera(w, 'kermis');
  document.body.classList.remove('kermis-on');
  simHudTik(0, null);
  if (built) {
    if (built.kolom) { getScene().remove(built.kolom); built.kolom.geometry.dispose(); built.kolom.material.dispose(); built.kolom = null; }
    if (built.roof) built.roof.visible = true;
    built.cars.forEach((car, i) => {
      if (car.rider) { getScene().remove(car.rider); disposeObject(car.rider); car.rider = null; }
      car.player = false;
      parkCar(car, i);
    });
  }
  if (g.online === 'host') { const p = hoofdspeler(w); p.x = g.exit.x; p.y = g.exit.y; p.angle = K.rot; }
  if (w.extraSpeakers) w.extraSpeakers = w.extraSpeakers.filter((e) => !e.kermis);
  if (quit) { w.addMessage("Botsauto's: eruit gestapt", 2.5); return; }
  if (g.online === 'gast' || !res) return; // een gast: de uitslagkaart en de prijs komen van de gastheer
  recordStat(w, 'botsautoRides');
  unlockAchievement(w, 'botsauto_klaar');
  if (medailleVan(mijnScore) >= 3) unlockAchievement(w, 'botsauto_goud');
  const jij = res.jij || { plek: 0, geld: 0, xp: 0 };
  loopbaanVerdien(w, 'kermis', jij.geld, { xp: jij.xp, n: 1, uniek: 'botsauto-samen', deel: false }); // de prijs is per speler; de gasten krijgen de hunne van de gastheer
  if (jij.geld > 0) w.addMessage(`Beloning: ${euro(jij.geld)}`, 4);
  w.addMessage(`Botsauto's: ${mijnScore} punten${res.rijen && res.rijen.length > 1 ? `, plek ${jij.plek}` : ''}`, 4);
}

registreerWedstrijd('kermis', {
  naam: "Botsauto's", soort: 'live', live: liveBotsauto, minSpelers: 1,
  maak: (deeln) => maakBotsauto(deeln),
  start: (w, sim) => startOnline(w, sim, 'host'),
  plek: () => ({ ...STAND }),
  extra: () => ({ v: 'tent' }),
  eind: () => {},
  solo: (w) => start(w, { free: storyRide(w) || loopbaanKermisGratis() }),
  // een gast vraagt het bij de kassa (#452); een verhaalritje of een ritje dat al loopt gaat voor
  gastPlek: (w, x, y) => !game && Math.hypot(x - STAND.x, y - STAND.y) <= USE_RADIUS + 1.5,
  blok: (w) => (storyRide(w) ? "Er loopt een verhaalritje in de botsauto's." : null),
});
zetWedGastHaken('kermis', {
  dichtbij: (w) => !game && nearStand(w),
  spiegel: (st, mijn) => maakBotsautoSpiegel(st, mijn),
  voerIn: voerInBotsauto,
  start: (w, st, sp) => startOnline(w, sp, 'gast'),
  eind: (w, uit) => { if (game && game.online === 'gast') endOnline(w, { quit: !!uit.gestopt, extern: true }); if (uit.gestopt && w.addMessage) w.addMessage('Het ritje is gestopt.', 3); },
  tik: (w, dt) => gastTik(w, dt),
});
// --- the activity --------------------------------------------------------------------------

export const KERMIS = {
  id: 'kermis',
  layer: 'kermis',
  legend: { kind: 'act-kermis', label: 'Kermis', note: "botsauto's op de Grote Markt, 's avonds de hele kermis" },
  init(w) {
    addColliders();
    const prev = w.map.reservedAt;
    w.map.reservedAt = (x, y) => (prev ? prev(x, y) : false) || reserved(x, y);
    window.__kermis = {
      spot: () => ({ ...STAND }),
      on: () => kermisOn(w),
      start: (free = true) => start(w, { free }),
      state: () => (game ? { phase: game.phase, t: game.t, left: game.phaseT, score: game.score, hits: game.hits, combo: game.combo, twins: built ? built.cars.filter((c) => c.twin).map((c) => c.twin) : [], me: built ? { u: built.cars[0].u, v: built.cars[0].v, a: built.cars[0].a } : null } : null),
      finish: () => { if (!game) return false; game.phase = 'ride'; game.phaseT = 0.01; return true; },
      quit: () => { if (!game) return false; if (game.online) endOnline(w, { quit: true, extern: game.online === 'gast' }); else end(w, { quit: true }); return true; },
      samenDemo: (gasten = 2) => { // beeldscene (#1581): het ritje met meer spelers zoals een gast het ziet, nagebootst
        if (game) return false;
        const deeln = [{ slot: 0, naam: 'Tammo', char: 'tammo' }, { slot: 1, naam: 'Tessa', char: 'anita' }, { slot: 2, naam: 'Sanne', char: 'sanne' }, { slot: 3, naam: 'Rik', char: 'rik' }].slice(0, 1 + Math.max(1, Math.min(3, gasten)));
        const sim = maakBotsauto(deeln), sp = maakBotsautoSpiegel({ deeln }, 1);
        if (!startOnline(w, sp, 'gast')) return false;
        game.demo = { sim, t: 0, n: 0 };
        return true;
      },
    };
  },
  spots(all = false) {
    return [{ id: 'botsauto', name: "Botsauto's", x: STAND.x, y: STAND.y }];
  },
  prompt,
  secondary,
  interact,
  active: () => !!game,
  quit: (w) => { if (game && game.online) endOnline(w, { quit: true, extern: game.online === 'gast' }); else end(w, { quit: true }); },
  update(dt, w) {
    if (!game) return;
    if (game.online) { if (w.pendingRespawn) endOnline(w, { quit: true, extern: game.online === 'gast' }); else if (game.online === 'host') updateOnlineHost(w, dt); else if (game.demo) demoTik(w, dt); return; }
    if (w.pendingRespawn) { end(w, { quit: true }); return; }
    updateRide(w, dt);
  },
  tick(dt, w) {
    if ((lodT -= dt) <= 0) { lodT = 0.5; updateLod(w, dt); }
    sync3D(w, dt);
    updateHud();
  },
  camera,
  icon: drawIcon,
  mapSub: (s, w) => (kermisOn(w) ? "Kermis! Botsauto's, reuzenrad en suikerspin" : "Botsauto's van kermisbaas Jan · 's avonds kermis"),
  ubbo(w) {
    const d = Math.hypot(STAND.x - hoofdspeler(w).x, STAND.y - hoofdspeler(w).y);
    const rec = getChallengeRecord(difficultyRecordKey(getSettings().difficulty, 'botsauto'));
    return { name: kermisOn(w) ? 'Kermis op de Grote Markt' : "Botsauto's op de Grote Markt", sub: rec && rec.medal ? `record: ${MEDALS[rec.medal].toLowerCase()}` : `€${PRICE} per ritje`, dist: d, x: STAND.x, y: STAND.y, play: 'kermis', where: "de botsauto's", hint: 'loop naar de kassa en druk {E}' };
  },
  runs: () => rides,
};



