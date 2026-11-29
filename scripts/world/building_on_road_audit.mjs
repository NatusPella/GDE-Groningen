// Alle gebouwen die een rijbaan zwaar overlappen, op de gebouwde stadstegels (bug 29-11, Dierenriemstraat).
//   node scripts/world/building_on_road_audit.mjs [--world <map>] [--min 6] [--json] [--strict]
// De wereldmap komt uit --world of de gewone zoektocht (GAME_WORLD, desktop/build/game/world). Alleen lezen.
// Het spel zelf bepaalt wat een doorgang is: passages.js (een weg die door een gebouw loopt, wordt een opening).
// Alleen wat NIET door zo'n opening gedekt is, telt: een gebouw op de as van de weg of diep in de rijbaan.
// Wegen op een brug of in een tunnel en luifels tellen niet mee. --strict: exitcode 1 bij een zwaar geval dat
// niet in KNOWN staat (docs/GEBOUW-OP-WEG-29-11.md noemt de rest).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';
import { findBuildingsOnRoad, isGroundCarRoad } from '../lib/building_road_overlap.mjs';

const game = (f) => pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../game/js', f)).href;

// laadt de stadstegels van een wereldmap met het echte kaartmodel -> { map, buildings, roads, opening }
export async function loadCityMap(world) {
  const S = await import(game('tilestore.js'));
  const TW = await import(game('tileworld.js'));
  const G = await import(game('gdt.js'));
  const PS = await import(game('passages.js'));
  const dir = world.replace(/[\\/]+$/, '') + path.sep;
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(dir + f)))) : undefined) });
  const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
  const map = T.world;
  const city = JSON.parse(fs.readFileSync(dir + 'index.json', 'utf8'));
  const keys = Object.keys(city.tiles);
  await Promise.all(keys.map((k) => T.store.request(k, { priority: -1 })));
  map.tileQueue.run(1e9);
  const B = new Set(), R = new Set();
  for (const k of keys) {
    const [ox, oy] = G.tileOrigin(city.tiles[k].i, city.tiles[k].j);
    for (const b of map.buildingsNear(ox + 500, oy + 500, 720)) B.add(b);
    for (const r of map.roadsNear(ox + 500, oy + 500, 720)) R.add(r);
  }
  const opening = (b, x, y) => {
    const ps = PS.passagesOf(map, b);
    if (!ps.length) return false;
    const c = PS.nearestCorridor(ps, x, y);
    return c.d <= c.hw + 1.2;
  };
  return { map, buildings: [...B], roads: [...R], opening };
}

export async function auditWorld(world, { minArea = 6 } = {}) {
  const L = await loadCityMap(world);
  return { ...L, hits: findBuildingsOnRoad({ buildings: L.buildings, roads: L.roads, opening: L.opening, minArea }) };
}

// De legitieme overkluizingen: gebouwen waar een autoweg door een doorgang loopt (passages.js). Per gebouw de
// langste doorgang in m, de weg en de gebouwhoogte; handig om te zien waar het spel een gebouw over een weg zet.
export async function listOverpasses(L) {
  const PS = await import(game('passages.js'));
  const out = [];
  for (const b of L.buildings) {
    const ps = PS.passagesOf(L.map, b);
    let best = null;
    for (const c of ps) {
      let len = 0;
      for (let i = 1; i < c.pts.length; i++) len += Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]);
      const m = c.pts[Math.floor(c.pts.length / 2)];
      const road = L.roads.find((r) => isGroundCarRoad(r) && r.pts.some((q, i) => i && segNear(m, r.pts[i - 1], q, 3)));
      if (road && (!best || len > best.len)) best = { len: Math.round(len), road: road.name || '(naamloos)', cat: road.cat };
    }
    if (best) out.push({ x: Math.round(b.pts[0][0]), y: Math.round(b.pts[0][1]), name: b.name || null, type: b.type || null, h: b.h, ...best });
  }
  return out.sort((a, b) => b.len - a.len);
}
const segNear = (p, a, b, d) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) <= d;
};

async function main() {
  const a = process.argv.slice(2);
  const arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const world = path.resolve(arg('--world', worldDir()));
  const r = await auditWorld(world, { minArea: Number(arg('--min', 6)) });
  if (a.includes('--json')) { console.log(JSON.stringify(r.hits, null, 1)); return; }
  const severe = r.hits.filter((h) => h.severe);
  console.log(`gebouwen: ${r.buildings.length}, wegen: ${r.roads.length}, meldingen: ${r.hits.length}, zwaar (op de as of >= 2 m in de rijbaan): ${severe.length}`);
  for (const h of r.hits) console.log(`${h.severe ? 'ZWAAR' : 'rand '} ${String(h.gid).padStart(9)} (${h.x},${h.y}) ${h.onRoad}/${h.area} m2, as ${h.axis} m2, diepte ${h.depth} m op ${h.roadName || '(naamloos)'} [${h.roadType}${h.osm ? ' osm ' + h.osm : ''}] ${h.name || h.btype || ''}${h.landmark ? ' landmark=' + h.landmark : ''}`);
  if (a.includes('--overkluizingen')) {
    const o = await listOverpasses(r);
    console.log(`overkluizingen (autoweg door een doorgang): ${o.length}`);
    for (const x of o) console.log(`${String(x.len).padStart(4)} m (${x.x},${x.y}) ${x.road} [${x.cat}] h ${x.h} ${x.name || x.type || ''}`);
  }
  if (a.includes('--strict') && severe.length) process.exit(1);
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) await main();
