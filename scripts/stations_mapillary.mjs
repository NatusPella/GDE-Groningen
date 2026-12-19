// Stations-hero: Mapillary-beelden (CC BY-SA 4.0) rond een stationsgebouw ophalen om het ECHTE UITERLIJK te bekijken (alleen ONTWIKKELING,
// het spel haalt niets op). De beelden gaan naar data/cache/mapillary-hero/<sleutel>/ (buiten git, nooit in docs of galerij); alleen de
// image-id's komen in een log buiten git. Het token komt uitsluitend uit scripts/lib/mapillary_token.mjs (nooit zelf .env lezen).
//   node scripts/stations_mapillary.mjs <stationsnaam> [--max=4] [--straal=60]     de beste beelden rond de gekozen stationspanden
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, findToken, mask, qs } from './lib/mapillary_api.mjs';
import { selectStation } from './lib/stations_select.mjs';

const { worldToWgs } = await import('../game/js/rdnew.js');
const name = process.argv[2];
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? +a.slice(k.length + 3) : d; };
const MAX = arg('max', 4), RADIUS = arg('straal', 60);
const inv = JSON.parse(fs.readFileSync('data/cache/stations-hero/inventory.json', 'utf8'));
const st = inv.stations.find((s) => s.name === name);
if (!st) { console.error('onbekend station'); process.exit(2); }
const tok = findToken();
if (!tok) { console.error('geen token'); process.exit(2); }
const client = createClient({ token: tok.value });
const OUT = path.join('data/cache/mapillary-hero', name.replace(/\W+/g, '-').toLowerCase());
fs.mkdirSync(OUT, { recursive: true });
const picks = selectStation(st).filter((p) => /station|stationsgebouw|perrondak/.test(p.type)).slice(0, 2);
const log = [];
const KLAT = 111320;
for (const p of picks) {
  const [lat, lon] = worldToWgs(p.box.x, p.box.y);
  const dl = RADIUS / KLAT, dn = RADIUS / (KLAT * Math.cos((lat * Math.PI) / 180));
  const bbox = [lon - dn, lat - dl, lon + dn, lat + dl];
  const r = await client.getJson('/images?' + qs({ bbox: bbox.join(','), fields: 'id,compass_angle,geometry,captured_at,is_pano,thumb_1024_url', limit: 300 }));
  const items = (r.data || []).filter((i) => !i.is_pano && i.geometry && i.thumb_1024_url);
  const scored = [];
  for (const i of items) {
    const [ix, iy] = i.geometry.coordinates;
    const dx = (ix - lon) * KLAT * Math.cos((lat * Math.PI) / 180), dy = (iy - lat) * KLAT; // oost, noord t.o.v. het pand
    const d = Math.hypot(dx, dy);
    if (d < 8 || d > 45) continue;
    const bearing = (Math.atan2(-dx, -dy) * 180) / Math.PI; // van camera naar pand (kompas)
    const delta = Math.abs((((bearing - i.compass_angle + 180) % 360) + 360) % 360 - 180);
    if (delta > 30) continue;
    scored.push({ i, d, delta, s: delta + Math.abs(d - 20) * 0.6 - (i.captured_at || 0) / 1e11 });
  }
  scored.sort((a, b) => a.s - b.s);
  for (const c of scored.slice(0, MAX)) {
    const buf = await client.getBinary(c.i.thumb_1024_url);
    const f = path.join(OUT, `${p.type}-${p.id}-${c.i.id}.jpg`);
    fs.writeFileSync(f, buf);
    log.push({ piece: p.id, type: p.type, image: c.i.id, d: +c.d.toFixed(0), delta: +c.delta.toFixed(0), file: f });
  }
  console.log(`${name} ${p.type} ${p.id}: ${items.length} beelden in het vak, ${scored.length} bruikbaar, ${Math.min(MAX, scored.length)} opgehaald`);
}
fs.appendFileSync('data/cache/mapillary-hero/log.json', JSON.stringify({ station: name, at: new Date().toISOString().slice(0, 10), log }) + '\n');
console.log(`verzoeken: ${client.requests}`);
for (const l of log) console.log(mask(l.file, tok.value));
