import { fileURLToPath } from 'node:url';
// Stations-hero: schrijft game/js/landmarks/herostationfootprints.js uit de inventaris (scripts/stations_inventory.mjs) en de 3D BAG.
//   node scripts/stations_hero_footprints.mjs [--write]    zonder --write alleen de samenvatting
// Per stationsstuk: type, stijl (uit de Mapillary-notities, docs/STATIONS-HERO.md), de omhullende rechthoek van de OSM-omtrek, de hoogte (3D BAG:
// nok min maaiveld; anders een vaste waarde per type), de overstek van de luifel (hoogstens tot 0,5 m van de perronrand) en de draaiing:
// het spoor ligt altijd aan de +z-kant van het model, dus ligt het spoor aan de andere kant dan draait het model 180 graden.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { selectStation, distToPolyline } from './lib/stations_select.mjs';
import { decompose, jaccard, toLocal } from './lib/stations_rects.mjs';
import { STATION_LOOKS } from './hero/stations_looks.mjs';

const INV = 'data/cache/stations-hero/inventory.json';
const BAG = process.env.STATIONS_BAG || fileURLToPath(new URL('../data/world/3dbag_province.json.gz', import.meta.url));
const inv = JSON.parse(fs.readFileSync(INV, 'utf8'));
const bagRows = new Map();
if (fs.existsSync(BAG)) { const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(BAG))); for (const r of d.rows) bagRows.set(r[0], r); }

const HOOFDSTATION = { x: -46.94, y: 952.82 };
const DEFAULT_H = { streekstation: 8, stationsgebouw: 11, halte: 3.0, perrondak: 5.4, busoverkapping: 3.4, fietsenstalling: 2.8 };
// stijl per stationsgebouw: wat op de Mapillary-beelden te zien is (alleen wat het uiterlijk bepaalt; geen beelden, geen personen)
const STYLE = Object.fromEntries(Object.entries(STATION_LOOKS).filter(([, v]) => v.style.wall).map(([k, v]) => [k, v.style]));
// perronhoogte (4): een perrondak of halte staat op de vloer van het perron, niet op het maaiveld van het pand. De strookgegevens komen uit
// de echte kaart (scripts/lib/stationkaart.mjs, met GAME_WORLD) en worden in data/cache/stations-hero/strips.json bewaard; zonder wereld
// en zonder cache blijft de oude waarde uit de tabel staan.
const STRIPS = 'data/cache/stations-hero/strips.json';
let strips = null;
try {
  const SK = await import('./lib/stationkaart.mjs');
  if (SK.heeftStationkaart()) { const K = await SK.laadStationKaart(); strips = K.rows.map((r) => ({ st: r.st, pts: r.p.map((q) => [q[0], q[1], q[3]]) })); fs.writeFileSync(STRIPS, JSON.stringify(strips)); }
} catch (e) { /* geen wereld */ }
if (!strips && fs.existsSync(STRIPS)) strips = JSON.parse(fs.readFileSync(STRIPS, 'utf8'));
let old = new Map();
try { const m = await import('../game/js/landmarks/herostationfootprints.js'); old = new Map(m.STATION_FOOTPRINTS.map((r) => [r.osm, r.y0])); } catch (e) { /* eerste keer */ }
const platformTop = (x, y) => {
  if (!strips) return null;
  let best = null;
  for (const sp of strips) for (let i = 0; i < sp.pts.length - 1; i++) {
    const d = distToPolyline(x, y, [sp.pts[i], sp.pts[i + 1]]);
    if (d < 8 && (!best || d < best.d)) best = { d, z: sp.pts[i][2] };
  }
  return best ? best.z : 0;
};
const rows = [];
for (const st of inv.stations) {
  for (const p of selectStation(st)) {
    if ((p.type === 'stationsgebouw' || p.type === 'streekstation') && Math.hypot(p.box.x - HOOFDSTATION.x, p.box.y - HOOFDSTATION.y) < 60) continue; // het bestaande Hoofdstation-hero
    if (p.type === 'halte' && (Math.max(p.box.len, p.box.wid) < 3.5 || Math.min(p.box.len, p.box.wid) < 1.8)) continue;
    let h = DEFAULT_H[p.type], hSrc = 'type';
    const bag = p.bag && bagRows.get(+p.bag);
    if (bag && (p.type === 'streekstation' || p.type === 'stationsgebouw')) { h = Math.min(14, Math.max(5, +(bag[4] - bag[6]).toFixed(1))); hSrc = '3dbag'; }
    const clear = p.track.dist == null ? 0 : p.track.dist - p.box.wid / 2;
    const over = p.type === 'streekstation' || p.type === 'stationsgebouw' ? Math.max(0, Math.min(2.4, +(Math.floor((clear - 1.65 - 0.5) * 10) / 10).toFixed(1))) : 0;
    const flip = p.track.side < 0;
    // waar staat het stuk ten opzichte van het echte perron (OSM) en de perronstrook die het spel zelf bijzet (stationtravel.js)? Het model staat bij het
    // echte gebouw; de strook ligt langs het spoor tot ca. 100 m ernaast (docs/STATIONS-HERO.md, "De perronstrook van het spel")
    const dPlat = Math.min(...st.platforms.filter((q) => q.pts).map((q) => distToPolyline(p.box.x, p.box.y, q.pts)), 999);
    const mine = strips ? strips.filter((q) => q.st === st.name || (st.name === 'Groningen' && /Hoofdstation/.test(q.st || ''))) : [];
    const dStrook = mine.length ? Math.min(...mine.map((q) => distToPolyline(p.box.x, p.box.y, q.pts.map((a) => [a[0], a[1]])))) : null;
    const style = STYLE[st.name] && (p.type === 'streekstation' || p.type === 'stationsgebouw') ? { ...STYLE[st.name], over } : p.type === 'perrondak' ? { cast: false } : p.type === 'fietsenstalling' ? { blue: false } : {};
    const b = p.box;
    const jac = +Math.min(1, p.area / (b.len * b.wid)).toFixed(2);
    // een omtrek die zijn rechthoek niet vult (L/T/U): de echte omtrek als paar rechthoeken in het lokale vlak (stations_rects.mjs)
    let rects = null, jacModel = jac;
    if (jac < 0.9 && (p.type === 'streekstation' || p.type === 'stationsgebouw')) {
      const bld = st.buildings.find((q) => q.id === p.id);
      const ang = +(b.angle + (flip ? Math.PI : 0)).toFixed(3);
      const loc = toLocal(bld.pts, { x: b.x, y: b.y, angle: ang });
      rects = decompose(loc);
      jacModel = +jaccard(rects, loc).toFixed(2);
    }
    const k = jac >= 0.9 || rects ? 1 : Math.max(0.6, Math.sqrt(jac)); // een L-vormige of scheve omtrek vult zijn rechthoek niet: het model krijgt dan een rechthoek van gelijke oppervlakte
    rows.push({ st: st.name, type: p.type, style, osm: p.id, bag: p.bag, x: b.x, y: b.y, len: b.len, wid: b.wid, angle: +(b.angle + (flip ? Math.PI : 0)).toFixed(3), h, hSrc, jac: jacModel, jacRect: jac, ...(rects ? { rects } : {}), mlen: +(b.len * k).toFixed(1), mwid: +(b.wid * k).toFixed(1), y0: p.type === 'perrondak' || p.type === 'halte' ? (strips ? platformTop(b.x, b.y) : old.get(p.id) || 0) : 0, dPlat: Math.round(dPlat), dStrook: dStrook == null ? null : Math.round(dStrook), est: !!p.est, side: p.track.side, clear: +clear.toFixed(1) });
  }
}
const byType = {};
for (const r of rows) byType[r.type] = (byType[r.type] || 0) + 1;
console.log(rows.length, 'stukken', JSON.stringify(byType));
if (process.argv.includes('--write')) {
  const head = `// Stations-hero: de voetafdrukken van de stationsmodellen (docs/STATIONS-HERO.md), gemaakt met scripts/stations_hero_footprints.mjs uit de OSM-omtrekken
// (x, y in kaartmeters, len langs de lange as, angle in radialen MET de draaiing zodat het spoor aan de +z-kant ligt), hoogtes uit de 3D BAG
// (hSrc '3dbag') of een vaste waarde per type ('type'). est: het stationsgebouw is niet getagd en is geschat (oudste openbare pand naast het perron).
`;
  const body = rows.map((r) => '  ' + JSON.stringify(r)).join(',\n');
  fs.writeFileSync('game/js/landmarks/herostationfootprints.js', `${head}export const STATION_FOOTPRINTS = [\n${body},\n];\n`);
  console.log('geschreven');
}
