// Inventaris van de herkenbare grote gebouwen buiten de stad Groningen (hero-steden, zie docs/LANDMARKS-HERO-STEDEN.md).
//   node scripts/hero_steden/inventaris.mjs [--out=<json>] [--all=<json>] [--top=<n>]   (data via data/cache/province en data/world, of GDE_PROVINCE_SRC, GDE_ATTRS, GDE_3DBAG)
// Bron (alleen lezen): OSM-tegels van de provincie (data/cache/province, of GDE_PROVINCE_SRC) en building_attrs.json.gz (hoogte per pand).
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const { outlineBox } = await import('../../game/js/landmarkkit.js');
const { placesXY } = await import('./plaatsen.mjs');

const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const SRC = process.env.GDE_PROVINCE_SRC || fileURLToPath(new URL('../../data/cache/province', import.meta.url));
const ATTR = process.env.GDE_ATTRS || fileURLToPath(new URL('../../data/world/building_attrs.json.gz', import.meta.url));
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));

// plaatsen buiten de stad Groningen (centrum in kaartmeters); binnen STAD_R van het stadscentrum is van de andere agents
const STAD_R = 4800;
const PLACES = placesXY(wgsToWorld);
const nearestPlace = (x, y) => { let b = null, d = 1e9; for (const p of PLACES) { const k = Math.hypot(p.x - x, p.y - y); if (k < d) { d = k; b = p; } } return { place: b.n, d }; };

// hoogte uit 3D BAG (per pand-id, h50 = dakhoogte boven maaiveld in meters, hmax = hoogste punt)
const BAG3 = process.env.GDE_3DBAG || fileURLToPath(new URL('../../data/world/3dbag_province.json.gz', import.meta.url));
const bag3 = new Map();
{ const j = gz(BAG3); for (const r of j.rows) bag3.set(String(r[0]).padStart(16, '0'), { hmax: r[4], h50: r[5] }); }
const attrs = new Map();
for (const a of gz(ATTR)) attrs.set(a.id, a);

// categorie uit OSM-labels; kerken, kastelen, borgen, stations en kust horen bij andere agents
function categorize(t) {
  const b = t.building || '', am = t.amenity || '', sh = t.shop || '', to = t.tourism || '', le = t.leisure || '', of = t.office || '', ind = t.industrial || '', man = t.man_made || '';
  if (/church|chapel|cathedral|synagogue|mosque|temple|monastery/.test(b) || am === 'place_of_worship' || t.historic === 'castle' || t.historic === 'manor' || b === 'train_station' || t.railway === 'station' || t.public_transport === 'station' || t.building === 'ruins') return null;
  if (am === 'townhall' || b === 'civic' && /raad|gemeente|stad/i.test(t.name || '')) return 'raadhuis';
  if (am === 'theatre' || am === 'arts_centre' || am === 'cinema' || am === 'community_centre' || am === 'events_venue' || am === 'concert_hall') return 'theater';
  if (am === 'school' || am === 'college' || am === 'university' || b === 'school' || b === 'university' || b === 'college' || am === 'kindergarten') return 'school';
  if (am === 'hospital' || b === 'hospital' || am === 'clinic' || am === 'nursing_home' || t.social_facility || am === 'doctors') return 'zorg';
  if (b === 'industrial' || b === 'warehouse' || man === 'silo' || man === 'storage_tank' || b === 'silo' || ind || t.landuse === 'industrial' || man === 'works' || man === 'chimney') return 'industrie';
  if (b === 'retail' || b === 'supermarket' || b === 'commercial' && sh || sh === 'mall' || sh === 'supermarket' || sh === 'department_store') return 'winkel';
  if (b === 'apartments' || b === 'tower' || man === 'tower') return 'flat';
  if (le === 'sports_centre' || le === 'swimming_pool' || le === 'stadium' || b === 'sports_hall' || b === 'sports_centre' || b === 'stadium' || le === 'ice_rink' || le === 'fitness_centre') return 'sport';
  if (to === 'hotel' || b === 'hotel' || to === 'hostel') return 'hotel';
  if (b === 'office' || of || b === 'commercial') return 'kantoor';
  if (b === 'public' || b === 'government' || am === 'police' || am === 'fire_station' || am === 'library' || am === 'courthouse' || am === 'post_office') return 'openbaar';
  if (to === 'museum' || to === 'attraction' || to === 'gallery' || t.historic) return 'cultuur';
  return null;
}

const out = [];
const ALL = !!arg('all', '');
const all = [];
const files = fs.readdirSync(SRC).filter((f) => /^c-?\d+_-?\d+\.json\.gz$/.test(f));
const seen = new Set();
for (const f of files) {
  const j = gz(path.join(SRC, f));
  for (const e of j.elements) {
    if (e.type !== 'way' || !e.tags || !e.tags.building || !e.g || e.g.length < 4 || seen.has(e.id)) continue;
    seen.add(e.id);
    const t = e.tags;
    const pts = e.g.slice(0, -1).map(([la, lo]) => wgsToWorld(la, lo));
    let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
    if (Math.hypot(cx, cy) < STAD_R) continue;
    const pl = nearestPlace(cx, cy);
    if (pl.d > 2600) continue; // buiten de steden en grote dorpen
    const flat = []; for (const p of pts) flat.push(p[0], p[1]);
    const bx = outlineBox(flat);
    if (!bx) continue;
    const cat = categorize(t);
    const named = !!t.name;
    const wiki = !!(t.wikidata || t.wikipedia);
    const heritage = !!(t.heritage || t['ref:rijksmonument'] || t['ref:rce'] || t.historic);
    const at = attrs.get(e.id);
    const hTag = parseFloat(t.height) || 0, hLv = t['building:levels'] ? parseFloat(t['building:levels']) * 3.1 : 0;
    const b3 = bag3.get(String(t['ref:bag'] || (at && at.bag) || '').padStart(16, '0'));
    const h = hTag || (b3 ? b3.h50 : 0) || hLv || (at && at.h) || 0;
    const hSrc = hTag ? 'osm' : b3 ? '3dbag' : hLv ? 'levels' : at && at.h ? 'attrs' : '-';
    const area = bx.len * bx.wid;
    if (ALL) all.push({ id: e.id, name: t.name || '', b: t.building, tags: Object.keys(t).filter((k) => !/^(building|name|ref:bag|source|start_date|addr:.*)$/.test(k)).map((k) => k + '=' + t[k]).join(';'), x: +bx.x.toFixed(1), y: +bx.y.toFixed(1), len: +bx.len.toFixed(1), wid: +bx.wid.toFixed(1), h: +h.toFixed(1), bag: t['ref:bag'] || '' });
    if (!cat && !wiki && !(named && area > 600)) continue;
    // herkenbaarheid: wikidata/wikipedia/erfgoed, naam, grootte, hoogte
    let score = (wiki ? 40 : 0) + (heritage ? 20 : 0) + (named ? 15 : 0) + Math.min(25, area / 120) + Math.min(20, h * 1.2) + (cat ? 10 : 0);
    if (!named && !wiki && area < 1500) score -= 15;
    out.push({ id: e.id, name: t.name || '', cat: cat || 'overig', building: t.building, place: pl.place, x: +bx.x.toFixed(2), y: +bx.y.toFixed(2), len: +bx.len.toFixed(1), wid: +bx.wid.toFixed(1), angle: +bx.angle.toFixed(3), h: +h.toFixed(1), hSrc, hmax: b3 ? b3.hmax : 0,
      area: Math.round(area), year: t.start_date || (at && at.year) || '', bag: t['ref:bag'] || (at && at.bag) || '', wikidata: t.wikidata || '', heritage: heritage ? (t.heritage || t['ref:rijksmonument'] || t.historic || 'ja') : '', score: Math.round(score), npts: pts.length, pts: pts.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]) });
  }
}
out.sort((a, b) => b.score - a.score);
if (ALL) fs.writeFileSync(arg('all', ''), JSON.stringify(all));
const o = arg('out', '');
if (o) fs.writeFileSync(o, JSON.stringify(out));
console.log(out.length, 'kandidaten');
for (const r of out.slice(0, +arg('top', 120))) console.log([r.score, r.cat, r.place, r.name || '-', r.building, r.len + 'x' + r.wid, 'h' + r.h + r.hSrc, r.year, r.wikidata].join(' | '));
