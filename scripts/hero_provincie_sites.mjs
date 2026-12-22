// Hero-landmarks provincie (docs/LANDMARKS-HERO-PROVINCIE.md): de plaatsen en maten van de modellen uit de kaartdata halen.
//   node scripts/hero_provincie_sites.mjs [--cache=<map met c*.json.gz>] [--bag=<3dbag_province.json.gz>] [--check]
// Leest de OSM-pakketten van de provincie (data/cache/province, de uitvoer van scripts/world/extract_province.py) en de 3D BAG-
// hoogtes (data/world/3dbag_province.json.gz, alleen lezen), kiest de gebouwen en installaties van de lijst hieronder (OSM-id),
// berekent de minimale omhullende rechthoek (landmarkkit.outlineBox), de omtrek in het eigen vlak van het model en de hoogte, en
// schrijft game/js/landmarks/heroprovincie_sites.js (gegenereerd, niet met de hand aanpassen). Zonder de caches: SKIP (de
// gegenereerde tabel staat in git, zodat tests en het spel geen kaartdata nodig hebben). --check vergelijkt alleen.
// Constitution 2: de namen hieronder zijn eigen, verzonnen werktitels (geen echte bedrijven); echte plaatsen mogen.
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const { outlineBox } = await import('../game/js/landmarkkit.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const has = (k) => process.argv.includes('--' + k);

const cands = (rel) => [path.join(ROOT, rel), path.join(ROOT, '..', '..', '..', rel), path.join(ROOT, '..', 'integratie-0.74', rel), path.join(ROOT, '..', '..', '..', '.claude', 'worktrees', 'integratie-0.74', rel)];
const firstDir = (list) => list.find((d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } });
const firstFile = (list) => list.find((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } });
const CACHE = arg('cache') || firstDir(cands('data/cache/province'));
const BAG = arg('bag') || firstFile(cands('data/world/3dbag_province.json.gz'));
const OUT = path.join(ROOT, 'game/js/landmarks/heroprovincie_sites.js');
if (!CACHE || !BAG) { console.log('hero_provincie_sites: SKIP (geen data/cache/province of 3dbag_province.json.gz)'); process.exit(0); }

// ---- de lijst: familie van het model, OSM-weg (of een punt voor een schoorsteen), verzonnen werktitel ----------------------------
// fam: powerhall boilerhouse ccgt tank silo stack tower datacenter hall gemaal hangar visafslag watertower expo
// h: weglaten = 3D BAG (hoogste punt min maaiveld), een getal = OSM-hoogte of eigen bron (zie docs), 'bag' = forceer 3D BAG
const LIST = [
  // Eemshaven: energie
  { id: 'eemshaven-ketelhuis-oost', fam: 'powerhall', way: 267631975, name: 'Ketelhuis Eemshaven Oost' },
  { id: 'eemshaven-turbinehal-oost', fam: 'powerhall', way: 267631981, name: 'Turbinehal Eemshaven Oost' },
  { id: 'eemshaven-schoorsteen-oost', fam: 'stack', pt: [53.4366, 6.8810], h: 110, name: 'Schoorsteen Eemshaven Oost' },
  { id: 'eemshaven-kolenketel', fam: 'boilerhouse', way: 267631996, name: 'Ketelgebouw Eemshaven Noord' },
  { id: 'eemshaven-gasunit-1', fam: 'ccgt', way: 259788727, name: 'Gasunit Noordkust 1' },
  { id: 'eemshaven-gasunit-2', fam: 'ccgt', way: 259788728, name: 'Gasunit Noordkust 2' },
  { id: 'eemshaven-gasunit-3', fam: 'ccgt', way: 259788729, name: 'Gasunit Noordkust 3' },
  // Eemshaven: tankpark en datacenters
  ...[267632002, 267632005, 267632008, 267631998, 267631999, 267632000, 267632001, 267632007, 267632003, 267632004, 267632006]
    .map((w, i) => ({ id: 'eemshaven-tank-' + (i + 1), fam: 'tank', way: w, name: 'Tank Eemshaven ' + (i + 1) })),
  { id: 'eemshaven-datacenter-a', fam: 'datacenter', way: 452352451, name: 'Datacenter Eemshaven A' },
  { id: 'eemshaven-datacenter-b', fam: 'datacenter', way: 881474214, name: 'Datacenter Eemshaven B' },
  { id: 'eemshaven-datacenter-c', fam: 'datacenter', way: 881474216, name: 'Datacenter Eemshaven C' },
  { id: 'eemshaven-datacenter-d', fam: 'datacenter', way: 452352450, name: 'Datacenter Eemshaven D' },
  { id: 'eemshaven-datacenter-e', fam: 'datacenter', way: 452352449, name: 'Datacenter Eemshaven E' },
  { id: 'eemshaven-opslag-hoog', fam: 'hall', way: 267632412, name: 'Opslaghal Eemshaven' },
  // Delfzijl: Chemie Park en zeehaven
  { id: 'delfzijl-procestoren-1', fam: 'tower', way: 278901782, name: 'Proceshal Chemiepark 1' },
  { id: 'delfzijl-procestoren-2', fam: 'tower', way: 278904906, name: 'Proceshal Chemiepark 2' },
  { id: 'delfzijl-schoorsteen', fam: 'stack', pt: [53.3094, 6.9870], h: 70, name: 'Schoorsteen Afvalcentrale Delfzijl' },
  { id: 'delfzijl-fabriekshal', fam: 'hall', way: 278901880, name: 'Fabriekshal Chemiepark' },
  // Hoogkerk: de voormalige suikerfabriek (silo's en ketelhuis)
  { id: 'hoogkerk-silo-1', fam: 'silo', way: 268594021, name: 'Suikersilo 1' },
  { id: 'hoogkerk-silo-2', fam: 'silo', way: 268594022, name: 'Suikersilo 2' },
  { id: 'hoogkerk-silo-3', fam: 'silo', way: 268598888, name: 'Suikersilo 3' },
  { id: 'hoogkerk-silo-4', fam: 'silo', way: 268598890, name: 'Suikersilo 4' },
  { id: 'hoogkerk-fabriekshal', fam: 'hall', way: 268596825, name: 'Fabriekshal Hoogkerk' },
  // Stad: watertorens en de schoorsteen bij de Oosterhaven
  { id: 'groningen-watertoren-noord', fam: 'watertower', way: 47469345, name: 'Watertoren Noord' },
  { id: 'groningen-watertoren-oost', fam: 'watertower', way: 47468805, name: 'Watertoren Oost' },
  // Kust: Lauwersoog
  { id: 'lauwersoog-visafslag', fam: 'visafslag', way: 272879932, name: 'Visafslag Lauwersoog' },
  { id: 'lauwersoog-waddencentrum', fam: 'expo', way: 1164538644, h: 9, est: true, name: 'Waddencentrum Lauwersoog' },
  // Gemalen
  { id: 'gemaal-rozema', fam: 'gemaal', way: 278831354, name: 'Gemaal Rozema' },
  { id: 'gemaal-stad-en-lande', fam: 'gemaal', way: 47459275, name: 'Gemaal Stad en Lande' },
  { id: 'gemaal-duurswold', fam: 'gemaal', way: 48353805, name: 'Gemaal Duurswold' },
  { id: 'gemaal-waterwolf', fam: 'gemaal', way: 278879378, name: 'Gemaal De Waterwolf' },
  // Oostwold: de hangars van het vliegveld
  { id: 'oostwold-hangar-1', fam: 'hangar', way: 190113940, name: 'Hangar Oostwold 1' },
  { id: 'oostwold-hangar-2', fam: 'hangar', way: 703279260, name: 'Hangar Oostwold 2' },
];

// de kleine plaatsen van de kust (huis = een baksteenpand met zadeldak; hoogte uit 3D BAG): Pieterburen (het grootste pand en een tweede, niet
// bevestigd als opvang), Noordpolderzijl, Termunterzijl, Zoutkamp en Lauwersoog
LIST.push(
  { id: 'pieterburen-opvang-hoofd', fam: 'expo', way: 273206024, name: 'Zeehondenopvang Pieterburen (hoofdgebouw)' },
  { id: 'pieterburen-opvang-vleugel', fam: 'huis', way: 273206338, name: 'Zeehondenopvang Pieterburen (vleugel)' },
  { id: 'noordpolderzijl-zijlhuis', fam: 'huis', way: 278110002, name: 'Zijlhuis Noordpolderzijl' },
  { id: 'noordpolderzijl-paviljoen', fam: 'huis', way: 278111417, name: 'Paviljoen Noordpolderzijl' },
  { id: 'noordpolderzijl-schuur', fam: 'gemaal', way: 278109954, name: 'Zijlgebouw Noordpolderzijl' },
  { id: 'termunterzijl-huis-1', fam: 'huis', way: 278830754, name: 'Havenhuis Termunterzijl 1' },
  { id: 'termunterzijl-huis-2', fam: 'huis', way: 278830815, name: 'Havenhuis Termunterzijl 2' },
  { id: 'termunterzijl-huis-3', fam: 'huis', way: 278830814, name: 'Havenhuis Termunterzijl 3' },
  { id: 'zoutkamp-sloepenloods', fam: 'hall', way: 154342635, name: 'Sloepenloods Zoutkamp' },
  { id: 'zoutkamp-haven-1', fam: 'hall', way: 272894164, name: 'Havenloods Zoutkamp 1' },
  { id: 'zoutkamp-haven-2', fam: 'hall', way: 272894336, name: 'Havenloods Zoutkamp 2' },
  { id: 'zoutkamp-haven-3', fam: 'hall', way: 272894539, name: 'Havenloods Zoutkamp 3' },
  { id: 'lauwersoog-havenkantoor', fam: 'huis', way: 272879905, name: 'Havenkantoor Lauwersoog' },
  { id: 'lauwersoog-loods-1', fam: 'hall', way: 272881894, name: 'Havenloods Lauwersoog 1' },
  { id: 'lauwersoog-loods-2', fam: 'hall', way: 272882433, name: 'Havenloods Lauwersoog 2' },
  { id: 'lauwersoog-loods-3', fam: 'hall', way: 272881413, name: 'Havenloods Lauwersoog 3' },
  { id: 'lauwersoog-loods-4', fam: 'hall', way: 272882196, name: 'Havenloods Lauwersoog 4' },
  { id: 'lauwersoog-loods-5', fam: 'hall', way: 272879442, name: 'Havenloods Lauwersoog 5' },
);

// ---- de kaartdata laden -----------------------------------------------------------------------------------------------------
const need = new Set(LIST.filter((s) => s.way).map((s) => s.way));
const HAL_IDS = [267631980, 267632166, 267631997, 1307551985, 1195116827, 278901874, 278874983, 278901946, 278874985, 278874987, 278903562, 278904558, 278874994, 48355099, 278903686, 268594000, 47456496, 268584175, 47350102, 278889318, 278883537, 278883434];
const ways = new Map(), auto = [];
// the locks of game/sluizen.json: a lock-keeper's house is the nearest small building within 45 m of a lock (family huis)
const LOCKS = JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'sluizen.json'), 'utf8')).sluizen;
const lockHouse = new Map(); // lock id -> { d, way }
const placeOf = (la, lo) => (la > 53.42 && lo > 6.78 ? 'Eemshaven' : la > 53.28 && la < 53.34 && lo > 6.88 ? 'Delfzijl' : la > 53.2 && la < 53.23 && lo < 6.53 ? 'Hoogkerk' : la > 53.3 && la < 53.36 && lo > 6.25 && lo < 6.35 ? 'Zoutkamp' : la > 53.2 && lo > 7.0 ? 'Oldambt' : la > 53.4 && lo < 6.3 ? 'Lauwersoog' : 'Groningen');
const geoArea = (g) => { let a = 0; for (let i = 0; i < g.length; i++) { const p = g[i], q = g[(i + 1) % g.length]; a += p[1] * 71000 * q[0] * 110574 - q[1] * 71000 * p[0] * 110574; } return Math.abs(a / 2); };
for (const f of fs.readdirSync(CACHE)) {
  if (!/^c-?\d+_-?\d+\.json\.gz$/.test(f)) continue;
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(CACHE, f))));
  for (const e of d.elements) {
    if (e.type !== 'way' || !e.g || ways.has(e.id)) continue;
    const t = e.tags || {};
    if (t.building && e.g.length >= 4 && e.g.length <= 14) {
      const la0 = e.g.reduce((m, p) => m + p[0], 0) / e.g.length, lo0 = e.g.reduce((m, p) => m + p[1], 0) / e.g.length;
      const [wx, wy] = wgsToWorld(la0, lo0);
      for (const L of LOCKS) {
        const d = Math.hypot(L.x - wx, L.y - wy);
        if (d > 45) continue;
        const A = geoArea(e.g);
        if (A < 40 || A > 320 || t.man_made || !/^(house|yes|service|detached|residential|public|industrial)$/.test(t.building)) continue;
        const cur = lockHouse.get(L.id);
        if (!cur || d < cur.d) lockHouse.set(L.id, { d, way: e.id, e });
      }
    }
    if (need.has(e.id) || HAL_IDS.includes(e.id)) ways.set(e.id, e);
    else if (t.building && e.g.length >= 6) { // the automatic families: silos, big tanks, named pumping stations
      const A = geoArea(e.g);
      const la = e.g.reduce((m, p) => m + p[0], 0) / e.g.length, lo = e.g.reduce((m, p) => m + p[1], 0) / e.g.length;
      if (t.man_made === 'silo' && A >= 130) auto.push({ way: e.id, fam: 'silo', la, lo, A });
      else if ((t.man_made === 'storage_tank' || t.building === 'storage_tank') && A >= 400 && !need.has(e.id)) auto.push({ way: e.id, fam: 'tank', la, lo, A });
      else if (t.man_made === 'pumping_station' && /gemaal/i.test(t.name || '') && A >= 40 && A <= 700) auto.push({ way: e.id, fam: 'gemaal', la, lo, A, nm: t.name });
      if (auto.length && auto[auto.length - 1].way === e.id) ways.set(e.id, e);
    }
  }
}
// the automatic picks join the list: ids from the OSM id, work titles from the place (no company names)
for (const [lid, v] of lockHouse) if (!LIST.some((q) => q.way === v.way)) { ways.set(v.e.id, v.e); LIST.push({ id: `sluiswachter-${v.way}`, fam: 'huis', way: v.way, name: `Sluiswachtershuis ${lid}` }); }
// masts and lights from the full extract (scripts/hero_provincie_osm.py): transmitter masts of 20 m and more (the tallest of a group within 10 m), harbour lights
const PUNTEN = firstFile(cands('data/cache/hero-provincie/punten.json'));
if (PUNTEN) {
  const pts = JSON.parse(fs.readFileSync(PUNTEN, 'utf8')), taken = [];
  const inProv = (p) => p.lat > 53.0 && p.lat < 53.5 && p.lon > 6.15 && p.lon < 7.1;
  for (const p of pts.filter(inProv).sort((a, b) => parseFloat(b.tags.height || 0) - parseFloat(a.tags.height || 0))) {
    const t = p.tags, h = parseFloat(t.height || '');
    if (t['seamark:type'] === 'light_major' && !t.man_made) { if (!taken.some((q) => Math.hypot((q.lat - p.lat) * 110574, (q.lon - p.lon) * 66000) < 60)) { taken.push(p); LIST.push({ id: `baken-${p.id}`, fam: 'baken', pt: [p.lat, p.lon], h: 12, est: true, name: 'Havenlicht ' + placeOf(p.lat, p.lon) }); } continue; }
    if (t['tower:type'] !== 'communication' || !(h >= 20) || taken.some((q) => Math.hypot((q.lat - p.lat) * 110574, (q.lon - p.lon) * 66000) < 10)) continue;
    taken.push(p);
    LIST.push({ id: `mast-${p.id}`, fam: 'mast', pt: [p.lat, p.lon], h, tag: true, name: `Zendmast ${placeOf(p.lat, p.lon)} ${String(h).replace(".", ",")} m` });
  }
}
const have = new Set(LIST.map((s) => s.way));
for (const a of auto) if (!have.has(a.way) && !LIST.some((s) => s.way === a.way)) LIST.push({ auto: true, id: `${a.fam}-${a.way}`, fam: a.fam, way: a.way, name: a.fam === 'gemaal' ? a.nm : `${a.fam === 'silo' ? 'Silo' : 'Tank'} ${placeOf(a.la, a.lo)} ${a.way % 1000}` });
for (const w of HAL_IDS) if (!LIST.some((s) => s.way === w) && ways.has(w)) { const e = ways.get(w), la = e.g.reduce((m, p) => m + p[0], 0) / e.g.length, lo = e.g.reduce((m, p) => m + p[1], 0) / e.g.length; LIST.push({ id: `hal-${w}`, fam: (e.tags || {}).building === 'data_center' ? 'datacenter' : 'hall', way: w, name: `Industriehal ${placeOf(la, lo)} ${w % 1000}` }); }
const bag = JSON.parse(zlib.gunzipSync(fs.readFileSync(BAG)));
const BH = new Map(bag.rows.map((r) => [r[0], r]));

// Douglas-Peucker op een gesloten ring (lokale meters), tot hooguit `max` punten
function simplify(ring, max = 36) {
  let tol = 0.9;
  const dp = (pts, t) => {
    if (pts.length < 3) return pts;
    const a = pts[0], b = pts[pts.length - 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    let m = -1, di = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
      if (d > m) { m = d; di = i; }
    }
    if (m <= t) return [a, b];
    return [...dp(pts.slice(0, di + 1), t).slice(0, -1), ...dp(pts.slice(di), t)];
  };
  // a closed ring: split at the point farthest from the first, simplify both chains
  let far = 1, fd = -1;
  for (let i = 1; i < ring.length; i++) { const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]); if (d > fd) { fd = d; far = i; } }
  const c1 = ring.slice(0, far + 1), c2 = ring.slice(far).concat([ring[0]]);
  let out = ring;
  for (let i = 0; i < 14; i++) {
    out = [...dp(c1, tol).slice(0, -1), ...dp(c2, tol).slice(0, -1)];
    if (out.length <= max) break;
    tol *= 1.5;
  }
  return out;
}
const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

// a 3D BAG row by position (a way without a ref:bag): the nearest row within 8 m whose footprint area is within 30%
const nearBag = (x, y, a) => { let best = null, bd = 12; for (const r of bag.rows) { const d = Math.hypot(r[1] - x, r[2] - y); if (d < bd && Math.abs(r[3] - a) / a < 0.5) { bd = d; best = r; } } return best; };
const sites = [], usedWays = new Set();
for (const s of LIST) {
  if (s.way) { if (usedWays.has(s.way)) continue; usedWays.add(s.way); }
  let ring, tags = {}, bagH = null, bagId = null;
  if (s.way) {
    const e = ways.get(s.way);
    if (!e) { console.log('NIET GEVONDEN: way ' + s.way + ' (' + s.id + ')'); continue; }
    tags = e.tags || {};
    ring = e.g.slice(0, e.g[0][0] === e.g[e.g.length - 1][0] && e.g[0][1] === e.g[e.g.length - 1][1] ? -1 : undefined).map(([la, lo]) => wgsToWorld(la, lo));
    if (tags['ref:bag']) { bagId = Number(tags['ref:bag']); const r = BH.get(bagId); if (r) bagH = Math.round((r[4] - r[6]) * 10) / 10; }
  } else {
    const [x, y] = wgsToWorld(s.pt[0], s.pt[1]);
    const r = Math.max(2.2, s.h * 0.05 + 1.3); // no outline in the data: a circle from the height (the foundation of a stack of that height)
    ring = Array.from({ length: 24 }, (_, i) => [x + Math.cos((i / 24) * Math.PI * 2) * r, y + Math.sin((i / 24) * Math.PI * 2) * r]);
  }
  const o = []; for (const p of ring) o.push(p[0], p[1]);
  const bx = outlineBox(o);
  if (!bx) { console.log("GEEN OMTREK: " + s.id); continue; }
  if (s.way && bagH == null) { const r = nearBag(bx.x, bx.y, Math.abs(area(ring))); if (r) { bagH = Math.round((r[4] - r[6]) * 10) / 10; bagId = r[0]; } }
  const c = Math.cos(bx.angle), sn = Math.sin(bx.angle);
  let local = ring.map(([px, py]) => { const dx = px - bx.x, dy = py - bx.y; return [dx * c + dy * sn, -dx * sn + dy * c]; });
  if (area(local) < 0) local.reverse();
  const poly = simplify(local).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
  const oh = parseFloat(tags.height || '');
  let h = s.h ?? (s.pt ? null : (Number.isFinite(bagH) && bagH > 2 ? bagH : Number.isFinite(oh) ? oh : null));
  // a storage tank without any height in the data (the automatic picks): estimated from its diameter, 0.45 x D with a floor of 7 m, and marked 'geschat'
  if (h == null && s.fam === 'tank' && s.way && s.auto) { h = Math.max(7, Math.round(0.45 * Math.sqrt((4 * Math.abs(area(local))) / Math.PI) * 10) / 10); s.est = true; }
  if (h == null) { console.log('GEEN HOOGTE: ' + s.id); continue; }
  if (s.fam === 'huis' && h < 4) { console.log('TE LAAG VOOR EEN HUIS: ' + s.id); continue; }
  const aPoly = Math.abs(area(local));
  const circ = Math.PI * Math.pow(Math.sqrt(aPoly / Math.PI), 2);
  const mr = local.reduce((m, p) => m + Math.hypot(p[0], p[1]), 0) / local.length;
  const sd = Math.sqrt(local.reduce((m, p) => m + Math.pow(Math.hypot(p[0], p[1]) - mr, 2), 0) / local.length);
  const round = !s.pt && local.length >= 12 && sd / mr < 0.04 && aPoly / (bx.len * bx.wid) > 0.7 && Math.abs(bx.len - bx.wid) / bx.len < 0.12;
  void circ;
  if (s.fam === 'silo' && h < 15) s.fam = 'tank'; // a low round store is a tank to look at
  sites.push({
    id: s.id, fam: s.fam, name: s.name, x: +bx.x.toFixed(2), y: +bx.y.toFixed(2), len: +bx.len.toFixed(1), wid: +bx.wid.toFixed(1), angle: +bx.angle.toFixed(3),
    h: Math.round(h * 10) / 10, hSrc: s.est ? 'geschat' : s.tag ? 'osm' : s.h != null ? 'opgegeven' : (bagH != null && h === bagH ? '3dbag' : 'osm'), osm: s.way ? 'way/' + s.way : 'punt', bag: bagId,
    round: !!round || !!s.pt, area: Math.round(aPoly), osmH: Number.isFinite(oh) ? oh : null, poly,
  });
}

// modellen: gelijke gebouwen (familie, hoogte, maat binnen 0,4 m) delen een model en dus de geometrie
const models = [];
for (const s of sites) {
  let m = models.find((q) => q.fam === s.fam && Math.abs(q.h - s.h) < 0.6 && Math.abs(q.len - s.len) < 0.4 && Math.abs(q.wid - s.wid) < 0.4 && q.round === s.round && (s.round || q.poly.length === s.poly.length));
  if (!m) { m = { id: s.fam + '-' + s.id, fam: s.fam, h: s.h, len: s.len, wid: s.wid, round: s.round, poly: s.poly, sites: [] }; models.push(m); }
  m.sites.push(s.id);
  s.model = m.id;
  s.len = m.len; s.wid = m.wid;
}

const head = `// Hero-landmarks provincie: de plaatsen en maten van de modellen (gegenereerd door scripts/hero_provincie_sites.mjs uit OSM (ODbL) en
// 3D BAG (CC BY, hoogtes); niet met de hand aanpassen). x, y in kaartmeters, angle de hoek van de lange as, len x wid de minimale
// omhullende rechthoek van de omtrek, poly de omtrek in het eigen vlak van het model (x langs de lange as), h de hoogte in meters.
// De namen zijn verzonnen werktitels (geen echte bedrijven); de plaatsen zijn echt.
`;
const body = `export const HERO_PROV_MODELS = ${JSON.stringify(models.map(({ id, fam, h, len, wid, round, poly }) => ({ id, fam, h, len, wid, round, poly })), null, 0).replace(/\},\{/g, '},\n{')};\n\nexport const HERO_PROV_SITES = ${JSON.stringify(sites.map(({ poly, ...r }) => r), null, 0).replace(/\},\{/g, '},\n{')};\n`;
if (has('check')) {
  // zonder punten.json (zendmasten en havenlichten) is de tabel niet na te rekenen: dat is ontbrekende data, geen afwijking
  if (!PUNTEN) { console.log('hero_provincie_sites: SKIP (geen data/cache/hero-provincie/punten.json, maak die met scripts/hero_provincie_osm.py)'); process.exit(0); }
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  console.log(cur === head + body ? 'hero_provincie_sites: tabel klopt' : 'hero_provincie_sites: tabel wijkt af van de kaartdata');
  process.exit(cur === head + body ? 0 : 1);
}
fs.writeFileSync(OUT, head + body);
console.log(`${sites.length} plaatsen, ${models.length} modellen -> ${path.relative(ROOT, OUT)}`);
for (const m of models) console.log(m.id.padEnd(34), m.fam.padEnd(10), `${m.len} x ${m.wid} m, h ${m.h}`, m.round ? 'rond' : `omtrek ${m.poly.length} pt`, 'x' + m.sites.length);
