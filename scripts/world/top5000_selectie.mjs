// De top 5000 meest herkenbare gebouwen van de provincie (docs/TOP5000-GEBOUWEN.md): een herkenbaarheidsscore per pand uit open
// data, de 5000 beste met een minimumaandeel per gemeente, zonder de hero-landmarks en zonder panden die al een eigen model of
// landmarkkit hebben. Deterministisch (dezelfde invoer geeft dezelfde lijst), pure node, geen netwerk; de data wordt alleen gelezen.
//
//   node scripts/world/top5000_selectie.mjs [--data=<map met cache/ en world/>] [--n=5000] [--out=game/data/top5000.json.gz] [--stats=<json>]
//
// Invoer (ontwikkeling, buiten git): <data>/cache/_neu/groningen-latest.osm.pbf (tags: wikidata, wikipedia, heritage, historic, tourism,
// amenity, shop, office, name, building, building:levels, height, start_date; architect wordt niet gelezen), de OSM-tegels van de wereldbouw
// (<data>/cache/_neu/province, voor de voetafdrukken), BAG (world/bag_pand.json.gz: bouwjaar, gebruiksdoel), 3D BAG (world/3dbag_province.json.gz:
// hoogte; data/world/3dbag_dak.json.gz: goot, nok, dakvorm), de rijksmonumenten (world/rijksmonumenten.json.gz, RCE), de gemeentegrenzen
// (cache/grenzen/gemeenten.json, CBS/PDOK) en de gevelkleur-top-1000 (game/data/gevelkleuren_landmarks.json).
// Uitvoer: een compact bestand zonder namen (geen personen, geen bedrijven): pand-id, plek, type, variant, score, bronvlaggen, lagen, bouwjaar,
// goot, nok en gevelkleur waar die gemeten is.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { readPbf } from '../lib/osmpbf.mjs';
import { wgsToWorld, worldToRd } from '../../game/js/rdnew.js';
import { TYPES, FLAGS, VARIANTS } from '../../game/js/top5000types.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DATA = arg('data', path.resolve(ROOT, '..', 'integratie-0.74', 'data'));
const N = Number(arg('n', 5000));
const OUT = arg('out', path.join(ROOT, 'game', 'data', 'top5000.json.gz'));
const STATS = arg('stats', '');
const NEU = path.join(DATA, 'cache', '_neu');
const PBF = fs.existsSync(path.join(NEU, 'groningen-latest.osm.pbf')) ? path.join(NEU, 'groningen-latest.osm.pbf') : path.join(DATA, 'cache', 'groningen-latest.osm.pbf');
const TILES = fs.existsSync(path.join(NEU, 'province')) ? path.join(NEU, 'province') : path.join(DATA, 'cache', 'province');
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)} s]`, ...a);

// --- geometrie --------------------------------------------------------------------------------------------------------------
function ringArea(P) { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a / 2; }
function inRing(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function distToRing(x, y, P) {
  let best = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0], ay = P[j][1], dx = P[i][0] - ax, dy = P[i][1] - ay, L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return best;
}
// vulgraad: oppervlak / kleinste omhullende rechthoek (1 = rechthoek; L, T, U lager)
function fillRatio(P) {
  const A = Math.abs(ringArea(P));
  let best = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.05) continue;
    const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of P) { const u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    best = Math.min(best, (u1 - u0) * (v1 - v0));
  }
  return best > 0 ? A / best : 1;
}
// een rooster van 50 m voor punten en lijnstukken
const CELL = 50;
const ck = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
function grid() { const g = new Map(); return { add(x, y, v) { const k = ck(x, y); (g.get(k) || g.set(k, []).get(k)).push(v); }, near(x, y, r) { const o = []; const n = Math.ceil(r / CELL); const i0 = Math.floor(x / CELL), j0 = Math.floor(y / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const a = g.get((i0 + i) + ',' + (j0 + j)); if (a) for (const v of a) o.push(v); } return o; } }; }
function segGrid(rings) {
  const G = grid();
  for (const P of rings) for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / CELL));
    const seen = new Set();
    for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n, key = ck(x, y); if (seen.has(key)) continue; seen.add(key); G.add(x, y, [a, b]); }
  }
  return G;
}
const segDist = (x, y, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); };

// --- 1. OSM-tags uit de PBF ----------------------------------------------------------------------------------------------------
const KEEP_TAGS = ['building', 'name', 'wikidata', 'wikipedia', 'heritage', 'historic', 'tourism', 'amenity', 'shop', 'office', 'leisure', 'healthcare', 'man_made',
  'building:levels', 'height', 'start_date', 'ref:bag', 'ref:rce', 'railway', 'public_transport', 'emergency', 'parking', 'religion', 'building:colour', 'building:material', 'sport', 'craft'];
const pick = (t) => { const o = {}; for (const k of KEEP_TAGS) if (t[k] !== undefined) o[k] = t[k]; return o; }; // architect en andere persoonsvelden worden niet bewaard
const osmTags = new Map(); // 'w123' / 'r456' -> tags
const pois = grid(); // POI-knopen
const places = []; // dorps- en stadskernen
let nPoi = 0;
readPbf(PBF, {
  onNode(id, lat, lon, t) {
    if (t.place === 'city' || t.place === 'town' || t.place === 'village') { const [x, y] = wgsToWorld(lat, lon); places.push({ x, y, r: t.place === 'village' ? 250 : t.place === 'town' ? 500 : 900 }); }
    if (!(t.amenity || t.shop || t.tourism || t.office || t.leisure || t.healthcare || t.wikidata || t.heritage || t.historic || t.railway === 'station' || t.public_transport === 'station' || t.emergency || t.craft)) return;
    const [x, y] = wgsToWorld(lat, lon);
    pois.add(x, y, { x, y, t: pick(t) }); nPoi++;
  },
  onWay(id, t) { if (t.building || t.man_made === 'windmill') osmTags.set('w' + id, pick(t)); },
  onRelation(id, t) { if (t.building) osmTags.set('r' + id, pick(t)); },
});
log(`PBF: ${osmTags.size} panden met tags, ${nPoi} POI-knopen, ${places.length} kernen`);

// --- 2. voetafdrukken en de omgeving uit de OSM-tegels -----------------------------------------------------------------------
const W = (g) => g.map((p) => wgsToWorld(p[0], p[1]));
const blds = new Map();
const waterRings = [], squareRings = [], cemeteries = [];
const junctionCount = new Map();
const CAR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian', 'primary_link', 'secondary_link', 'tertiary_link']);
for (const fn of fs.readdirSync(TILES).sort()) {
  if (!/^c-?\d+_-?\d+\.json\.gz$/.test(fn)) continue;
  for (const e of gz(path.join(TILES, fn)).elements) {
    if (e.type === 'node') continue;
    const t = e.tags || {};
    const g = e.g || (e.members && (e.members.filter((m) => m.g && m.role !== 'inner').sort((a, b) => b.g.length - a.g.length)[0] || {}).g);
    if (!g || g.length < 2) continue;
    if (t.highway && CAR.has(t.highway) && e.g) {
      // kruispunten: een punt dat drie of meer wegeinden of -doorgangen deelt
      for (const p of e.g) { const k = p[0].toFixed(6) + ',' + p[1].toFixed(6); junctionCount.set(k, (junctionCount.get(k) || 0) + 1); }
      if (t.area === 'yes' && t.highway === 'pedestrian') squareRings.push(W(g));
      continue;
    }
    if (t.place === 'square') { squareRings.push(W(g)); continue; }
    if (t.natural === 'water' || t.waterway === 'riverbank' || t.waterway === 'canal' || t.waterway === 'river' || t.water) { waterRings.push(W(g)); continue; }
    if (t.landuse === 'cemetery' || t.amenity === 'grave_yard') { cemeteries.push(W(g)); continue; }
    const id = e.type[0] + e.id;
    if (!(t.building || t.man_made === 'windmill') || g.length < 4 || blds.has(id)) continue;
    const P = W(g);
    if (P.length > 3 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.01) P.pop();
    const A = Math.abs(ringArea(P));
    if (A < 20) continue;
    let cx = 0, cy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of P) { cx += p[0]; cy += p[1]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    blds.set(id, { id, P, A, cx: cx / P.length, cy: cy / P.length, bx: (x0 + x1) / 2, by: (y0 + y1) / 2, t: { ...t, ...(osmTags.get(id) || {}) } });
  }
}
const junctions = grid();
for (const [k, n] of junctionCount) if (n >= 3) { const [la, lo] = k.split(',').map(Number); const [x, y] = wgsToWorld(la, lo); junctions.add(x, y, [x, y]); }
const waterG = segGrid(waterRings.map((P) => [...P, P[0]])), squareG = segGrid(squareRings.map((P) => [...P, P[0]]));
const cemG = grid(); for (const P of cemeteries) { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]); cemG.add(c[0], c[1], P); }
log(`tegels: ${blds.size} panden, ${waterRings.length} water, ${squareRings.length} pleinen, ${cemeteries.length} begraafplaatsen`);

// --- 3. BAG, 3D BAG, dakvlakken, rijksmonumenten, gevelkleur ------------------------------------------------------------------
const bag = new Map();
{ const j = gz(path.join(DATA, 'world', 'bag_pand.json.gz')); const c = Object.fromEntries(j.cols.map((k, i) => [k, i])); for (const r of j.rows) bag.set(r[c.id], { year: r[c.jaar], n: r[c.n], use: r[c.g] }); }
const b3 = new Map();
{ const j = gz(path.join(DATA, 'world', '3dbag_province.json.gz')); const c = Object.fromEntries(j.cols.map((k, i) => [k, i])); for (const r of j.rows) b3.set(r[c.id], { hmax: r[c.hmax], h50: r[c.h50], hg: r[c.hg] }); }
const dak = new Map();
{ const f = [path.join(ROOT, 'data', 'world', '3dbag_dak.json.gz'), path.join(DATA, 'world', '3dbag_dak.json.gz')].find((p) => fs.existsSync(p)); if (f) { const j = gz(f); const c = Object.fromEntries(j.cols.map((k, i) => [k, i])); for (const r of j.rows) dak.set(r[c.id], { rs: j.shapes[r[c.rs]], eave: r[c.eave], ridge: r[c.ridge] }); } }
const rm = grid();
for (const r of gz(path.join(DATA, 'world', 'rijksmonumenten.json.gz')).rows) rm.add(r[0], r[1], r);
const gevel = new Map();
{ const f = path.join(ROOT, 'game', 'data', 'gevelkleuren_landmarks.json'); if (fs.existsSync(f)) for (const e of JSON.parse(fs.readFileSync(f, 'utf8')).g) gevel.set(e[0], e); }
log(`BAG ${bag.size}, 3D BAG ${b3.size}, dakvlakken ${dak.size}, gevelkleur ${gevel.size}`);

// gemeenten (RD, MultiPolygon) met een rooster van 250 m als snelle eerste keuze
const gemeenten = JSON.parse(fs.readFileSync(path.join(DATA, 'cache', 'grenzen', 'gemeenten.json'), 'utf8')).features
  .filter((f) => f.properties.ligt_in_provincie_code === '20' || /Groningen/.test(f.properties.ligt_in_provincie_naam || ''))
  .map((f) => ({ naam: f.properties.naam, polys: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((pl) => {
    const P = pl[0]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    return { P, x0, y0, x1, y1 };
  }) }));
const gemCache = new Map();
function gemeenteOf(x, y) {
  const [rx, ry] = worldToRd(x, y);
  const hit = (gx, gy) => { for (const g of gemeenten) for (const q of g.polys) if (gx >= q.x0 && gx <= q.x1 && gy >= q.y0 && gy <= q.y1 && inRing(gx, gy, q.P)) return g.naam; return null; };
  const k = Math.floor(rx / 250) + ',' + Math.floor(ry / 250);
  if (!gemCache.has(k)) {
    const cs = [[0, 0], [250, 0], [0, 250], [250, 250]].map(([a, b]) => hit(Math.floor(rx / 250) * 250 + a, Math.floor(ry / 250) * 250 + b));
    gemCache.set(k, cs.every((c) => c === cs[0]) ? cs[0] : undefined);
  }
  const c = gemCache.get(k);
  return c !== undefined ? c : hit(rx, ry);
}

// --- 4. uitsluiten: hero-landmarks, eigen modellen en landmarkkits ------------------------------------------------------------
const { hasLandmarkModel, isHeroBuilding } = await import('../../game/js/landmarks3d.js');
const { HERO_FOOTPRINTS } = await import('../../game/js/landmarks/herofootprints.js');
const { heroKeys } = await import('../../game/js/landmarks/heroregistry.js');
const { marktKind } = await import('../../game/js/marktgebouwen.js');
const HERO_NAMES = new Set(heroKeys());
const kitItems = JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'landmarkkits.json'), 'utf8')).items;
const kitG = grid();
for (const it of kitItems) {
  const o = it.o ? Array.from({ length: it.o.length / 2 }, (_, i) => [it.o[2 * i], it.o[2 * i + 1]]) : null;
  kitG.add(it.x, it.y, { x: it.x, y: it.y, o, k: it.k });
}
// de hero-lijsten van de andere v077-takken (scripts/world/top5000_heroes.mjs): BAG- en OSM-sleutels, en de stations als plek
const HEROES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'world', 'top5000_heroes.json'), 'utf8'));
const HERO_BAG = new Set(HEROES.bronnen.flatMap((q) => q.bag.map(Number)));
const HERO_OSM = new Set(HEROES.bronnen.flatMap((q) => q.osm.map((o) => 'w' + Number(o))));
const HERO_PLEK = HEROES.bronnen.flatMap((q) => q.plek);
function excludedBy(b, type, hm, bid) {
  if ((bid && HERO_BAG.has(bid)) || HERO_OSM.has(b.id)) return 'heroTak';
  for (const p of HERO_PLEK) { const d = Math.hypot(p.x - b.cx, p.y - b.cy); if (d < HEROES.stationStraal.alles || (type === 'ov' && d < HEROES.stationStraal.ov)) return 'heroTak'; }
  const name = b.t.name || '';
  const fake = { type: b.t.building === 'yes' && b.t.amenity === 'place_of_worship' ? 'yes' : b.t.building, name, pts: b.P, hm, h: Math.max(1, Math.round(hm / 3)) };
  if (HERO_NAMES.has(name) || isHeroBuilding(fake)) return 'hero';
  // het midden van het pand in de (gedraaide) rechthoek van een hero-voetafdruk
  for (const f of HERO_FOOTPRINTS) {
    const dx = b.cx - f.x, dy = b.cy - f.y, ca = Math.cos(f.angle), sa = Math.sin(f.angle);
    if (Math.abs(dx * ca + dy * sa) < f.len / 2 + 2 && Math.abs(-dx * sa + dy * ca) < f.wid / 2 + 2) return 'hero';
  }
  if (hasLandmarkModel(fake)) return 'model';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of b.P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  if (marktKind({ ...fake, bounds: [x0, y0, x1, y1] })) return 'model'; // Grote Markt en Vismarkt: eigen modellen en historische gevels (marktgebouwen.js) // een eigen landmarkmodel of een landmarkkit van de tegel (landmarkkit.js kitItemFromBuilding)
  for (const k of kitG.near(b.cx, b.cy, 120)) {
    if (k.o && inRing(b.cx, b.cy, k.o)) return 'kit';
    if (Math.hypot(k.x - b.cx, k.y - b.cy) < (k.k === 'mill' ? 12 : 20)) return 'kit';
  }
  return null;
}

// --- 5. type en score ---------------------------------------------------------------------------------------------------------
const U = { woon: 1, winkel: 2, kantoor: 4, industrie: 8, onderwijs: 16, zorg: 32, bijeenkomst: 64, logies: 128, sport: 256, cel: 512, overig: 1024 };
const SKIP_BUILDING = new Set(['garage', 'garages', 'shed', 'hut', 'static_caravan', 'construction', 'greenhouse', 'roof', 'carport', 'toilets', 'allotment_house', 'container', 'cabin', 'kiosk', 'bunker', 'tech_cab', 'service', 'transformer_tower', 'ruins', 'collapsed', 'sty', 'bicycle_parking', 'shelter']);
function classify(t, poiT, use, A, hm, levels) {
  const all = [t, ...poiT];
  const any = (f) => all.some(f);
  const name = (t.name || '').toLowerCase();
  const b = t.building;
  if (t.man_made === 'windmill' || b === 'windmill' || /\bmolen\b/.test(name)) return 'molen';
  if (any((q) => q.historic === 'castle' || q.historic === 'manor') || b === 'castle' || /\bborg\b|kasteel|\bhuize\b/.test(name)) return 'kasteel';
  if (b === 'chapel' || (any((q) => q.amenity === 'place_of_worship') || b === 'church' || b === 'cathedral' || b === 'religious')) {
    if (b === 'chapel' || /kapel|aula/.test(name) || A < 120 || cemG.near(t._x, t._y, 150).some((P) => inRing(t._x, t._y, P) || distToRing(t._x, t._y, P) < 10)) return 'kapel';
    return 'kerk';
  }
  if (any((q) => q.amenity === 'townhall') || /gemeentehuis|raadhuis|stadhuis/.test(name) || b === 'townhall') return 'raadhuis';
  if (b === 'train_station' || b === 'transportation' || any((q) => q.railway === 'station' || q.public_transport === 'station' || q.amenity === 'bus_station' || q.amenity === 'ferry_terminal')) return 'ov';
  if (b === 'museum' || any((q) => q.tourism === 'museum' || q.amenity === 'theatre' || q.amenity === 'arts_centre' || q.amenity === 'cinema' || q.amenity === 'library' || q.amenity === 'concert_hall' || q.amenity === 'music_venue')) return 'cultuur';
  if (b === 'hospital' || any((q) => q.amenity === 'hospital' || q.amenity === 'clinic' || q.amenity === 'nursing_home' || q.healthcare === 'hospital' || q.healthcare === 'clinic' || q.social_facility === 'nursing_home') || (use & U.zorg && !(use & U.woon && A < 300))) return 'zorg';
  if (['school', 'college', 'university', 'kindergarten'].includes(b) || any((q) => ['school', 'college', 'university', 'kindergarten'].includes(q.amenity)) || use & U.onderwijs) return 'school';
  if (['sports_centre', 'sports_hall', 'stadium', 'grandstand', 'riding_hall'].includes(b) || any((q) => ['sports_centre', 'sports_hall', 'swimming_pool', 'stadium', 'ice_rink'].includes(q.leisure)) || use & U.sport) return 'sport';
  if (b === 'fire_station' || any((q) => ['fire_station', 'police', 'post_office', 'courthouse', 'prison'].includes(q.amenity) || q.emergency === 'ambulance_station') || use & U.cel) return 'dienst';
  if (b === 'parking' || any((q) => q.amenity === 'parking' && (q.parking === 'multi-storey' || q.parking === 'underground'))) return 'parkeergarage';
  if (b === 'hotel' || any((q) => ['cafe', 'restaurant', 'bar', 'pub', 'biergarten', 'nightclub'].includes(q.amenity) || ['hotel', 'hostel', 'guest_house', 'motel'].includes(q.tourism)) || use & U.logies) return 'horeca';
  if (['retail', 'supermarket', 'shop', 'commercial_retail'].includes(b) || any((q) => q.shop || q.amenity === 'marketplace') || (use & U.winkel && !(use & U.woon))) return 'winkel';
  if (['industrial', 'warehouse', 'factory', 'silo', 'storage_tank', 'manufacture', 'hangar', 'digester'].includes(b) || t.man_made === 'works' || t.man_made === 'silo' || t.man_made === 'water_tower' || any((q) => q.craft) || (use & U.industrie && !(use & U.woon))) return 'fabriek';
  if (['farm', 'farmhouse', 'barn', 'stable', 'cowshed', 'farm_auxiliary'].includes(b)) return 'boerderij';
  // een grote oude woning buiten de kernen met een schuur eraan: een boerderij (kop-hals-romp of stolp), ook als OSM 'house' zegt
  if (['house', 'yes', 'residential', 'detached'].includes(b) && A >= 350 && !t._kern && (!t._year || t._year < 1950) && !(use & (U.winkel | U.kantoor | U.logies))) return 'boerderij';
  if (['office', 'commercial', 'government', 'public', 'civic'].includes(b) || any((q) => q.office) || (use & U.kantoor && !(use & U.woon))) return 'kantoor';
  if (b === 'apartments' || b === 'residential' || b === 'dormitory' ? (levels >= 4 || hm >= 12) : (use & U.woon && (levels >= 5 || hm >= 15) && A >= 250)) return 'flat';
  if (use & U.winkel) return 'winkel';
  if (use & U.woon || ['house', 'detached', 'villa', 'terrace', 'semidetached_house', 'residential', 'apartments', 'yes'].includes(b)) return 'villa';
  return null;
}
const FUNC_W = { kerk: 5, kapel: 3, kasteel: 6, molen: 5, raadhuis: 6, ov: 5, cultuur: 4.5, zorg: 3.5, school: 3, sport: 3, dienst: 3, parkeergarage: 1.5, horeca: 2.5, winkel: 2, fabriek: 2.5, boerderij: 2, kantoor: 2, flat: 2.5, villa: 1 };
const CITY_C = [130, 100]; // de Grote Markt in wereldmeters
const yearOf = (s) => { const m = /(\d{4})/.exec(String(s || '')); return m ? Number(m[1]) : 0; };
const bagId = (s) => (/^\d{16}$/.test(String(s || '')) ? Number(s) : null);

const cands = [];
const excluded = { hero: 0, heroTak: 0, model: 0, kit: 0 };
const exclList = [];
for (const b of blds.values()) {
  const t = b.t;
  if (SKIP_BUILDING.has(t.building) && !t.heritage && !t.wikidata) continue;
  const bid = bagId(t['ref:bag']);
  const B = bid ? bag.get(bid) : null, H = bid ? b3.get(bid) : null, D = bid ? dak.get(bid) : null;
  const hm = H ? Math.max(0, H.hmax) : Number(t.height) || 0;
  const levels = Number(t['building:levels']) || 0;
  t._x = b.cx; t._y = b.cy;
  t._year = (B && B.year) || yearOf(t.start_date);
  t._kern = Math.hypot(b.cx - CITY_C[0], b.cy - CITY_C[1]) < 4500 || places.some((p) => Math.hypot(p.x - b.cx, p.y - b.cy) < p.r);
  const r = Math.sqrt(b.A / Math.PI) + 6;
  const poiT = pois.near(b.cx, b.cy, r + 30).filter((p) => inRing(p.x, p.y, b.P) || distToRing(p.x, p.y, b.P) < 2).map((p) => p.t);
  const type = classify(t, poiT, B ? B.use : 0, b.A, hm, levels);
  if (!type) continue;
  let flags = 0, s = FUNC_W[type];
  const rmIn = rm.near(b.cx, b.cy, r + 20).some((p) => inRing(p[0], p[1], b.P) || distToRing(p[0], p[1], b.P) < 3);
  if (rmIn || t['ref:rce']) { flags |= FLAGS.rijksmonument; s += 6; }
  if (t.heritage || poiT.some((q) => q.heritage)) { flags |= FLAGS.erfgoed; s += 3; }
  if (t.historic || poiT.some((q) => q.historic && q.historic !== 'memorial')) { flags |= FLAGS.historisch; s += 2.5; }
  if (t.wikidata || poiT.some((q) => q.wikidata && (q.amenity || q.tourism || q.historic || q.heritage))) { flags |= FLAGS.wikidata; s += 5; }
  if (t.wikipedia || poiT.some((q) => q.wikipedia)) { flags |= FLAGS.wikipedia; s += 3; }
  if (t.name || poiT.some((q) => q.name)) { flags |= FLAGS.naam; s += 1.5; }
  if (gevel.has(b.id)) { flags |= FLAGS.gevelkleur; s += 3; }
  // grootte en skyline
  s += Math.log10(Math.max(40, b.A)) * 1.6 - 2.5;
  if (hm >= 15) { flags |= FLAGS.skyline; s += Math.min(6, (hm - 12) / 5); }
  // ligging
  const dCity = Math.hypot(b.cx - CITY_C[0], b.cy - CITY_C[1]);
  if (dCity < 1100 || places.some((p) => Math.hypot(p.x - b.cx, p.y - b.cy) < p.r)) { flags |= FLAGS.centrum; s += dCity < 1100 ? 2 : 1.2; }
  if (squareG.near(b.cx, b.cy, r + 20).some((sg) => b.P.some((p) => segDist(p[0], p[1], sg) < 8))) { flags |= FLAGS.plein; s += 2; }
  if (junctions.near(b.cx, b.cy, r + 25).some(([x, y]) => distToRing(x, y, b.P) < 14)) { flags |= FLAGS.kruispunt; s += 1; }
  if (waterG.near(b.cx, b.cy, r + 25).some((sg) => b.P.some((p) => segDist(p[0], p[1], sg) < 15))) { flags |= FLAGS.water; s += 1.5; }
  // vorm en leeftijd
  const fill = fillRatio(b.P);
  if (fill < 0.82 || b.P.length >= 14) { flags |= FLAGS.vorm; s += fill < 0.7 ? 1.5 : 1; }
  const year = (B && B.year) || yearOf(t.start_date);
  if (year && year < 1900) s += 2; else if (year && year < 1940) s += 1;
  if (D && D.rs) flags |= FLAGS.dak3dbag;
  // gewone woonhuizen en loodsen zonder kenmerk zijn niet herkenbaar
  if ((type === 'villa' || type === 'fabriek' || type === 'boerderij' || type === 'winkel') && !(flags & (FLAGS.rijksmonument | FLAGS.erfgoed | FLAGS.wikidata | FLAGS.historisch | FLAGS.gevelkleur)) && s < 9) continue;
  const why = excludedBy(b, type, hm, bid);
  if (why) { excluded[why]++; if (s >= 10) exclList.push({ id: b.id, why, type, s: +s.toFixed(1) }); continue; }
  const gem = gemeenteOf(b.cx, b.cy);
  if (!gem) continue; // buiten de provincie (een pand over de grens in de tegel)
  cands.push({ b, bid, type, s: +s.toFixed(2), flags, year, hm, levels, D, gem });
}
log(`kandidaten ${cands.length}; uitgesloten: ${JSON.stringify(excluded)}`);

// --- 6. kiezen: minimumaandeel per gemeente, dan op score -----------------------------------------------------------------------
cands.sort((a, b) => b.s - a.s || (a.b.id < b.b.id ? -1 : 1));
// een BAG-pand dat in OSM twee keer staat (een weg en een relatie): alleen de hoogste score telt
{ const seenBag = new Set(); for (let i = 0; i < cands.length; i++) { const k = cands[i].bid || cands[i].b.id; if (seenBag.has(k)) { cands.splice(i, 1); i--; } else seenBag.add(k); } }
const perGem = new Map();
for (const b of blds.values()) { const g = gemeenteOf(b.cx, b.cy); if (g) perGem.set(g, (perGem.get(g) || 0) + 1); }
const totalB = [...perGem.values()].reduce((a, b) => a + b, 0);
const MIN_SHARE = 0.6, MIN_ABS = 120;
const quota = new Map([...perGem].map(([g, n]) => [g, Math.max(MIN_ABS, Math.floor((N * MIN_SHARE * n) / totalB))]));
const picked = [], taken = new Set(), gemCount = new Map();
for (const c of cands) {
  if (!c.gem || (gemCount.get(c.gem) || 0) >= quota.get(c.gem)) continue;
  picked.push(c); taken.add(c.b.id); gemCount.set(c.gem, (gemCount.get(c.gem) || 0) + 1);
}
for (const c of cands) { if (picked.length >= N) break; if (!taken.has(c.b.id)) { picked.push(c); taken.add(c.b.id); } }
picked.sort((a, b) => b.s - a.s || (a.b.id < b.b.id ? -1 : 1));

// --- 7. schrijven -----------------------------------------------------------------------------------------------------------------
// variant: deterministisch uit het pand-id (dezelfde hash als top5000.js variantOf), zodat het bestand en het spel dezelfde kiezen
const { variantOf } = await import('../../game/js/top5000types.js');
const rows = picked.map((c) => {
  const id = c.bid || c.b.id;
  const g = gevel.get(c.b.id);
  const lv = c.levels || 0;
  return [id, Math.round(c.b.bx * 10) / 10, Math.round(c.b.by * 10) / 10, TYPES.indexOf(c.type), variantOf(c.type, id, c.year), Math.round(c.s * 10) / 10, c.flags, lv, c.year || 0,
    c.D ? c.D.eave || 0 : 0, c.D ? c.D.ridge || 0 : 0, g ? g[3] : 0, Math.round(c.hm * 10) / 10];
});
const out = { v: 1, bron: 'OSM (ODbL), BAG en rijksmonumenten (PDOK), 3D BAG (CC BY 4.0), CBS-gemeentegrenzen; scripts/world/top5000_selectie.mjs', types: TYPES, flags: Object.keys(FLAGS),
  cols: ['id', 'x', 'y', 't', 'v', 's', 'f', 'lv', 'jaar', 'goot', 'nok', 'kleur', 'hmax'], rows };
const buf = zlib.gzipSync(Buffer.from(JSON.stringify(out)), { level: 9 });
fs.writeFileSync(OUT, buf);
const byType = {}, byGem = {}, byTypeGem = {};
for (const c of picked) { byType[c.type] = (byType[c.type] || 0) + 1; byGem[c.gem] = (byGem[c.gem] || 0) + 1; }
const flagCount = {}; for (const [k, bit] of Object.entries(FLAGS)) flagCount[k] = picked.filter((c) => c.flags & bit).length;
const stats = { panden: blds.size, kandidaten: cands.length, gekozen: picked.length, uitgesloten: excluded, quotum: Object.fromEntries(quota), perType: byType, perGemeente: byGem, vlaggen: flagCount,
  scoreMin: picked.length ? picked[picked.length - 1].s : 0, scoreMax: picked.length ? picked[0].s : 0, bytes: buf.length, hogeUitgeslotenScore: exclList.length, varianten: Object.fromEntries(Object.entries(VARIANTS).map(([k, v]) => [k, v.length])) };
log(`geschreven ${OUT} (${(buf.length / 1024).toFixed(1)} kB): ${picked.length} panden`);
console.log(JSON.stringify(stats, null, 1));
if (STATS) fs.writeFileSync(STATS, JSON.stringify(stats, null, 1));
