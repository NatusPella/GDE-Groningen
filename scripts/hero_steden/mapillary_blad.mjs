// Mapillary-beelden van een of meer hero-steden gebouwen als contactblad (3 beelden per gebouw, 2 gebouwen per blad), voor het bekijken van het
// echte uiterlijk (CC BY-SA 4.0, alleen ONTWIKKELING). Beelden en bladen gaan naar data/cache/mapillary-hero/ (buiten git), image-id's naar
// data/cache/mapillary-hero/bronnen.log (buiten git). Het token komt alleen via mapillary_token.mjs (kopie van v077-d-mapillary in dezelfde map lib/).
//   node scripts/hero_steden/mapillary_blad.mjs <slug>[,<slug>...] [--per=3]
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
const LIB = process.env.GDE_MLY_LIB || new URL('../../data/cache/mapillary-hero/lib/', import.meta.url).href;
const { createClient, findToken, qs } = await import(LIB + 'mapillary_api.mjs');
const { decodeImage } = await import(LIB + 'image_decode.mjs');
const { contactSheet } = await import(LIB + 'png_write.mjs');
const { worldToWgs } = await import('../../game/js/rdnew.js');
const { STEDEN_FOOTPRINTS } = await import('../../game/js/landmarks/herosteden_footprints.js');
const TEL = process.argv.includes('--tel'); // alleen tellen hoeveel bruikbare beelden er per gebouw zijn (geen downloads)
const slugs = (process.argv[2] === 'alles' ? STEDEN_FOOTPRINTS.map((f) => f.entry.slice(7)) : (process.argv[2] || '').split(',')).filter(Boolean);
const per = +((process.argv.find((a) => a.startsWith('--per=')) || '--per=3').slice(6));
const tok = findToken();
if (!tok || !slugs.length) { console.log(!tok ? 'geen token' : 'gebruik: mapillary_blad.mjs <slug,slug>'); process.exit(1); }
const client = createClient({ token: tok.value });
const dir = 'data/cache/mapillary-hero'; fs.mkdirSync(dir, { recursive: true });
const cells = [], log = [], names = [], cov = {};
for (const slug of slugs) {
  const fp = STEDEN_FOOTPRINTS.find((f) => f.entry === 'steden-' + slug);
  if (!fp) { console.log('onbekend', slug); continue; }
  const [lat, lon] = worldToWgs(fp.x, fp.y), d = 0.0009, cosl = Math.cos((lat * Math.PI) / 180);
  const res = await client.getJson('/images?' + qs({ bbox: [lon - d * 1.6, lat - d, lon + d * 1.6, lat + d].map((v) => +v.toFixed(6)).join(','), fields: 'id,compass_angle,computed_compass_angle,computed_geometry,captured_at,is_pano,thumb_1024_url', limit: 600 }));
  const rows = [];
  for (const im of res.data || []) {
    if (im.is_pano || !im.computed_geometry || !im.thumb_1024_url) continue;
    const [lo, la] = im.computed_geometry.coordinates, dx = (lo - lon) * 111320 * cosl, dy = (la - lat) * 111320, dist = Math.hypot(dx, dy);
    const want = ((Math.atan2(-dx, -dy) * 180) / Math.PI + 360) % 360, ang = im.computed_compass_angle ?? im.compass_angle;
    const dA = Math.abs(((ang - want + 540) % 360) - 180), reach = Math.max(fp.len, fp.wid) / 2 + 15;
    if (dist > reach && dist < reach + 70 && dA < 40) rows.push({ im, dist, dA, bearing: (want + 180) % 360 });
  }
  if (TEL) { const sides = []; for (const r of rows) if (sides.every((q) => Math.abs(((q - r.bearing + 540) % 360) - 180) > 40)) sides.push(r.bearing); cov[slug] = { n: rows.length, zijden: sides.length }; continue; }
  rows.sort((a, b) => (b.im.captured_at || 0) - (a.im.captured_at || 0));
  const picked = [];
  for (const r of rows) { if (picked.every((p) => Math.abs(((p.bearing - r.bearing + 540) % 360) - 180) > 40)) picked.push(r); if (picked.length >= per) break; }
  for (let k = 0; k < per; k++) {
    const r = picked[k]; let img = null;
    if (r) { try { img = decodeImage(await client.getBinary(r.im.thumb_1024_url)); log.push(`${slug} ${r.im.id} ${new Date(r.im.captured_at).toISOString().slice(0, 10)} ${r.dist.toFixed(0)}m zijde ${r.bearing.toFixed(0)}`); } catch (e) { img = null; } }
    cells.push({ img });
  }
  names.push(`${slug}: ${picked.length} beelden (${(res.data || []).length} in het vak)`);
}
if (TEL) { fs.writeFileSync(path.join(dir, 'dekking.json'), JSON.stringify(cov)); const v = Object.values(cov); console.log('gebouwen met >= 2 bruikbare beelden:', v.filter((x) => x.n >= 2).length, 'met >= 2 zijden:', v.filter((x) => x.zijden >= 2).length, 'zonder beeld:', v.filter((x) => x.n === 0).length, 'van', v.length); process.exit(0); }
if (cells.some((c) => c.img)) {
  const sheet = contactSheet(cells, { cols: per, cw: Math.floor(1020 / per), ch: Math.round(Math.floor(1020 / per) * 0.72 + 48) });
  const f = path.join(dir, 'blad-' + slugs.join('+').slice(0, 60) + '.png');
  fs.writeFileSync(f, sheet);
  console.log(f);
}
fs.appendFileSync(path.join(dir, 'bronnen.log'), log.join('\n') + (log.length ? '\n' : ''));
console.log(names.join(' | '), '|', client.requests, 'aanvragen');
