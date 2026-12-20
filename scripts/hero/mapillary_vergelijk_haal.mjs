// Haalt per herogebouw een paar straatbeelden (Mapillary, CC BY-SA 4.0) voor de vergelijking met het model; alleen voor de ONTWIKKELING.
//   node scripts/hero/mapillary_vergelijk_haal.mjs <sleutel|alle> [straal=70] [per-sector=1]
// Cache buiten git: data/cache/mapillary-vergelijk/<sleutel>/ (image-id's in ids.json). Het token komt alleen uit scripts/lib/mapillary_token.mjs.
// Geen panorama's; gezichten en kentekens zijn door Mapillary vervaagd. Beelden worden niet gecommit.
import fs from 'node:fs';
import path from 'node:path';
import { createClient, readToken, qs } from '../lib/mapillary_api.mjs';
import { worldToWgs } from '../../game/js/rdnew.js';
import { HERO_FOOTPRINTS } from '../../game/js/landmarks/herofootprints.js';

const OUT = path.join(process.cwd(), 'data', 'cache', 'mapillary-vergelijk');
const [, , which = 'alle', radArg = '70', perArg = '1'] = process.argv;
const R = Number(radArg), PER = Number(perArg);
const client = createClient({ token: readToken() });
const rad = (d) => (d * Math.PI) / 180;
const bearing = (la1, lo1, la2, lo2) => { const y = Math.sin(rad(lo2 - lo1)) * Math.cos(rad(la2)); const x = Math.cos(rad(la1)) * Math.sin(rad(la2)) - Math.sin(rad(la1)) * Math.cos(rad(la2)) * Math.cos(rad(lo2 - lo1)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
const dist = (la1, lo1, la2, lo2) => Math.hypot((la2 - la1) * 111200, (lo2 - lo1) * 111200 * Math.cos(rad(la1)));
const adiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

const seen = new Set();
const todo = HERO_FOOTPRINTS.filter((f) => !['prinsenhof', 'provinciehuis', 'academiegebouw'].includes(f.entry))
  .filter((f) => { const k = f.key + (f.n || ''); if (seen.has(k)) return false; seen.add(k); return which === 'alle' || which === f.entry || which === f.key; });
for (const f of todo) {
  const slug = (f.entry + (f.n ? '_' + f.n : '') + (f.entry === 'pakhuis' ? '_' + f.key.split(' ')[1] : '')).toLowerCase();
  const dir = path.join(OUT, slug); fs.mkdirSync(dir, { recursive: true });
  const [lat, lon] = worldToWgs(f.x, f.y);
  const big = Math.max(f.len, f.wid) / 2;
  const rr = R + big;
  const dLat = rr / 111200, dLon = rr / (111200 * Math.cos(rad(lat)));
  const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((v) => +v.toFixed(6));
  const fields = 'id,captured_at,compass_angle,computed_compass_angle,geometry,thumb_2048_url,is_pano,height,width';
  let rows = [];
  try { rows = ((await client.getJson('/images?' + qs({ bbox: bbox.join(','), fields, limit: 2000 }))).data) || []; } catch (e) { console.log(slug, 'fout', e.message); continue; }
  const c = [];
  for (const r of rows) {
    if (r.is_pano || !r.geometry) continue;
    const [lo, la] = r.geometry.coordinates;
    const hd = r.computed_compass_angle ?? r.compass_angle; if (hd == null) continue;
    const d = dist(lat, lon, la, lo);
    const b = bearing(la, lo, lat, lon);
    if (d < big * 0.6 + 8 || d > rr + 30) continue;
    const off = adiff(hd, b);
    if (off > 28) continue;
    c.push({ id: r.id, d: +d.toFixed(1), side: +bearing(lat, lon, la, lo).toFixed(0), off: +off.toFixed(0), at: r.captured_at, w: r.width || 0, url: r.thumb_2048_url, score: off + Math.abs(d - (big * 1.4 + 25)) * 0.3 - Math.min(r.width || 0, 4000) / 400 + (r.captured_at < Date.UTC(2018, 0) ? 8 : 0) });
  }
  // kies per sector van 45 graden de beste PER beelden
  const picks = [];
  for (let s = 0; s < 8; s++) {
    const inSec = c.filter((x) => Math.floor(((x.side + 22.5) % 360) / 45) === s && x.url).sort((a, b) => a.score - b.score);
    for (const x of inSec.slice(0, PER)) picks.push({ ...x, sector: s });
  }
  const log = [];
  for (const p of picks) {
    const file = path.join(dir, `${p.sector}_${p.id}.jpg`);
    if (!fs.existsSync(file)) { try { fs.writeFileSync(file, await client.getBinary(p.url)); } catch (e) { console.log(slug, p.id, 'fout', e.message); continue; } }
    log.push({ id: p.id, sector: p.sector, side: p.side, d: p.d, off: p.off, at: p.at ? new Date(p.at).toISOString().slice(0, 10) : null });
  }
  fs.writeFileSync(path.join(dir, 'ids.json'), JSON.stringify({ key: f.key, lat, lon, kandidaten: c.length, gekozen: log }, null, 1));
  console.log(slug, 'beelden in vak', rows.length, 'kandidaten', c.length, 'gekozen', log.length, 'kanten', log.map((l) => l.sector).join(','));
}
console.log('verzoeken', client.requests);
