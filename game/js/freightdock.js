// Laadplekken voor de oplegger (kwaliteitsronde 0.70, S11b, #1478): waar de oplegger klaarstaat, waar je hem achteruit tegen een
// laaddeur lost, en of hij een gevel raakt. Pure logica op de kaart-API (buildingsNear, inWaterRaw, nearestRoadPoint); geen THREE.
// Gebruikt door sidejob_vracht.js; de tests staan in scripts/freightdock_test.mjs.
//
// De oplegger (semitrailer.js) heeft zijn hulpstuk (kingpin) KP_FRONT achter de neus: de bak loopt van KP_FRONT voor het
// hulpstuk tot len - KP_FRONT erachter (zoals de mesh in sidejob_vracht.js).
import { pointInPolygon } from './util.js';

export const KP_FRONT = 1.2;            // m: neus van de bak voor het hulpstuk
export const DOCK_GAP = 0.6;            // m: zo ver van de gevel staat de achterkant van een geloste of klaargezette oplegger
export const DOCK_REAR_R = 2.2;         // m: zo dicht moet de achterkant bij de laaddeur zijn om te lossen
export const DOCK_ANGLE = 0.35;         // rad: maximaal koersverschil met de laaddeur
const HALLS = new Set(['industrial', 'warehouse', 'factory', 'manufacture', 'retail', 'commercial', 'service', 'storage', 'shed', 'hangar', 'yes']);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// De vier hoeken van de bak (kingpin kx, ky; koers angle) plus punten langs de randen om de `step` meter.
export function trailerOutline(tr, step = 2) {
  const { len, wid } = tr.spec;
  const c = Math.cos(tr.angle), s = Math.sin(tr.angle);
  const at = (u, v) => [tr.kx + c * u - s * v, tr.ky + s * u + c * v];
  const f = KP_FRONT, b = -(len - KP_FRONT), hw = wid / 2;
  const pts = [];
  for (let u = b; u < f; u += step) { pts.push(at(u, hw), at(u, -hw)); }
  for (let v = -hw; v <= hw; v += Math.min(step, wid / 2)) { pts.push(at(f, v), at(b, v)); }
  pts.push(at(f, hw), at(f, -hw), at(b, hw), at(b, -hw));
  return pts;
}

// Het botsvolume van de bak als rechthoek voor het AI-verkeer (S11, #1478): midden, koers, halve lengte en halve breedte.
// Gevuld in `out` (hergebruikt per frame); de bak loopt van KP_FRONT voor het hulpstuk tot len - KP_FRONT erachter.
export function trailerBody(tr, out = {}) {
  const { len, wid } = tr.spec;
  const back = len / 2 - KP_FRONT; // het midden ligt zoveel achter het hulpstuk
  out.x = tr.kx - Math.cos(tr.angle) * back;
  out.y = tr.ky - Math.sin(tr.angle) * back;
  out.angle = tr.angle;
  out.halfLen = len / 2;
  out.halfWid = wid / 2;
  out.coupled = !!tr.coupled;
  return out;
}

// De achterkant van de bak (midden), waar de laaddeur zit.
export function trailerRear(tr) {
  const r = tr.spec.len - KP_FRONT;
  return { x: tr.kx - Math.cos(tr.angle) * r, y: tr.ky - Math.sin(tr.angle) * r };
}

// Raakt de bak een gebouw (een punt van de omtrek in een voetafdruk)? Woonboten tellen niet.
export function trailerHitsBuilding(map, tr) {
  if (!map || !map.buildingsNear) return false;
  const r = tr.spec.len - KP_FRONT;
  const cx = tr.kx - Math.cos(tr.angle) * (r - tr.spec.len / 2), cy = tr.ky - Math.sin(tr.angle) * (r - tr.spec.len / 2);
  const near = map.buildingsNear(cx, cy, tr.spec.len / 2 + 2).filter((q) => q.pts && q.type !== 'houseboat');
  if (!near.length) return false;
  for (const [x, y] of trailerOutline(tr)) {
    for (const q of near) {
      const bb = q.bounds;
      if (bb && (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3])) continue;
      if (pointInPolygon(x, y, q.pts)) return true;
    }
  }
  return false;
}

// Vrij voor een bak: geen gebouw en geen water onder de omtrek.
export function trailerFree(map, tr) {
  if (trailerHitsBuilding(map, tr)) return false;
  if (map.inWaterRaw) for (const [x, y] of trailerOutline(tr, 3)) if (map.inWaterRaw(x, y)) return false;
  return true;
}

// Laaddeuren langs de gevels van een gebouw: per rechte gevel van minstens 5 m het midden, met de koers van de oplegger die er met
// zijn achterkant tegenaan staat (de neus wijst van het gebouw af). Gesorteerd op afstand tot (x, y).
function docksOf(b, x, y) {
  const P = b.pts, out = [];
  // draairichting van de veelhoek: naar buiten is links of rechts van de rand
  let area = 0;
  for (let i = 0; i < P.length - 1; i++) area += P[i][0] * P[i + 1][1] - P[i + 1][0] * P[i][1];
  const sgn = area > 0 ? 1 : -1;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], ay = P[i][1], ex = P[i + 1][0] - ax, ey = P[i + 1][1] - ay, L = Math.hypot(ex, ey);
    if (L < 5) continue;
    const nx = (ey / L) * sgn, ny = (-ex / L) * sgn; // naar buiten
    const mx = ax + ex / 2, my = ay + ey / 2;
    out.push({ x: mx + nx * DOCK_GAP, y: my + ny * DOCK_GAP, angle: Math.atan2(ny, nx), d: Math.hypot(mx - x, my - y), building: b });
  }
  return out;
}

// De oplegger die met zijn achterkant tegen deze laaddeur staat.
export function trailerAtDock(dock, spec) {
  const r = spec.len - KP_FRONT;
  return { spec, angle: dock.angle, kx: dock.x + Math.cos(dock.angle) * r, ky: dock.y + Math.sin(dock.angle) * r };
}

// Een laaddeur bij (x, y): een gevel binnen `radius` m waar een oplegger met zijn achterkant tegenaan past en waar voor de neus
// nog een trekker plus wat ruimte past (vrij van gebouwen en water). Hallen gaan voor; met `hallsOnly` alleen hallen.
// Geeft { x, y, angle } van de laaddeur (de achterkant van de oplegger) of null.
export function findDock(map, x, y, spec, { radius = 60, hallsOnly = false, room = 10, near = null } = {}) {
  if (!map || !map.buildingsNear) return null;
  const docks = [];
  for (const b of map.buildingsNear(x, y, radius)) {
    if (!b.pts || b.pts.length < 4 || b.type === 'houseboat') continue;
    const hall = HALLS.has(b.type || 'yes');
    if (hallsOnly && !hall) continue;
    for (const d of docksOf(b, x, y)) if (d.d <= radius) docks.push({ ...d, score: d.d + (hall ? 0 : 25) });
  }
  docks.sort((a, b) => a.score - b.score);
  for (const d of docks.slice(0, 60)) {
    const tr = trailerAtDock(d, spec);
    if (!trailerFree(map, tr)) continue;
    // voor de neus: een trekker van 7 m en `room` m om te steken, ook vrij
    const voor = trailerAtDock({ x: d.x + Math.cos(d.angle) * spec.len, y: d.y + Math.sin(d.angle) * spec.len, angle: d.angle }, { ...spec, len: Math.min(room, spec.len) });
    if (!trailerFree(map, voor)) continue;
    // bereikbaar: een weg binnen 45 m van de neus
    if (map.nearestRoadPoint && !map.nearestRoadPoint(tr.kx, tr.ky, 45, true)) continue;
    if (near && !near(d)) continue;
    return { x: d.x, y: d.y, angle: d.angle, type: d.building.type || '' };
  }
  return null;
}

// Laadhulp voor het bord, zoals koppelHulp: hoe ver staat de achterkant van de laaddeur en hoe scheef?
// `achter` (m) is de afstand van de achterkant tot de deur langs de koers van de oplegger (positief: nog verder achteruit),
// `opzij` de zijwaartse afwijking, `hoek` het koersverschil in graden.
export function dockHulp(tr, dock) {
  const rear = trailerRear(tr);
  const dx = dock.x - rear.x, dy = dock.y - rear.y;
  const c = Math.cos(tr.angle), s = Math.sin(tr.angle);
  const achter = -(dx * c + dy * s), opzij = -dx * s + dy * c;
  const hoek = Math.round(wrap(tr.angle - dock.angle) * 180 / Math.PI);
  const dist = Math.hypot(dx, dy);
  const ok = dist <= DOCK_REAR_R && Math.abs(wrap(tr.angle - dock.angle)) <= DOCK_ANGLE;
  let tip = 'Achteruit tegen de laaddeur';
  if (ok) tip = 'Stop: je staat tegen de laaddeur';
  else if (achter < -DOCK_REAR_R) tip = 'Te ver doorgereden: zet hem een stukje naar voren';
  else if (Math.abs(hoek) > DOCK_ANGLE * 57.3) tip = `Zet de oplegger recht (${Math.abs(hoek)} graden scheef)`;
  else if (Math.abs(opzij) > 1) tip = opzij > 0 ? 'De deur ligt links' : 'De deur ligt rechts';
  return { dist, achter, opzij, hoek, ok, tip };
}
