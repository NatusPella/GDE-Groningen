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
const inRing = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; } return c; };
const dups = [];
const front = {}; // the wall facing the nearest street: the entrance side (the extract has no OSM entrance nodes): local point on the footprint rectangle's frame
const segD = (x, y, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / L2)); return Math.hypot(x - a[0] - t * vx, y - a[1] - t * vy); };
const out = []; let none = 0, multi = 0, ok1 = 0;
for (const d of STEDEN) {
  const cand = map.buildingsNear(d.x, d.y, Math.max(d.len, d.wid) / 2 + 25).filter((b) => b.pts && b.pts.length >= 3).map((b) => { const q = bounds(b.pts); return { b, dist: Math.hypot(q.cx - d.cx, q.cy - d.cy), ar: q.area / d.area }; });
  let m = cand.filter((c) => c.dist < 9 && Math.abs(c.ar - 1) < 0.3);
  if (m.length > 1) { const x = m.filter((c) => String(c.b.osm) === String(d.osm)); if (x.length === 1) m = x; } // buurpanden van gelijke grootte: de OSM-id beslist
  const near = cand.filter((c) => c.dist < 25).sort((a, b) => a.dist - b.dist).slice(0, 4).map((c) => `${c.dist.toFixed(1)}m x${c.ar.toFixed(2)}`);
  if (!m.length) none++; else if (m.length > 1) multi++; else ok1++;
  {
    const roads = map.roadsNear(d.x, d.y, Math.max(d.len, d.wid) / 2 + 45).filter((r) => r.pts && r.cat !== 'rail' && !r.bridge && !r.tunnel);
    let best = null;
    for (let i = 0; i < d.ring.length; i++) {
      const a = d.ring[i], b = d.ring[(i + 1) % d.ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 6) continue;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      let dm = 1e9; for (const r of roads) for (let k = 0; k + 1 < r.pts.length; k++) dm = Math.min(dm, segD(mx, my, r.pts[k], r.pts[k + 1]));
      const score = dm - Math.min(L, 40) * 0.08; // the nearest street wins, a long wall a little more
      if (dm < 60 && (!best || score < best.score)) best = { score, dm, mx, my, name: '' };
    }
    if (best) { const c = Math.cos(d.angle), si = Math.sin(d.angle), dx = best.mx - d.x, dy = best.my - d.y; front[d.slug] = { l: [+(dx * c + dy * si).toFixed(1), +(-dx * si + dy * c).toFixed(1)], street: +best.dm.toFixed(1) }; }
  }
  const mb = m.length === 1 ? m[0].b : null;
  // other tile buildings on this footprint (a duplicate or a part of the same pand): drawn on top of the hero model they would fight with it
  for (const c of cand) {
    if (c.b === mb || !c.b.pts) continue;
    const P = c.b.pts; let n = 0, k = 0; for (const p of P) { k++; if (inRing(p[0], p[1], d.ring)) n++; }
    const q = bounds(P);
    if (inRing(q.cx, q.cy, d.ring) || n / k > 0.5) dups.push({ slug: d.slug, osm: c.b.osm, name: c.b.name || '', type: c.b.type, area: Math.round(q.area), canopy: !!c.b.canopy, dist: +c.dist.toFixed(1) });
  }
  out.push({ slug: d.slug, osmTile: mb && mb.osm, osmOk: mb ? String(mb.osm) === String(d.osm) : null, tile: mb && { roof: mb.roof, h: mb.h, hm: mb.hm, hsrc: mb.hsrc, rk: mb.rk, bk: mb.bk, type: mb.type, rd: mb.rd, pitch: mb.pitch }, matches: m.length, best: m.length ? +Math.min(...m.map((c) => c.dist)).toFixed(2) : null, near, fields: m[0] ? Object.keys(m[0].b).slice(0, 30) : null });
}
console.log(`${STEDEN.length} modellen: ${ok1} precies een tegelgebouw (zwaartepunt binnen 9 m, oppervlak binnen 30%), ${none} geen, ${multi} meer dan een`);
for (const o of out.filter((o) => o.matches !== 1)) console.log(o.matches === 0 ? 'GEEN ' : 'MEER ', o.slug, o.near.join(' | '));
const dist = out.filter((o) => o.best != null).map((o) => o.best).sort((a, b) => a - b);
console.log('afwijking zwaartepunt (m): mediaan', dist[Math.floor(dist.length / 2)], 'p90', dist[Math.floor(dist.length * 0.9)], 'max', dist[dist.length - 1]);
if (out.find((o) => o.fields)) console.log('velden van een tegelgebouw:', out.find((o) => o.fields).fields.join(','));
console.log('andere tegelgebouwen op een hero-voetafdruk:', dups.length); for (const x of dups.slice(0, 40)) console.log('  ', JSON.stringify(x));
console.log('osm-id gelijk:', out.filter((o) => o.osmOk).length, 'van', out.filter((o) => o.osmOk != null).length);
const rc = {}; for (const o of out) if (o.tile) rc[o.tile.roof] = (rc[o.tile.roof] || 0) + 1; console.log('dakklassen:', JSON.stringify(rc));
if (arg('voorkant')) fs.writeFileSync(arg('voorkant'), JSON.stringify(front, null, 0));
console.log('voorkant (zijde naar de straat) bepaald voor', Object.keys(front).length);
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(out));
