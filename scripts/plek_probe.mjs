// Kaartcontrole voor een scèneplek (regie H1 tot H3, #1406): wat ligt er op en rond een WGS84-punt, en waar is open grond?
//   node scripts/plek_probe.mjs <lat> <lon> [straal=40]          wat ligt er rond dit punt (gebouwen, wegen, water)
//   node scripts/plek_probe.mjs --zoek <lat> <lon> [straal=120] [vrij=7]   open plekken (geen gebouw binnen `vrij` m) op of naast een weg
// Leest de OSM-tegels van de provincie (data/cache/province, alleen lezen; ook vanuit een worktree: ../../../data/cache/province).
// Zonder tegels: SKIP. Geen spel, geen render. Het is een hulpmiddel van de regie, geen test (scripts/regie_plekken_test.mjs toetst de vaste plekken).
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export function provinceDir() {
  for (const d of [process.env.GDE_PROVINCE_DIR, path.join(here, '..', 'data', 'cache', 'province'), path.join(here, '..', '..', '..', '..', 'data', 'cache', 'province')]) {
    if (d && fs.existsSync(d)) return d;
  }
  return null;
}

const mLat = 111320;
const mLon = (lat) => 111320 * Math.cos((lat * Math.PI) / 180);
const inPoly = (p, g) => { let c = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { if ((g[i][0] > p[0]) !== (g[j][0] > p[0]) && p[1] < ((g[j][1] - g[i][1]) * (p[0] - g[i][0])) / (g[j][0] - g[i][0]) + g[i][1]) c = !c; } return c; };
const segDist = (p, a, b) => {
  const ky = mLon(p[0]); const ax = (a[1] - p[1]) * ky, ay = (a[0] - p[0]) * mLat, bx = (b[1] - p[1]) * ky, by = (b[0] - p[0]) * mLat;
  const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
};
const ROAD = new Set(['residential', 'service', 'tertiary', 'secondary', 'primary', 'unclassified', 'living_street', 'pedestrian', 'footway', 'path', 'track', 'cycleway', 'road', 'trunk', 'steps']);

// Alle gebouwen, wegen en water rond (lat, lon) binnen `straal` m, uit de tegels.
export function loadAround(lat, lon, straal = 300) {
  const dir = provinceDir();
  if (!dir) return null;
  const out = { buildings: [], roads: [], water: [], areas: [] };
  const near = (g) => g.some((q) => Math.abs(q[0] - lat) * mLat < straal + 400 && Math.abs(q[1] - lon) * mLon(lat) < straal + 400);
  for (const f of fs.readdirSync(dir).filter((x) => /^c-?\d+_-?\d+\.json\.gz$/.test(x))) {
    const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
    for (const e of j.elements) {
      if (e.type !== 'way' || !e.g || !e.g.length || !near(e.g)) continue;
      const t = e.tags || {};
      if (t.building && e.g.length > 3) out.buildings.push({ g: e.g, name: t.name || '', kind: t.building });
      else if (ROAD.has(t.highway)) out.roads.push({ g: e.g, name: t.name || '', kind: t.highway });
      else if ((t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir') && e.g.length > 3) out.water.push({ g: e.g, name: t.name || '' });
      else if ((t.highway === 'pedestrian' || t.place === 'square' || t.landuse === 'grass' || t.leisure === 'park' || t.landuse === 'meadow' || t.landuse === 'farmland') && e.g.length > 3) out.areas.push({ g: e.g, kind: t.highway || t.place || t.landuse || t.leisure, name: t.name || '' });
    }
  }
  return out;
}

// Afstand (m) van een punt tot het dichtstbijzijnde gebouw (0 = in een gebouw), de dichtstbijzijnde weg en of het water is.
export function describe(map, lat, lon) {
  const p = [lat, lon];
  let bd = Infinity, bn = '', inB = false;
  for (const b of map.buildings) {
    if (inPoly(p, b.g)) { inB = true; bd = 0; bn = b.name || b.kind; break; }
    for (let i = 1; i < b.g.length; i++) { const d = segDist(p, b.g[i - 1], b.g[i]); if (d < bd) { bd = d; bn = b.name || b.kind; } }
  }
  let rd = Infinity, rn = '', rk = '';
  for (const r of map.roads) for (let i = 1; i < r.g.length; i++) { const d = segDist(p, r.g[i - 1], r.g[i]); if (d < rd) { rd = d; rn = r.name; rk = r.kind; } }
  const water = map.water.some((w) => inPoly(p, w.g));
  const area = map.areas.find((a) => inPoly(p, a.g));
  return { inBuilding: inB, building: bd, buildingName: bn, road: rd, roadName: rn, roadKind: rk, water, area: area ? area.kind + (area.name ? ' ' + area.name : '') : '' };
}

export function zoek(map, lat, lon, straal = 120, vrij = 7, stap = 4) {
  const res = [];
  for (let dy = -straal; dy <= straal; dy += stap) for (let dx = -straal; dx <= straal; dx += stap) {
    if (Math.hypot(dx, dy) > straal) continue;
    const la = lat + dy / mLat, lo = lon + dx / mLon(lat);
    const d = describe(map, la, lo);
    if (d.inBuilding || d.water || d.building < vrij || d.road > 5) continue;
    res.push({ lat: la, lon: lo, d: Math.hypot(dx, dy), ...d });
  }
  return res.sort((a, b) => a.d - b.d);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const a = process.argv.slice(2);
  const zoekModus = a[0] === '--zoek';
  const n = a.filter((x) => !x.startsWith('--')).map(Number);
  const [lat, lon] = n;
  const map = lat ? loadAround(lat, lon, zoekModus ? (n[2] || 120) : (n[2] || 40)) : null;
  if (!provinceDir()) { console.log('SKIP plek_probe: geen data/cache/province'); process.exit(0); }
  if (!map) { console.log('gebruik: node scripts/plek_probe.mjs [--zoek] <lat> <lon> [straal] [vrij]'); process.exit(1); }
  if (zoekModus) {
    const list = zoek(map, lat, lon, n[2] || 120, n[3] || 7);
    for (const s of list.slice(0, 25)) console.log(`${s.lat.toFixed(5)} ${s.lon.toFixed(5)}  ${s.d.toFixed(0)} m van het punt  gebouw ${s.building.toFixed(0)} m  weg ${s.road.toFixed(1)} m (${s.roadKind} ${s.roadName})${s.area ? '  ' + s.area : ''}`);
    console.log(`${list.length} open plekken`);
  } else {
    const d = describe(map, lat, lon);
    console.log(JSON.stringify(d));
    const r = n[2] || 40;
    const sort = (arr, f) => arr.map((x) => ({ ...x, dist: f(x) })).filter((x) => x.dist <= r).sort((p, q) => p.dist - q.dist);
    const bl = sort(map.buildings, (b) => (inPoly([lat, lon], b.g) ? 0 : Math.min(...b.g.slice(1).map((q, i) => segDist([lat, lon], b.g[i], q)))));
    console.log(`${bl.length} gebouwen binnen ${r} m:`, bl.slice(0, 8).map((b) => `${b.name || b.kind}@${b.dist.toFixed(0)}`).join(', '));
    const rl = sort(map.roads, (x) => Math.min(...x.g.slice(1).map((q, i) => segDist([lat, lon], x.g[i], q))));
    const seen = new Set();
    console.log('wegen:', rl.filter((x) => { const k = x.kind + x.name; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 10).map((x) => `${x.kind} ${x.name || '(naamloos)'}@${x.dist.toFixed(0)}`).join(', '));
  }
}
