// Reference output for `verify-city-pack` (build and writeWorld of pack_tiles.mjs, with the GameMap derivation).
//   GDE_PROVINCE_SRC=<data/cache/province> GDE_DATA_ROOT=<folder with data/world> node citypack.mjs <dir>
// <dir>/data.json is the city after loadCityDataLaag (some minutes to make; delete it after a change of the build),
// <dir>/blobs the raw tiles and the global blob, <dir>/world what writeWorld makes of them.
import '../../../../scripts/node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  loadCityDataLaag,
  build,
  writeWorld,
  loadAttrs,
  loadTerrainRasters,
} from '../../../../scripts/world/pack_tiles.mjs';
import { GameMap } from '../../../../game/js/mapdata.js';

const dir = process.argv[2];
if (!dir) throw new Error('usage: node citypack.mjs <dir>');
fs.mkdirSync(path.join(dir, 'blobs'), { recursive: true });
const cache = path.join(dir, 'data.json');
if (!fs.existsSync(cache)) fs.writeFileSync(cache, JSON.stringify((await loadCityDataLaag()).data));
// read back, so both sides start from the same values
const data = JSON.parse(fs.readFileSync(cache, 'utf8'));
const root = process.env.GDE_DATA_ROOT || undefined;
const built = build({ map: new GameMap(data) }, loadAttrs(root), loadTerrainRasters(root));
writeWorld(path.join(dir, 'world'), built, new Set(built.blobs.keys()));
// writeWorld keeps the compressed packs; the raw blobs are what is compared
const index = JSON.parse(fs.readFileSync(path.join(dir, 'world/index.json'), 'utf8'));
const raw = (e) => {
  const file = fs.readFileSync(path.join(dir, 'world', index.packs[e.pack].file));
  return zlib.inflateRawSync(file.subarray(e.off, e.off + e.len));
};
for (const [key, e] of Object.entries(index.tiles)) fs.writeFileSync(path.join(dir, 'blobs', key + '.gdt'), raw(e));
fs.writeFileSync(path.join(dir, 'blobs/global.gdt'), raw(index.global));
console.log(`written ${Object.keys(index.tiles).length} tiles to ${dir}`);
