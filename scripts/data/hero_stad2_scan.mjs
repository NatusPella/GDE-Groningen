// Hero-landmarks stad 2: scant de OSM-gebouwen van de stad (data/cache/province, chunks c*_*.json.gz) en voegt de BAG-hoogte uit
// 3dbag.json.gz toe (sleutel ref:bag). Alleen-lezen op de cache; schrijft een tsv/json naar het opgegeven pad.
//   node scripts/data/hero_stad2_scan.mjs <uitvoer.json> [dataroot]
// dataroot is de map met cache/ en world/ (standaard GDE_DATA_ROOT of ./data).
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { wgsToWorld } from '../../game/js/rdnew.js';

const out = process.argv[2];
const root = process.argv[3] || process.env.GDE_DATA_ROOT || 'data';
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const bag = new Map();
for (const r of gz(path.join(root, 'world/3dbag.json.gz'))) bag.set(r.id, r);
const chunks = ['c0_0', 'c-1_0', 'c0_-1', 'c-1_-1', 'c1_0', 'c0_1', 'c1_1', 'c-1_1', 'c1_-1'];
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a) / 2; };
const rows = [];
const ents = [], roads = [];
const ROAD = new Set(['residential', 'living_street', 'tertiary', 'secondary', 'primary', 'unclassified', 'pedestrian', 'service', 'trunk', 'tertiary_link', 'secondary_link', 'primary_link']);
for (const c of chunks) {
  const f = path.join(root, 'cache/province', c + '.json.gz');
  if (!fs.existsSync(f)) continue;
  for (const e of gz(f).elements) {
    if (e.type === 'node' && e.tags && e.tags.entrance && e.lat !== undefined) { const [x, y] = wgsToWorld(e.lat, e.lon); ents.push({ x: +x.toFixed(2), y: +y.toFixed(2), kind: e.tags.entrance }); continue; }
    if (e.type === 'way' && e.tags && ROAD.has(e.tags.highway) && e.g) { roads.push({ cls: e.tags.highway, pts: e.g.map(([la, lo]) => wgsToWorld(la, lo).map((v) => +v.toFixed(1))) }); continue; }
    if (e.type !== 'way' || !e.tags || !e.tags.building || !e.g || e.g.length < 4) continue;
    const pts = e.g.slice(0, -1).map(([la, lo]) => wgsToWorld(la, lo).map((v) => +v.toFixed(2)));
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (Math.abs(cx) > 9000 || Math.abs(cy) > 9000) continue;
    const t = e.tags, b = bag.get(t['ref:bag']);
    rows.push({ id: e.id, bagid: t['ref:bag'] || null, tags: t, pts, c: [+cx.toFixed(1), +cy.toFixed(1)], area: Math.round(area(pts)), h: b ? +(b.hmax - 0).toFixed(1) : null, hg: b ? b.hg : null, roof: b ? b.roof : null, h50: b ? b.h50 : null, year: b ? b.year : null });
  }
}
fs.writeFileSync(out, JSON.stringify(rows));
fs.writeFileSync(out.replace(/\.json$/, '') + '.ent.json', JSON.stringify({ entrances: ents, roads }));
console.log(ents.length, 'ingangsnodes,', roads.length, 'wegen');
console.log(rows.length, 'gebouwen,', rows.filter((r) => r.h != null).length, 'met BAG-hoogte');
