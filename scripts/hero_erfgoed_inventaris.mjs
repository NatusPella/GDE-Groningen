// Erfgoed-inventaris voor de hero-landmarks (docs/LANDMARKS-HERO-ERFGOED.md): leest de OSM-tegels van de provincie
// (data/cache/province, alleen lezen) en rangschikt de gebouwen op herkenbaarheid (wikidata, wikipedia, heritage, historic, naam).
//   node scripts/hero_erfgoed_inventaris.mjs [--min=4] [--json=<bestand>] [--grep=<regex>]
// Zonder de cache: SKIP. De cache-map kan met GDE_PROVINCE_SRC worden aangewezen.
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const { wgsToWorld } = await import('../game/js/rdnew.js');
const { outlineBox } = await import('../game/js/landmarkkit.js');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const dir = process.env.GDE_PROVINCE_SRC || path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), 'data/cache/province');
if (!fs.existsSync(dir)) { console.log('SKIP hero_erfgoed_inventaris: geen ' + dir); process.exit(0); }
const min = +arg('min', 4), re = arg('grep', '') ? new RegExp(arg('grep', ''), 'i') : null;
const out = [], places = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz'))) {
  const t = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  for (const e of (t.elements || [])) {
    if (e.type === 'node' && e.tags && e.tags.place && e.tags.name && /^(city|town|village|hamlet|suburb|neighbourhood)$/.test(e.tags.place)) { const p = wgsToWorld(e.lat, e.lon); places.push({ n: e.tags.name, x: p[0], y: p[1] }); continue; }
    if (e.type !== 'way' || !e.g || e.g.length < 4 || !e.tags || !e.tags.building) continue;
    const tg = e.tags;
    let s = 0;
    if (tg.wikidata) s += 3;
    if (tg.wikipedia) s += 2;
    if (tg.heritage || tg['heritage:operator'] || tg['ref:rce'] || tg['ref:rijksmonument']) s += 3;
    if (tg.historic) s += 2;
    if (tg.name) s += 1;
    if (tg.tourism === 'attraction' || tg.tourism === 'museum') s += 1;
    if (!(s >= min) && !(re && tg.name && re.test(tg.name))) continue;
    if (re && !re.test(tg.name || '')) continue;
    const o = [];
    for (const [la, lo] of e.g) { const p = wgsToWorld(la, lo); o.push(p[0], p[1]); }
    const bx = outlineBox(o);
    if (!bx) continue;
    out.push({ id: e.id, name: tg.name || '', building: tg.building, hist: tg.historic || '', wd: tg.wikidata || '', start: tg.start_date || '', h: tg.height || tg['building:levels'] || '', s,
      x: +bx.x.toFixed(2), y: +bx.y.toFixed(2), len: +bx.len.toFixed(1), wid: +bx.wid.toFixed(1), angle: +bx.angle.toFixed(3), n: e.g.length - 1, tile: f });
  }
}
for (const r of out) { let best = null; for (const p of places) { const d = Math.hypot(p.x - r.x, p.y - r.y); if (!best || d < best.d) best = { d, n: p.n }; } r.place = best ? best.n : ''; }
out.sort((a, b) => b.s - a.s || b.len * b.wid - a.len * a.wid);
const j = arg('json', '');
if (j) fs.writeFileSync(j, JSON.stringify(out));
for (const r of out.slice(0, +arg('top', 400))) console.log([r.s, r.place, r.name || '-', r.building, r.hist, r.wd, r.start, r.h, `${r.len}x${r.wid}`, r.x, r.y, r.id].join(' | '));
console.log(out.length + ' gebouwen');
