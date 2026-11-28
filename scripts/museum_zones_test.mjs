// Groninger Museum: binnen of buiten (bug 28-11 "delen van het Groninger Museum zijn nu binnen die eigenlijk buiten zijn"):
//   node scripts/museum_zones_test.mjs
// Puur op de echte kaartdata van het museum (game/stad.json, de handlaag: voetafdruk en de negen paviljoenen) en op museumplan.js.
// - de twee binnenplaatsen (vijvers) zijn buiten: geen paviljoen, geen kamer, geen gebouw voor plaatsing, route en botsing;
// - de fietspassages (noord, zuid) zijn overdekt, niet binnen: een rand van 1,1 m in plaats van wanden tot het plafond;
// - de kamers van de begane grond, de toren en de vleugels blijven binnen; daken, terrassen en het dek zijn buiten;
// - elk paviljoen heeft een tabel met etages en zones; boven wat de interieurketen bouwt (twee etages) is het een vlag;
// - een gebouw zonder delen of zones blijft overal binnen (de oude regel), dus niets anders verandert.
import './node3d.mjs';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const { pointInPolygon } = await import('../game/js/util.js');
const { MUSEUM_ROOMS, MUSEUM_COURTS, MUSEUM_LEVELS, attachMuseumPlan, rectCorners, rectDist } = await import('../game/js/museumplan.js');
const Z = await import('../game/js/openair.js');
const { resolveBuildingCollisions } = await import('../game/js/collision.js');
const { buildingAt } = await import('../game/js/tileplace.js');
const { insideBuilding } = await import('../game/js/buildinghit.js');
const { inBuildingAt } = await import('../game/js/propfilter.js');
const { inPassage } = await import('../game/js/passages.js');
const { floorLabel } = await import('../game/js/interiorfloors.js');
const { roomShell, PARAPET } = await import('../game/js/museum3d.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };

const city = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../game/stad.json', import.meta.url)), 'utf8'));
const load = () => {
  const b = structuredClone(city.buildings.find((q) => q.landmark === 'Groninger Museum' && q.parts));
  const xs = b.pts.map((p) => p[0]), ys = b.pts.map((p) => p[1]);
  b.bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  return b;
};
const museum = load();
ok(!!museum && museum.parts.length === 9, 'het museum met negen paviljoenen staat in de kaartdata', museum && museum.parts.length);
attachMuseumPlan([museum]);
const mapOf = (b) => ({ buildingsNear: () => [b], buildings: [b], buildingGrid: null });
const map = mapOf(museum);
const fb = museum.bounds;
const center = (ring) => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
const area = (ring) => { let a = 0; for (let i = 0; i < ring.length; i++) { const q = ring[(i + 1) % ring.length]; a += ring[i][0] * q[1] - q[0] * ring[i][1]; } return Math.abs(a) / 2; };
const roomById = (id) => MUSEUM_ROOMS.find((r) => r.id === id);
const inRoom = (x, y) => MUSEUM_ROOMS.some((r) => rectDist(r, x, y) < 0);
const inPart = (x, y) => museum.parts.some((p) => pointInPolygon(x, y, p.pts));

// --- de binnenplaatsen --------------------------------------------------------------------------------------------------------------
ok(MUSEUM_COURTS.length === 2 && museum.openAreas.length === 2, 'het museum heeft twee open plekken (binnenplaatsen)');
for (const [i, ring] of MUSEUM_COURTS.entries()) {
  const [cx, cy] = center(ring);
  ok(pointInPolygon(cx, cy, museum.pts), `binnenplaats ${i} ligt in de voetafdruk`);
  ok(ring.every(([x, y]) => pointInPolygon(x, y, museum.pts) || Math.hypot(x - cx, y - cy) < 20), `binnenplaats ${i} hoek in of aan de voetafdruk`);
  let cells = 0, covered = 0, inRooms = 0;
  for (let x = fb[0]; x <= fb[2]; x += 0.25) for (let y = fb[1]; y <= fb[3]; y += 0.25) {
    if (!pointInPolygon(x, y, ring)) continue;
    cells++;
    if (inPart(x, y)) covered++;
    if (inRoom(x, y)) inRooms++;
  }
  const m2 = area(ring);
  ok(m2 > 80 && m2 < 120, `binnenplaats ${i}: ongeveer 100 m2 (de vijver van het eiland)`, m2.toFixed(1));
  ok(covered / cells < 0.03, `binnenplaats ${i}: geen paviljoen erover (de delen laten hem open)`, `${(100 * covered / cells).toFixed(1)}% bedekt`);
  ok(inRooms / cells < 0.1, `binnenplaats ${i}: nauwelijks een loopkamer erdoorheen (de kamer wint dan)`, `${(100 * inRooms / cells).toFixed(1)}%`);
}

// --- zones: voor en na --------------------------------------------------------------------------------------------------------------
const before = load(); // de oude toestand: geen open plekken en geen zones (attachMuseumPlan niet gedraaid)
ok(!before.openAreas && !before.zones, 'de oude toestand kent geen zones');
const [c0x, c0y] = center(MUSEUM_COURTS[0]), [c1x, c1y] = center(MUSEUM_COURTS[1]);
ok(Z.zoneAt(before, c0x, c0y) === Z.ZONE.BINNEN, 'voor: de binnenplaats telt als binnen (de voetafdruk is een gebouw)');
for (const [x, y] of [[c0x, c0y], [c1x, c1y]]) ok(Z.zoneAt(museum, x, y) === Z.ZONE.BUITEN, 'na: de binnenplaats is buiten');
const mid = (id) => { const r = roomById(id); return [r.cx, r.cy]; };
const zoneOfRoom = (id, rel = 0.5) => Z.zoneAt(museum, ...mid(id), rel);
for (const id of ['atrium', 'atriumW', 'gang', 'entreehal', 'zaal1', 'zaal3', 'deur1', 'deur3', 'achterdeur']) ok(zoneOfRoom(id) === Z.ZONE.BINNEN, `kamer ${id} is binnen`, zoneOfRoom(id));
for (const id of ['noord', 'zuid']) ok(zoneOfRoom(id) === Z.ZONE.OVERDEKT && roomById(id).zone === Z.ZONE.OVERDEKT, `fietspassage ${id} is overdekt (dak, open zijkanten)`, zoneOfRoom(id));
ok(Z.zoneAt(museum, 5, 5) === null && Z.zoneAt(museum, 200, 800) === null, 'buiten de voetafdruk is er geen zone');
// de hoogtes: het dek van Mendini, het dak, de toren
const med = museum.parts.find((p) => p.part === 'mendini'), [mx, my] = center(med.pts);
ok(pointInPolygon(mx, my, med.pts), 'het zwaartepunt van het Mendini-paviljoen ligt erin (de proef hieronder)');
ok(Z.zoneAt(museum, mx, my, 0.5) === Z.ZONE.BINNEN, 'Mendini: begane grond binnen');
ok(Z.zoneAt(museum, mx, my, 8.5) === Z.ZONE.BUITEN, 'Mendini: het stalen dek op 8 m is buiten (terras)');
const tw = museum.parts.find((p) => p.part === 'tower');
let tx = 0, ty = 0;
for (let x = fb[0]; x <= fb[2]; x += 0.5) for (let y = fb[1]; y <= fb[3]; y += 0.5) if (!tx && pointInPolygon(x, y, tw.pts) && !inRoom(x, y) && !Z.nearestOpenEdge(museum, x, y, 1)) { tx = x; ty = y; }
ok(pointInPolygon(tx, ty, tw.pts) && !inRoom(tx, ty), 'een punt in de toren buiten de kamers (de proef hieronder)');
ok(Z.zoneAt(museum, tx, ty, 15) === Z.ZONE.BINNEN && Z.zoneAt(museum, tx, ty, 25) === Z.ZONE.BINNEN, 'toren: de hogere etages zijn binnen', [tx, ty, Z.zoneAt(museum, tx, ty, 15), Z.zoneAt(museum, tx, ty, 25)].join());
ok(Z.zoneAt(museum, tx, ty, 31) === Z.ZONE.BUITEN, 'toren: boven 30 m is het buiten (lucht)');
const bridge = museum.parts.find((p) => p.part === 'bridge');
let bp = null;
for (let x = fb[0]; x <= fb[2] && !bp; x += 0.5) for (let y = fb[1]; y <= fb[3] && !bp; y += 0.5) if (pointInPolygon(x, y, bridge.pts) && !inRoom(x, y) && !museum.parts.some((p) => p !== bridge && pointInPolygon(x, y, p.pts))) bp = [x, y];
ok(!!bp && Z.zoneAt(museum, bp[0], bp[1], 2) === Z.ZONE.OVERDEKT, 'de overdekte loopbrug is overdekt, niet binnen', bp && Z.zoneAt(museum, bp[0], bp[1], 2));
ok(Z.zoneAt(museum, bp[0], bp[1], 6) === Z.ZONE.BUITEN, 'boven de brug: buiten');
// een gebouw zonder delen of zones: overal binnen (de oude regel)
const plain = { pts: [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]] };
ok(Z.zoneAt(plain, 5, 5) === Z.ZONE.BINNEN && Z.zoneAt(plain, 5, 5, 20) === Z.ZONE.BINNEN, 'een gewoon pand blijft binnen');

// elke plek in de voetafdruk heeft een zone; wat buiten is zonder binnenplaats is een smalle rand (de omtrek weicht af van de delen)
let cells = 0; const share = { binnen: 0, overdekt: 0, buiten: 0 }; let sliver = 0;
for (let x = fb[0]; x <= fb[2]; x += 0.5) for (let y = fb[1]; y <= fb[3]; y += 0.5) {
  if (!pointInPolygon(x, y, museum.pts)) continue;
  cells++;
  const z = Z.zoneAt(museum, x, y, 0.5);
  ok(Z.ZONE && Z.isZone(z), 'elke plek heeft een geldige zone', `${x},${y}`);
  share[z]++;
  if (z === Z.ZONE.BUITEN && !Z.openAreaAt(museum, x, y)) sliver++;
}
ok(sliver / cells < 0.01, 'buiten zonder binnenplaats is minder dan 1% (randjes)', `${(100 * sliver / cells).toFixed(2)}%`);
ok(share.overdekt > 0 && share.buiten > 0 && share.binnen > cells * 0.7, 'het meeste is binnen, een deel overdekt, een deel buiten', JSON.stringify(share));

// --- de tabel met etages ----------------------------------------------------------------------------------------------------------
const names = museum.parts.map((p) => p.part).sort();
ok(JSON.stringify(Object.keys(MUSEUM_LEVELS).sort()) === JSON.stringify(names), 'elk paviljoen heeft een etagetabel, en niets meer', names.join());
for (const [part, lv] of Object.entries(MUSEUM_LEVELS)) {
  ok(lv.length >= 1 && lv.every((l) => Z.isZone(l.zone) && l.y1 > l.y0 && l.why), `${part}: elke etage heeft hoogten, een zone en een reden`);
  ok(lv.every((l, i) => i === 0 || l.y0 === lv[i - 1].y1), `${part}: de etages sluiten op elkaar aan`);
  ok(lv[lv.length - 1].zone === Z.ZONE.BUITEN || part === 'coop', `${part}: bovenaan is het open lucht`);
}
ok(Z.beyondChain(museum, 'tower') && !Z.beyondChain(museum, 'wingN') && !Z.beyondChain(museum, 'mendini') && MUSEUM_LEVELS.tower.length > Z.CHAIN_LEVELS, 'alleen de toren heeft meer etages dan de interieurketen bouwt');
ok(MUSEUM_LEVELS.tower.every((l, i) => !!l.beyondChain === (l.zone === Z.ZONE.BINNEN && i >= Z.CHAIN_LEVELS)) && MUSEUM_LEVELS.tower.every((l) => !l.beyondChain || l.zone === Z.ZONE.BINNEN), 'boven de ketenlaag is het een vlag per etage');
ok(floorLabel(0, 3) === 'Begane grond' && floorLabel(1, 3) === '1e verdieping' && floorLabel(2, 3) === '2e verdieping', 'de etagenamen komen uit interiorfloors.js');
ok(Z.levelAtHeight(MUSEUM_LEVELS.wingN, 7) === 1 && Z.levelAtHeight(MUSEUM_LEVELS.wingN, 12) === 2 && Z.levelAtHeight(MUSEUM_LEVELS.starck, 2) === null, 'hoogte naar etage (een paviljoen dat hoger begint is er niet op de grond)');

// --- gebruikers van de voetafdruk: voor en na --------------------------------------------------------------------------------------
const mapBefore = mapOf(before);
before.rooms = MUSEUM_ROOMS; before.noPassages = true; // de oude toestand had de kamers wel
ok(!!buildingAt(mapBefore, c0x, c0y), 'voor: plaatsing ziet de binnenplaats als gebouw');
ok(buildingAt(map, c0x, c0y) === null && buildingAt(map, c1x, c1y) === null, 'na: plaatsing ziet de binnenplaats als open grond');
ok(buildingAt(map, ...mid('entreehal')) === museum, 'na: de Entreehal is nog gebouw');
ok(!!insideBuilding(mapBefore, c0x, c0y) && !insideBuilding(map, c0x, c0y) && !!insideBuilding(map, ...mid('zaal1')), 'insideBuilding (route): binnenplaats vrij, zaal 1 bezet');
ok(inBuildingAt(mapBefore, c1x, c1y) && !inBuildingAt(map, c1x, c1y) && inBuildingAt(map, ...mid('zaal3')), 'inBuildingAt (props): binnenplaats vrij');
ok(!inPassage(mapBefore, before, c0x, c0y) && inPassage(map, museum, c0x, c0y) && inPassage(map, museum, c1x, c1y), 'inPassage (camera, heist, ragdoll): de binnenplaats is open');
ok(!inPassage(map, museum, ...(() => { let p = null; for (let x = fb[0]; x < fb[2] && !p; x += 0.5) for (let y = fb[1]; y < fb[3] && !p; y += 0.5) if (pointInPolygon(x, y, museum.pts) && !inRoom(x, y) && !Z.openAreaAt(museum, x, y) && Z.zoneAt(museum, x, y) === Z.ZONE.BINNEN) p = [x, y]; return p; })()), 'een muurplek blijft dicht');
// de rand van het gebouw met een marge: een prop 0,6 m naast de rand van de binnenplaats kan er niet in
const edge = MUSEUM_COURTS[0][0];
ok(buildingAt(map, edge[0] + (c0x - edge[0]) * 0.02, edge[1] + (c0y - edge[1]) * 0.02, 0.8) === museum, 'met marge: vlak langs de muur van de binnenplaats telt als gebouw');

// de botsing: een wandelaar op de binnenplaats blijft er, wordt van de muur gehouden en uit de muurring de binnenplaats of de straat in geholpen
const R = 0.4;
let [px, py] = resolveBuildingCollisions(c0x, c0y, R, map);
ok(Math.hypot(px - c0x, py - c0y) < 0.01, 'na: een wandelaar midden op de binnenplaats blijft staan');
[px, py] = resolveBuildingCollisions(c0x, c0y, R, mapBefore);
ok(Math.hypot(px - c0x, py - c0y) > 1, 'voor: dezelfde wandelaar werd de muur uit geduwd, dwars door het gebouw', Math.hypot(px - c0x, py - c0y).toFixed(1));
{
  // vlak langs de rand, binnen de binnenplaats: de straal wordt van de rand gehouden
  const A = MUSEUM_COURTS[1];
  let i = 0;
  while (i < A.length - 2 && (Math.hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]) < 3 || inRoom((A[i][0] + A[i + 1][0]) / 2, (A[i][1] + A[i + 1][1]) / 2))) i++;
  const a = A[i], b2 = A[i + 1];
  const mx2 = (a[0] + b2[0]) / 2, my2 = (a[1] + b2[1]) / 2;
  let nx = -(b2[1] - a[1]), ny = b2[0] - a[0]; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
  if (!pointInPolygon(mx2 + nx * 1, my2 + ny * 1, A)) { nx = -nx; ny = -ny; }
  const [qx, qy] = resolveBuildingCollisions(mx2 + nx * 0.1, my2 + ny * 0.1, R, map);
  ok(pointInPolygon(qx, qy, A) && Z.nearestOpenEdge(museum, qx, qy).d >= R - 0.02, 'tegen de muur van de binnenplaats: de wandelaar blijft erin, een straal van de muur', Z.nearestOpenEdge(museum, qx, qy).d.toFixed(2));
}
{
  // de ring van de muur om de binnenplaats: een plek 0,5 m buiten de rand komt er levend uit (in de plaats, of buiten het gebouw), zonder sprong over het gebouw
  const A = MUSEUM_COURTS[1];
  let tried = 0, good = 0, far = 0;
  for (let i = 0; i < A.length - 1; i++) {
    const a = A[i], b2 = A[i + 1], L = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
    if (L < 2) continue;
    for (const t of [0.3, 0.7]) {
      const mx2 = a[0] + (b2[0] - a[0]) * t, my2 = a[1] + (b2[1] - a[1]) * t;
      let nx = -(b2[1] - a[1]) / L, ny = (b2[0] - a[0]) / L;
      if (pointInPolygon(mx2 + nx * 0.5, my2 + ny * 0.5, A)) { nx = -nx; ny = -ny; }
      const sx = mx2 + nx * 0.5, sy = my2 + ny * 0.5;
      if (!pointInPolygon(sx, sy, museum.pts) || inRoom(sx, sy) || inPart(sx, sy) === false) continue;
      tried++;
      const [qx, qy] = resolveBuildingCollisions(sx, sy, R, map);
      const free = !pointInPolygon(qx, qy, museum.pts) || pointInPolygon(qx, qy, A) || inRoom(qx, qy);
      if (free) good++;
      if (Math.hypot(qx - sx, qy - sy) > 12) far++;
    }
  }
  ok(tried >= 3 && good === tried, 'de muurring om de binnenplaats: wie erin staat wordt eruit geholpen', `${good}/${tried}`);
  ok(far === 0, 'en niet dwars door het gebouw heen geworpen', `${far} te ver`);
}
// de rest van de muur blijft dicht: wat in de voetafdruk ligt, in geen kamer en geen binnenplaats, wordt er nog steeds uit geduwd
{
  let probes = 0, pushed = 0; const miss = [];
  for (let x = fb[0]; x <= fb[2]; x += 2) for (let y = fb[1]; y <= fb[3]; y += 2) {
    if (!pointInPolygon(x, y, museum.pts) || Z.openAreaAt(museum, x, y)) continue;
    if (MUSEUM_ROOMS.some((r) => Math.abs((x - r.cx) * r.ux + (y - r.cy) * r.uy) < r.hl + 1 && Math.abs(-(x - r.cx) * r.uy + (y - r.cy) * r.ux) < r.hw + 1)) continue;
    probes++;
    const [qx, qy] = resolveBuildingCollisions(x, y, R, map);
    if (Math.hypot(qx - x, qy - y) > 0.05) pushed++; else miss.push([x, y]);
  }
  ok(probes > 50 && pushed === probes, 'de massieve delen blijven dicht', `${pushed}/${probes} ${JSON.stringify(miss)}`);
}
ok(Math.hypot(...resolveBuildingCollisions(...mid('entreehal'), R, map).map((v, i) => v - mid('entreehal')[i])) < 0.01, 'de Entreehal blijft vrij loopbaar');

// --- de fietspassages in beeld: een rand, geen wanden tot het plafond ---------------------------------------------------------------------
function shellTops(r) {
  const quads = [];
  const B = { quadOut: (a, b, c, d, nrm, color, g) => quads.push({ ys: [a[1], b[1], c[1], d[1]], g }), box: () => {} };
  roomShell(B, museum, r, 0, MUSEUM_ROOMS);
  return quads;
}
{
  const side = (r) => shellTops(r).filter((q) => Math.min(...q.ys) < r.h - 0.01 && Math.max(...q.ys) > 0.5); // wanden: niet de vloer en niet het plafond
  const noord = roomById('noord'), atrium = roomById('atrium');
  const nq = side(noord), aq = side(atrium);
  ok(nq.length > 0 && nq.every((q) => Math.max(...q.ys) <= PARAPET + 1e-6), 'de fietspassage heeft een rand van hooguit 1,1 m', nq.length + ' vlakken');
  ok(aq.length > 0 && aq.some((q) => Math.max(...q.ys) >= atrium.h - 0.01), 'het atrium houdt wanden tot het plafond');
  const lamps = (r) => shellTops(r).filter((q) => q.g === 1).length;
  ok(lamps(noord) === 0 && lamps(roomById('zaal1')) > 0, 'de fietspassage krijgt daglicht (geen lampen), de zaal wel');
}

console.log(`${n} controles, ${bad} mislukt`);
process.exit(bad ? 1 : 0);
