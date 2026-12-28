// The first step of the bake (ADR 0111): there is one world. The build of the JavaScript game writes it as two indices
// (the pinned tiles and the province layer); this merges them into one index.json in the output folder, with the packs
// and the data files next to it, and gives the pinned tiles the same ground colour from the aerial photo as all other
// tiles (scripts/world/groundcolor_bake.mjs), on the copy. The source world is only read.
//
//   node godot/tools/Gde.Baker/world_export.mjs <built world of the JavaScript game> <output folder>
//
// The ground colour needs the photo cache (data/cache/luchtfoto, or GDE_AERIAL_DIR) and takes the road surface from the
// BGT cache (data/cache/bgt, GDE_BGT_DIR) when it is there; both are looked for in the repository of the source world
// and in this one.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as G from '../../../game/js/gdt.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [source, output] = process.argv.slice(2).map((p) => path.resolve(p));
if (!source || !output) throw new Error('usage: node world_export.mjs <built world> <output folder>');
if (source === output) throw new Error('the output folder must not be the source world');

const json = (dir, name) => {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) throw new Error(`incomplete world: ${file} is missing`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};
const own = json(source, 'index.json');
const land = json(source, 'index-provincie.json');

// the built world keeps what the pinned tiles cover as empty entries of the province layer: they add nothing
const landTiles = Object.entries(land.tiles).filter(([, t]) => !t.in);
const taken = new Set(Object.values(own.tiles).map((t) => `${t.i},${t.j}`));
for (const [key, t] of landTiles) {
  if (taken.has(`${t.i},${t.j}`))
    throw new Error(`tile ${key} is in both layers: build the world again (desktop/build.mjs)`);
}
const used = (index, tiles) => {
  const names = new Set(tiles.map((t) => t.pack));
  if (index.global?.pack) names.add(index.global.pack);
  return Object.fromEntries([...names].sort().map((n) => [n, index.packs[n]]));
};

fs.mkdirSync(output, { recursive: true });
const copy = (name) =>
  fs.cpSync(path.join(source, name), path.join(output, name), { recursive: true, dereference: true });
for (const p of Object.values(used(own, Object.values(own.tiles)))) copy(p.file);
for (const p of Object.values(
  used(
    land,
    landTiles.map(([, t]) => t),
  ),
))
  copy(p.file);
for (const name of fs.readdirSync(source)) {
  // the other indices and their packs are not part of the one world
  if (name.endsWith('.gdp') || name.startsWith('index') || name === 'corridor-land.json') continue;
  copy(name);
}
// the fuel stations: the terrain reads them with the world
fs.copyFileSync(path.join(ROOT, 'game', 'facilities.json'), path.join(output, 'facilities.json'));

// ---------------------------------------------------------------- the same ground colour everywhere

fs.writeFileSync(path.join(output, 'index.json'), JSON.stringify(own));

const readTile = (index, t) => {
  const bytes = Buffer.alloc(t.len);
  const fd = fs.openSync(path.join(output, index.packs[t.pack].file), 'r');
  fs.readSync(fd, bytes, 0, t.len, t.off);
  fs.closeSync(fd);
  return G.decodeBlob(new Uint8Array(zlib.inflateRawSync(bytes)));
};
const hasColour = (tile) => tile.sections.some((s) => s.type === G.SECTION.BLOB && s.name === 'gk1');

if (land.global?.groundColor) {
  // git worktree of the source: <repo>/desktop/build/game/world
  const repos = [path.resolve(source, '..', '..', '..', '..'), ROOT];
  const cache = (name) => repos.map((r) => path.join(r, 'data', 'cache', name)).find((d) => fs.existsSync(d));
  if (!process.env.GDE_AERIAL_DIR && cache('luchtfoto')) process.env.GDE_AERIAL_DIR = cache('luchtfoto');
  if (!process.env.GDE_BGT_DIR && cache('bgt')) process.env.GDE_BGT_DIR = cache('bgt');
  process.env.GDE_GROUNDCOLOR_CACHE ||= path.join(ROOT, 'data', 'cache', 'groundcolor');
  // a tile without land is sea
  const without = () => {
    const index = json(output, 'index.json');
    return Object.keys(index.tiles).filter(
      (k) => index.tiles[k].flags & 1 && !hasColour(readTile(index, index.tiles[k])),
    );
  };
  const missing = without();
  if (missing.length) {
    const { bakeWorld } = await import('../../../scripts/world/groundcolor_bake.mjs');
    await bakeWorld(output, { tiles: new Set(missing), city: true });
    const left = without();
    if (left.length) {
      throw new Error(
        `no ground colour for ${left.length} tiles (${left.slice(0, 5).join(', ')}): ` +
          'the aerial photo cache is missing, set GDE_AERIAL_DIR',
      );
    }
    console.log(`world: ground colour added to ${missing.length} tiles`);
  }
}

// ---------------------------------------------------------------- one index

const merged = json(output, 'index.json');
const tiles = { ...merged.tiles, ...Object.fromEntries(landTiles) };
const { pack, off, len, raw, hash } = merged.global;
const global = { ...land.global, pack, off, len, raw, hash };
for (const key of ['city', 'overlays', 'missing', 'empty']) delete global[key];
const { format, builder, frame, tileM, grid, rdTile0, pois } = merged;
const packs = {
  ...used(merged, Object.values(merged.tiles)),
  ...used(
    land,
    landTiles.map(([, t]) => t),
  ),
};
// packs that the ground colour step has replaced stay behind on disk otherwise
const keep = new Set(Object.values(packs).map((p) => p.file));
for (const name of fs.readdirSync(output))
  if (name.endsWith('.gdp') && !keep.has(name)) fs.rmSync(path.join(output, name));
fs.writeFileSync(
  path.join(output, 'index.json'),
  JSON.stringify({ format, builder, frame, tileM, grid, rdTile0, pois, packs, tiles, global }),
);
console.log(`world: ${Object.keys(tiles).length} tiles in one index`);
