// Mapillary-beelden bij een hero-gebouw (alleen ONTWIKKELING; CC BY-SA 4.0). Beelden gaan naar data/cache/mapillary-hero/ (buiten git);
// image-id's staan in data/cache/mapillary-hero/bronnen.log (buiten git). Nooit beelden in git, docs of galerij.
//   node scripts/hero_steden/mapillary_zoek.mjs <sleutel> [--max=3] [--straal=70]
// <sleutel> is een id uit scripts/hero_steden/inventaris-lijst (game/js/landmarks/herosteden_footprints.js). Het token komt alleen via mapillary_token.mjs.
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
const LIB = process.env.GDE_MLY_LIB || new URL('../../data/cache/mapillary-hero/lib/', import.meta.url).href;
const { createClient, findToken, qs, mask } = await import(LIB + 'mapillary_api.mjs');
const { worldToWgs } = await import('../../game/js/rdnew.js');
const { STEDEN_FOOTPRINTS } = await import('../../game/js/landmarks/herosteden_footprints.js');
const key = process.argv[2];
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const fp = STEDEN_FOOTPRINTS.find((f) => f.entry === 'steden-' + key);
if (!fp) { console.log('onbekende sleutel', key); process.exit(1); }
const tok = findToken();
if (!tok) { console.log('geen token'); process.exit(1); }
const client = createClient({ token: tok.value });
const [lat, lon] = worldToWgs(fp.x, fp.y);
const d = 0.0010;
const bbox = [lon - d * 1.6, lat - d, lon + d * 1.6, lat + d].map((v) => +v.toFixed(6)).join(',');
const res = await client.getJson('/images?' + qs({ bbox, fields: 'id,compass_angle,computed_compass_angle,computed_geometry,captured_at,is_pano,thumb_1024_url', limit: 400 }));
const cosl = Math.cos((lat * Math.PI) / 180);
const rows = [];
for (const im of res.data || []) {
  if (im.is_pano || !im.computed_geometry) continue;
  const [lo, la] = im.computed_geometry.coordinates;
  const dx = (lo - lon) * 111320 * cosl, dy = (la - lat) * 111320; // oost, noord
  const dist = Math.hypot(dx, dy);
  const want = ((Math.atan2(-dx, -dy) * 180) / Math.PI + 360) % 360; // kijkrichting naar het gebouw (kompas: 0 = noord)
  const ang = im.computed_compass_angle ?? im.compass_angle;
  let dA = Math.abs(((ang - want + 540) % 360) - 180);
  if (!(dist > 8 && dist < +arg('straal', 110) && dA < 40)) continue;
  rows.push({ im, dist, dA, bearing: (want + 180) % 360 });
}
rows.sort((a, b) => (b.im.captured_at || 0) - (a.im.captured_at || 0) || a.dA - b.dA);
// spreid over kijkrichtingen: hooguit een beeld per 40 graden zijde
const picked = [];
for (const r of rows) { if (picked.every((p) => Math.abs(((p.bearing - r.bearing + 540) % 360) - 180) > 40)) picked.push(r); if (picked.length >= +arg('max', 3)) break; }
const dir = path.join('data/cache/mapillary-hero', key); fs.mkdirSync(dir, { recursive: true });
const log = [];
for (const r of picked) {
  const url = r.im.thumb_1024_url;
  if (!url) continue;
  const buf = await client.getBinary(url);
  const f = path.join(dir, r.im.id + '.jpg'); fs.writeFileSync(f, buf);
  log.push(`${key} ${r.im.id} ${new Date(r.im.captured_at).toISOString().slice(0, 10)} ${r.dist.toFixed(0)}m zijde ${r.bearing.toFixed(0)}`);
  console.log(f, r.dist.toFixed(0) + 'm', 'gevel op ' + r.bearing.toFixed(0) + ' graden');
}
fs.appendFileSync('data/cache/mapillary-hero/bronnen.log', log.join('\n') + (log.length ? '\n' : ''));
console.log(res.data ? res.data.length : 0, 'beelden in het vak,', rows.length, 'bruikbaar,', picked.length, 'gekozen,', client.requests, 'aanvragen');
