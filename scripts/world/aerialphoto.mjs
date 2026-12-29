// De open luchtfoto (PDOK Luchtfoto RGB, Beeldmateriaal Nederland, CC BY 4.0) als ONTWIKKELINGSDATA voor de wereldbouw (#1168).
// Het spel haalt dit nooit op: alleen dit script, tijdens de ontwikkeling. De JPEG's staan buiten git (data/cache/luchtfoto) en
// gaan nooit mee in een build; de tegels krijgen alleen afgeleide gemiddelden (grondkleur.js), nooit de foto zelf.
// Bron, licentie en tegelindeling: docs/DATA-BRONNEN.md en docs/GROND-REALISME.md.
//
//   node scripts/world/aerialphoto.mjs                         plan: tegels, verzoeken, schijf (geen netwerk)
//   node scripts/world/aerialphoto.mjs --fetch --tiles 234_581,235_581
//   node scripts/world/aerialphoto.mjs --fetch --city          de 58 stadstegels (index.json van de wereld)
//   node scripts/world/aerialphoto.mjs --fetch --province      alle tegels van index-provincie.json (+ de stad)
//   opties: --res 1 (m per pixel; 0,25 is de bron), --layer 2025_ortho25, --limit N, --jobs 4
//   hervatbaar: een opgehaalde tegel blijft staan; een mislukte wordt 3x opnieuw geprobeerd en gemeld.
//
// Tegelindeling: één JPEG per spelegel van 1 km (gdt.js: sleutel = RD-km van de zuidwesthoek), RD New (EPSG:28992), noord boven:
// pixel (c, r) ligt op wereld x = tileOriginX(i) + (c + 0,5) res, y = tileOriginY(j) + (r + 0,5) res. Pad:
//   <dir>/<layer>/<res>m/<sleutel>.jpg,  <dir> = $GDE_AERIAL_DIR of <repo>/data/cache/luchtfoto
//
// Voor andere bouwstappen (dakkleur per pand, grondkleur): aerialPixels(bbox) en polygonMedianRgb(pts) lezen de cache
// zonder netwerk. Een pixel buiten Nederland (de bufferstrook in Duitsland) of zonder foto is niet geldig (valid 0).
//
// Privacy (constitutie 4): op 1 m per pixel zijn mensen en kentekens niet te zien; en er gaat geen pixel in de wereld, alleen
// gemiddelden per cel van 8 m (grondkleur) of per pand (dakkleur).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeJpeg } from '../lib/jpeg_baseline.mjs';

// The tile grid (gdt.js) and the world origin (rdnew.js), kept here so the Godot build runs without game/js (#1919);
// aerialphoto_test holds them against the originals while those exist.
const TILE_M = 1000, GRID_X0 = 330, GRID_Y0 = 75, RD_TILE_X0 = 234, RD_TILE_Y0 = 581;
const RD_ORIGIN_X = 233670, RD_ORIGIN_Y = 582075;
const tileIndexX = (x) => Math.floor((x - GRID_X0) / TILE_M);
const tileIndexY = (y) => Math.floor((y - GRID_Y0) / TILE_M);
const tileOrigin = (i, j) => [GRID_X0 + i * TILE_M, GRID_Y0 + j * TILE_M];
const tileKey = (i, j) => `${RD_TILE_X0 + i}_${RD_TILE_Y0 - j}`;
const tileFromKey = (key) => {
  const [a, b] = key.split('_').map(Number);
  return [a - RD_TILE_X0, RD_TILE_Y0 - b];
};
export const GRID = { TILE_M, RD_ORIGIN_X, RD_ORIGIN_Y, tileOrigin, tileFromKey, tileKey, tileIndexX, tileIndexY };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const AERIAL_WMS = 'https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0';
export const AERIAL_LAYER = '2025_ortho25'; // vaste jaargang: dezelfde bouw geeft dezelfde wereld (een zomerse vlucht, bladeren aan)
export const AERIAL_RES = 1; // m per pixel
const UA = 'gde-wereldbouw/1 (open data, luchtfoto via PDOK, bouwtijd)';

export const aerialDir = (env = process.env) => env.GDE_AERIAL_DIR || path.join(ROOT, 'data', 'cache', 'luchtfoto');
export const aerialPath = (key, { layer = AERIAL_LAYER, res = AERIAL_RES, dir = aerialDir() } = {}) =>
  path.join(dir, layer, `${res}m`, `${key}.jpg`);

// RD-bbox van een spelegel: [minx, miny, maxx, maxy] in RD-meters
export function tileRdBbox(key) {
  const [i, j] = tileFromKey(key);
  const [ox, oy] = tileOrigin(i, j);
  return [ox + RD_ORIGIN_X, RD_ORIGIN_Y - (oy + TILE_M), ox + TILE_M + RD_ORIGIN_X, RD_ORIGIN_Y - oy];
}

export function getMapUrl(key, { layer = AERIAL_LAYER, res = AERIAL_RES } = {}) {
  const n = Math.round(TILE_M / res);
  const q = new URLSearchParams({ SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: layer, STYLES: '', CRS: 'EPSG:28992',
    BBOX: tileRdBbox(key).join(','), WIDTH: String(n), HEIGHT: String(n), FORMAT: 'image/jpeg' });
  return `${AERIAL_WMS}?${q}`;
}

// ------------------------------------------------------------- lezen (geen netwerk)

const decoded = new Map(); // sleutel|layer|res -> { n, rgb } of null; klein LRU (een tegel van 1 m is 3 MB)
const LRU = 24;
export function aerialTile(key, opts = {}) {
  const f = aerialPath(key, opts), id = f;
  if (decoded.has(id)) { const v = decoded.get(id); decoded.delete(id); decoded.set(id, v); return v; }
  let v = null;
  if (fs.existsSync(f)) { const im = decodeJpeg(fs.readFileSync(f)); v = { n: im.width, rgb: im.rgb, res: TILE_M / im.width }; }
  decoded.set(id, v);
  if (decoded.size > LRU) decoded.delete(decoded.keys().next().value);
  return v;
}

// Een pixel zonder foto: buiten de dekking levert de dienst wit (of zwart) aan.
const isNoData = (r, g, b) => (r > 250 && g > 250 && b > 250) || (r < 3 && g < 3 && b < 3);

// De ruwe RGB-pixels in een wereld-bbox [minx, miny, maxx, maxy] (wereldframe, y naar het zuiden), op `res` m per pixel
// (standaard die van de cache), naaste pixel. { x0, y0, res, w, h, rgb: Uint8Array(w h 3), valid: Uint8Array(w h) }.
export function aerialPixels(bbox, opts = {}) {
  const res = opts.res || AERIAL_RES;
  const [minx, miny, maxx, maxy] = bbox;
  const w = Math.max(1, Math.ceil((maxx - minx) / res)), h = Math.max(1, Math.ceil((maxy - miny) / res));
  const rgb = new Uint8Array(w * h * 3), valid = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) {
    const y = miny + (r + 0.5) * res, tj = tileIndexY(y);
    for (let c = 0; c < w; c++) {
      const x = minx + (c + 0.5) * res, ti = tileIndexX(x);
      const T = aerialTile(tileKey(ti, tj), opts);
      if (!T) continue;
      const [ox, oy] = tileOrigin(ti, tj);
      const pc = Math.min(T.n - 1, Math.floor((x - ox) / T.res)), pr = Math.min(T.n - 1, Math.floor((y - oy) / T.res));
      const s = (pr * T.n + pc) * 3, o = (r * w + c) * 3;
      const R = T.rgb[s], G = T.rgb[s + 1], B = T.rgb[s + 2];
      if (isNoData(R, G, B)) continue;
      rgb[o] = R; rgb[o + 1] = G; rgb[o + 2] = B; valid[r * w + c] = 1;
    }
  }
  return { x0: minx, y0: miny, res, w, h, rgb, valid };
}

function inPoly(pts, x, y) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}

// De mediane kleur (per kanaal) van de geldige pixels binnen een polygoon (wereldframe), of null zonder pixels.
// inset: m die van de rand af blijft (een dakrand, een schaduw langs de gevel). { rgb: [r, g, b], n }
export function polygonMedianRgb(pts, opts = {}) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const P = aerialPixels([x0, y0, x1, y1], opts);
  const inset = opts.inset || 0;
  const ch = [[], [], []];
  for (let r = 0; r < P.h; r++) for (let c = 0; c < P.w; c++) {
    if (!P.valid[r * P.w + c]) continue;
    const x = P.x0 + (c + 0.5) * P.res, y = P.y0 + (r + 0.5) * P.res;
    if (!inPoly(pts, x, y)) continue;
    if (inset > 0 && distToEdge(pts, x, y) < inset) continue;
    const o = (r * P.w + c) * 3;
    ch[0].push(P.rgb[o]); ch[1].push(P.rgb[o + 1]); ch[2].push(P.rgb[o + 2]);
  }
  if (!ch[0].length) return null;
  const med = (a) => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
  return { rgb: ch.map(med), n: ch[0].length };
}

function distToEdge(pts, x, y) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}

// ------------------------------------------------------------- ophalen (alleen met --fetch)

async function fetchTile(key, opts) {
  const f = aerialPath(key, opts);
  if (fs.existsSync(f) && fs.statSync(f).size > 0) return 'cache';
  fs.mkdirSync(path.dirname(f), { recursive: true });
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(getMapUrl(key, opts), { headers: { 'User-Agent': UA } });
      const type = r.headers.get('content-type') || '';
      if (!r.ok || !type.startsWith('image/jpeg')) throw new Error(`HTTP ${r.status} ${type}`);
      const b = new Uint8Array(await r.arrayBuffer());
      decodeJpeg(b); // een kapotte download komt niet in de cache
      fs.writeFileSync(f + '.part', b);
      fs.renameSync(f + '.part', f);
      return 'new';
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise((ok) => setTimeout(ok, 1500 * attempt));
    }
  }
  return 'mislukt';
}

function tilesFromIndex(file) {
  if (!fs.existsSync(file)) return [];
  return Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')).tiles || {});
}

async function main(argv) {
  const arg = (n, d) => { const a = argv.find((x) => x.startsWith(`--${n}=`)); if (a) return a.split('=')[1]; const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
  const opts = { layer: arg('layer', AERIAL_LAYER), res: Number(arg('res', AERIAL_RES)) };
  const { worldDir } = await import('../lib/worldlocator.mjs');
  const W = worldDir();
  let keys = [];
  if (arg('tiles')) keys = arg('tiles').split(',');
  if (argv.includes('--city') || argv.includes('--province')) keys.push(...tilesFromIndex(path.join(W, 'index.json')));
  if (argv.includes('--province')) keys.push(...tilesFromIndex(path.join(W, 'index-provincie.json')));
  keys = [...new Set(keys)].sort();
  const limit = Number(arg('limit', 0));
  if (limit) keys = keys.slice(0, limit);
  const have = keys.filter((k) => fs.existsSync(aerialPath(k, opts))).length;
  const perTile = opts.res >= 2 ? 0.12 : opts.res >= 1 ? 0.42 : 1.6; // MB per JPEG, gemeten (1 m: 436 kB op 234_581)
  console.log(`luchtfoto ${opts.layer} op ${opts.res} m/pixel: ${keys.length} tegels (${have} al in de cache), ~${Math.round((keys.length - have) * perTile)} MB nieuw, map ${path.join(aerialDir(), opts.layer, opts.res + 'm')}`);
  if (!argv.includes('--fetch')) { console.log('plan; niets opgehaald (voeg --fetch toe)'); return; }
  const jobs = Math.max(1, Math.min(8, Number(arg('jobs', 4))));
  const failed = [];
  let k = 0, fresh = 0;
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (k < keys.length) {
      const key = keys[k++];
      try { if ((await fetchTile(key, opts)) === 'new') fresh++; } catch (e) { failed.push(`${key}: ${e.message}`); }
      if ((fresh + failed.length) % 50 === 0 && fresh) process.stdout.write(`  ${fresh} nieuw, ${failed.length} mislukt\n`);
    }
  }));
  console.log(`klaar: ${fresh} nieuw, ${failed.length} mislukt`);
  for (const f of failed.slice(0, 20)) console.log('  ' + f);
  if (failed.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv.slice(2));
