// Some packs of the province built again into a copy of a built world (#1460 G10): a fix in the tile build
// (worldbuilder.js, build_province.mjs) measured on the packs it touches, without a whole --world.
//   node scripts/world/rebuild_packs.mjs --from=<built world> --out=<new dir> --packs=4_0,-1_-2 [--src=<province extract>]
//   (or --at=x,y;x,y: the packs of those points)
// The copy keeps every file of --from; the tiles of the rebuilt packs come from the new build, in a pack file of their own
// (r<pack>-<hash>.gdp) that index-provincie.json points them to. Ids start at GID_REBUILD, past every id of the build.
// What stays as it was: the city's tiles and their overlays (the city has its own build), the base map, the road net file,
// the global layer, and the roads over the edge of a rebuilt pack narrowed by the spans of the rebuilt packs only.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
export const GID_REBUILD = 1_000_000_000;

async function main() {
  const from = arg('from'), out = arg('out');
  if (!from || !out || (!arg('packs') && !arg('at'))) { console.log('gebruik: --from=<wereld> --out=<map> --packs=a_b,c_d | --at=x,y;x,y [--src=<extract>]'); process.exit(2); }
  await import('../node3d.mjs');
  const G = await import('../../game/js/gdt.js');
  const { packOf } = await import('./corridor.mjs');
  const P = await import('./build_province.mjs');
  const packs = new Set(arg('packs') ? arg('packs').split(',') : []);
  if (arg('at')) for (const s of arg('at').split(';')) { const [x, y] = s.split(',').map(Number); const [i, j] = G.tileIndexOf(x, y); packs.add(packOf(i, j)); }
  fs.cpSync(from, out, { recursive: true });
  const prov = JSON.parse(fs.readFileSync(path.join(out, 'index-provincie.json'), 'utf8'));
  const city = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8'));
  const cityKeys = new Set(Object.keys(city.tiles));
  const only = new Set();
  for (const [k, t] of Object.entries(prov.tiles)) if (!k.startsWith('o') && !cityKeys.has(k) && t.src === 'pbf' && packs.has(packOf(t.i, t.j))) only.add(k); // (a tile of the old Ommeland data, src ommeland, stays as it is)
  const t0 = Date.now();
  const src = arg('src') ? path.resolve(arg('src')) : undefined;
  const built = P.buildProvince({ ...(src ? { src, extra: P.bufferDirs(src) } : null), cityKeys, cityCover: null, only, map: false, fillOld: false, viaducts: true, gidBase: GID_REBUILD });
  const deflate = (b) => new Uint8Array(zlib.deflateRawSync(b, { level: 9 }));
  const byPack = new Map();
  for (const [k, b] of built.blobs) {
    if (b.ov || !only.has(k)) continue;
    const pk = 'r' + packOf(b.i, b.j);
    (byPack.get(pk) || byPack.set(pk, []).get(pk)).push([k, b]);
  }
  let n = 0;
  for (const [name, entries] of [...byPack].sort()) {
    entries.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const parts = [];
    let off = 0;
    const meta = [];
    for (const [k, b] of entries) { const z = deflate(b.bytes); parts.push(z); meta.push([k, b, off, z.length]); off += z.length; }
    const all = new Uint8Array(off);
    let o = 0;
    for (const p of parts) { all.set(p, o); o += p.length; }
    const file = `${name}-${G.hash64(all).slice(0, 12)}.gdp`;
    fs.writeFileSync(path.join(out, file), all);
    prov.packs[name] = { file, size: all.length };
    for (const [k, b, off2, len] of meta) { prov.tiles[k] = { ...prov.tiles[k], i: b.i, j: b.j, pack: name, off: off2, len, raw: b.bytes.length, hash: G.hash64(b.bytes), flags: b.flags, n: b.n, maxH: b.maxH, src: b.src }; n++; }
  }
  // a tile of the set that the new build leaves empty keeps nothing of the old rows
  let emptied = 0;
  for (const k of only) if (!built.blobs.has(k) && prov.tiles[k]) { delete prov.tiles[k]; emptied++; console.log(`  leeg in de nieuwe bouw: ${k}`); }
  fs.writeFileSync(path.join(out, 'index-provincie.json'), JSON.stringify(prov));
  const d = built.stats.derived;
  console.log(`rebuild_packs: ${[...packs].join(' ')}: ${n} tegels opnieuw gebouwd${emptied ? `, ${emptied} leeg` : ''} in ${Math.round((Date.now() - t0) / 1000)} s -> ${out}`);
  console.log(`  water bij een kruising teruggesneden: ${d.junctionWater || 0} rijen`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
