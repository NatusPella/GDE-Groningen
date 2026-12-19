// BGT (Basisregistratie Grootschalige Topografie, PDOK, CC0) als ONTWIKKELINGSDATA voor de wereldbouw (#1168): wegdelen met hun
// functie (rijbaan, fietspad, voetpad, parkeervlak, ...) en verharding (gesloten, open, half verhard, onverhard), bermen en
// waterdelen (watergang, greppel). Het spel haalt dit nooit op. Per spelegel een compact uittreksel (alleen functie, verharding en
// de vorm op 0,1 m, in het wereldframe), buiten git in data/cache/bgt (of $GDE_BGT_DIR). Geen persoonsgegevens: BGT bevat er geen.
//   node scripts/world/bgt_fetch.mjs                               plan (geen netwerk)
//   node scripts/world/bgt_fetch.mjs --fetch --city                de stadstegels (index.json van de wereld)
//   node scripts/world/bgt_fetch.mjs --fetch --tiles 234_581 [--collections wegdeel,waterdeel]
// De dienst: api.pdok.nl/lv/bgt/ogc/v1 (OGC API Features), alleen geldige objecten (datetime), 1000 per pagina. Gemeten op 234_581:
// ~10 MB GeoJSON per 1000 wegdelen (de vormen zijn groot), ~24 s per pagina; het uittreksel is ~20x kleiner.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tileRdBbox } from './aerialphoto.mjs';
import { rdToWorld } from '../../game/js/rdnew.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BGT_API = 'https://api.pdok.nl/lv/bgt/ogc/v1';
export const BGT_COLLECTIONS = ['wegdeel', 'ondersteunendwegdeel', 'waterdeel'];
export const BGT_DATE = '2026-12-01T00:00:00Z'; // vaste peildatum: dezelfde bouw geeft dezelfde wereld
const UA = 'gde-wereldbouw/1 (open data, BGT via PDOK, bouwtijd)';
const RD = 'http://www.opengis.net/def/crs/EPSG/0/28992';

export const bgtDir = (env = process.env) => env.GDE_BGT_DIR || path.join(ROOT, 'data', 'cache', 'bgt');
export const bgtPath = (collection, key, dir = bgtDir()) => path.join(dir, collection, `${key}.json.gz`);

// Een GeoJSON-object naar het uittreksel: { f: functie, v: fysiek voorkomen, p: [[ [x, y], ... ] per ring] } (wereldframe, 0,1 m),
// alleen de buitenring(en); null voor iets zonder vlak.
export function compactFeature(f) {
  const g = f.geometry;
  if (!g) return null;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  if (!polys.length) return null;
  const r1 = (v) => Math.round(v * 10) / 10;
  const p = polys.map((poly) => poly[0].map(([x, y]) => { const [wx, wy] = rdToWorld(x, y); return [r1(wx), r1(wy)]; }));
  const pr = f.properties || {};
  return { f: pr.functie || pr.type || null, v: pr.fysiek_voorkomen || null, p };
}

export function readBgt(collection, key, dir = bgtDir()) {
  const f = bgtPath(collection, key, dir);
  return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null;
}

async function fetchTile(collection, key) {
  const out = bgtPath(collection, key);
  if (fs.existsSync(out)) return 'cache';
  const q = new URLSearchParams({ f: 'json', limit: '1000', datetime: BGT_DATE, bbox: tileRdBbox(key).join(','), 'bbox-crs': RD, crs: RD });
  let url = `${BGT_API}/collections/${collection}/items?${q}`;
  const feats = [];
  for (let page = 0; url && page < 50; page++) {
    let j = null;
    for (let attempt = 1; attempt <= 3 && !j; attempt++) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/geo+json' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        j = await r.json();
      } catch (e) {
        if (attempt === 3) throw e;
        await new Promise((ok) => setTimeout(ok, 2000 * attempt));
      }
    }
    for (const f of j.features || []) { if (f.properties && f.properties.eind_registratie) continue; const c = compactFeature(f); if (c) feats.push(c); }
    const next = (j.links || []).find((l) => l.rel === 'next');
    url = next && (j.features || []).length ? next.href : null;
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out + '.part', zlib.gzipSync(JSON.stringify({ collection, key, date: BGT_DATE, features: feats })));
  fs.renameSync(out + '.part', out);
  return 'new';
}

async function main(argv) {
  const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
  const { worldDir } = await import('../lib/worldlocator.mjs');
  let keys = arg('tiles') ? arg('tiles').split(',') : [];
  if (argv.includes('--city')) keys.push(...Object.keys(JSON.parse(fs.readFileSync(path.join(worldDir(), 'index.json'), 'utf8')).tiles));
  keys = [...new Set(keys)].sort();
  const cols = arg('collections') ? arg('collections').split(',') : BGT_COLLECTIONS;
  const jobs = [];
  for (const c of cols) for (const k of keys) if (!fs.existsSync(bgtPath(c, k))) jobs.push([c, k]);
  console.log(`BGT ${cols.join(', ')}: ${keys.length} tegels, ${jobs.length} verzoeken nog te doen, map ${bgtDir()}`);
  if (!argv.includes('--fetch')) { console.log('plan; niets opgehaald (voeg --fetch toe)'); return; }
  let done = 0;
  const failed = [];
  let k = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (k < jobs.length) {
      const [c, key] = jobs[k++];
      try { await fetchTile(c, key); done++; } catch (e) { failed.push(`${c} ${key}: ${e.message}`); }
      if (done % 10 === 0) console.log(`  ${done} van ${jobs.length}`);
    }
  }));
  console.log(`klaar: ${done} opgehaald, ${failed.length} mislukt`);
  for (const f of failed.slice(0, 20)) console.log('  ' + f);
  if (failed.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv.slice(2));
