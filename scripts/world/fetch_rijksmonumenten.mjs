// Rijksmonumenten (#1504): de puntlocaties uit het openbare register van de Rijksdienst voor het Cultureel Erfgoed
// (PDOK, CC BY 4.0), voor de wereldbouw. Alleen tijdens het BOUWEN van de wereld (constitution 4, ADR 0070).
// Alleen de plek en het monumentnummer; geen omschrijvingen, geen eigenaren.
//
//   node scripts/world/fetch_rijksmonumenten.mjs            de hele provincie (vakken van 5 km, paginering)
//   node scripts/world/fetch_rijksmonumenten.mjs --box=x0,y0,x1,y1
//
// Uitvoer: data/world/rijksmonumenten.json.gz = { version, source, fetched, rows: [[x, y, nr], ...] } (wereldframe).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { rdToWorld } from '../../game/js/rdnew.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const MONUMENTS = path.join(ROOT, 'data/world/rijksmonumenten.json.gz');
const WFS = 'https://service.pdok.nl/rce/beschermde-gebieden-cultuurhistorie/wfs/v1_0';
const PAGE = 1000;
// RD-vak van de provincie Groningen met Drenthe-strook (ruim; de bouw filtert zelf op de eigen tegels)
const PROV = [195000, 555000, 275000, 610000];
const STEP = 10000;

export function rowOf(f) {
  const p = f.properties || {}, g = f.geometry;
  if (!g || g.type !== 'Point' || p.namespace !== 'nlps-rijksmonumenten') return null;
  const nr = Number(String(p.localid || '').split('.')[0]);
  const [x, y] = rdToWorld(g.coordinates[0], g.coordinates[1]);
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, nr || 0];
}

async function getJson(url, tries = 6) {
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'gde-wereldbouw/1 (openbaar monumentenregister, bouwtijd)' } });
      if (r.ok) return await r.json();
      if (r.status !== 429 && r.status < 500) throw new Error(`HTTP ${r.status}`);
    } catch (e) { if (t === tries - 1) throw e; }
    await new Promise((res) => setTimeout(res, 1500 * (t + 1)));
  }
  throw new Error('geen antwoord');
}

export async function fetchBox(x0, y0, x1, y1) {
  const rows = [];
  for (let start = 0; ; start += PAGE) {
    const q = new URLSearchParams({ service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'ps-ch:rce_inspire_points', outputFormat: 'application/json', srsName: 'EPSG:28992',
      bbox: `${x0},${y0},${x1},${y1},urn:ogc:def:crs:EPSG::28992`, count: String(PAGE), startIndex: String(start), sortBy: 'localid' });
    const d = await getJson(`${WFS}?${q}`);
    for (const f of d.features || []) { const r = rowOf(f); if (r) rows.push(r); }
    if ((d.features || []).length < PAGE) break;
  }
  return rows;
}

async function main() {
  const box = (process.argv.find((a) => a.startsWith('--box=')) || '').slice(6);
  const cells = [];
  if (box) cells.push(box.split(',').map(Number));
  else for (let x = PROV[0]; x < PROV[2]; x += STEP) for (let y = PROV[1]; y < PROV[3]; y += STEP) cells.push([x, y, x + STEP, y + STEP]);
  const seen = new Set(), rows = [];
  for (const c of cells) for (const r of await fetchBox(...c)) { const k = r[0] + ',' + r[1] + ',' + r[2]; if (!seen.has(k)) { seen.add(k); rows.push(r); } }
  rows.sort((a, b) => a[2] - b[2] || a[0] - b[0]);
  const out = box ? path.join(process.env.TEMP || '.', 'rijksmonumenten_box.json.gz') : MONUMENTS;
  fs.writeFileSync(out, zlib.gzipSync(Buffer.from(JSON.stringify({ version: 1, source: 'Rijksmonumenten, RCE via PDOK (CC BY 4.0)', fetched: new Date().toISOString().slice(0, 10), rows })), { level: 9 }));
  console.log(`${rows.length} rijksmonumenten -> ${out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
