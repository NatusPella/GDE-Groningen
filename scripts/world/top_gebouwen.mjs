// De top 1000 herkenbare gebouwen van de provincie (gevelkleur, docs/GEVELKLEUR-BRONNEN.md).
// Reproduceerbaar: dezelfde invoer geeft dezelfde lijst. Invoer (alleen ontwikkeling, buiten git):
//   - de OSM-tegels van de provincie (data/cache/_neu/province/c<x>_<y>.json.gz; --osm=<map>)
//   - Wikidata-uitvoer van de twee SPARQL-vragen (--fetch haalt ze op, 1 verzoek per seconde; --cache=<map>)
// Uitvoer: <cache>/top1000.json (een lijst records, op score).
//   node scripts/world/top_gebouwen.mjs --osm=<map> --cache=<map> [--fetch] [--n=1000] [--stad-min=250]
import zlib from 'zlib';
import fs from 'fs';
import path from 'path';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OSM = arg('osm', 'data/cache/_neu/province');
const CACHE = arg('cache', 'data/cache/gevelkleur');
const N = Number(arg('n', 1000));
const STAD_MIN = Number(arg('stad-min', 250));
const UA = 'GDE-Groningen-dev/1.0';
const CITY = { lat: 53.2194, lon: 6.5665, r: 4500 };
const BOX = 'bd:serviceParam wikibase:cornerSouthWest "Point(6.15 52.90)"^^geo:wktLiteral. bd:serviceParam wikibase:cornerNorthEast "Point(7.25 53.50)"^^geo:wktLiteral.';
const Q_MON = `SELECT ?i ?iLabel ?c ?sl ?img ?rm WHERE { SERVICE wikibase:box { ?i wdt:P625 ?c. ${BOX} } ?i wdt:P1435 wd:Q916333; wikibase:sitelinks ?sl. OPTIONAL{?i wdt:P18 ?img} OPTIONAL{?i wdt:P359 ?rm} SERVICE wikibase:label { bd:serviceParam wikibase:language "nl". } }`;
const Q_BLD = `SELECT ?i ?iLabel ?c ?sl ?img WHERE { SERVICE wikibase:box { ?i wdt:P625 ?c. ${BOX} } ?i wdt:P31/wdt:P279* wd:Q41176; wikibase:sitelinks ?sl. FILTER NOT EXISTS {?i wdt:P1435 wd:Q916333} OPTIONAL{?i wdt:P18 ?img} SERVICE wikibase:label { bd:serviceParam wikibase:language "nl". } }`;

const Q_TOWER = `SELECT DISTINCT ?i ?iLabel ?c ?sl ?img WHERE { SERVICE wikibase:box { ?i wdt:P625 ?c. ${BOX} } ?i wdt:P31/wdt:P279* wd:Q12518; wikibase:sitelinks ?sl. FILTER NOT EXISTS {?i wdt:P1435 wd:Q916333} OPTIONAL{?i wdt:P18 ?img} SERVICE wikibase:label { bd:serviceParam wikibase:language "nl". } }`;
// de herkenbare gebouwen die de opdracht bij naam noemt (stads- en provincielandmarks): altijd in de lijst als er een pand met die naam is
const LANDMARK_NAMEN = /martinitoren|martinikerk|goudkantoor|^stadhuis$|provinciehuis|hoofdstation|euroborg|groninger museum|academiegebouw|der aa-?kerk|^forum groningen|prinsenhof|menkemaborg|fraeylemaborg|borg verhildersum|landhuis nienoord|vesting bourtange|korenbeurs|stadsschouwburg|jozefkathedraal|de oosterpoort|noorderhaven|pakhuis (overijssel|friesland)|stoomgemaal|lauwersoog|vuurtoren/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchSparql(q, file) {
  const url = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q);
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('SPARQL ' + r.status);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}
if (process.argv.includes('--fetch')) {
  fs.mkdirSync(CACHE, { recursive: true });
  await fetchSparql(Q_MON, path.join(CACHE, 'wd_rijksmon.json')); await sleep(1500);
  await fetchSparql(Q_BLD, path.join(CACHE, 'wd_overig.json')); await sleep(1500);
  await fetchSparql(Q_TOWER, path.join(CACHE, 'wd_extra.json'));
}

// --- Wikidata: Q-id -> { label, lat, lon, sl, img, rm } ---
const wd = new Map();
for (const f of ['wd_rijksmon.json', 'wd_overig.json', 'wd_extra.json']) {
  const p = path.join(CACHE, f);
  if (!fs.existsSync(p)) continue;
  for (const b of JSON.parse(fs.readFileSync(p, 'utf8')).results.bindings) {
    const q = b.i.value.split('/').pop();
    const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.c.value);
    if (!m) continue;
    const cur = wd.get(q) || { q, label: b.iLabel ? b.iLabel.value : '', lon: +m[1], lat: +m[2], sl: Number(b.sl.value), img: null, rm: null };
    if (!cur.img && b.img) cur.img = decodeURIComponent(b.img.value.split('/Special:FilePath/').pop());
    if (!cur.rm && b.rm) cur.rm = b.rm.value;
    wd.set(q, cur);
  }
}
const CELL = 0.002;
const wdGrid = new Map();
for (const w of wd.values()) { const k = Math.floor(w.lat / CELL) + ',' + Math.floor(w.lon / CELL); (wdGrid.get(k) || wdGrid.set(k, []).get(k)).push(w); }

const KLAT = 111320;
const hav = (la1, lo1, la2, lo2) => Math.hypot((la1 - la2) * KLAT, (lo1 - lo2) * KLAT * Math.cos(la1 * Math.PI / 180));
function inside(g, lat, lon) {
  let c = false;
  for (let i = 0, j = g.length - 1; i < g.length; j = i++) {
    const [yi, xi] = g[i], [yj, xj] = g[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// --- OSM: alle panden; houd de kandidaten ---
const CAT_W = { church: 3, cathedral: 4, chapel: 2, windmill: 3, castle: 4, manor: 4, tower: 2, lighthouse: 4, train_station: 3, station: 3, civic: 2.5, public: 2, university: 3, hospital: 3,
  school: 1.2, theatre: 3, museum: 3, stadium: 3, sports_centre: 1.5, hotel: 1, retail: 0.5, warehouse: 1.2, industrial: 0.8, farm: 0.8, farmhouse: 0.8, commercial: 0.5, office: 0.5 };
const AMENITY_W = { townhall: 4, university: 3, college: 2, school: 1.2, theatre: 3, arts_centre: 3, hospital: 3, place_of_worship: 2, courthouse: 3, library: 2.5, cinema: 2, nightclub: 2, community_centre: 1, fire_station: 1.5, police: 1, bank: 1, post_office: 1.5, marketplace: 1, bus_station: 1.5, ferry_terminal: 1.5 };
const names = (t) => t.name || '';
const cands = [];
let nBld = 0;
for (const fn of fs.readdirSync(OSM).sort()) {
  if (!/^c-?\d+_-?\d+\.json\.gz$/.test(fn)) continue;
  const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OSM, fn))));
  for (const e of j.elements) {
    if (e.type === 'node') continue;
    const t = e.tags || {};
    if (!(t.building || t.man_made === 'windmill' || t.historic)) continue;
    let g = e.g;
    if (!g && e.members) { const m = e.members.find((x) => x.g); g = m && m.g; }
    if (!g || g.length < 4) continue;
    nBld++;
    let la = 0, lo = 0;
    for (const p of g) { la += p[0]; lo += p[1]; }
    la /= g.length; lo /= g.length;
    // wikidata-punten in of vlak bij het pand (<= 15 m van het midden)
    let hit = null;
    const ci = Math.floor(la / CELL), cj = Math.floor(lo / CELL);
    for (let a = -1; a <= 1 && !hit; a++) for (let b = -1; b <= 1; b++) {
      for (const w of wdGrid.get((ci + a) + ',' + (cj + b)) || []) {
        if (inside(g, w.lat, w.lon) || hav(la, lo, w.lat, w.lon) <= 15) { if (!hit || w.sl > hit.sl) hit = w; }
      }
    }
    let [y0, y1, x0, x1] = [1e9, -1e9, 1e9, -1e9];
    for (const p of g) { y0 = Math.min(y0, p[0]); y1 = Math.max(y1, p[0]); x0 = Math.min(x0, p[1]); x1 = Math.max(x1, p[1]); }
    const name = names(t);
    const kindKey = t.man_made === 'windmill' ? 'windmill' : t.building;
    const w = (CAT_W[kindKey] || 0) + (AMENITY_W[t.amenity] || 0) + (t.historic ? 2 : 0) + (t.tourism === 'museum' ? 3 : 0);
    if (!hit && !(name && (w >= 2 || t.historic || LANDMARK_NAMEN.test(name))) && !(w >= 3)) continue; // OSM-only: alleen met naam en gewicht
    let area = 0;
    { const kx = KLAT * Math.cos(la * Math.PI / 180); for (let i = 0; i < g.length - 1; i++) area += g[i][1] * kx * g[i + 1][0] * KLAT - g[i + 1][1] * kx * g[i][0] * KLAT; area = Math.abs(area) / 2; }
    if (!hit && area < 25) continue;
    let s = w * 2.2 + (name ? 2 : 0) + Math.log10(Math.max(30, area)) * 0.8;
    if (hit) s += 2.5 * Math.log2(1 + hit.sl) + (hit.rm ? 1.5 : 0) + (hit.img ? 2 : 0);
    if (t.heritage || t['ref:rce']) s += 2;
    if (LANDMARK_NAMEN.test(name)) s += 12;
    const dCity = hav(la, lo, CITY.lat, CITY.lon);
    cands.push({
      id: e.type[0] + e.id, bag: t['ref:bag'] || null, lat: +la.toFixed(6), lon: +lo.toFixed(6), blat: +((y0 + y1) / 2).toFixed(6), blon: +((x0 + x1) / 2).toFixed(6), name: name || (hit ? hit.label : ''),
      kind: t.man_made === 'windmill' ? 'molen' : t.building || 'yes', am: t.amenity || null, area: Math.round(area),
      q: hit ? hit.q : null, rm: hit ? hit.rm : null, sl: hit ? hit.sl : 0, img: hit ? hit.img : null,
      bc: t['building:colour'] || t.colour || null, bm: t['building:material'] || null, year: t.start_date || null,
      city: dCity <= CITY.r, score: +s.toFixed(2),
    });
  }
}
// een Wikidata-item hoort bij hooguit een pand (het hoogste): dedupliceer; geen twee panden met dezelfde naam op < 30 m
cands.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
const seenQ = new Set(), seenId = new Set(), picked = [];
for (const c of cands) {
  if (seenId.has(c.id)) continue; seenId.add(c.id); // een pand dat in twee tegels voorkomt
  if (c.q) { if (seenQ.has(c.q)) continue; seenQ.add(c.q); }
  picked.push(c);
}
// verdeling: eerst de beste STAD_MIN uit de stad, dan de rest op score uit de hele provincie
const out = [], taken = new Set();
for (const c of picked) if (c.city && out.length < STAD_MIN) { out.push(c); taken.add(c.id); }
for (const c of picked) { if (out.length >= N) break; if (!taken.has(c.id)) { out.push(c); taken.add(c.id); } }
out.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
fs.mkdirSync(CACHE, { recursive: true });
fs.writeFileSync(path.join(CACHE, 'top1000.json'), JSON.stringify(out));
const kinds = {};
for (const c of out) kinds[c.kind] = (kinds[c.kind] || 0) + 1;
console.log(`panden ${nBld}, kandidaten ${cands.length}, gekozen ${out.length} (stad ${out.filter((c) => c.city).length}, met Wikidata ${out.filter((c) => c.q).length}, met afbeelding ${out.filter((c) => c.img).length}, rijksmonument ${out.filter((c) => c.rm).length})`);
console.log(JSON.stringify(kinds));
