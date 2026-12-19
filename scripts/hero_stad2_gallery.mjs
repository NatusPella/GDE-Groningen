// Hero-landmarks stad 2: de zelfstandige galerij docs/hero-stad2.html (geen foto's). Per gebouw: de plattegrond (de BAG-omtrek met de
// omtrek van het model eroverheen), het model in 3D (het massaniveau, three via CDN) en de knoppen Goed / Aanpassen / Weg met een
// tekstveld; "Kopieer mijn feedback" zet alles als tekst op het klembord.
//   node scripts/hero_stad2_gallery.mjs <city.json van scripts/data/hero_stad2_scan.mjs>
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';

const { buildModel, K } = await import('./lib/herotest_lib.mjs');
const REG = await import('../game/js/landmarks/herocity2_registry.js');
const { outlineBox } = await import('../game/js/landmarkkit.js');
const GEO = await import('../game/js/landmarks/herocity2_geom.js');
const { ALL_SPECS } = await import('../game/js/landmarks/herocity2_specs.js');
const seen = new Set(); const ways = new Map();
for (const w of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) if (!seen.has(w.id)) { seen.add(w.id); ways.set(w.id, w); }

const toS = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
const items = [], pos = [], col = [];
let nTri = 0;
for (const e of REG.STAD2_ENTRIES) {
  const sp = ALL_SPECS.find((s) => 's2_' + s.id === e.id), w = ways.get(sp.osm), s = e.site;
  const o = []; for (const p of w.pts) o.push(p[0], p[1]);
  const bx = outlineBox(o), ca = Math.cos(bx.angle), sa = Math.sin(bx.angle);
  const bag = GEO.clockwise(w.pts.map(([x, y]) => [(x - bx.x) * ca + (y - bx.y) * sa, -(x - bx.x) * sa + (y - bx.y) * ca])).map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
  const m1 = buildModel(e, e.fp, 1), m0 = buildModel(e, e.fp, 0);
  const first = nTri;
  for (const g of m1.B.groups) for (let i = 0; i < g.p.length; i += 9) {
    for (let k = 0; k < 9; k++) pos.push(Math.max(-32767, Math.min(32767, Math.round(g.p[i + k] * 20))));
    col.push(toS(g.c[i]), toS(g.c[i + 1]), toS(g.c[i + 2]));
    nTri++;
  }
  items.push({ id: e.id.slice(3), key: sp.key, group: e.group, osm: sp.osm, h: s.h, year: s.year, area: s.area, jac: s.jac, D: s.D, t0: m0.tris, t1: m1.tris, look: sp.look || '', preset: sp.preset, first, n: nTri - first, bag, poly: s.poly });
}
const buf = Buffer.alloc(4 + pos.length * 2 + col.length);
buf.writeUInt32LE(nTri, 0);
pos.forEach((v, i) => buf.writeInt16LE(v, 4 + i * 2));
Buffer.from(col).copy(buf, 4 + pos.length * 2);
const b64 = zlib.gzipSync(buf, { level: 9 }).toString('base64');
const html = fs.readFileSync(new URL('./hero_stad2_gallery.template.html', import.meta.url), 'utf8').replace('/*ITEMS*/[]', JSON.stringify(items)).replace('/*MESH*/""', JSON.stringify(b64));
fs.writeFileSync(new URL('../docs/hero-stad2.html', import.meta.url), html);
console.log(`docs/hero-stad2.html: ${items.length} gebouwen, ${nTri} driehoeken (massaniveau), ${(html.length / 1048576).toFixed(1)} MB`);
void K;
