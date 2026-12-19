// De dakkleur per pand uit de open luchtfoto (#1504, docs/GEBOUWEN-REALISME.md, docs/DATA-BRONNEN.md). Alleen tijdens de ontwikkeling:
// het spel haalt niets op. Bron: PDOK Luchtfoto RGB (Beeldmateriaal Nederland), WMS-laag Actueel_orthoHR, CC BY 4.0. Een gewone
// GetMap-vraag per kaartvak, zonder spelergegevens; de beelden blijven buiten git in data/cache/luchtfoto (gitignored).
//
//   node scripts/world/fetch_dakkleur.mjs [--world=<map met tegels>] [--places=scripts/world/gebouwtype_plekken.json] [--res=0.5]
//   node scripts/world/fetch_dakkleur.mjs --province [--world=...]   alle kaartvakken met panden (de coordinator; zie de doc)
//   opties: --out=data/world/dakkleur.json.gz (rijen worden samengevoegd), --cache=data/cache/luchtfoto, --max=N (vakken), --offline
//
// Voetafdrukken: de gebouwrijen van een gebouwde wereld (GAME_WORLD of --world; alleen lezen). Per pand de mediane kleur van zijn
// dakpixels (dakkleur_lib.mjs) en de klasse in het dakpalet (buildingprofile.js ROOF_COLOURS). Uitvoer per pand:
//   [cx, cy (wereld, dm), oppervlak (m2), dk (dakklasse), r, g, b (mediaan)]  -- geen adres, geen id van een persoon, alleen een kleur.
// De wereldbouw koppelt dk op de plek (bag3d.mjs dakkleurMatcher: midden binnen 1,5 m en oppervlak binnen 25 %).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { decodeJpeg } from '../lib/jpeg_decode.mjs';
import { leesTegelRijen, heeftTegels } from '../lib/tegelrijen.mjs';
import { roofMedian, classifyRoofIndex, normaliseImage } from './dakkleur_lib.mjs';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { RD_ORIGIN_X, RD_ORIGIN_Y } from '../../game/js/rdnew.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const has = (k) => process.argv.includes(`--${k}`);
export const DAKKLEUR_FILE = path.join(ROOT, 'data/world/dakkleur.json.gz');
const WMS = 'https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0';
const UA = 'gde-worldbuilder/1.0 (open data fetch)';
const TILE_PX = 1000;

const polyArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a / 2); };
const centre = (P) => { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; };

// een kaartvak van TILE_PX x TILE_PX pixels op RD (x0, y0 linksonder), uit de cache of van PDOK
async function tileImage(x0, y0, res, cache, offline) {
  const span = TILE_PX * res;
  const f = path.join(cache, `${x0}_${y0}_${res}.jpg`);
  if (!fs.existsSync(f)) {
    if (offline) return null;
    const url = `${WMS}?service=WMS&version=1.3.0&request=GetMap&layers=Actueel_orthoHR&styles=&crs=EPSG:28992&bbox=${x0},${y0},${x0 + span},${y0 + span}&width=${TILE_PX}&height=${TILE_PX}&format=image/jpeg`;
    let buf = null;
    for (let k = 0; k < 4 && !buf; k++) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': UA } });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        buf = Buffer.from(await r.arrayBuffer());
        if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('geen JPEG');
      } catch (e) {
        buf = null;
        console.log(`  opnieuw (${e.message}) ${x0},${y0}`);
        await new Promise((ok) => setTimeout(ok, 2000 * (k + 1)));
      }
    }
    if (!buf) return null;
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(f, buf);
    await new Promise((ok) => setTimeout(ok, 250));
  }
  // PDOK levert de luchtfoto alleen als JPEG (baseline); waas en kleurzweem eraf (normaliseImage)
  return normaliseImage(decodeJpeg(fs.readFileSync(f)));
}

export function loadDakkleur(file = DAKKLEUR_FILE) {
  if (!fs.existsSync(file)) return { rows: [] };
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
}

// de panden per kaartvak: vak = RD-hoek op een veelvoud van de vakgrootte
function byTile(buildings, span) {
  const m = new Map();
  for (const b of buildings) {
    const [cx, cy] = centre(b.pts), rx = cx + RD_ORIGIN_X, ry = RD_ORIGIN_Y - cy;
    const k = `${Math.floor(rx / span) * span}_${Math.floor(ry / span) * span}`;
    (m.get(k) || m.set(k, []).get(k)).push(b);
  }
  return m;
}

export async function main() {
  const dir = path.resolve(arg('world', process.env.GAME_WORLD || path.join(ROOT, 'game', 'world')));
  if (!heeftTegels(dir)) { console.log('SKIP fetch_dakkleur: geen wereld in ' + dir); return; }
  const res = Number(arg('res', '0.5')), span = TILE_PX * res;
  const cache = path.resolve(arg('cache', path.join(ROOT, 'data/cache/luchtfoto')));
  const out = path.resolve(arg('out', DAKKLEUR_FILE));
  const offline = has('offline'), max = Number(arg('max', '0'));
  const t0 = Date.now();
  const { buildings } = await leesTegelRijen(dir);
  let pick = buildings.filter((b) => b.pts && b.pts.length > 2 && b.type !== 'houseboat' && !b.landmark && polyArea(b.pts) >= 12);
  if (!has('province')) {
    const places = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('places', 'scripts/world/gebouwtype_plekken.json')), 'utf8'));
    const circles = places.map((pl) => { const [x, y] = wgsToWorld(pl.lat, pl.lon); return { x, y, r: pl.r }; });
    pick = pick.filter((b) => { const [cx, cy] = centre(b.pts); return circles.some((c) => Math.hypot(cx - c.x, cy - c.y) <= c.r); });
  }
  const tiles = byTile(pick, span);
  console.log(`${pick.length} panden in ${tiles.size} kaartvakken van ${span} m (${res} m per pixel)`);
  const rows = new Map();
  for (const r of loadDakkleur(out).rows || []) rows.set(r[0] + ',' + r[1], r);
  let done = 0, got = 0, miss = 0;
  for (const [k, list] of tiles) {
    if (max && done >= max) break;
    const [x0, y0] = k.split('_').map(Number);
    const img = await tileImage(x0, y0, res, cache, offline);
    done++;
    if (!img) { miss += list.length; continue; }
    // wereld (x, y) -> pixel: rx = x + RD_ORIGIN_X, ry = RD_ORIGIN_Y - y; px = (rx - x0) / res, py = (y0 + span - ry) / res
    const toPx = (x, y) => [(x + RD_ORIGIN_X - x0) / res, (y0 + span - RD_ORIGIN_Y + y) / res];
    for (const b of list) {
      const m = roofMedian(img, toPx, b.pts, res);
      if (!m) { miss++; continue; }
      const [cx, cy] = centre(b.pts);
      const flat = b.rk ? b.rk === 'flat' : b.roof === 'flat';
      const row = [Math.round(cx * 10), Math.round(cy * 10), Math.round(polyArea(b.pts)), classifyRoofIndex(m.rgb, flat), ...m.rgb];
      rows.set(row[0] + ',' + row[1], row);
      got++;
    }
    if (done % 20 === 0) console.log(`  ${done}/${tiles.size} vakken, ${got} daken`);
  }
  const all = [...rows.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, zlib.gzipSync(JSON.stringify({ source: 'PDOK Luchtfoto RGB Actueel_orthoHR (Beeldmateriaal Nederland), CC BY 4.0', res,
    cols: ['cx_dm', 'cy_dm', 'a', 'dk', 'r', 'g', 'b'], rows: all }), { level: 9 }));
  console.log(`${got} daken gemeten, ${miss} niet (half buiten een vak of te weinig pixels); ${all.length} in ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1e6).toFixed(2)} MB), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
