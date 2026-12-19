import { releaseCamera } from './camerahouder.js';
import { hoofdspeler } from './players.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene } from './scene3d.js';
import { getTrains, routePoint, placeTrain, railZ, returnStolenTrains, zetTreinOpdracht } from './railway.js';
import { isMissionActive, getActiveRace } from './missionquery.js';
import { gridItems } from './spatialgrid.js';
import { isCinematicActive, playCinematic, skipCinematic } from './cinematics.js';
import { isShopOpen, openShopMenu, closeShopMenu } from './shopui.js';
import { mountRideBoard } from './trainrideboard.js';
import { recordStat, recordUnique, unlockAchievement } from './achievements.js';
import { saveGame } from './savehook.js';
import { manageTrafficPopulation, manageBikePopulation } from './vehicle.js';
import { spawnPedestriansNear } from './pedestrians.js';
import { isInWater } from './util.js';
import { buildingAt, withTiles } from './tileplace.js';
import { addStaticCollider } from './breakables.js';
import { addPerrons } from './elevation.js';
import { buildStationSites, oudeKapAan } from './landmarks/herostations_layer3d.js';
import { PAAL_GAT } from './perrons.js';
import { PLATFORM_EDGE } from './railprofile.js';
import { VILLAGES } from './ommelandlines.js';
import { setStoryOutfit, storyOutfit } from './shops.js';
import { gateWhy } from './playergate.js';
import { klokSprongMag, meerSpelers } from './coopgroep.js';
import { noteMoney } from './finance.js';
import { plainKeyText } from './keycap.js';
import { loopbaanTel, loopbaanPrijs } from './loopbaanlive.js';
import { kmPunten } from './loopbaan.js';
import { stationOpties, stationRegel } from './ovmissie.js';
import { perronMateriaal, perronTegelUV, RAND_M, RAND_KLEUR } from './stationperronmateriaal.js';
import { start3dRit } from './reisrit3d.js'; // #926: het kaartje is een echte rit
import { ritPlan } from './meerijden.js';
import { ticketRitOptie } from './stationticketrit.js';
import { dsWereld } from './worldpalette.js';
import { onReset } from './lifecycle.js';

// Fast travel by train between the on-map stations (map.stations): a ticket
// machine at each, a small menu, a short skippable ride cinematic.
const USE_RADIUS = 2.6;
const RAIL_CLEAR = 6;
const BADGE_COLOR = '#2d5fa8';
const CREAM = '#f2ede0';
const HUB = 'Groningen Hoofdstation';
const SHOT_A = 2.4, SHOT_B = 2.5, SHOT_C = 2.9;
const DURATION = SHOT_A + SHOT_B + SHOT_C;
const FADE = 0.28;
const CHANGE_LINE = 'Op het treintoilet: het zwart uit, hun eigen kleren weer aan';

const BOARD_LINES = [
  'Vertraging door een koe op het spoor',
  'Door de warmte in de wissels rijdt deze trein iets bedachtzamer',
  'Seinstoring bij Haren. Of niet. Niemand die het precies weet',
  'Deze trein rijdt vandaag in omgekeerde volgorde. Voor de gezelligheid',
  'Het bistrorijtuig is dicht. Neem zelf een eierbal mee',
  'Let op: het stiltecoupé is vandaag het gezelligste coupé',
  'Machinist is nog even een bakkie doen, vertrek volgt',
];

let world = null;
let stations = [];
let fadeEl = null;
let trip = null;
let tripsDone = 0;
let lastArrival = null;
let iconUrl = null;

const shortName = (n) => n.replace(/^Groningen\s+/, '');

function drawTrainGlyph(g, r, color = CREAM, cut = BADGE_COLOR) {
  g.save();
  g.scale(r / 10, r / 10);
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(-6, -8.5, 12, 14, 3);
  g.fill();
  g.fillStyle = cut;
  g.fillRect(-4.3, -6.3, 8.6, 4.6);
  g.beginPath();
  g.arc(-3.2, 2.2, 1.2, 0, Math.PI * 2);
  g.arc(3.2, 2.2, 1.2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-3.5, 6.5); g.lineTo(-6.5, 9.5);
  g.moveTo(3.5, 6.5); g.lineTo(6.5, 9.5);
  g.stroke();
  g.restore();
}

// Map marker: blue disc with a cream train (minimap, full map, legend).
export function drawStationMapIcon(ctx, s) {
  ctx.beginPath();
  ctx.arc(0, 0, 4.8 * s, 0, Math.PI * 2);
  ctx.fillStyle = BADGE_COLOR;
  ctx.fill();
  ctx.lineWidth = 1.2 * s;
  ctx.strokeStyle = '#0c140e';
  ctx.stroke();
  drawTrainGlyph(ctx, 3.2 * s);
}

export function getStationsForRender() {
  return stations;
}

function badgeCanvas(S) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  g.beginPath(); g.arc(0, 0, S / 2 - S * 0.05, 0, Math.PI * 2);
  g.fillStyle = BADGE_COLOR; g.fill();
  g.lineWidth = S * 0.055; g.strokeStyle = CREAM; g.stroke();
  drawTrainGlyph(g, S * 0.3);
  return c;
}

function stationIcon() {
  if (!iconUrl) iconUrl = badgeCanvas(96).toDataURL();
  return iconUrl;
}

let badgeMat = null;
function badgeMaterial() {
  if (badgeMat) return badgeMat;
  const tex = new THREE.CanvasTexture(badgeCanvas(128));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  badgeMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: true });
  return badgeMat;
}

// A plain ticket machine: dark-blue cabinet, yellow front, lit screen.
// z: de hoogte waarop hij staat (het perron, PLAT_TOP), niet de grond.
function buildMachine(x, y, facing, z = 0) {
  const group = new THREE.Group();
  group.position.set(x, z, y);
  group.rotation.y = -facing + Math.PI / 2;
  const box = (w, h, d, color, px, py, pz, emissive) => {
    const mat = new THREE.MeshLambertMaterial({ color });
    if (emissive) { mat.emissive = new THREE.Color(emissive); mat.emissiveIntensity = 0.6; }
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(px, py, pz);
    m.castShadow = true;
    group.add(m);
    return m;
  };
  box(0.7, 1.75, 0.45, 0x1d3f73, 0, 0.875, 0);
  box(0.62, 1.1, 0.02, 0xe8c93a, 0, 0.95, 0.235);
  box(0.4, 0.28, 0.02, 0x9fd4ff, 0, 1.3, 0.25, 0x3a8ad0);
  box(0.16, 0.06, 0.03, 0x222222, 0, 0.82, 0.25);
  box(0.74, 0.14, 0.5, 0x2d5fa8, 0, 1.8, 0);
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 0.04, 20),
    new THREE.MeshLambertMaterial({ color: new THREE.Color(BADGE_COLOR), transparent: true, opacity: 0.8 }),
  );
  pad.position.set(0, 0.03, 0.75);
  group.add(pad);
  const badge = new THREE.Sprite(badgeMaterial());
  badge.scale.set(0.55, 0.55, 1);
  badge.position.y = 2.45;
  const phase = Math.random() * Math.PI * 2;
  badge.onBeforeRender = () => { badge.position.y = 2.45 + Math.sin(performance.now() / 650 + phase) * 0.06; };
  group.add(badge);
  return group;
}

function tangentAt(route, s) {
  const a = routePoint(route, s - 6), b = routePoint(route, s + 6);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

function stopsFor(name) {
  const out = [];
  const seen = new Set();
  for (const t of getTrains()) {
    const r = t.route;
    if (seen.has(r)) continue;
    seen.add(r);
    const idx = r.stops.findIndex((s) => s.name === name);
    if (idx >= 0) out.push({ route: r, train: t, idx, s: r.stops[idx].s });
  }
  return out;
}

function railDist(map, x, y) {
  let best = Infinity;
  for (const r of gridItems(map.railGrid)) {
    const pts = r.pts;
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1][0], ay = pts[i - 1][1], dx = pts[i][0] - ax, dy = pts[i][1] - ay;
      if (Math.min(ax, ax + dx) > x + best || Math.max(ax, ax + dx) < x - best || Math.min(ay, ay + dy) > y + best || Math.max(ay, ay + dy) < y - best) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
    }
  }
  return best;
}

function freeSpot(map, qx, qy) {
  const [sx, sy] = map.escapeBuilding(qx, qy, 0.5);
  if (Math.hypot(sx - qx, sy - qy) > 0.2 || isInWater(map, sx, sy) || railDist(map, sx, sy) < RAIL_CLEAR) return null;
  return map.canWalkOut(sx, sy) ? { x: sx, y: sy } : null;
}

// First free, walkable spot clear of the tracks, from the station point
// outwards away from the platform: the forecourt when the point lies inside
// the station hall, the station square when it lies between the tracks.
function entranceSpot(map, x, y, px, py) {
  let ux = x - px, uy = y - py;
  const ul = Math.hypot(ux, uy);
  if (ul > 2) {
    ux /= ul; uy /= ul;
    for (let k = 0; k <= 60; k += 2) {
      const hit = freeSpot(map, x + ux * k, y + uy * k);
      if (hit) return hit;
    }
  }
  for (let r = 4; r <= 70; r += 3) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const hit = freeSpot(map, x + Math.cos(a) * r, y + Math.sin(a) * r);
      if (hit) return hit;
    }
  }
  return map.findOpenSpawn(x, y, 150);
}

// A halt out in the country (map.countryStations): no city data round it, so
// the machine stands on the platform itself, on the station side of the track.
// #927: it used to stand 7 m off the track, and on a double-track line that is
// exactly the second track (Warffum, Usquert). The platform lies PLAT_OFF from
// the own track with a width of PLAT_W and the machine stands on that slab,
// clear of the shelter.
// #961: the slab is also a real floor in the height model, so you arrive ON the
// platform (Zuidhorn used to drop you beyond the second track, with the machine
// on the far side of the island platform) and a train does not hit you there.
const PLAT_LEN = 80, PLAT_W = 3.2, PLAT_OFF = 3.3, PLAT_TOP = 1.02, RAMP_LEN = 7;
const MACHINE_OFF = PLAT_OFF + 0.4;         // 3.7 m van het spoor: op de perrontegel
const ARRIVE_OFF = PLAT_OFF - 0.3;          // 3,0 m: tussen de automaat en de rand, op de tegel
const RAMP_HW = (PLAT_W - 0.6) / 2;         // de oprit is 2,6 m breed
const r2 = (v) => Math.round(v * 100) / 100;

// Waar de automaat staat, in wereldcoördinaten. Puur, zodat de test hem kan
// narekenen zonder de scène.
export function countryMachineSpot(px, py, nx, ny) {
  return { x: px + nx * MACHINE_OFF, y: py + ny * MACHINE_OFF, z: PLAT_TOP };
}

// Het perron van een landhalte als rij in map.perrons (#961): dezelfde vloer als
// de stadstations, met aan beide koppen de helling die buildPlatform er al tekent.
// #1348: met `route` en `s` (de plek van de halte op de lijn) volgt het perron de lijn: een rechte plaat van 80 m
// lag bij een bocht tot 7 m van het spoor (Winsum, Hoogezand) of er dwars op (de rand tot 0,3 m van de rail), en bij een
// eindstation stak hij voorbij het laatste spoor. De punten liggen om de PLAT_STAP m, PLAT_OFF langs de lijn, tussen de
// koppen van de lijn. Puur, zodat de test hem kan narekenen zonder de scène.
const PLAT_STAP = 2;
export function countryPlatformCurve(route, s, nx, ny) {
  const lo = Math.max(0, s - PLAT_LEN / 2), hi = Math.min(route.len, s + PLAT_LEN / 2);
  const out = [];
  const n = Math.max(1, Math.ceil((hi - lo) / PLAT_STAP));
  for (let i = 0; i <= n; i++) {
    const at = lo + (hi - lo) * i / n;
    const a = routePoint(route, at - 3), b = routePoint(route, at + 3), c = routePoint(route, at);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let qx = -(b[1] - a[1]) / l, qy = (b[0] - a[0]) / l;
    if (qx * nx + qy * ny < 0) { qx = -qx; qy = -qy; }
    out.push([r2(c[0] + qx * PLAT_OFF), r2(c[1] + qy * PLAT_OFF)]);
  }
  return out;
}
export function countryPlatformRow(px, py, tx, ty, nx, ny, name, route = null, s = 0) {
  const id = 'halte-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  if (route && route.len > 12) {
    const c = countryPlatformCurve(route, s, nx, ny);
    if (c.length >= 3) {
      const p = c.map((q) => [q[0], q[1], PLAT_W / 2, PLAT_TOP]);
      const r = [];
      for (const [i, j] of [[0, 1], [c.length - 1, c.length - 2]]) {
        const ux = c[i][0] - c[j][0], uy = c[i][1] - c[j][1], l = Math.hypot(ux, uy) || 1;   // de lijn uit, van het perron af
        r.push({ a: [c[i][0], c[i][1]], b: [r2(c[i][0] + ux / l * RAMP_LEN), r2(c[i][1] + uy / l * RAMP_LEN)], hw: RAMP_HW, za: PLAT_TOP, zb: 0, k: 'helling' });
      }
      return { id, nm: 'Perron', st: name, p, r };
    }
  }
  const cx = px + nx * PLAT_OFF, cy = py + ny * PLAT_OFF;
  const hx = tx * (PLAT_LEN / 2), hy = ty * (PLAT_LEN / 2);
  const p = [
    [r2(cx - hx), r2(cy - hy), PLAT_W / 2, PLAT_TOP],
    [r2(cx + hx), r2(cy + hy), PLAT_W / 2, PLAT_TOP],
  ];
  const r = [];
  for (const e of [-1, 1]) {
    const ax = cx + tx * e * (PLAT_LEN / 2), ay = cy + ty * e * (PLAT_LEN / 2);
    r.push({
      a: [r2(ax), r2(ay)],
      b: [r2(ax + tx * e * RAMP_LEN), r2(ay + ty * e * RAMP_LEN)],
      hw: RAMP_HW, za: PLAT_TOP, zb: 0, k: 'helling',
    });
  }
  return { id, nm: 'Perron', st: name, p, r };
}

// De aankomstplek van een halte: op het perron, naast de automaat. Zonder
// perronvloer (een testmap zonder hoogtemodel) of op water/een gebouw valt hij
// terug op de eerste vrije plek aan de stationskant.
export function countryArriveSpot(map, px, py, nx, ny) {
  const x = px + nx * ARRIVE_OFF, y = py + ny * ARRIVE_OFF;
  if (!isInWater(map, x, y) && !buildingAt(map, x, y, 0.5)) return { x, y, z: PLAT_TOP };
  for (let d = PLAT_OFF + PLAT_W / 2 + 1.5; d <= 60; d += 1.5) {
    const qx = px + nx * d, qy = py + ny * d;
    if (isInWater(map, qx, qy) || railDist(map, qx, qy) < RAIL_CLEAR) continue;
    if (buildingAt(map, qx, qy, 1)) continue;
    if (map.canWalkOut && !map.canWalkOut(qx, qy)) continue;
    return { x: qx, y: qy, z: 0 };
  }
  const q = map.findOpenSpawn ? map.findOpenSpawn(px + nx * 20, py + ny * 20, 60) : null;
  return q ? { x: q.x, y: q.y, z: 0 } : { x: px + nx * 20, y: py + ny * 20, z: 0 };
}

// Aan welke kant van de lijn het perron komt (#1348): aan de kant van het station (def), tenzij daar een ander spoor te dicht langs
// ligt (Sauwerd: een tweede lijn op 2 m van het perron); dan de andere kant als die vrij is. andere: de overige lijnen ({ pts }).
// Geeft de plek, de raaklijn en de normaal naar het perron: { px, py, tx, ty, nx, ny }. Puur.
export function countryPlatformPlan(route, s, def, andere = []) {
  const [px, py] = routePoint(route, s);
  const [tx, ty] = tangentAt(route, s);
  let nx = -ty, ny = tx;
  if ((def.x - px) * nx + (def.y - py) * ny < 0) { nx = -nx; ny = -ny; }
  const near = (P, x, y) => {
    let best = Infinity;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, ay] = P[i], [bx, by] = P[i + 1];
      if ((ax < x - 30 && bx < x - 30) || (ax > x + 30 && bx > x + 30) || (ay < y - 30 && by < y - 30) || (ay > y + 30 && by > y + 30)) continue;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
      best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
    return best;
  };
  const vrij = (sg) => {   // de kleinste afstand van de rand van het perron tot een ander spoor, over de lengte van het perron
    let m = Infinity;
    for (const c of countryPlatformCurve(route, s, nx * sg, ny * sg)) for (const o of andere) m = Math.min(m, near(o.pts, c[0], c[1]) - PLAT_W / 2);
    return m;
  };
  if (andere.length && vrij(1) < PLATFORM_EDGE - 0.05 && vrij(-1) > vrij(1)) { nx = -nx; ny = -ny; }
  return { px, py, tx, ty, nx, ny };
}

function placeCountryStation(map, def, stops, scene) {
  const st = stops[0];
  const andere = [...new Set(getTrains().map((t) => t.route))].filter((r) => r !== st.route);
  const { px, py, tx, ty, nx, ny } = countryPlatformPlan(st.route, st.s, def, andere);
  const m = countryMachineSpot(px, py, nx, ny);
  const s = {
    name: def.name, short: shortName(def.name), x: m.x, y: m.y, stops, exitAngle: Math.atan2(ny, nx), country: true,
    arrive: countryArriveSpot(map, px, py, nx, ny),
    rail: { x: px, y: py, nx, ny },
    row: countryPlatformRow(px, py, tx, ty, nx, ny, def.name, st.route, st.s),
  };
  s.machine = buildMachine(m.x, m.y, s.exitAngle, PLAT_TOP);
  scene.add(s.machine);
  scene.add(s.row.p.length > 2 ? buildPlatformCurved(s.row, tx, ty, nx, ny) : buildPlatform(px, py, tx, ty, nx, ny));
  return s;
}

// Once the tiles round a country halt are in (prepareCountryStations, from
// ommelandfun.js) the arrival spot is checked against the real water and
// buildings; without tiles it stayed on the platform.
function settleCountryStation(map, s) {
  if (!s.rail) return;
  s.arrive = countryArriveSpot(map, s.rail.x, s.rail.y, s.rail.nx, s.rail.ny);
}

export async function prepareCountryStations(map) {
  for (const s of stations) {
    if (!s.country || s.settled) continue;
    s.settled = true;
    await withTiles(map, [[s.x, s.y]], () => settleCountryStation(map, s), { radius: 60, token: 'station' });
  }
}

// Concrete platform with a shelter beside a country halt: its top 0.76 m
// above the rails (RAIL_TOP 0.26), the edge 1.7 m from the track's centre,
// a ramp down at either end. The floor itself comes from map.perrons (see
// countryPlatformRow); the posts at the ramp feet keep a car off it (#436).
function buildPlatform(px, py, tx, ty, nx, ny) {
  const g = new THREE.Group();
  g.position.set(px + nx * PLAT_OFF, 0, py + ny * PLAT_OFF);
  g.rotation.y = -Math.atan2(ty, tx);
  // local frame: x along the track, z away from it (the side the station is on)
  const side = Math.sign((-ty) * nx + tx * ny) || 1;
  // De vloer van een halte draagt dezelfde tegel als de perrons in de stad (#502): één egale
  // Lambert-kleur werd 's nachts één blauw/grijs vlak zonder voegen, terwijl de straat ernaast
  // wél betegeld is. perronTegelUV zet de tegel op 0,5 m, ook over een plaat van 80 m.
  const mat = perronMateriaal(0xa8a49a);
  const slab = new THREE.Mesh(perronTegelUV(new THREE.BoxGeometry(PLAT_LEN, PLAT_TOP, PLAT_W)), mat);
  slab.position.y = PLAT_TOP / 2;
  slab.receiveShadow = true;
  g.add(slab);
  // de rand: een betonband als stoeprand, geen streep verf (#502)
  const edge = new THREE.Mesh(perronTegelUV(new THREE.BoxGeometry(PLAT_LEN, 0.02, RAND_M)), perronMateriaal(RAND_KLEUR));
  edge.position.set(0, PLAT_TOP + 0.01, -side * (PLAT_W / 2 - RAND_M / 2));
  g.add(edge);
  const slope = Math.atan2(PLAT_TOP, RAMP_LEN), rl = Math.hypot(PLAT_TOP, RAMP_LEN);
  for (const e of [-1, 1]) {
    const ramp = new THREE.Mesh(perronTegelUV(new THREE.BoxGeometry(rl, 0.2, RAMP_HW * 2)), mat);
    ramp.position.set(e * (PLAT_LEN / 2 + RAMP_LEN / 2), PLAT_TOP / 2 - 0.08, 0);
    ramp.rotation.z = -e * slope;
    ramp.receiveShadow = true;
    g.add(ramp);
  }
  const glass = new THREE.MeshLambertMaterial({ color: dsWereld(0x9fb8c0), transparent: true, opacity: 0.45 });
  // de kap boven de halte is een leien dak, geen blauw vlak (#502): het verzadigde blauw
  // (0x2d5fa8) las 's nachts als een tweede, lichtgevend perron boven de vloer
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 1.8), new THREE.MeshLambertMaterial({ color: dsWereld(0x55606a) }));
  const back = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 0.05), glass);
  for (const [m, o, h] of oudeKapAan() ? [[roof, 0.9, PLAT_TOP + 2.35], [back, 1.4, PLAT_TOP + 1.12]] : []) { // stations-hero: de perronsets (herostations_layer3d.js) vervangen dit luifeltje
    m.position.set(12, h, side * o);
    m.castShadow = true;
    g.add(m);
  }
  // paaltjes aan de voet van de hellingen, net als bij de perrons in de stad: een
  // voetganger of fiets past er tussen, een auto niet (#436)
  const cx = px + nx * PLAT_OFF, cy = py + ny * PLAT_OFF;
  const paalGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.9, 8);
  const paalMat = new THREE.MeshLambertMaterial({ color: dsWereld(0xe3b81f) });
  for (const e of [-1, 1]) {
    const lx = e * (PLAT_LEN / 2 + RAMP_LEN);
    for (const o of [-PAAL_GAT, PAAL_GAT]) {
      const x = cx + tx * lx + nx * o, y = cy + ty * lx + ny * o;
      const paal = new THREE.Mesh(paalGeo, paalMat);
      paal.position.set(lx, 0.45, o);
      paal.castShadow = true;
      g.add(paal);
      addStaticCollider('post', x, y, 0.11);
    }
  }
  return g;
}

// Het perron langs een bocht (#1348): de vloer, de rand en de hellingen volgen de punten van de rij (countryPlatformRow). De plaat is één
// lint (bovenkant, twee zijkanten, twee koppen) met de tegel op 0,5 m; de hellingen, de kap en de paaltjes staan in het raam van de lijn op
// de plek waar ze horen, zoals de rechte plaat ze in zijn eigen raam heeft.
function platformFrame(g, x, y, tx, ty) {
  const f = new THREE.Group();
  f.position.set(x, 0, y);
  f.rotation.y = -Math.atan2(ty, tx);
  g.add(f);
  return f;
}
function buildPlatformCurved(row, tx0, ty0, nx0, ny0) {
  const g = new THREE.Group();
  const c = row.p, n = c.length;
  const tan = (i) => {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  // links of rechts van de plaat ligt het spoor (de kant van -(nx, ny)): de rand en de kap volgen die kant
  const side = Math.sign((-ty0) * nx0 + tx0 * ny0) || 1;
  const mat = perronMateriaal(0xa8a49a);
  const pos = [], idx = [];
  // per punt vier hoekpunten: linksboven, rechtsboven, linksonder, rechtsonder
  for (let i = 0; i < n; i++) {
    const [tx, ty] = tan(i), qx = -ty, qy = tx, h = PLAT_W / 2;
    for (const [o, y] of [[h, PLAT_TOP], [-h, PLAT_TOP], [h, 0], [-h, 0]]) pos.push(c[i][0] + qx * o, y, c[i][1] + qy * o);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 4, b = a + 4;
    idx.push(a, b, a + 1, a + 1, b, b + 1);              // boven
    idx.push(a, a + 2, b, b, a + 2, b + 2);              // links
    idx.push(a + 1, b + 1, a + 3, a + 3, b + 1, b + 3);  // rechts
  }
  for (const [i, dir] of [[0, 1], [n - 1, -1]]) {         // de koppen
    const a = i * 4;
    if (dir > 0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const slab = new THREE.Mesh(perronTegelUV(geo), mat);
  slab.receiveShadow = true;
  g.add(slab);
  // de rand: een betonband langs de spoorkant
  const ep = [], ei = [];
  for (let i = 0; i < n; i++) {
    const [tx, ty] = tan(i), qx = -ty, qy = tx, h = PLAT_W / 2;
    for (const o of [-side * h, -side * (h - RAND_M)]) ep.push(c[i][0] + qx * o, PLAT_TOP + 0.02, c[i][1] + qy * o);
  }
  for (let i = 0; i < n - 1; i++) { const a = i * 2, b = a + 2; ei.push(a, b, a + 1, a + 1, b, b + 1); }
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
  eg.setIndex(ei);
  eg.computeVertexNormals();
  g.add(new THREE.Mesh(perronTegelUV(eg), perronMateriaal(RAND_KLEUR)));
  // de hellingen aan beide koppen
  const slope = Math.atan2(PLAT_TOP, RAMP_LEN), rl = Math.hypot(PLAT_TOP, RAMP_LEN);
  for (const r of row.r) {
    const ux = r.b[0] - r.a[0], uy = r.b[1] - r.a[1], l = Math.hypot(ux, uy) || 1;
    const f = platformFrame(g, (r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2, ux / l, uy / l);   // x langs de helling, van het perron af
    const ramp = new THREE.Mesh(perronTegelUV(new THREE.BoxGeometry(rl, 0.2, RAMP_HW * 2)), mat);
    ramp.position.set(0, PLAT_TOP / 2 - 0.08, 0);
    ramp.rotation.z = -slope;
    ramp.receiveShadow = true;
    f.add(ramp);
  }
  // de kap en de achterwand: een stuk van het midden af, op het stuk lint dat daar ligt
  const mid = Math.min(n - 1, (n >> 1) + 3), [mtx, mty] = tan(mid);
  const f = platformFrame(g, c[mid][0], c[mid][1], mtx, mty);
  const glass = new THREE.MeshLambertMaterial({ color: dsWereld(0x9fb8c0), transparent: true, opacity: 0.45 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 1.8), new THREE.MeshLambertMaterial({ color: dsWereld(0x55606a) }));
  const back = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 0.05), glass);
  for (const [m, o, h] of oudeKapAan() ? [[roof, 0.9, PLAT_TOP + 2.35], [back, 1.4, PLAT_TOP + 1.12]] : []) { // stations-hero: de perronsets (herostations_layer3d.js) vervangen dit luifeltje
    m.position.set(0, h, side * o);
    m.castShadow = true;
    f.add(m);
  }
  // paaltjes aan de voet van de hellingen (een voetganger of fiets past er tussen, een auto niet, #436)
  const paalGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.9, 8);
  const paalMat = new THREE.MeshLambertMaterial({ color: dsWereld(0xe3b81f) });
  for (const r of row.r) {
    const ux = r.b[0] - r.a[0], uy = r.b[1] - r.a[1], l = Math.hypot(ux, uy) || 1, qx = -uy / l, qy = ux / l;
    for (const o of [-PAAL_GAT, PAAL_GAT]) {
      const paal = new THREE.Mesh(paalGeo, paalMat);
      paal.position.set(r.b[0] + qx * o, 0.45, r.b[1] + qy * o);
      paal.castShadow = true;
      g.add(paal);
      addStaticCollider('post', r.b[0] + qx * o, r.b[1] + qy * o, 0.11);
    }
  }
  return g;
}

function placeStation(map, def, scene) {
  const stops = stopsFor(def.name);
  if (!stops.length || !Number.isFinite(def.x)) return null;
  if (def.country) return placeCountryStation(map, def, stops, scene);
  const st = stops[0];
  const [px, py] = routePoint(st.route, st.s);
  const open = entranceSpot(map, def.x, def.y, px, py);
  if (!open) return null;
  let ex = open.x - px, ey = open.y - py;
  const el = Math.hypot(ex, ey) || 1;
  ex /= el; ey /= el;
  const exitAngle = Math.atan2(ey, ex);
  // arrivals step off a few metres further out, facing away from the tracks
  let arrive = null;
  for (const r of [3, 2, 4.5, 1.2]) {
    const [ax, ay] = map.escapeBuilding(open.x + ex * r, open.y + ey * r, 0.4);
    if (!isInWater(map, ax, ay) && Math.hypot(ax - open.x, ay - open.y) > 0.9 && railDist(map, ax, ay) > RAIL_CLEAR - 2) { arrive = { x: ax, y: ay }; break; }
  }
  const s = {
    name: def.name, short: shortName(def.name), x: open.x, y: open.y, stops, exitAngle,
    arrive: arrive || { x: open.x, y: open.y },
  };
  scene.add(buildMachine(s.x, s.y, exitAngle));
  return s;
}

let stationSitesGroup = null;
export function initStationTravel(w) {
  world = w;
  const scene = getScene() || { add() {} };
  const defs = (w.map.stations || []).concat((w.map.countryStations || []).map((d) => ({ ...d, country: true })));
  stations = defs.map((d) => placeStation(w.map, d, scene)).filter(Boolean);
  // #961: de perrons van de landhaltes zijn echte vloeren, net als die van de
  // stadstations, zodat de aankomst op het perron zelf kan liggen.
  const rows = stations.filter((s) => s.row).map((s) => s.row);
  if (rows.length && w.map) {
    const bestaand = w.map.perrons || (w.map.perrons = []);
    let toegevoegd = false;
    for (const r of rows) {
      if (bestaand.some((q) => q.id === r.id)) continue;
      bestaand.push(r);
      toegevoegd = true;
    }
    if (toegevoegd) w.map.elev = addPerrons(w.map, w.map.elev);
  }
  // stations-hero: platform sets on the platform rows (at their own height), bus shelters, kiosks and bike stores (docs/STATIONS-HERO.md)
  if (stationSitesGroup) { if (stationSitesGroup.parent) stationSitesGroup.parent.remove(stationSitesGroup); for (const c of stationSitesGroup.children) if (c.dispose) c.dispose(); stationSitesGroup = null; }
  if (w.map && scene.add) { stationSitesGroup = buildStationSites(w.map.perrons || []); if (stationSitesGroup) scene.add(stationSitesGroup); }
  if (!fadeEl) {
    fadeEl = document.createElement('div');
    fadeEl.id = 'train-fade';
    fadeEl.style.cssText = 'position:fixed;inset:0;z-index:14;background:var(--ds-c-glas);opacity:0;pointer-events:none;';
    document.body.appendChild(fadeEl);
  }
}

function blockReason(w) {
  if (w.wanted > 0) return 'Kaartje? Met die sterren boven je hoofd?';
  return gateWhy(w, 'ov'); // playergate.js
}

function nearestStation(w) {
  const p = hoofdspeler(w);
  if (trip || w.pigeonMode || p.inVehicle || w.trainDriving || p.swimming || p.water) return null;
  let best = null, bd = USE_RADIUS;
  for (const s of stations) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

export function stationPrompt(w) {
  const s = nearestStation(w);
  if (!s) return null;
  const why = blockReason(w);
  return { id: 'trein-' + s.short, x: s.x, y: s.y, h: 2.9, key: 'E', label: 'Met de trein', sub: why || `Kaartautomaat ${s.short}`, ring: true, dim: !!why };
}

export function stationSecondary(w) {
  if (trip || w.pigeonMode || hoofdspeler(w).inVehicle) return [];
  const { x, y } = hoofdspeler(w);
  const out = [];
  for (const s of stations) {
    if (Math.abs(s.x - x) > 22 || Math.abs(s.y - y) > 22) continue;
    out.push({ id: 'trein2-' + s.short, x: s.x, y: s.y, h: 2.3, label: 'Kaartautomaat', sub: 'Reizen met de trein: loop erheen en druk E', kind: 'place' });
  }
  return out;
}

// --- routes and prices -------------------------------------------------------

function directLeg(a, b) {
  let best = null;
  for (const sa of a.stops) {
    const sb = b.stops.find((x) => x.route === sa.route);
    if (!sb) continue;
    const leg = { route: sa.route, train: sa.train, from: sa, to: sb, len: Math.abs(sb.s - sa.s) };
    // the double-deck intercity looks best in the ride shot
    if (!best || (sa.train.type === 'virm' && best.train.type !== 'virm')) best = leg;
  }
  return best;
}

function planTrip(a, b) {
  const d = directLeg(a, b);
  if (d) return [d];
  const hub = stations.find((s) => s.name === HUB);
  if (!hub || hub === a || hub === b) return null;
  const l1 = directLeg(a, hub), l2 = directLeg(hub, b);
  return l1 && l2 ? [l1, l2] : null;
}

function tripInfo(legs) {
  const len = legs.reduce((n, l) => n + l.len, 0);
  const price = loopbaanPrijs('trein', Math.max(4, Math.min(8, Math.round(3 + len / 900)))); // vaste reizigers krijgen korting (#381)
  const minutes = Math.round(3 + len / 450) + (legs.length > 1 ? 4 : 0);
  return { len, price, minutes };
}

function lineLabel(leg) {
  const last = leg.route.stops[leg.to.idx > leg.from.idx ? leg.route.stops.length - 1 : 0].name;
  return `${leg.train.cfg.label} richting ${last}`;
}

function spoor(station, leg) {
  let n = station.name.length;
  for (const ch of leg.route.name) n += ch.charCodeAt(0);
  n %= 5;
  return `spoor ${n + 1}${n % 2 ? 'b' : ''}`;
}

// Het station bij dit punt met zijn diensten (de kaartautomaat, USE_RADIUS), voor de host die de dienstaanvraag van een gast
// controleert (treinrijders.js): de gast stond zelf bij de automaat, de host rekent dat na met het lichaam van de gast.
export function stationOptiesBij(x, y) {
  let best = null, bd = USE_RADIUS + 1.2; // iets ruimer dan E: de figuur van de gast loopt een beeld achter
  for (const s of stations) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best ? { station: best, opties: stationOpties(best) } : null;
}
// De treindienst vanaf dit station (treindienststart.js zet de starter; een import zou een kring maken met traindrive.js).
let dienstStarter = null;
export function zetDienstStarter(f) { dienstStarter = f; }
// How to drive a train yourself, with key tokens (they follow rebinding and the pad): the item desc renders them as keycaps
// (shopui.js keyTextHtml); the status line is plain text, so plainKeyText names the bound keys.
export const ZELF_RIJDEN = 'Loop naar een stilstaande trein, druk {E} en daarna {G}';

function dienstItems(w, here) {
  // elke speler kan de dienst starten (#1584): een gast vraagt het de host (treinrijders.js), die de trein neerzet en zijn dienst bijhoudt
  const items = stationOpties(here).map((o) => ({
    id: 'dienst-' + o.key, label: o.tekst, desc: stationRegel(o),
    cols: [`${o.haltes} haltes`], verb: 'Rijden ·', price: 0, swatch: ['#2f7d46'],
    buy() {
      if (!dienstStarter) return plainKeyText(ZELF_RIJDEN);
      closeShopMenu();
      const r = dienstStarter(w, here, o); // true, false (de trein staat niet klaar) of een tekst (wel ingestapt, geen dienst; #1481)
      return r === true ? 'Instappen: je rijdt de dienst' : typeof r === 'string' ? r : 'De trein staat nu niet klaar';
    },
  }));
  items.push({ id: 'zelf-besturen', label: 'Zelf een stilstaande trein besturen', desc: ZELF_RIJDEN, cols: [], verb: 'Zo werkt het', price: 0, swatch: ['#2f7d46'], buy() { return plainKeyText(ZELF_RIJDEN); } });
  return items;
}

function menuFor(w, here) {
  const board = BOARD_LINES[Math.floor(Math.random() * BOARD_LINES.length)];
  return {
    type: 'station', icon: stationIcon(), color: BADGE_COLOR,
    name: `Kaartautomaat ${here.short}`,
    tagline: 'Inchecken met je reiskaart. Of gewoon contant, we zijn in Grunn.',
    sections() {
      const trips = [];
      for (const dest of stations) {
        if (dest === here) continue;
        const legs = planTrip(here, dest);
        if (!legs) continue;
        const info = tripInfo(legs);
        const via = legs.length > 1 ? ` · overstappen op ${legs[0].to.route.stops[legs[0].to.idx].name.replace(/^Groningen\s+/, '')}` : '';
        trips.push({
          id: 'trein-' + dest.short, label: dest.name,
          desc: `${lineLabel(legs[0])} · ${spoor(here, legs[0])}${via}${VILLAGES[dest.name] ? ` · Te doen: ${VILLAGES[dest.name].teaser.toLowerCase()}` : ''}`,
          cols: [`${info.minutes} min`], verb: 'Snel reizen ·',
          route: { from: here.short, to: dest.short, minutes: info.minutes, text: `${lineLabel(legs[0])}, ${spoor(here, legs[0])}${via}.`, teaser: VILLAGES[dest.name] ? `Te doen: ${VILLAGES[dest.name].teaser.toLowerCase()}` : '', board },
          price: info.price, swatch: [legs[0].train.type === 'virm' ? '#2f7d46' : '#e36a1d'],
          disabled: w.money < info.price ? 'Te weinig geld' : null,
          buy() {
            if (w.money < info.price) return null;
            closeShopMenu();
            // een gast reist ook zelf (alleen de korte scène in zijn eigen spel; de host zet zijn lichaam neer, multiplayerreis.js): de treinen en de wereld blijven van de host
            if (w.coopRole === 'client') {
              const optie = ticketRitOptie(legs, info);
              if (!optie) return 'Deze reis lukt nu niet';
              import('./reisrit.js').then((m) => m.startMeerijden(w, optie, { x: dest.x, y: dest.y, name: dest.name })).catch((e) => console.warn('stationtravel: gast reist', e));
              return 'Instappen, deuren sluiten';
            }
            if (!startTrip3d(w, here, dest, legs, info)) startTrip(w, here, dest, legs, info, board); // #926: de echte rit; lukt die niet, dan de korte film
            return 'Instappen, deuren sluiten';
          },
        });
      }
      // onderduiken (r-trein): the villages out in the Ommeland first
      if (w.storyActivity === 'hideout') {
        const isVillage = (it) => !!VILLAGES[it.label];
        for (const it of trips) if (isVillage(it)) it.tag = 'Onderduiken';
        trips.sort((a, b) => isVillage(b) - isVillage(a));
        return [{ title: 'Onderduiken: snel reizen naar een dorp', note: 'Kies een dorp in het Ommeland, daar zoekt niemand jullie. Je koopt een kaartje en staat er na een korte scène.', items: trips }];
      }
      // only stations inside the map: the off-map ends of the lines aren't offered
      return [{ title: 'Snel reizen met een kaartje', note: `${board}. Een korte scène en je staat er.`, items: trips }, { title: 'Als passagier meegaan', note: 'Je zit in de trein en ziet elke halte langskomen. Houd {SPACE} ingedrukt om naar je halte te springen.', items: rideItems(w, here) }, { title: 'Zelf de trein besturen', note: 'Een treindienst rijden: een trein staat klaar op dit station. Je rijdt de dienst van perron naar perron: stoppen bij het perron, deuren open met {O}, niet te vroeg weg. Betaald per dienst.', items: dienstItems(w, here) }];
    },
  };
}

// Runs before the shop/horeca/player E handlers.
export function tryStationInteract(w) {
  const input = w.input;
  if (!input || isShopOpen() || isCinematicActive() || w.pigeonMode || trip) return false;
  if (!(input.wasPressed('e') || input.wasPressed('f'))) return false;
  const s = nearestStation(w);
  if (!s) return false;
  input.consume('e');
  input.consume('f');
  const why = blockReason(w);
  if (why) { w.addMessage(why, 2.8); return true; }
  openShopMenu(w, menuFor(w, s));
  return true;
}

// --- the ride ----------------------------------------------------------------

const W3 = (x, y, z) => ({ x, y, z });
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

function saveTrain(t) {
  return { t, c: t.c, v: t.v, dir: t.dir, target: t.target, state: t.state, timer: t.timer };
}

function restoreTrain(s) {
  Object.assign(s.t, { c: s.c, v: s.v, dir: s.dir, target: s.target, state: s.state, timer: s.timer });
  placeTrain(s.t);
}

function poseTrain(t, c, dir) {
  t.c = c;
  t.dir = dir;
  t.state = 'run';
  placeTrain(t);
}

function sideOf(route, s, x, y) {
  const [tx, ty] = tangentAt(route, s);
  const [px, py] = routePoint(route, s);
  const nx = -ty, ny = tx;
  const k = (x - px) * nx + (y - py) * ny >= 0 ? 1 : -1;
  return { tx, ty, nx: nx * k, ny: ny * k, px, py };
}

function setFocus(w, x, y) {
  w.player.x = x;
  w.player.y = y;
  const c = w.companion;
  if (c && !c.inVehicle) { c.x = x; c.y = y; }
}

// Kwaliteitsronde 0.70 (S11b, #926, #1478): het kaartje is een echte 3D-rit over het spoor (reisrit3d.js), net als "Reis erheen" op de
// kaart. De aankomst blijft die van de automaat (arrive: perron, tellers, prestaties, klok). Lukt de echte rit niet (geen spoor in
// de tegels, een fout), dan geeft dit false of valt het terug op de korte film, nooit een zwart scherm.
function startTrip3d(w, from, to, legs, info) {
  const optie = ticketRitOptie(legs, info);
  if (!optie) return false;
  let echt = null;
  try { echt = start3dRit(w, optie, ritPlan(optie), { x: to.x, y: to.y, name: to.name }); } catch (e) { console.warn('stationtravel: echte rit', e); echt = null; }
  if (!echt) return false;
  noteMoney('Reizen');
  w.money -= info.price;
  if (storyOutfit()) setStoryOutfit(null); // na de kraak (H6) reizen ze in het zwart: op het treintoilet kleden ze zich om
  returnStolenTrains();
  const trains = [...new Set(legs.map((l) => l.train))];
  trip = { saved: trains.map(saveTrain), from, to, legs, info, phase: 'rit' };
  const laadTeller = w.loadCount || 0;
  const terug = () => {
    // de echte rit viel weg: het geld terug en de korte film, zodat de reis toch aankomt
    if (!trip) return;
    for (const s of trip.saved) restoreTrain(s);
    trip = null;
    w.money += info.price;
    startTrip(w, from, to, legs, info, '');
  };
  Promise.resolve(echt).then((res) => {
    if ((w.loadCount || 0) !== laadTeller) { trip = null; return; } // een save geladen tijdens de rit: de geladen wereld blijft staan
    if (res && res.terugval) terug(); else arrive(w);
  }, (e) => { console.warn('stationtravel: echte rit mislukt', e); if ((w.loadCount || 0) === laadTeller) terug(); else trip = null; });
  return true;
}

function startTrip(w, from, to, legs, info, board) {
  noteMoney('Reizen');
  w.money -= info.price;
  const first = legs[0], last = legs[legs.length - 1];
  const dirA = Math.sign(first.to.s - first.from.s) || 1;
  const A = sideOf(first.route, first.from.s, from.x, from.y);
  const arrive3 = arrivalShot(w, last, to);
  // the ride shot stays near the origin, where the city is already streamed in
  const midLeg = first;
  const midDir = dirA;
  const midS = first.from.s + dirA * Math.min(first.len * 0.4, 320);
  returnStolenTrains();
  const trains = [...new Set(legs.map((l) => l.train))];
  trip = { saved: trains.map(saveTrain), from, to, legs, info, phase: '' };
  // after the kraak (H6) they travel in black: on the train toilet they change back
  const change = !!storyOutfit();
  const tA = first.train, tB = midLeg.train;
  const halfA = tA.halfLen;
  const lines = [
    { at: 0.4, dur: 2.0, speaker: '', text: `${lineLabel(first)} vertrekt van ${spoor(from, first)}` },
    { at: SHOT_A + 0.3, dur: 2.1, speaker: '', text: change ? CHANGE_LINE : legs.length > 1 ? `Overstappen op ${HUB}` : board },
    { at: SHOT_A + SHOT_B + 0.3, dur: 2.1, speaker: '', text: `Welkom in ${to.name}` },
  ];

  const shot = (u, t) => {
    const fadeIn = Math.min(1, t / FADE);
    let fade = 1 - fadeIn;
    // after a cut the screen stays dark a moment while the new spot streams in
    for (const [cut, hold] of [[SHOT_A, 0.2], [SHOT_A + SHOT_B, 0.45]]) {
      const d = t < cut ? (cut - t) / FADE : Math.max(0, t - cut - hold) / 0.35;
      fade = Math.max(fade, 1 - Math.min(1, d));
    }
    if (t > DURATION - FADE) fade = Math.max(fade, (t - (DURATION - FADE)) / FADE);
    if (fadeEl) fadeEl.style.opacity = String(fade);

    if (t < SHOT_A) {
      // pulling out of the origin platform, seen from the platform edge
      const k = Math.max(0, t - 0.7);
      poseTrain(tA, first.from.s + dirA * 0.5 * 4.5 * k * k, dirA);
      setFocus(w, A.px + A.nx * 5, A.py + A.ny * 5);
      const q = t / SHOT_A;
      const cs = first.from.s + dirA * lerp(-halfA * 0.1, halfA * 0.1, q);
      const [cx, cy] = routePoint(first.route, cs);
      const [lx, ly] = routePoint(first.route, first.from.s + dirA * (halfA + 40));
      return { position: W3(cx + A.nx * 6.2, cy + A.ny * 6.2, 2.4 + railZ(cx, cy)), lookAt: W3(lx + A.nx * 1.5, ly + A.ny * 1.5, 2.2 + railZ(lx, ly)), fov: 55, cut: true };
    }
    if (t < SHOT_A + SHOT_B) {
      // exterior: a calm side-on tracking shot through the countryside
      const tt = t - SHOT_A;
      const c = midS + midDir * 20 * tt;
      poseTrain(tB, c, midDir);
      const S = sideOf(midLeg.route, c, from.x, from.y);
      setFocus(w, S.px, S.py);
      const back = lerp(22, 12, smooth(tt / SHOT_B));
      const px = S.px - S.tx * midDir * back + S.nx * 26, py = S.py - S.ty * midDir * back + S.ny * 26;
      const z = railZ(S.px, S.py);
      return { position: W3(px, py, 11 + z), lookAt: W3(S.px + S.tx * midDir * 10, S.py + S.ty * midDir * 10, 2.5 + z), fov: 50, cut: true };
    }
    // rolling into the destination platform, the head stopping short of the camera
    return arrive3(t - SHOT_A - SHOT_B);
  };

  const ok = playCinematic({
    id: 'train-travel', priority: 3, duration: DURATION, pause: true, letterbox: true, skippable: true,
    kicker: 'Met de trein', title: `Naar ${to.name}`, cardFor: 2.2, lines, shot,
    onStart() {
      w.cinematicHidePlayers = true;
      if (change) setStoryOutfit(null);
      const q = w.audioEvents || (w.audioEvents = []);
      q.push({ kind: 'train_horn', x: A.px, y: A.py });
    },
    onEnd() { arrive(w); },
  });
  if (!ok) { if (change) setStoryOutfit(null); arrive(w); }
}

// The last shot of a trip (SHOT_C s): the train rolls into the destination
// platform, its head stopping short of the camera.
function arrivalShot(w, last, to) {
  const dirC = Math.sign(last.to.s - last.from.s) || 1;
  const C = sideOf(last.route, last.to.s, to.x, to.y);
  const tC = last.train, halfC = tC.halfLen;
  return (tt) => {
    const stopAt = SHOT_C - 0.5;
    const rem = Math.max(0, stopAt - tt);
    const decel = 7;
    const cC = last.to.s - dirC * 0.5 * decel * rem * rem;
    poseTrain(tC, cC, dirC);
    setFocus(w, C.px + C.nx * 5, C.py + C.ny * 5);
    const K = sideOf(last.route, last.to.s + dirC * (halfC + 30), to.x, to.y);
    const [hx, hy] = routePoint(last.route, cC + dirC * (halfC - 10));
    return { position: W3(K.px + K.nx * 4.6, K.py + K.ny * 4.6, 2.3 + railZ(K.px, K.py)), lookAt: W3(hx, hy, 2.2 + railZ(hx, hy)), fov: 50, cut: true };
  };
}

// --- meerijden: the whole ride, halte voor halte -------------------------------
// The train runs on railway.js's own physics (it stops at every halte on the
// way); the player sits in it, hidden, while the camera switches between the
// window, the side and a high shot. Hold Space to skip: a short arrival
// scene, then you step off at your halte.
const RIDE_VIEW_S = 24;
const RIDE_AVG_MS = 17; // average speed with the stops (a stoptrein tops out at 22 m/s), for the estimate
let ride = null;
let rideEl = null;

export function rideMinutes(leg) {
  const stops = Math.max(0, Math.abs(leg.to.idx - leg.from.idx) - 1);
  return Math.max(1, Math.round(leg.len / RIDE_AVG_MS / 60 + stops * 0.5));
}

function rideItems(w, here) {
  const out = [];
  for (const dest of stations) {
    if (dest === here) continue;
    const leg = directLeg(here, dest);
    if (!leg) continue;
    const info = tripInfo([leg]);
    const min = rideMinutes(leg);
    out.push({
      id: 'rit-' + dest.short, label: dest.name,
      desc: `${lineLabel(leg)} · ${spoor(here, leg)} · de hele rit, ongeveer ${min} min`,
      cols: [`${min} min`], verb: 'Meegaan ·',
      route: { from: here.short, to: dest.short, minutes: min, text: `${lineLabel(leg)}, ${spoor(here, leg)}. Houd {SPATIE} ingedrukt om naar ${dest.short} te springen.`, teaser: '', board: '' },
      price: info.price, swatch: [leg.train.type === 'virm' ? '#2f7d46' : '#e36a1d'],
      disabled: w.money < info.price ? 'Te weinig geld' : null,
      buy() {
        if (w.money < info.price) return null;
        closeShopMenu();
        startRide(w, here, dest, leg, info);
        return 'Instappen, een plekje bij het raam';
      },
    });
  }
  return out;
}

// Het bord tijdens het meerijden (trainrideboard.js): args { next, dest, left, stopped } of null om het te verbergen.
function rideBoard(args) {
  if (!rideEl && !args) return;
  if (!rideEl) rideEl = mountRideBoard(document.body);
  rideEl.set(args);
}

function startRide(w, here, dest, leg, info) {
  w.money -= info.price;
  returnStolenTrains();
  const t = leg.train;
  const dir = Math.sign(leg.to.s - leg.from.s) || 1;
  const saved = saveTrain(t);
  zetTreinOpdracht(t, true); // de trein waar je in zit heeft voorrang: geen andere trein op zijn spoor (railway.js treinClaims)
  // the train waits at the origin a moment, then railway.js runs it halte by halte
  Object.assign(t, { c: leg.from.s, v: 0, dir, state: 'dwell', target: leg.from.idx, timer: 4 });
  placeTrain(t);
  trip = { saved: [saved], from: here, to: dest, legs: [leg], info, ride: true };
  const minutes = rideMinutes(leg);
  ride = { t, leg, dir, toIdx: leg.to.idx, dest, start: w.time, view: -1, cam: null, arrived: false, minutes, lastStop: -1 };
  // routing and the traffic law see a passenger (roadaccess.js 'ov')
  w.trainCam = { angle: 0, speed: 0, z: 0, model: { len: 9, wid: 3 } };
  w.challengeHoldPlayer = true;
  const ok = playCinematic({
    id: 'train-ride', priority: 2, duration: minutes * 60 * 3 + 240, long: true, pause: false, letterbox: true, skippable: true, hideHud: true,
    kicker: 'Meerijden', title: `${lineLabel(leg)} · naar ${dest.short}`, cardFor: 3.5,
    shot: (u, tt) => rideShot(w, tt),
    onStart() {
      w.cinematicHidePlayers = true;
      const q = w.audioEvents || (w.audioEvents = []);
      q.push({ kind: 'train_horn', x: t.cars[0].x, y: t.cars[0].y });
    },
    onEnd() { endRide(w, !(ride && ride.arrived)); },
  });
  if (!ok) endRide(w, true);
}

function rideShot(w, tt) {
  const r = ride;
  if (!r) return null;
  const t = r.t;
  const stops = t.route.stops;
  if (!r.arrived && t.state === 'dwell' && t.target === r.toIdx) {
    r.arrived = true;
    // end the ride after this frame's cutscene update, not inside it
    queueMicrotask(() => { if (ride === r && isCinematicActive('train-ride')) skipCinematic(); });
  }
  // the board: the next halte, and a line when the train stands at one
  const atStop = t.state === 'dwell' && t.target !== r.leg.from.idx;
  if (atStop && t.target !== r.lastStop && t.target !== r.toIdx) {
    r.lastStop = t.target;
    w.addMessage(`Halte ${shortName(stops[t.target].name)}`, 2.5);
  }
  const next = stops[Math.max(0, Math.min(stops.length - 1, atStop ? t.target + r.dir : t.target))];
  const left = Math.max(1, Math.round(r.minutes - (w.time - r.start) / 60));
  rideBoard({ next: shortName(next.name), dest: r.dest.short, left, stopped: atStop });
  // the camera: a car in the middle of the train, cycling three views
  const car = t.cars[Math.floor(t.cars.length / 2)] || t.cars[0];
  const fx = Math.cos(car.angle) * t.dir, fy = Math.sin(car.angle) * t.dir;
  const nx = -fy, ny = fx;
  const z0 = car.z || 0;
  const view = Math.floor(tt / RIDE_VIEW_S) % 3;
  let pos, at;
  if (view === 0) { // by the window, looking out and a little ahead
    pos = { x: car.x + nx * 1.9 - fx * 2, y: car.y + ny * 1.9 - fy * 2, z: z0 + 2.5 };
    at = { x: car.x + nx * 40 + fx * 22, y: car.y + ny * 40 + fy * 22, z: z0 + 1.6 };
  } else if (view === 1) { // alongside, the whole train in the polder
    pos = { x: car.x + nx * 18 - fx * 16, y: car.y + ny * 18 - fy * 16, z: z0 + 6 };
    at = { x: car.x + fx * 10, y: car.y + fy * 10, z: z0 + 2 };
  } else { // high behind
    pos = { x: car.x - fx * 45 - nx * 22, y: car.y - fy * 45 - ny * 22, z: z0 + 32 };
    at = { x: car.x + fx * 35, y: car.y + fy * 35, z: z0 };
  }
  // per seconde, niet per beeld: de camera achter een trein van 22 m/s liep bij elke afwijkende beeldtijd een meter voor of achter (stotterend beeld, #436)
  const camDt = r.lastTT == null ? 0 : Math.max(0, Math.min(0.1, tt - r.lastTT));
  r.lastTT = tt;
  const camK = 1 - Math.exp(-camDt * 17);
  const cut = view !== r.view;
  if (cut || !r.cam) r.cam = { pos: { ...pos }, at: { ...at } };
  else for (const k of ['x', 'y', 'z']) { r.cam.pos[k] += (pos[k] - r.cam.pos[k]) * camK; r.cam.at[k] += (at[k] - r.cam.at[k]) * camK; }
  r.view = view;
  // the hidden player (and companion) ride along, clear of the track, so
  // the world streams round the train; the tiles follow it too
  setFocus(w, car.x + nx * 9, car.y + ny * 9);
  w.trainCam.angle = car.angle;
  w.trainCam.speed = t.v;
  if (w.map.follow) w.map.follow(car.x, car.y, { vx: fx * t.v, vy: fy * t.v }, 1.5);
  return { position: { ...r.cam.pos }, lookAt: { ...r.cam.at }, fov: view === 0 ? 62 : 52, cut };
}

function endRide(w, skipped) {
  const r = ride;
  if (r) zetTreinOpdracht(r.t, false);
  ride = null;
  rideBoard(null);
  w.challengeHoldPlayer = false;
  w.trainCam = null;
  // de rit is voorbij: de spelers mogen weer te zien zijn, ook als de reis
  // halverwege afbreekt en er geen aankomstscène volgt (#435)
  w.cinematicHidePlayers = false;
  if (!r || !trip) return;
  const rode = (w.time - r.start) / 60;
  trip.info = { ...trip.info, minutes: Math.max(1, Math.round(skipped ? Math.max(rode, r.minutes) : rode)), clockMinutes: skipped ? Math.max(0, r.minutes - rode) : 0 };
  // the arrival scene: skipped, the train rolls in (the rest of the time
  // passes); ridden to the end, it stands at the platform a moment
  const shot = arrivalShot(w, r.leg, r.dest);
  const dur = skipped ? SHOT_C : 2.4;
  const ok = playCinematic({
    id: 'train-arrive', priority: 3, duration: dur, pause: true, letterbox: true, skippable: true,
    kicker: 'Met de trein', title: `Aankomst ${r.dest.name}`, cardFor: 2,
    lines: [{ at: 0.3, dur: Math.min(2.2, dur - 0.4), speaker: '', text: `Welkom in ${r.dest.name}` }],
    shot: (u, tt) => {
      if (fadeEl) fadeEl.style.opacity = String(Math.max(0, skipped ? 1 - tt / FADE : 0, (tt - (dur - FADE)) / FADE));
      return shot(skipped ? tt : SHOT_C);
    },
    onStart() { w.cinematicHidePlayers = true; },
    onEnd() { arrive(w); },
  });
  if (!ok) arrive(w);
}

// The player is riding along in a train (meerijden).
export function isTrainRideActive() {
  return !!ride;
}

// A ride between two stations by name, as the menu starts it (dev panel,
// scripts/train_ride_test.mjs); false when there is no direct line.
export function startRideBetween(w, fromName, toName) {
  const here = stations.find((s) => s.name === fromName), dest = stations.find((s) => s.name === toName);
  const leg = here && dest && directLeg(here, dest);
  if (!leg || trip) return false;
  startRide(w, here, dest, leg, tripInfo([leg]));
  return true;
}

function arrive(w) {
  // ook zonder reis (afgebroken, of al opgeruimd) mogen de spelers weer te zien zijn (#435)
  w.cinematicHidePlayers = false;
  releaseCamera(w); // whoever holds it: this module only ends a camera, it never claims one (camerahouder.js)
  if (!trip) return;
  const { to, legs, info, saved, ride: rode } = trip;
  // #927: de aankomstplek van een landhalte hangt aan de sporen van de tegels;
  // die zijn er nu zeker, dus zoek hem nog één keer voor de speler er staat.
  if (to.country && to.rail) to.arrive = countryArriveSpot(w.map, to.rail.x, to.rail.y, to.rail.nx, to.rail.ny);
  const last = legs[legs.length - 1];
  for (const s of saved) if (s.t !== last.train) restoreTrain(s);
  // the train you came with waits at the platform for a bit, then goes on
  const t = last.train, stops = last.route.stops, idx = last.to.idx;
  const dir = Math.sign(last.to.s - last.from.s) || 1;
  Object.assign(t, { c: last.to.s, v: 0, state: 'dwell', target: idx, timer: 14, dir: idx === 0 ? 1 : idx === stops.length - 1 ? -1 : dir });
  placeTrain(t);
  trip = null;
  lastArrival = { name: to.name, village: !!VILLAGES[to.name] };
  tripsDone++;
  if (fadeEl) fadeEl.style.opacity = '0';

  const p = hoofdspeler(w);
  p.x = to.arrive.x; p.y = to.arrive.y;
  p.angle = to.exitAngle;
  p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  // #961: een landhalte zet je op de perronvloer (1,02 m), niet op de grond
  // ernaast; op een stadstation is dit 0.
  p.gz = Number.isFinite(to.arrive.z) ? to.arrive.z : 0;
  p.inVehicle = null; p.water = null; p.swimming = false; p.climb = null;
  const c = w.companion;
  if (c && c.state !== 'dead' && !meerSpelers(w)) { // met meer spelers reist alleen jezelf; de anderen blijven (#452)
    if (c.inVehicle) { c.inVehicle.passenger = null; c.inVehicle = null; }
    let spot = null;
    for (const side of [1, -1, 2]) {
      const a = to.exitAngle + side * Math.PI / 2;
      const [cx, cy] = w.map.escapeBuilding(p.x + Math.cos(a) * 1.1, p.y + Math.sin(a) * 1.1, 0.3);
      if (!isInWater(w.map, cx, cy)) { spot = [cx, cy]; break; }
    }
    [c.x, c.y] = spot || [p.x, p.y];
    c.vx = 0; c.vy = 0; c.z = 0; c.vz = 0; c.angle = to.exitAngle;
    c.water = null; c.swimming = false; c.climb = null;
  }
  w.cinematicHidePlayers = false;
  releaseCamera(w); // whoever holds it: this module only ends a camera, it never claims one (camerahouder.js)
  // no new-wijk flyover straight after the train cutscene
  w.quietUntil = Math.max(w.quietUntil || 0, w.time + 60);
  // a ride ran on the game clock; a skipped one adds what was left
  const clockMin = rode ? info.clockMinutes || 0 : info.minutes;
  if (typeof w.clock === 'number' && klokSprongMag(w)) w.clock = (w.clock + clockMin / 60) % 24; // met meer spelers springt de klok niet (#452)
  if (w.input) w.input.reset();

  try {
    manageTrafficPopulation(w);
    manageBikePopulation(w);
    w.pedestrians = w.pedestrians.filter((q) => q.state === 'dead' || Math.hypot(q.x - p.x, q.y - p.y) < 150);
    if (w.pedestrians.length < 45) w.pedestrians.push(...spawnPedestriansNear(w.map, p.x, p.y, 45 - w.pedestrians.length, Math.random));
  } catch (e) { console.warn(e); }

  recordStat(w, 'trainTrips');
  if (rode && !(info.clockMinutes > 0)) recordStat(w, 'trainRidesWatched');
  recordUnique(w, 'trainStations', to.name);
  loopbaanTel(w, 'trein', { ...kmPunten('trein', info.len), uniek: to.name });
  if (VILLAGES[to.name]) unlockAchievement(w, 'trein_dorp');
  w.addMessage(`Aangekomen in ${to.name}. Reistijd ${info.minutes} minuten, €${info.price} armer.`, 4);
  saveGame(w, { toast: false });
}

// #1604 (39): een lading is een andere stand: een rit van de vorige stand loopt niet door en de tellers van deze sessie beginnen opnieuw.
onReset('load', 'stationtravel', () => { trip = null; lastArrival = null; tripsDone = 0; if (fadeEl) fadeEl.style.opacity = '0'; });

// Train trips finished this session (story.js: the "onderduiken" step).
export function getTrainTripCount() {
  return tripsDone;
}

// The station the last trip ended at (storyfun.js: onderduiken counts out in the Ommeland).
export function lastTrainArrival() {
  return lastArrival;
}

export function isTrainTripActive() {
  return !!trip;
}
