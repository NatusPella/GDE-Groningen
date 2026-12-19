// Development script (not used by the game): builds game/data/fauna_grid.json from open GBIF occurrence density.
// Usage: node scripts/data/fauna_grid_bouw.mjs <raw dir (outside git)> [--offline]
// Source: GBIF map API v2 (adhoc, bin=square, vector tiles) with the filters country=NL, CC0 and CC-BY records only,
// years 2015-2025, months 6-9 (summer), taxon per species group. The tiles hold per square a record COUNT only:
// no observer, no exact coordinates. We sum the squares into 1 km cells of the game frame (RD New via rdnew.js).
// Raw tiles are cached in <raw dir> (outside git); the compact result is committed. See docs/ECHTE-DATA-OMGEVING.md.
// Polite: one request per second, User-Agent GDE-Groningen-dev/1.0, no personal data.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', '..', 'game', 'data', 'fauna_grid.json');
const rawDir = process.argv[2];
const OFFLINE = process.argv.includes('--offline');
if (!rawDir) { console.error('usage: fauna_grid_bouw.mjs <raw dir> [--offline]'); process.exit(1); }
mkdirSync(rawDir, { recursive: true });

const BBOX = { lat0: 53.0, lat1: 53.6, lon0: 6.1, lon1: 7.25 };
const ZOOM = 9, SQUARE = 32;                    // z9 tile = 0.3516 degrees; 32 of 4096 units = ~0.0027 deg (~300 m x 180 m)
const W = 180 / 2 ** ZOOM;
const YEARS = '2015,2025', MONTHS = '6,9';
const UA = 'GDE-Groningen-dev/1.0';
const API = 'https://api.gbif.org/v2/map/occurrence/adhoc';

// Taxon keys (GBIF backbone), resolved once with /v1/species/match; fixed here so the build is reproducible.
const TAXA = {
  phoca: 'Phoca vitulina', halichoerus: 'Halichoerus grypus', anser: 'Anser', branta: 'Branta', laridae: 'Laridae',
  anatidae: 'Anatidae', vanellus: 'Vanellus vanellus', limosa: 'Limosa limosa', tringa: 'Tringa totanus',
  haematopus: 'Haematopus ostralegus', ardea: 'Ardea', ciconia: 'Ciconia ciconia', platalea: 'Platalea leucorodia',
  capreolus: 'Capreolus capreolus', lepus: 'Lepus europaeus', vulpes: 'Vulpes vulpes', chiroptera: 'Chiroptera',
  lepidoptera: 'Lepidoptera', odonata: 'Odonata',
};
// Species group -> taxa to sum (a '-name' entry is subtracted per square: Anatidae without geese), habitat hint, label.
const GROEPEN = {
  zeehond: { taxa: ['phoca', 'halichoerus'], habitat: 'kust/wad' },
  gans: { taxa: ['anser', 'branta'], habitat: 'weiland' },
  meeuw: { taxa: ['laridae'], habitat: 'kust/wad' },
  eend: { taxa: ['anatidae', '-anser', '-branta'], habitat: 'water' },
  weidevogel: { taxa: ['vanellus', 'limosa', 'tringa', 'haematopus'], habitat: 'weiland' },
  reiger: { taxa: ['ardea'], habitat: 'water' },
  ooievaar: { taxa: ['ciconia'], habitat: 'dorp' },
  lepelaar: { taxa: ['platalea'], habitat: 'water' },
  ree: { taxa: ['capreolus'], habitat: 'bos' },
  haas: { taxa: ['lepus'], habitat: 'weiland' },
  vos: { taxa: ['vulpes'], habitat: 'wierde' },
  vleermuis: { taxa: ['chiroptera'], habitat: 'dorp' },
  vlinder: { taxa: ['lepidoptera'], habitat: 'weiland' },
  libel: { taxa: ['odonata'], habitat: 'water' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
async function resolveKeys() {
  const file = join(rawDir, 'taxonkeys.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const keys = {};
  for (const [id, name] of Object.entries(TAXA)) {
    const r = await getJson(`https://api.gbif.org/v1/species/match?name=${encodeURIComponent(name)}&kingdom=Animalia`);
    keys[id] = r.usageKey; await sleep(1000);
  }
  writeFileSync(file, JSON.stringify(keys, null, 1));
  return keys;
}

// --- minimal protobuf / Mapbox Vector Tile reader (layer 'occurrence', polygon squares with a 'total' value) ---
function rv(b, p) { let r = 0, m = 1; for (;;) { const c = b[p.i++]; r += (c & 127) * m; if (!(c & 128)) break; m *= 128; } return r; }
function walk(b, s, e, cb) {
  const p = { i: s };
  while (p.i < e) {
    const k = rv(b, p), f = Math.floor(k / 8), w = k & 7;
    if (w === 0) cb(f, rv(b, p));
    else if (w === 2) { const l = rv(b, p); cb(f, [p.i, p.i + l]); p.i += l; }
    else if (w === 1) { cb(f, null); p.i += 8; } else if (w === 5) { cb(f, null); p.i += 4; } else throw new Error('wire ' + w);
  }
}
const zz = (n) => (n >>> 1) ^ -(n & 1);
function packed(b, [s, e]) { const p = { i: s }, a = []; while (p.i < e) a.push(rv(b, p)); return a; }
export function decodeTile(b) {
  const out = []; // { px, py, extent, total } with px,py = square centre in tile units
  walk(b, 0, b.length, (f, v) => {
    if (f !== 3) return;
    let extent = 4096; const values = []; const feats = [];
    walk(b, v[0], v[1], (f2, v2) => {
      if (f2 === 5) extent = v2;
      else if (f2 === 4) { let val = 0; walk(b, v2[0], v2[1], (f3, v3) => { if (f3 >= 3 && f3 <= 6 && typeof v3 === 'number') val = f3 === 6 ? zz(v3) : v3; }); values.push(val); }
      else if (f2 === 2) {
        const ft = { tags: [], geom: [] };
        walk(b, v2[0], v2[1], (f3, v3) => { if (f3 === 2) ft.tags = packed(b, v3); else if (f3 === 4) ft.geom = packed(b, v3); });
        feats.push(ft);
      }
    });
    for (const ft of feats) {
      const g = ft.geom; if (g[0] !== 9) continue;
      let x = zz(g[1]), y = zz(g[2]), minx = x, maxx = x, miny = y, maxy = y, i = 3;
      while (i < g.length) {
        const cmd = g[i] & 7, cnt = g[i] >> 3; i++;
        if (cmd === 7) continue;
        for (let k = 0; k < cnt; k++) { x += zz(g[i++]); y += zz(g[i++]); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
      }
      out.push({ px: (minx + maxx) / 2, py: (miny + maxy) / 2, extent, total: values[ft.tags[1]] || 0 });
    }
  });
  return out;
}

async function fetchTile(key, tx, ty) {
  const file = join(rawDir, `${key}_${tx}_${ty}.mvt`);
  if (existsSync(file)) return readFileSync(file);
  if (OFFLINE) return Buffer.alloc(0);
  const url = `${API}/${ZOOM}/${tx}/${ty}.mvt?srs=EPSG:4326&bin=square&squareSize=${SQUARE}&taxonKey=${key}&country=NL&year=${YEARS}&month=${MONTHS}&license=CC0_1_0&license=CC_BY_4_0&hasCoordinateIssue=false`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  const buf = Buffer.from(await res.arrayBuffer());
  // GBIF answers 400 'Tile is missing the expected layer' for a tile without any record: that is an empty tile
  const empty = res.status === 204 || (res.status === 400 && buf.toString().includes('missing the expected layer'));
  if (!res.ok && !empty) throw new Error(`${res.status} ${url}`);
  const data = empty ? Buffer.alloc(0) : buf;
  writeFileSync(file, data);
  await sleep(1000);
  return data;
}

const txs = [], tys = [];
for (let x = Math.floor((BBOX.lon0 + 180) / W); x <= Math.floor((BBOX.lon1 + 180) / W); x++) txs.push(x);
for (let y = Math.floor((90 - BBOX.lat1) / W); y <= Math.floor((90 - BBOX.lat0) / W); y++) tys.push(y);

const keys = await resolveKeys();
// per taxon: Map<"lonIdx,latIdx", count> where the square is identified by its tile position (consistent across taxa)
const perTaxon = {};
for (const id of Object.keys(TAXA)) {
  const m = new Map();
  for (const tx of txs) for (const ty of tys) {
    const buf = await fetchTile(keys[id], tx, ty);
    if (!buf.length) continue;
    for (const s of decodeTile(buf)) {
      const lon = -180 + (tx + s.px / s.extent) * W, lat = 90 - (ty + s.py / s.extent) * W;
      if (lat < BBOX.lat0 || lat > BBOX.lat1 || lon < BBOX.lon0 || lon > BBOX.lon1) continue;
      const k = `${tx}:${ty}:${Math.round(s.px)}:${Math.round(s.py)}`;
      m.set(k, { lat, lon, n: (m.get(k)?.n || 0) + s.total });
    }
  }
  perTaxon[id] = m;
  console.log(id, 'squares', m.size, 'records', [...m.values()].reduce((a, v) => a + v.n, 0));
}

// species group -> Map<"cx,cy", count> on 1 km cells of the game frame (cell = floor(world / 1000))
const KM = 1000;
const groups = {};
for (const [gid, def] of Object.entries(GROEPEN)) {
  const sq = new Map();
  for (const t of def.taxa) {
    const sign = t.startsWith('-') ? -1 : 1, id = t.replace('-', '');
    for (const [k, v] of perTaxon[id]) sq.set(k, { lat: v.lat, lon: v.lon, n: (sq.get(k)?.n || 0) + sign * v.n });
  }
  const cells = new Map();
  for (const v of sq.values()) {
    if (v.n <= 0) continue;
    const [wx, wy] = wgsToWorld(v.lat, v.lon);
    const k = `${Math.floor(wx / KM)},${Math.floor(wy / KM)}`;
    cells.set(k, (cells.get(k) || 0) + v.n);
  }
  groups[gid] = { def, cells };
}

// density classes 0..4 per group: 0 = no record; 1..4 = quantile band of the non-empty cells (40 / 30 / 20 / 10 %)
const QUANT = [0.4, 0.7, 0.9];
let minCx = Infinity, maxCx = -Infinity, minCy = Infinity, maxCy = -Infinity;
for (const g of Object.values(groups)) for (const k of g.cells.keys()) {
  const [cx, cy] = k.split(',').map(Number);
  minCx = Math.min(minCx, cx); maxCx = Math.max(maxCx, cx); minCy = Math.min(minCy, cy); maxCy = Math.max(maxCy, cy);
}
const result = {
  schema: 1,
  bron: 'GBIF.org occurrence density (map API v2, vector tiles), Nederland, alleen CC0- en CC-BY-records',
  datum: new Date().toISOString().slice(0, 10),
  jaren: [2015, 2025], maanden: [6, 9],
  celMeter: KM, kader: 'speelkader (RD New min 233670; y = -(RD_y - 582075)); cel = floor(x / 1000), floor(y / 1000)',
  klassen: { 0: 'geen waarneming', 1: 'laagste 40% van de niet-lege cellen', 2: 'volgende 30%', 3: 'volgende 20%', 4: 'bovenste 10%' },
  opmerking: 'Aantallen zijn waarnemingen (records), geen dieren; ze volgen mede de waarneemdruk (dorpen en paden).',
  groepen: {},
};
for (const [gid, g] of Object.entries(groups)) {
  const vals = [...g.cells.values()].sort((a, b) => a - b);
  // class by rank of the cell among the non-empty cells (ties share the lowest rank): (rank + 1) / N <= 0.4 -> 1, 0.7 -> 2, 0.9 -> 3, else 4
  const eerste = new Map(); vals.forEach((v, i) => { if (!eerste.has(v)) eerste.set(v, i); });
  const klasse = (n) => { const r = (eerste.get(n) + 1) / vals.length; return r <= QUANT[0] ? 1 : r <= QUANT[1] ? 2 : r <= QUANT[2] ? 3 : 4; };
  const th = [2, 3, 4].map((k) => vals.find((v) => klasse(v) === k) ?? null);   // smallest count per class 2..4, for the record
  const rows = {};
  for (const [k, n] of g.cells) {
    const [cx, cy] = k.split(',').map(Number);
    (rows[cy] ||= []).push([cx, klasse(n)]);
  }
  const out = {};
  for (const cy of Object.keys(rows).map(Number).sort((a, b) => a - b)) {
    const r = rows[cy].sort((a, b) => a[0] - b[0]);
    const x0 = r[0][0], last = r[r.length - 1][0];
    let s = '';
    for (let cx = x0; cx <= last; cx++) s += '0';
    const arr = s.split('');
    for (const [cx, kl] of r) arr[cx - x0] = String(kl);
    out[cy] = [x0, arr.join('')];
  }
  result.groepen[gid] = {
    habitat: g.def.habitat, records: vals.reduce((a, v) => a + v, 0), cellen: vals.length,
    drempels: th, rijen: out,
  };
  console.log(gid, 'cells', vals.length, 'records', result.groepen[gid].records, 'class starts', th.join('/'));
}
result.bbox = { cx: [minCx, maxCx], cy: [minCy, maxCy] };
writeFileSync(OUT, JSON.stringify(result));
console.log('written', OUT, JSON.stringify(result).length, 'bytes');
