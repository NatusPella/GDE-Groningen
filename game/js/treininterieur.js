// Het binnenste van de trein in beeld (#442): vloer, wanden met kozijnen en raamstijlen, bagagerekken boven de
// ramen, deuren die op een halte opengaan, rijen stoelen met leuning en hoofdsteun, haltestangen met lussen, lampen,
// een machinistencabine met bureau en zitje, en reizigers die zitten of staan. De indeling en het
// lopen staan in treinlayout.js (puur, getest). Alleen dichtbij gebouwd: de trein die de speler bestuurt, of de trein
// van de gastheer waarin een gast als conducteur loopt (#492), en alleen de wagens bij hem, zolang hij binnen kijkt
// (C of rondlopen); de geometrie wordt per soort wagen gedeeld (markShared) en de schil van buiten gaat verborgen
// zolang je binnen bent. railway3d.js roept syncTreinInterieur aan.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, markShared } from './pixelart3d.js';
import { trainLayout, passengers, paxFillAt, driverEye, WALL_Z, DOOR_W, AISLE, GANGWAY, raamband } from './treinlayout.js';
import { modularReady } from './modularpeople.js';
import { bakedPassengerGeometry } from './trainpassengers.js';
import { gastTreinVan } from './cooptrein.js'; // de conducteur die als gast door de trein loopt (#492)

const FLOOR = 0x2b2f36, RUNNER = 0x3b4a5c, WALL = 0xd9d7cf, CEIL = 0xeceae3, SEAT = 0x2f5d8a, SEAT_DARK = 0x233f5d, POLE = 0xe5b800, DESK = 0x2a2e35, TRIM = 0x8a8f98;
const LAMP = 0xfff4d6, GLASS = 0x9fc4d8, SCREEN = 0x3cff7a;
// de coupé: een bagagerek boven de ramen, donkere rubberprofielen om het glas, lussen aan de stang,
// een lichte binnenplaat in de deur en de koffers die op het rek staan
const RACK = 0xbfbcb2, RACK_DARK = 0x6d727a, RUBBER = 0x4a4e55, STRAP = 0x33373d, DOOR_IN = 0xc9ccc6;
const BAGS = [0x8a3f34, 0x3f5a72, 0xa8873f, 0x4a5f3f];
const COVE = 0xdfdcd2;
const SHIRTS = [0xc0392b, 0x2e7d9a, 0x6a8f3a, 0xe0a030, 0x7a4f9a, 0x4a4f58];
const SKINS = [0xf1c9a5, 0xc68d62, 0x8d5a3b];
const PANTS = 0x2a3140;
const SILL = 0.95, HEADER = 2.05;

const geoCache = new Map();
const doorGeoCache = new Map();
let mats = null;
function materials() {
  if (mats) return mats;
  mats = [
    // binnen brandt het licht van de trein: ongeschaduwd, ook 's nachts leesbaar
    markShared(new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xd2d2d2 })),
    markShared(new THREE.MeshBasicMaterial({ vertexColors: true })),
    markShared(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })),
  ];
  return mats;
}

// Een wandvlak langs x tussen x0 en x1, van hoogte y0 tot y1, aan kant s (-1 of 1), met openingen voor de deuren (alleen onder HEADER).
function wall(B, s, x0, x1, y0, y1, color, gaps) {
  let from = x0;
  const cuts = (gaps || []).filter((g) => g[1] > x0 && g[0] < x1).sort((a, b) => a[0] - b[0]);
  const piece = (a, b) => { if (b - a > 0.02) B.box((a + b) / 2, (y0 + y1) / 2, s * WALL_Z, b - a, y1 - y0, 0.05, color); };
  for (const [a, b] of cuts) { piece(from, Math.max(from, a)); from = Math.max(from, b); }
  piece(from, x1);
}

// Een horizontale lijst langs de wand op hoogte y, net als wall() onderbroken door de deuropeningen.
function band(B, s, x0, x1, y, h, color, gaps) {
  let from = x0;
  const piece = (a, b) => { if (b - a > 0.02) B.box((a + b) / 2, y, s * (WALL_Z - 0.02), b - a, h, 0.06, color); };
  for (const [a, b] of (gaps || []).filter((g) => g[1] > x0 && g[0] < x1).sort((p, q) => p[0] - q[0])) { piece(from, Math.max(from, a)); from = Math.max(from, b); }
  piece(from, x1);
}

// Een raamstijl in het glas: een smalle post met een kapje onder en boven, zodat elk raam een kozijn heeft.
function mullion(B, s, x, f, w) {
  const mid = f + (SILL + HEADER) / 2;
  B.box(x, mid, s * WALL_Z, w, HEADER - SILL, 0.05, WALL);
  B.box(x, f + SILL + 0.05, s * (WALL_Z - 0.025), w + 0.05, 0.06, 0.07, RUBBER);
  B.box(x, f + HEADER - 0.05, s * (WALL_Z - 0.025), w + 0.05, 0.06, 0.07, RUBBER);
}

// Een stoel: een slanke voet, een kussen, een iets achterover hellende rug met hoofdsteun en een leuning
// aan de gangpadkant. De plek (s.x, s.z) blijft precies die van treinlayout.js, zodat de reizigers erop passen.
function seat(B, s, f) {
  const inner = s.z - Math.sign(s.z) * 0.21; // de gangpadkant van deze stoel
  B.box(s.x + 0.02, f + 0.17, s.z, 0.3, 0.34, 0.3, SEAT_DARK);
  B.box(s.x + 0.04, f + 0.39, s.z, 0.48, 0.1, 0.44, SEAT);
  B.box(s.x - 0.22, f + 0.7, s.z, 0.1, 0.62, 0.44, SEAT, 0, 0, 0.1);
  B.box(s.x - 0.25, f + 1.13, s.z, 0.09, 0.16, 0.3, SEAT_DARK, 0, 0, 0.1);
  B.box(s.x + 0.02, f + 0.6, inner, 0.34, 0.05, 0.05, SEAT_DARK);
  B.box(s.x + 0.18, f + 0.48, inner, 0.05, 0.22, 0.05, SEAT_DARK);
}

// Het bagagerek boven de ramen, met een opstaande rand aan de gangpadkant, beugels bij de raamstijlen
// en een paar koffers erop.
function rack(B, s, f, c, x0, x1, pillars) {
  const cx = (x0 + x1) / 2, len = x1 - x0;
  if (len < 1.2) return;
  const zc = s * (WALL_Z - 0.22);
  B.box(cx, c - 0.25, zc, len, 0.045, 0.4, RACK);
  B.box(cx, c - 0.19, s * (WALL_Z - 0.43), len, 0.13, 0.035, RACK_DARK);
  for (const x of pillars) if (x > x0 + 0.2 && x < x1 - 0.2) B.box(x, c - 0.29, s * (WALL_Z - 0.12), 0.05, 0.06, 0.3, TRIM);
  for (let i = 0, x = x0 + 0.7; x < x1 - 0.6; x += 2.4, i += 1) {
    B.box(x, c - 0.18, zc, 0.44, 0.1, 0.28, BAGS[i % BAGS.length]);
    B.box(x + 0.2, c - 0.11, zc, 0.14, 0.06, 0.1, TRIM);
  }
}

// De geometrie van een wagen: groep 0 = alles dat licht vangt, 1 = lampen en schermen (zelflichtend), 2 = glas.
export function buildCarGeometry(cfg, seg, cl) {
  const B = new GeoBuilder(3);
  const L = cl.len, f = cl.floorY, c = cl.ceilY;
  const gaps = cl.doors.map((d) => [d - DOOR_W / 2, d + DOOR_W / 2]);
  // vloer, loper en plafond
  B.box(0, f - 0.03, 0, L + 0.2, 0.06, WALL_Z * 2, FLOOR);
  if (cl.kind === 'car') B.box(0, f + 0.005, 0, L - 0.2, 0.012, 0.5, RUNNER);
  B.box(0, c + 0.025, 0, L, 0.05, WALL_Z * 2, CEIL);
  for (const x of cl.lamps) B.box(x, c - 0.015, 0, 0.8, 0.03, 0.3, LAMP, 1);
  // wanden: een lage plaat, een lijst erboven, raamstijlen en glas ertussen; bij de deuren geen plaat
  const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
  for (const s of [-1, 1]) {
    wall(B, s, -L / 2, L / 2, f, f + SILL, WALL, gaps);
    wall(B, s, -L / 2, L / 2, f + HEADER, c, WALL, null);
    // het kozijn: een rubberen band onder en boven het glas, en stijlen met een kapje
    band(B, s, -L / 2, L / 2, f + SILL + 0.035, 0.07, RUBBER, gaps);
    band(B, s, -L / 2, L / 2, f + HEADER - 0.035, 0.07, RUBBER, null);
    for (const x of cl.pillars) mullion(B, s, x, f, 0.14);
    // tussen de stijlen nog een dunne post, zodat elk raam twee ruiten krijgt
    const bounds = [cl.saloon[0], ...cl.pillars.filter((x) => x > cl.saloon[0] + 0.3 && x < cl.saloon[1] - 0.3), cl.saloon[1]].sort((a, b) => a - b);
    for (let k = 0; k + 1 < bounds.length; k++) {
      const a = bounds[k], b = bounds[k + 1];
      if (b - a < 1.5 || sorted.some((g) => g[1] > a + 0.1 && g[0] < b - 0.1)) continue;
      mullion(B, s, (a + b) / 2, f, 0.08);
    }
    // bij de deuren een paal en de rail waar de bladen onder schuiven
    for (const g of gaps) {
      for (const gx of g) B.box(gx, f + HEADER / 2, s * WALL_Z, 0.07, HEADER, 0.07, POLE);
      B.box((g[0] + g[1]) / 2, f + HEADER + 0.06, s * (WALL_Z - 0.02), DOOR_W + 1.3, 0.09, 0.06, TRIM);
    }
    // glas: een strook per stuk wand tussen de deuren
    let from = -L / 2;
    const strip = (a, b) => { if (b - a > 0.3) B.quad([a, f + SILL, s * (WALL_Z + 0.01)], [b, f + SILL, s * (WALL_Z + 0.01)], [b, f + HEADER, s * (WALL_Z + 0.01)], [a, f + HEADER, s * (WALL_Z + 0.01)], GLASS, 2); };
    for (const [a, b] of sorted) { strip(from, a); from = b; }
    strip(from, L / 2);
  }
  if (cl.kind === 'power') {
    // de tussenmodule: een smalle gang met een machinekast en een balg naar de buren
    for (const s of [-1, 1]) B.box(0, f + 0.5, s * (WALL_Z - 0.3), L - 0.4, 1.0, 0.45, DESK);
    for (const e of [-1, 1]) {
      const x = e * (L / 2 - 0.06);
      for (const z of [-GANGWAY - 0.12, GANGWAY + 0.12]) B.box(x, f + 1.05, z, 0.12, 2.1, 0.14, DESK);
      B.box(x, f + 2.12, 0, 0.12, 0.18, GANGWAY * 2 + 0.5, DESK);
      B.box(x, f + 0.02, 0, 0.14, 0.04, GANGWAY * 2 + 0.2, TRIM);
    }
    return B.build();
  }
  // plafondkoof langs de wanden, de drempels met een gele strip bij elke deur
  for (const s of [-1, 1]) B.box(0, c - 0.06, s * (WALL_Z - 0.16), L - 0.6, 0.06, 0.24, COVE);
  for (const d of cl.doors) {
    B.box(d, f + 0.008, 0, DOOR_W, 0.018, WALL_Z * 2 - 0.06, TRIM);
    for (const s of [-1, 1]) B.box(d, f + 0.014, s * (WALL_Z - 0.32), DOOR_W - 0.1, 0.02, 0.12, POLE);
  }
  // stoelen
  for (const s of cl.seats) seat(B, s, f);
  // haltestangen, de lange stang boven de stoelen en de lussen eraan
  for (const p of cl.poles) B.box(p.x, (f + c) / 2, p.z, 0.05, c - f, 0.05, POLE);
  for (const sz of [-0.5, 0.5]) B.box((cl.saloon[0] + cl.saloon[1]) / 2, c - 0.22, sz, cl.saloon[1] - cl.saloon[0], 0.035, 0.035, POLE);
  for (const sz of [-0.5, 0.5]) for (let x = cl.saloon[0] + 1.0; x < cl.saloon[1] - 0.6; x += 1.7) {
    B.box(x, c - 0.33, sz, 0.04, 0.22, 0.02, STRAP);
    B.box(x, c - 0.45, sz, 0.17, 0.04, 0.035, POLE);
  }
  // bagagerek boven de ramen, aan beide kanten van het gangpad
  for (const s of [-1, 1]) rack(B, s, f, c, cl.saloon[0] + 0.15, cl.saloon[1] - 0.15, cl.pillars);
  // de cabine: een wand met een deurtje in het gangpad, het bureau met instrumenten, het zitje van de machinist
  if (cl.cab) {
    const e = cl.cab, xb = cl.bulkhead;
    const wallX = (z0, z1, y0, y1) => B.box(xb, (y0 + y1) / 2, (z0 + z1) / 2, 0.05, y1 - y0, z1 - z0, WALL);
    wallX(-WALL_Z, -AISLE, f, c); wallX(AISLE, WALL_Z, f, c); wallX(-AISLE, AISLE, f + 2.0, c);
    // voorkant van de cabine: het dashboard vult de onderkant, de ruit is open (de schil is verborgen)
    const fx = e * (L / 2 - 0.2);
    B.box(fx, f + 0.5, 0, 0.06, 1.0, WALL_Z * 2, DESK);
    B.box(fx, (f + HEADER + c) / 2, 0, 0.06, c - f - HEADER, WALL_Z * 2, WALL);
    for (const z of [-WALL_Z + 0.08, WALL_Z - 0.08]) B.box(fx, f + (1 + HEADER) / 2, z, 0.1, HEADER - 1, 0.12, TRIM);
    const dx = e * (L / 2 - 0.65);
    B.box(dx, f + 0.45, 0, 0.62, 0.9, WALL_Z * 2 - 0.3, DESK);
    B.box(dx - e * 0.04, f + 0.98, 0, 0.42, 0.07, WALL_Z * 2 - 0.4, TRIM, 0, 0, 0, e * 0.35);
    for (const [z, w] of [[-0.55, 0.28], [-0.12, 0.28], [0.42, 0.22]]) B.box(dx - e * 0.12, f + 1.03, z, 0.02, 0.17, w, SCREEN, 1, 0, 0, e * 0.35);
    // de hendel en de waakzaamheidsknop
    B.box(dx - e * 0.2, f + 1.06, 0.78, 0.05, 0.16, 0.05, TRIM);
    B.box(dx - e * 0.2, f + 1.16, 0.78, 0.08, 0.05, 0.08, 0xd94a3a);
    B.box(dx - e * 0.18, f + 1.02, 0.95, 0.1, 0.03, 0.1, 0xe0a030);
    const eye = driverEye(cl);
    B.box(eye.x - e * 0.05, f + 0.22, eye.z, 0.45, 0.44, 0.45, SEAT_DARK);
    B.box(eye.x - e * 0.05, f + 0.48, eye.z, 0.5, 0.1, 0.5, SEAT);
    B.box(eye.x - e * 0.32, f + 0.85, eye.z, 0.09, 0.7, 0.5, SEAT);
  }
  return B.build();
}

function geometryFor(cfg, seg, cl) {
  const key = [cfg.front, cfg.doubleDeck, seg.len, seg.cab || 0, seg.kind].join('|');
  let g = geoCache.get(key);
  if (!g) { g = markShared(buildCarGeometry(cfg, seg, cl)); geoCache.set(key, g); }
  return g;
}

function doorLeafGeometry(cfg, cl) {
  const key = `${cfg.door}|${cl.ceilY - cl.floorY}`;
  let g = doorGeoCache.get(key);
  if (!g) {
    // Een deurblad per helft: een donkere plint, het paneel in de kleur van de trein, een raam met
    // kozijn, een lichte binnenplaat en een greep aan beide randen (de bladen schuiven naar elkaar).
    const B = new GeoBuilder(1);
    const w = DOOR_W / 2 - 0.02;
    B.box(0, 0.14, 0, w, 0.28, 0.05, DESK);
    B.box(0, 1.06, 0, w, 1.56, 0.045, cfg.door);
    B.box(0, 1.92, 0, w, 0.16, 0.045, cfg.door);
    B.box(0, 1.52, 0, w - 0.18, 0.6, 0.055, GLASS);
    for (const y of [1.22, 1.82]) B.box(0, y, 0, w - 0.16, 0.05, 0.06, TRIM);
    for (const x of [-w / 2 + 0.09, w / 2 - 0.09]) B.box(x, 1.52, 0, 0.06, 0.62, 0.06, TRIM);
    // de binnenplaat en de grepen, aan beide kanten van het blad
    for (const s of [-1, 1]) {
      B.box(0, 0.78, s * 0.028, w - 0.12, 0.72, 0.012, DOOR_IN);
      B.box(0, 1.16, s * 0.03, w - 0.12, 0.03, 0.012, TRIM);
      for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) B.box(x, 1.0, s * 0.035, 0.035, 0.34, 0.03, POLE);
    }
    g = markShared(B.build());
    doorGeoCache.set(key, g);
  }
  return g;
}

// Reizigers: een zittende of staande figuur per plek, in een gemeenschappelijke geometrie per wagen en zaadje.
export function buildPassengerGeometry(cl, seed, fill) {
  const pax = passengers(cl, seed, fill);
  if (!pax.seated.length && !pax.standing.length) return null;
  // echte mensen (trainpassengers.js); de blokfiguren hieronder zijn alleen de terugval zolang de rigs niet geladen zijn
  const baked = bakedPassengerGeometry(pax, cl.floorY);
  if (baked) return baked;
  const B = new GeoBuilder(1);
  const f = cl.floorY;
  for (const p of pax.seated) {
    const shirt = SHIRTS[p.c], skin = SKINS[p.s];
    B.box(p.x + 0.12, f + 0.56, p.z, 0.42, 0.14, 0.3, PANTS);
    B.box(p.x + 0.3, f + 0.28, p.z, 0.13, 0.52, 0.26, PANTS);
    B.box(p.x - 0.04, f + 0.88, p.z, 0.22, 0.52, 0.36, shirt);
    B.box(p.x - 0.02, f + 1.27, p.z, 0.2, 0.2, 0.2, skin);
  }
  for (const p of pax.standing) {
    const shirt = SHIRTS[p.c], skin = SKINS[p.s];
    B.box(p.x, f + 0.45, p.z, 0.2, 0.9, 0.34, PANTS, 0, 0, p.a);
    B.box(p.x, f + 1.15, p.z, 0.22, 0.6, 0.38, shirt, 0, 0, p.a);
    B.box(p.x, f + 1.6, p.z, 0.2, 0.2, 0.2, skin, 0, 0, p.a);
  }
  return B.build();
}

// --- in de scene ---------------------------------------------------------------------------------------

const states = new WeakMap(); // wagengroep -> { interior, doors, pax, paxSeed, hidden }

function buildInterior(group, cfg, seg, cl, seed) {
  const interior = new THREE.Group();
  interior.userData.interieur = true;
  const m = new THREE.Mesh(geometryFor(cfg, seg, cl), materials());
  m.name = 'treininterieur';
  m.frustumCulled = false;
  interior.add(m);
  const doors = [];
  if (cl.kind === 'car') {
    const leaf = doorLeafGeometry(cfg, cl);
    const dm = materials()[0];
    for (const dx of cl.doors) for (const s of [-1, 1]) for (const half of [-1, 1]) {
      const mesh = new THREE.Mesh(leaf, dm);
      mesh.position.set(dx + half * DOOR_W / 4, cl.floorY, s * (WALL_Z - 0.075));
      mesh.frustumCulled = false;
      interior.add(mesh);
      doors.push({ mesh, x: dx, half });
    }
  }
  group.add(interior);
  const st = { interior, doors, pax: null, paxSeed: -1, hidden: false, seed };
  states.set(group, st);
  return st;
}

function setPassengers(st, cl, seed, fill) {
  const real = modularReady();
  if (st.paxSeed === seed && st.paxFill === fill && st.paxReal === real) return;
  st.paxSeed = seed; st.paxFill = fill; st.paxReal = real;
  if (st.pax) { st.interior.remove(st.pax); st.pax.geometry.dispose(); st.pax = null; }
  const g = buildPassengerGeometry(cl, seed, fill);
  if (!g) return;
  st.pax = new THREE.Mesh(g, materials()[0]);
  st.pax.frustumCulled = false;
  st.interior.add(st.pax);
}

function showShell(group, st, hidden) {
  if (st.hidden === hidden) return;
  st.hidden = hidden;
  // het LOD-interieur van een andere trein (#847) hoort niet bij de schil en blijft waar hij is
  for (const ch of group.children) if (!ch.userData.interieur && !ch.userData.treinLod) ch.visible = !hidden;
}

// De wagens die binnen een bouwafstand van de speler liggen: de eigen wagen en de buren.
export function wantedCars(world, t) {
  const walk = world.trainWalk, tc = world.trainCam;
  // een gast die meerijdt kijkt vanaf zijn plek in zijn eigen wagen (cooptrein.js gastTreinCam, F4e)
  const i = walk ? walk.car : tc && tc.gast && Number.isInteger(tc.car) ? tc.car : (t.cab > 0 ? 0 : t.cars.length - 1);
  return [i - 1, i, i + 1];
}

// Eén keer per frame voor de trein die de speler bestuurt. view: { group, cars: [wagengroep] } (railway3d.js).
export function syncTreinInterieur(view, t, world, dt) {
  const tc = world.trainCam;
  const eigen = t === world.trainDriving;
  const gast = !eigen && gastTreinVan(world) === t; // de trein van de gastheer, met een conducteur die loopt (#492)
  const inside = !!((eigen || gast) && tc && tc.inside);
  const layout = trainLayout(t.cfg);
  const want = inside ? wantedCars(world, t) : [];
  const target = t.doorsOpen ? 1 : 0;
  if (view.deurOpen === undefined) view.deurOpen = 0;
  if (view.deurDoel === 1 && target === 0) view.paxSeed = (view.paxSeed || 11) + 1; // de reizigers wisselen op een halte
  view.deurDoel = target;
  view.deurOpen += (target - view.deurOpen) * Math.min(1, dt * 3.2);
  if (view.paxSeed === undefined) view.paxSeed = 11 + (Math.floor(t.c) % 97);
  const fill = paxFillAt(typeof world.clock === 'number' ? world.clock : 12);
  t.coopPaxFill = fill;
  t.coopPaxSeed = view.paxSeed; // de conducteur ziet dezelfde reizigers als hij controleert (#492)
  view.cars.forEach((group, i) => {
    let st = states.get(group);
    const cl = layout[i];
    if (!inside || !cl || !want.includes(i)) {
      if (st) { st.interior.visible = false; showShell(group, st, false); }
      return;
    }
    if (!st) st = buildInterior(group, t.cfg, t.cars[i].seg, cl, view.paxSeed);
    st.interior.visible = true;
    showShell(group, st, true);
    setPassengers(st, cl, view.paxSeed + i * 31, fill);
    const open = view.deurOpen;
    for (const d of st.doors) d.mesh.position.x = d.x + d.half * (DOOR_W / 4 + 0.62 * open);
  });
}

// F4n (#1460): kijkt de camera door de ogen van iemand in de trein (machinist, conducteur of een gast die meerijdt)? Dan duwt de
// camerabewaker van scene3d.js (guardCinematicCamera) hem niet uit gebouwen of over daken: hij staat in de wagen, en een perronkap
// of een gevel langs het spoor schoof het beeld anders tot 1 m opzij. Een filmcamera (cameraOverride) gaat voor. Puur, voor de test.
export const binnenTreinOog = (world) => !!(world && !world.cameraOverride && world.trainCam && world.trainCam.eye && world.trainCam.eye.interior);

// Aantal wagens met een gebouwd binnenste (voor de test en de prestatiemeting).
export const builtCount = (view) => view.cars.filter((g) => states.has(g)).length;

// --- LOD-interieurs van andere treinen (#847) ------------------------------------------------------------
// De trein die de speler bestuurt (of waarin een gast conducteur is) houdt het volledige interieur hierboven. Alle
// andere treinen in de buurt krijgen een eenvoudig interieur achter de ramen: per rijtuigtype één gedeelde geometrie
// op twee afstandsniveaus, een bouwbudget per frame, en verborgen voorbij de verste straal. Eén mesh per rijtuig dat
// alleen van geometrie wisselt; geen reizigers (dat scheelt een hoop driehoeken en valt op afstand niet op).
// railway3d.js bouwt de raambanden van de romp open (raamband in treinlayout.js) en roept dit per trein aan.
export const TREIN_LOD_R = [70, 150];       // m: tot 70 het eenvoudige interieur, tot 150 alleen banken, verder niets
export const TREIN_LOD_BUILD_BUDGET = 2;    // nieuwe geometrieën per frame
const lodGeoCache = new Map();
const lodStates = new WeakMap();            // wagengroep -> { mesh, lod }

export function treinLodAt(afstand) {
  if (!(afstand >= 0)) return -1;           // NaN of oneindig: niets
  if (afstand < TREIN_LOD_R[0]) return 0;
  if (afstand < TREIN_LOD_R[1]) return 1;
  return -1;
}

// Het eenvoudige interieur van één rijtuig (#847). De binnenwanden, raamstijlen, bagagerekken, banken en lampen
// staan binnen de raambanden van raamband(), zodat je ze door de ruiten ziet. Groep 0 = alles: één materiaal, net
// als het volledige interieur onverlicht getekend (materials()[0]). Niveau 1 is alleen vloer, plafond en twee banken.
export function buildCarLodGeometry(cfg, seg, cl, lod = 0) {
  const B = new GeoBuilder(1);
  if (!cl || cl.kind !== 'car') return B.build();
  const L = cl.len, f = cl.floorY, c = cl.ceilY, H = (cfg && cfg.height) || 3.8;
  const x0 = cl.saloon[0], x1 = cl.saloon[1], cx = (x0 + x1) / 2, len = x1 - x0;
  const band = raamband(cfg);
  B.box(0, f - 0.03, 0, L - 0.25, 0.06, WALL_Z * 2, FLOOR);
  B.box(0, c + 0.02, 0, L - 0.25, 0.05, WALL_Z * 2, CEIL);
  if (lod >= 1) {
    // ver: een lange zitting en rug per kant, meer niet
    for (const s of [-1, 1]) {
      B.box(cx, f + 0.42, s * 0.85, len - 0.6, 0.6, 0.5, SEAT_DARK);
      B.box(cx, f + 0.95, s * (WALL_Z - 0.16), len - 0.6, 0.9, 0.16, SEAT_DARK);
    }
    return B.build();
  }
  for (const s of [-1, 1]) {
    const z = s * WALL_Z, out = [0, 0, -s];
    let prev = f;
    for (const b of band) {
      // de binnenwand onder de raamband (en bij de dubbeldekker tussen de banden door)
      if (b.y0 - prev > 0.05) B.quadOut([x0, prev, z], [x1, prev, z], [x1, b.y0, z], [x0, b.y0, z], out, WALL);
      // raamstijlen in de band: van buiten door het glas te zien als kozijnen
      for (const x of cl.pillars) B.quadOut([x - 0.06, b.y0, z], [x + 0.06, b.y0, z], [x + 0.06, b.y1, z], [x - 0.06, b.y1, z], out, WALL);
      // bagagerek bovenin de band en de lamp eronder: samen het beeld door het raam
      B.box(cx, b.y1 - 0.2, s * (WALL_Z - 0.2), len - 0.5, 0.05, 0.34, RACK);
      B.box(cx, b.y1 - 0.27, s * (WALL_Z - 0.36), len - 0.5, 0.12, 0.03, RACK_DARK);
      B.box(cx, b.y1 - 0.62, s * 0.55, len - 1.2, 0.03, 0.18, LAMP);
      prev = b.y1;
    }
    if (c - prev > 0.05) B.quadOut([x0, prev, z], [x1, prev, z], [x1, c, z], [x0, c, z], out, WALL);
    // de banken: zitting en rug per kant, met de ruggen tot in de raamband
    B.box(cx, f + 0.42, s * 0.85, len - 0.6, 0.6, 0.5, SEAT_DARK);
    B.box(cx, f + 0.95, s * (WALL_Z - 0.16), len - 0.6, 0.9, 0.16, SEAT);
  }
  // dubbeldekker: het bovendek dichtmaken, zodat je door de hoge ramen geen lucht ziet
  if (cfg.doubleDeck) B.box(0, (c + H - 0.25) / 2, 0, L - 0.3, H - 0.25 - c, WALL_Z * 2, CEIL);
  return B.build();
}

// Gedeelde LOD-geometrie per rijtuigtype en niveau; alleen bouwen als het budget van deze frame dat toestaat.
function lodGeo(cfg, seg, cl, lod, budget) {
  const k = `${cfg.front}|${cfg.doubleDeck}|${seg.len}|${seg.cab || 0}|${seg.kind}|${lod}`;
  let g = lodGeoCache.get(k);
  if (!g && budget.left > 0) {
    g = markShared(buildCarLodGeometry(cfg, seg, cl, lod));
    lodGeoCache.set(k, g);
    budget.left--;
  }
  return g || null;
}

// De LOD-interieurs van één trein: per rijtuig een eigen mesh op de wagengroep (dus hij rijdt mee) dat alleen van
// geometrie wisselt. px/py: de speler; budget: { left } voor deze frame, gedeeld door alle treinen.
// F4n (#1460): ook de bereden trein (of de trein van de gastheer) krijgt dit interieur in de wagens waar het volledige
// interieur niet in beeld is. Eerst had die trein van buiten alleen de donkere vuller achter de ramen: wie met C van
// buiten keek, of de gastheer die de trein van een gast zag rijden, zag lege ramen. Een wagen met het volledige
// interieur in beeld (de speler is binnen) krijgt er nooit een tweede interieur bij.
export function syncTreinLodInterieur(view, t, px, py, budget) {
  const layout = trainLayout(t.cfg);
  view.cars.forEach((group, i) => {
    const seg = t.cars[i] && t.cars[i].seg;
    const cl = layout[i];
    const filler = group.userData.interiorFiller;
    if (!cl || !seg || seg.kind !== 'car') return;      // locomotieven, vlakke wagens en de tussenmodule hebben geen salon
    const car = t.cars[i];
    const vol = states.get(group);
    let st = lodStates.get(group);
    if (vol && vol.interior.visible) {                  // het volledige interieur staat er (binnen): geen tweede erbij
      if (st) { if (st.mesh) st.mesh.visible = false; st.lod = -1; }
      return;
    }
    const dx = Math.abs(car.x - px), dy = Math.abs(car.y - py);
    const lod = treinLodAt(Math.max(dx, dy));           // Chebyshev, net als bij de bus
    if (lod < 0) {                                      // voorbij de verste straal: niets, en de donkere vuller terug
      if (st) { if (st.mesh) st.mesh.visible = false; st.lod = -1; }
      if (filler) filler.visible = true;
      return;
    }
    if (!st) { st = { mesh: null, lod: -1 }; lodStates.set(group, st); }
    if (st.lod !== lod) {
      const g = lodGeo(t.cfg, seg, cl, lod, budget);
      if (!g) {                                         // geen budget meer: deze wagen blijft één frame zonder interieur
        if (st.mesh) st.mesh.visible = false;
        if (filler) filler.visible = true;
        return;
      }
      if (!st.mesh) {
        st.mesh = new THREE.Mesh(g, materials()[0]);
        st.mesh.name = 'treininterieur-lod';
        st.mesh.castShadow = false;                     // geen extra shadow-pass per rijtuig
        st.mesh.frustumCulled = false;                  // de wagenmatrix wordt elke frame gezet
        st.mesh.userData.noBatch = true;
        st.mesh.userData.treinLod = true;               // showShell() van het volledige interieur laat deze met rust
        group.add(st.mesh);
      } else st.mesh.geometry = g;                      // zelfde mesh, alleen de geometrie wisselt (#833)
      st.lod = lod;
    }
    st.mesh.visible = true;
    if (filler) filler.visible = false;                 // het echte interieur vervangt de donkere vuller
  });
}

// Voor de test en de prestatiemeting: het LOD-interieur per wagen (of null).
export const lodInterieurVan = (view) => view.cars.map((g) => { const st = lodStates.get(g); return st ? st.mesh : null; });
