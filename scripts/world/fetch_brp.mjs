// BRP Gewaspercelen (Basisregistratie Gewaspercelen, RVO via PDOK, publiek domein): welk gewas er dit jaar echt op een
// landbouwperceel staat, voor de wereldbouw (docs/ECHTE-WERELD-DEKKING.md, docs/DATA-BRONNEN.md). Alleen tijdens het
// BOUWEN van de wereld (constitution 4, ADR 0070-lijn): het spel haalt dit nooit zelf op. Geen spelergegevens; de BRP
// bevat geen namen of eigenaren, alleen de omtrek, het gewas en de gewascategorie.
//
//   node scripts/world/fetch_brp.mjs                 de provincie met Drenthe-strook (ca. 4 tot 10 min, ca. 1 GB verkeer)
//   node scripts/world/fetch_brp.mjs --box=x0,y0,x1,y1 --out=<bestand>   een RD-vak (proef)
//
// Uitvoer (gitignored): data/cache/brp/brp_gewassen.json.gz =
//   { version, source, licence, url, year, fetched, box, gewassen: { code: [naam, categorie] }, skipped, rows: [[code, m2, [x0, y0, dx1, dy1, ...]]] }
// De omtrek is de buitenste ring van het grootste deel (wereldframe, rdnew.js), vereenvoudigd op SIMPLIFY_M en afgerond op 1 m,
// het eerste punt absoluut en daarna delta's. Landschapselementen (sloten, heggen, bomenrijen) slaan we over: die heeft de kaart al.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { rdToWorld } from '../../game/js/rdnew.js';
import { simplifyRing, polyArea } from './bezit_index.mjs';
import { BRP_FILE } from './brp_gewas.mjs';

const API = 'https://api.pdok.nl/rvo/gewaspercelen/ogc/v1/collections/brpgewas/items';
const RD = 'http://www.opengis.net/def/crs/EPSG/0/28992';
const PAGE = 1000;
// RD-vak van de provincie Groningen met Drenthe-strook (hetzelfde vak als fetch_rijksmonumenten.mjs)
const PROV = [195000, 555000, 275000, 610000];
export const SIMPLIFY_M = 2;
export const SKIP_CATEGORIES = new Set(['Landschapselement']);

// Eén feature -> [code, m2, deltas] of null (een landschapselement of een lege vorm). gewassen wordt aangevuld met de code.
export function rowOfFeature(f, gewassen) {
  const p = f.properties || {}, g = f.geometry;
  if (!g || SKIP_CATEGORIES.has(p.category)) return null;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let best = null, bestA = 0;
  for (const poly of polys) {
    const ring = (poly[0] || []).map(([rx, ry]) => rdToWorld(rx, ry));
    const a = polyArea(ring);
    if (a > bestA) { bestA = a; best = ring; }
  }
  if (!best || best.length < 4) return null;
  if (best[0][0] === best[best.length - 1][0] && best[0][1] === best[best.length - 1][1]) best.pop();
  const ring = simplifyRing(best, SIMPLIFY_M).map(([x, y]) => [Math.round(x), Math.round(y)]);
  if (ring.length < 3) return null;
  const code = Number(p.gewascode) || 0;
  if (!gewassen[code]) gewassen[code] = [String(p.gewas || '').trim(), String(p.category || '').trim()];
  const flat = [ring[0][0], ring[0][1]];
  for (let i = 1; i < ring.length; i++) flat.push(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]);
  return [code, Math.round(bestA), flat];
}

async function getJson(url, tries = 6) {
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'gde-wereldbouw/1 (openbare gewaspercelen, bouwtijd)', Accept: 'application/geo+json' } });
      if (r.ok) return await r.json();
      if (r.status !== 429 && r.status < 500) throw new Error(`HTTP ${r.status}`);
    } catch (e) { if (t === tries - 1) throw e; }
    await new Promise((res) => setTimeout(res, 2000 * (t + 1)));
  }
  throw new Error('geen antwoord');
}

export async function fetchBrp(box, log = () => {}) {
  const gewassen = {}, rows = [];
  let skipped = 0, year = null, pages = 0;
  const q = new URLSearchParams({ f: 'json', limit: String(PAGE), bbox: box.join(','), 'bbox-crs': RD, crs: RD });
  let url = `${API}?${q}`;
  while (url) {
    const d = await getJson(url);
    pages++;
    for (const f of d.features || []) {
      if (f.properties && f.properties.jaar) year = Math.max(year || 0, Number(f.properties.jaar));
      const r = rowOfFeature(f, gewassen);
      if (r) rows.push(r); else skipped++;
    }
    const next = (d.links || []).find((l) => l.rel === 'next');
    url = next && (d.features || []).length ? next.href : null;
    if (pages % 10 === 0) log(`  ${pages} pagina's, ${rows.length} percelen`);
  }
  // vaste volgorde: dezelfde bron geeft dezelfde bytes
  rows.sort((a, b) => a[2][0] - b[2][0] || a[2][1] - b[2][1] || a[0] - b[0] || a[1] - b[1]);
  return { gewassen, rows, skipped, year };
}

async function main() {
  const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').slice(n.length + 3);
  const box = arg('box') ? arg('box').split(',').map(Number) : PROV;
  const out = arg('out') || BRP_FILE;
  const t0 = Date.now();
  const r = await fetchBrp(box, console.log);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const body = { version: 1, source: 'Basisregistratie Gewaspercelen (BRP), RVO via PDOK', licence: 'publiek domein (Public Domain Mark 1.0)', url: API,
    year: r.year, fetched: new Date().toISOString().slice(0, 10), box, simplify: SIMPLIFY_M, gewassen: r.gewassen, skipped: r.skipped, rows: r.rows };
  fs.writeFileSync(out, zlib.gzipSync(Buffer.from(JSON.stringify(body)), { level: 9 }));
  console.log(`${r.rows.length} gewaspercelen (${Object.keys(r.gewassen).length} gewassen, jaar ${r.year}, ${r.skipped} overgeslagen) -> ${out} in ${Math.round((Date.now() - t0) / 1000)} s`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
