// BAG per pand (#1504): bouwjaar, gebruiksdoel en aantal verblijfsobjecten uit de openbare BAG-pandlaag van PDOK
// (Kadaster, CC0), voor de wereldbouw. Alleen tijdens het BOUWEN van de wereld (constitution 4, ADR 0070); het
// spel haalt hier niets van op. Geen adressen en geen huisnummers: alleen de pandlaag, nooit de verblijfsobjectlaag.
//
//   node scripts/world/fetch_bag_pand.mjs                 de hele provincie (cellen van 2 km waar 3D BAG panden heeft)
//   node scripts/world/fetch_bag_pand.mjs --box=x0,y0,x1,y1   een RD-vak (voor een test of een testplek)
//   node scripts/world/fetch_bag_pand.mjs --merge-only     alleen de celbestanden samenvoegen
//
// Uitvoer: data/world/bag_pand.json.gz = { version, source, fetched, cols, use, rows }; per rij
//   [id (getal, BAG-id zonder voorloopnullen), x, y (wereldframe, zwaartepunt), a (m2), jaar (0 = onbekend),
//    n (verblijfsobjecten), g (gebruiksdoelen als bitmasker, USE_BITS), omin, omax (oppervlakte per object, m2)]
// De celbestanden komen in data/cache/bag-pand (hervatbaar; niet in git).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { rdToWorld, worldToRd } from '../../game/js/rdnew.js';
import { USE_BITS, useMask } from '../../game/js/buildingtype.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const BAG_PAND = path.join(ROOT, 'data/world/bag_pand.json.gz');
const CACHE = path.join(ROOT, 'data/cache/bag-pand');
const WFS = 'https://service.pdok.nl/lv/bag/wfs/v2_0';
const CELL = 2000;
const PAGE = 1000;

export { USE_BITS, useMask };

const polyArea = (R) => { let a = 0; for (let i = 0; i < R.length; i++) { const [x0, y0] = R[i], [x1, y1] = R[(i + 1) % R.length]; a += x0 * y1 - x1 * y0; } return a / 2; };
function centroid(R) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < R.length; i++) {
    const [x0, y0] = R[i], [x1, y1] = R[(i + 1) % R.length], k = x0 * y1 - x1 * y0;
    a += k; cx += (x0 + x1) * k; cy += (y0 + y1) * k;
  }
  return Math.abs(a) < 1e-9 ? R[0] : [cx / (3 * a), cy / (3 * a)];
}

// een WFS-kenmerk -> een rij (of null: geen buitenring)
export function rowOf(f) {
  const p = f.properties || {}, g = f.geometry;
  if (!g || !p.identificatie) return null;
  const ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null;
  if (!ring || ring.length < 3) return null;
  const [cx, cy] = centroid(ring), [wx, wy] = rdToWorld(cx, cy);
  const jaar = Number(p.bouwjaar);
  return [Number(p.identificatie), Math.round(wx * 10) / 10, Math.round(wy * 10) / 10, Math.round(Math.abs(polyArea(ring))),
    jaar >= 1000 && jaar <= 2100 ? jaar : 0, Number(p.aantal_verblijfsobjecten) || 0, useMask(p.gebruiksdoel),
    Math.round(Number(p.oppervlakte_min) || 0), Math.round(Number(p.oppervlakte_max) || 0)];
}

async function getJson(url, tries = 6) {
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'gde-wereldbouw/1 (openbare BAG, bouwtijd)' } });
      if (r.ok) return await r.json();
      if (r.status !== 429 && r.status < 500) throw new Error(`HTTP ${r.status}`);
    } catch (e) { if (t === tries - 1) throw e; }
    await new Promise((res) => setTimeout(res, 1500 * (t + 1)));
  }
  throw new Error('geen antwoord: ' + url);
}

export async function fetchBox(x0, y0, x1, y1) {
  const rows = [];
  for (let start = 0; ; start += PAGE) {
    const q = new URLSearchParams({ service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'bag:pand', outputFormat: 'application/json', srsName: 'EPSG:28992',
      bbox: `${x0},${y0},${x1},${y1},urn:ogc:def:crs:EPSG::28992`, count: String(PAGE), startIndex: String(start), sortBy: 'identificatie' });
    const d = await getJson(`${WFS}?${q}`);
    for (const f of d.features || []) { const r = rowOf(f); if (r) rows.push(r); }
    if ((d.features || []).length < PAGE) break;
    await new Promise((res) => setTimeout(res, 120));
  }
  return rows;
}

// de cellen van 2 km waar 3D BAG panden heeft: alleen daar is een pand te verrijken
function provinceCells() {
  const f = path.join(ROOT, 'data/world/3dbag_province.json.gz');
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
  const cells = new Set();
  for (const r of d.rows) { const [rx, ry] = worldToRd(r[1], r[2]); cells.add(`${Math.floor(rx / CELL)},${Math.floor(ry / CELL)}`); }
  return [...cells].map((k) => k.split(',').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

export function merge(cacheDir = CACHE, out = BAG_PAND) {
  const seen = new Set(), rows = [];
  for (const f of fs.readdirSync(cacheDir).filter((n) => n.endsWith('.json')).sort()) {
    for (const r of JSON.parse(fs.readFileSync(path.join(cacheDir, f), 'utf8'))) if (!seen.has(r[0])) { seen.add(r[0]); rows.push(r); }
  }
  rows.sort((a, b) => a[0] - b[0]);
  const body = { version: 1, source: 'BAG pandlaag, Kadaster via PDOK (CC0)', fetched: new Date().toISOString().slice(0, 10), cols: ['id', 'x', 'y', 'a', 'jaar', 'n', 'g', 'omin', 'omax'], use: USE_BITS, rows };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, zlib.gzipSync(Buffer.from(JSON.stringify(body)), { level: 9 }));
  console.log(`${rows.length} panden -> ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1e6).toFixed(2)} MB)`);
}

async function main() {
  const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
  fs.mkdirSync(CACHE, { recursive: true });
  if (process.argv.includes('--merge-only')) return merge();
  const box = arg('box');
  if (box) {
    const [x0, y0, x1, y1] = box.split(',').map(Number);
    const rows = await fetchBox(x0, y0, x1, y1);
    fs.writeFileSync(path.join(CACHE, `box_${x0}_${y0}_${x1}_${y1}.json`), JSON.stringify(rows));
    console.log(`${rows.length} panden in het vak`);
    return;
  }
  const cells = provinceCells();
  console.log(`${cells.length} cellen van ${CELL} m`);
  let n = 0;
  const conc = Number(arg('conc')) || 3;
  const todo = cells.filter(([i, j]) => !fs.existsSync(path.join(CACHE, `c_${i}_${j}.json`)));
  console.log(`${todo.length} nog te halen`);
  const worker = async () => {
    for (let c; (c = todo.shift());) {
      const [i, j] = c;
      const rows = await fetchBox(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL);
      fs.writeFileSync(path.join(CACHE, `c_${i}_${j}.json.part`), JSON.stringify(rows));
      fs.renameSync(path.join(CACHE, `c_${i}_${j}.json.part`), path.join(CACHE, `c_${i}_${j}.json`));
      if (++n % 25 === 0) console.log(`  ${n} cellen gedaan, ${todo.length} te gaan`);
    }
  };
  await Promise.all(Array.from({ length: conc }, worker));
  merge();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
