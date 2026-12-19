// Plaatsing van de hero-steden modellen op een echte tegelwereld (alleen lezen): koppelt elk model aan de tegelgebouwen en meldt de afwijking.
//   node scripts/hero_steden/plaatsing.mjs [--world=<map>] [--json=<uit>]     (anders GAME_WORLD of desktop/build/game/world)
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { worldDir } from '../lib/worldlocator.mjs';
const game = (f) => pathToFileURL(path.resolve('game/js', f)).href;
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const world = arg('world') || worldDir(path.resolve('.'));
if (!world) { console.log('SKIP plaatsing: geen gebouwde wereld (--world of GAME_WORLD)'); process.exit(0); }
const S = await import(game('tilestore.js')), TW = await import(game('tileworld.js')), G = await import(game('gdt.js'));
const { STEDEN } = await import(game('landmarks/herosteden_data.js'));
console.log('wereld:', world);
const dir = world.replace(/[\\/]+$/, '') + path.sep;
const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(dir + f)))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
const keys = new Set();
for (const d of STEDEN) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const [i, j] = G.tileIndexOf(d.x + dx * 60, d.y + dy * 60); keys.add(G.tileKey(i, j)); }
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 }).catch(() => {})));
map.tileQueue.run(1e9);
const bounds = (P) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); a += p[0] * q[1] - q[0] * p[1]; } return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, area: Math.abs(a) / 2 }; };
const out = []; let none = 0, multi = 0, ok1 = 0;
for (const d of STEDEN) {
  const cand = map.buildingsNear(d.x, d.y, Math.max(d.len, d.wid) / 2 + 25).filter((b) => b.pts && b.pts.length >= 3).map((b) => { const q = bounds(b.pts); return { b, dist: Math.hypot(q.cx - d.cx, q.cy - d.cy), ar: q.area / d.area }; });
  const m = cand.filter((c) => c.dist < 9 && Math.abs(c.ar - 1) < 0.3);
  const near = cand.filter((c) => c.dist < 25).sort((a, b) => a.dist - b.dist).slice(0, 4).map((c) => `${c.dist.toFixed(1)}m x${c.ar.toFixed(2)}`);
  if (!m.length) none++; else if (m.length > 1) multi++; else ok1++;
  const mb = m.length === 1 ? m[0].b : null;
  out.push({ slug: d.slug, osmTile: mb && mb.osm, osmOk: mb ? String(mb.osm) === String(d.osm) : null, tile: mb && { roof: mb.roof, h: mb.h, hm: mb.hm, hsrc: mb.hsrc, rk: mb.rk, bk: mb.bk, type: mb.type, rd: mb.rd, pitch: mb.pitch }, matches: m.length, best: m.length ? +Math.min(...m.map((c) => c.dist)).toFixed(2) : null, near, fields: m[0] ? Object.keys(m[0].b).slice(0, 30) : null });
}
console.log(`${STEDEN.length} modellen: ${ok1} precies een tegelgebouw (zwaartepunt binnen 9 m, oppervlak binnen 30%), ${none} geen, ${multi} meer dan een`);
for (const o of out.filter((o) => o.matches !== 1)) console.log(o.matches === 0 ? 'GEEN ' : 'MEER ', o.slug, o.near.join(' | '));
const dist = out.filter((o) => o.best != null).map((o) => o.best).sort((a, b) => a - b);
console.log('afwijking zwaartepunt (m): mediaan', dist[Math.floor(dist.length / 2)], 'p90', dist[Math.floor(dist.length * 0.9)], 'max', dist[dist.length - 1]);
if (out.find((o) => o.fields)) console.log('velden van een tegelgebouw:', out.find((o) => o.fields).fields.join(','));
console.log('osm-id gelijk:', out.filter((o) => o.osmOk).length, 'van', out.filter((o) => o.osmOk != null).length);
const rc = {}; for (const o of out) if (o.tile) rc[o.tile.roof] = (rc[o.tile.roof] || 0) + 1; console.log('dakklassen:', JSON.stringify(rc));
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(out));
