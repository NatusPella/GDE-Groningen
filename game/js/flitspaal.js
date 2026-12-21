import { gridItems } from './spatialgrid.js';
import { speedOutcome, SPEED_MARGIN_KMH, FINE_COOLDOWN, FLITS_TEKST, FLITS_TRIGGER_RADIUS, FLITS_LIMIET_ZONDER_BORD, flitsGastenTik } from './flitspaalrules.js';
import { dist } from './util.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, vcMaterial } from './pixelart3d.js';
import { makeProp, addProp, removeProp } from './breakables.js';
import { placeTrafficLight } from './trafficlights.js';
import { noteMoney } from './finance.js';
import { hoofdspeler } from './players.js';
import { exempt } from './trafficlaw.js';
import { legalLimitKmh } from './speedlimit.js';
import { beleidBoetekorting } from './beleidswinkel.js';
import { euro } from './geldtekst.js';
import { hash3 } from './rng.js';
import { streamPointsOf, nearAnyPlayer } from './playerreach.js';
import { getChallengeRecord, recordChallengeResult, MEDALS } from './achievements.js'; // het flitsrecord per paal
import { flitsSleutel, flitsRecordUitslag, flitsRecordTekst, flitsMedaille } from './flitsrecord.js';

const TARGET_COUNT = 12;
const MIN_COUNT = 8;
const MIN_SEPARATION = 150; // meters, keeps cameras spread across the map
const TRIGGER_RADIUS = FLITS_TRIGGER_RADIUS; // dezelfde maat voor de gastheer en de gasten (flitspaalrules.js)
const FLAT_LIMIT_KMH = FLITS_LIMIET_ZONDER_BORD; // fallback when a road has no usable speed field
const PROP_RADIUS = 70;

// G29 (#1460): de plek hangt aan de weg zelf (zijn eerste punt), niet aan Math.random: elke sessie staan de flitspalen op
// dezelfde plekken, en bij Samen spelen ziet iedereen dezelfde palen.
const roadHash = (road, k) => hash3(road.pts[0][0], road.pts[0][1], k + road.pts.length);

function pickPoint(road) {
  if (!road.pts || road.pts.length < 3) return null;
  const i = 1 + Math.min(road.pts.length - 3, Math.floor(roadHash(road, 7) * (road.pts.length - 2)));
  const [x, y] = road.pts[i];
  const [px, py] = road.pts[i - 1];
  const [nx, ny] = road.pts[i + 1];
  return { x, y, angle: Math.atan2(ny - py, nx - px) };
}

function makeCamera(road, p) {
  return { x: p.x, y: p.y, angle: p.angle, limitKmh: legalLimitKmh(road, p.x, p.y) || null, /* de wettelijke limiet (speedlimit.js), als het bord langs de weg */ lastFine: -Infinity, warned: false };
}

// De keuze van de wegen en de punten (zonder de stoeprand): pure functie van de wegen, getest in scripts/flitspaal_plek_test.mjs.
export function kiesFlitspunten(roads) {
  const shuffled = roads.map((r) => ({ r, h: roadHash(r, 3) })).sort((a, b) => a.h - b.h || a.r.pts[0][0] - b.r.pts[0][0] || a.r.pts[0][1] - b.r.pts[0][1]).map((e) => e.r);
  const cams = [];
  const used = new Set();

  for (const road of shuffled) {
    if (cams.length >= TARGET_COUNT) break;
    const p = pickPoint(road);
    if (!p) continue;
    if (cams.some((c) => dist(c.x, c.y, p.x, p.y) < MIN_SEPARATION)) continue;
    used.add(road);
    cams.push(makeCamera(road, p));
  }
  // sparse map: relax the spacing rule rather than end up with too few cameras
  for (const road of shuffled) {
    if (cams.length >= MIN_COUNT) break;
    if (used.has(road)) continue;
    const p = pickPoint(road);
    if (!p) continue;
    cams.push(makeCamera(road, p));
  }
  return cams;
}

export function initFlitspaal(world) {
  const roads = gridItems(world.map.roadGrid).filter((r) => (r.cat === 'major' || r.cat === 'normal') && !r.z && r.pts && r.pts.length >= 5);
  const cams = kiesFlitspunten(roads);

  // the pole stands on the right-hand kerb; cam.x/y stays the road trigger point.
  // Never in a lane (a dual carriageway's other half, a slip road): then the
  // other kerb, a step further out, or no camera there
  const map = world.map;
  const onLanes = (x, y) => map.roadsNear(x, y, 12).some((r) => {
    if (r.cat === 'foot' || r.cat === 'cycle' || r.bridge) return false;
    const hw = (r.width || 6) / 2 + 0.4;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1];
      const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / L2));
      // (a ring road's lanes up on a deck or down in a cutting are not in the way)
      if (r.z && Math.abs(r.z[i] + (r.z[i + 1] - r.z[i]) * t) > 1) continue;
      if ((ax + ex * t - x) ** 2 + (ay + ey * t - y) ** 2 < hw * hw) return true;
    }
    return false;
  });
  world.flitspaalen = cams.filter((cam) => {
    const kerb = placeTrafficLight(cam, map);
    const dx = cam.x - kerb.x, dy = cam.y - kerb.y, d = Math.hypot(dx, dy) || 1;
    for (const [sx, sy] of [[dx / d, dy / d], [-dx / d, -dy / d]]) {
      for (const extra of [0, 1.5, 3]) {
        const x = cam.x + sx * (d + extra), y = cam.y + sy * (d + extra);
        if (onLanes(x, y)) continue;
        cam.px = x; cam.py = y;
        return true;
      }
    }
    return false;
  });
}

// Het flitsrecord van deze paal bijwerken en melden bij een nieuw record. De melding volgt op de waarschuwing of de boete.
function noteFlitsRecord(world, cam, speedKmh) {
  const sleutel = flitsSleutel(cam);
  if (!sleutel) return;
  const oud = getChallengeRecord(sleutel);
  const u = flitsRecordUitslag(oud ? oud.best : null, speedKmh);
  if (!u.nieuw) return;
  const medaille = flitsMedaille(u.kmh);
  recordChallengeResult(world, sleutel, { value: u.kmh, medal: medaille });
  const tekst = flitsRecordTekst(u, oud ? oud.best : null) + (medaille ? ` ${MEDALS[medaille]}medaille.` : '');
  if (tekst && world.addMessage) world.addMessage(tekst, 5);
}

export function updateFlitspaal(dt, world) {
  const cams = world.flitspaalen;
  if (!cams || !cams.length) return;
  flitsGastenTik(world); // Samen spelen (G14): een gast die zelf rijdt, krijgt zijn eigen waarschuwing en boete (flitspaalrules.js)
  const v = hoofdspeler(world).inVehicle;
  // dezelfde vrijstelling als de andere verkeersboetes (trafficlaw.js): missie, bijbaan, zwaailicht, politie, bus
  if (!v || v.wrecked || v.isHeli || exempt(world, v)) return;

  const speedKmh = Math.abs(v.speed) * 3.6;
  for (const cam of cams) {
    if (cam.broken || world.time - cam.lastFine < FINE_COOLDOWN) continue;
    if (dist(v.x, v.y, cam.x, cam.y) > TRIGGER_RADIUS) continue;
    const limitKmh = cam.limitKmh || FLAT_LIMIT_KMH;
    const outcome = speedOutcome({ speedKmh, limitKmh, warned: cam.warned, money: world.money });
    if (outcome.kind === 'none') continue;

    cam.lastFine = world.time;
    if (outcome.kind === 'warning') {
      cam.warned = true;
      world.addMessage(FLITS_TEKST.waarschuwing(speedKmh, limitKmh), 4);
      noteFlitsRecord(world, cam, speedKmh); // de trofee: je hoogste snelheid langs deze paal (de boete blijft)
      continue;
    }
    cam.warned = true;
    // #492: het Soepel flitsbeleid geldt ook voor de flitspaal zelf (25% lager, zoals trafficlaw.js charge)
    const fine = Math.max(1, Math.round(outcome.fine * (1 - beleidBoetekorting())));
    noteMoney('Boetes');
    world.money = Math.max(0, world.money - fine);
    world.addMessage(FLITS_TEKST.boete(euro(fine), speedKmh, limitKmh), 4);
    noteFlitsRecord(world, cam, speedKmh);
  }
}

export function streamFlitspaalProps(world, px, py, points) {
  const pts = streamPointsOf(points, px, py);
  for (const cam of world.flitspaalen || []) {
    const near = nearAnyPlayer(pts, cam.px, cam.py, PROP_RADIUS);
    if (!near || cam.broken) {
      if (cam.prop) { removeProp(cam.prop); cam.prop = null; }
      continue;
    }
    if (cam.prop) continue;
    const prop = makeProp('flitspaal', cam.px, cam.py, {
      disposeMesh: true,
      onBreak: () => {
        cam.broken = true;
        cam.prop = null;
        if (cam.mesh) cam.mesh.userData.broken = true;
      },
      onRestore: () => {
        cam.broken = false;
        if (cam.mesh) cam.mesh.userData.broken = false;
      },
      makeMesh: () => {
        const m = buildFlitspaalMesh3D();
        m.rotation.y = -cam.angle;
        return m;
      },
    });
    if (addProp(prop)) cam.prop = prop;
  }
}

export function buildFlitspaalMesh3D() {
  const B = new GeoBuilder(2);
  B.box(0, 0.08, 0, 0.5, 0.16, 0.5, 0x8f8c86);
  B.box(0, 1.6, 0, 0.16, 3.1, 0.16, 0x6f7479);
  B.box(0, 0.5, 0, 0.17, 0.25, 0.17, 0xd9b12a);
  B.box(0, 0.78, 0, 0.17, 0.12, 0.17, 0x1e1e1e);
  B.box(0.08, 3.05, 0, 0.5, 0.75, 0.46, 0x5d6166);
  B.box(0.08, 3.46, 0, 0.58, 0.06, 0.52, 0x4a4d52);
  B.box(0.335, 3.2, 0, 0.02, 0.2, 0.3, 0x1b2226, 1);
  B.box(0.335, 2.88, 0, 0.02, 0.16, 0.3, 0xdad6c8, 1);
  B.box(0.36, 3.2, 0, 0.06, 0.04, 0.36, 0x4a4d52);
  return new THREE.Mesh(B.build(), [vcMaterial({ roughness: 0.7 }), vcMaterial({ roughness: 0.15, metalness: 0.3 })]);
}
