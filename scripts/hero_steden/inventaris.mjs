// Inventaris van de herkenbare grote gebouwen buiten de stad Groningen (hero-steden, zie docs/LANDMARKS-HERO-STEDEN.md).
//   node scripts/hero_steden/inventaris.mjs [--out=<json>] [--min=<score>]
// Bron (alleen lezen): OSM-tegels van de provincie (data/cache/province, of GDE_PROVINCE_SRC) en building_attrs.json.gz (hoogte per pand).
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const { outlineBox } = await import('../../game/js/landmarkkit.js');

const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const SRC = process.env.GDE_PROVINCE_SRC || 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/integratie-0.74/data/cache/province';
const ATTR = process.env.GDE_ATTRS || 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/integratie-0.74/data/world/building_attrs.json.gz';
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));

// plaatsen buiten de stad Groningen (centrum in kaartmeters); binnen STAD_R van het stadscentrum is van de andere agents
const STAD_R = 4800;
const PLACES = [['Winschoten', 53.1436, 7.0343], ['Veendam', 53.1055, 6.8780], ['Hoogezand', 53.1624, 6.7620], ['Sappemeer', 53.1590, 6.7850], ['Stadskanaal', 52.9930, 6.9560],
  ['Delfzijl', 53.3320, 6.9170], ['Appingedam', 53.3200, 6.8570], ['Leek', 53.1630, 6.3840], ['Haren', 53.1730, 6.6070], ['Zuidhorn', 53.2480, 6.4020], ['Ter Apel', 52.8770, 7.0620],
  ['Musselkanaal', 52.9400, 7.0230], ['Bedum', 53.3000, 6.6070], ['Winsum', 53.3330, 6.5210], ['Ten Boer', 53.2760, 6.6970], ['Slochteren', 53.2120, 6.8110], ['Pekela', 53.1050, 7.0000],
  ['Marum', 53.1500, 6.2630], ['Grijpskerk', 53.2610, 6.3170], ['Uithuizen', 53.4040, 6.6750], ['Warffum', 53.3910, 6.5650], ['Zoutkamp', 53.3470, 6.2930], ['Oldehove', 53.2900, 6.3400],
  ['Scheemda', 53.1760, 7.0100], ['Nieuwolda', 53.2080, 6.9780], ['Hoogkerk', 53.2230, 6.4780], ['Roden', 53.1370, 6.4250], ['Noordbroek', 53.1850, 6.8820], ['Kantens', 53.3560, 6.6600],
  ['Loppersum', 53.3300, 6.7490], ['Eenrum', 53.3600, 6.4890], ['Visvliet', 53.2400, 6.3470], ['Wildervank', 53.1260, 6.8900], ['Muntendam', 53.1580, 6.8680], ['Nieuweschans', 53.1830, 7.2100], ['Bellingwolde', 53.1130, 7.1700]]
  .map(([n, la, lo]) => { const [x, y] = wgsToWorld(la, lo); return { n, x, y }; });
const nearestPlace = (x, y) => { let b = null, d = 1e9; for (const p of PLACES) { const k = Math.hypot(p.x - x, p.y - y); if (k < d) { d = k; b = p; } } return { place: b.n, d }; };

// hoogte uit 3D BAG (per pand-id, h50 = dakhoogte boven maaiveld in meters, hmax = hoogste punt)
const BAG3 = process.env.GDE_3DBAG || 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/integratie-0.74/data/world/3dbag_province.json.gz';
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
