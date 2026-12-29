// Runs the JavaScript game's own rules for the street furniture and writes the result for the baker (format:
// Scenery.cs). The traffic signs, place name boards, decor of the fortress town, shops, sign faces, signposts and
// marinas the baker makes itself (SignExport.cs, SceneryExport.cs).
//   node scenery_export.mjs <built world directory> <output file>
// Needs the vendored three.js (desktop/vendor-cache, or GDE_VENDOR_CACHE).
import fs from 'node:fs';
import path from 'node:path';
import '../../../scripts/node3d.mjs';

const [world, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!world || !output) throw new Error('usage: node scenery_export.mjs <built world directory> <output file>');
process.env.GAME_WORLD = path.resolve(world);
delete process.env.GDE_GAME_DIR;
delete process.env.GDE_PREBUILT_WORLD;

const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const { loadGameWorld } = await import('../../../scripts/worldload.mjs');
const T = await loadGameWorld();
if (!T) throw new Error(`no province world in ${world}`);
const map = T.world.map || T.world;

const { tileIndexOf, tileKey } = await js('gdt.js');
const { initFacilities, initShopPlaces } = await js('facilities.js');
const { streetLayout } = await import('./street_export.mjs');
const json = (file) => JSON.parse(fs.readFileSync(new URL(`../../../game/${file}`, import.meta.url), 'utf8'));
// the street furniture looks at the shops and other facilities (containers, bike racks): they have to be loaded
initFacilities(map, json('facilities.json'));
initShopPlaces(map, json('shopplaces.json'));
// the level crossings of the province are in the land file, which the game adds to the map at run time
// (corridorrail.js): without them only the crossings of the city get J10 and the countdown markers (#1714)
const own = map.levelCrossings || [];
const all = own.concat(
  (T.land?.levelCrossings || []).filter((c) => !own.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 30)),
);
// signs for motor traffic only: a cycle path beside the road would double every post
map.levelCrossings = all.map((c) => ({
  ...c,
  roads: (c.roads || []).filter((r) => r.cat !== 'cycle' && r.cat !== 'foot'),
}));

const street = await streetLayout(map);

// Blocks of tiles, each with a margin loaded round it: the whole province does not fit in memory at once
const BLOCK = 6;
const blocks = new Map();
for (const t of Object.values(T.index.tiles)) {
  const key = `${Math.floor(t.i / BLOCK)},${Math.floor(t.j / BLOCK)}`;
  if (!blocks.has(key)) blocks.set(key, [Math.floor(t.i / BLOCK), Math.floor(t.j / BLOCK)]);
}

let done = 0;
for (const [bi, bj] of blocks.values()) {
  const keys = [];
  for (let i = bi * BLOCK - 1; i <= (bi + 1) * BLOCK; i++) {
    for (let j = bj * BLOCK - 1; j <= (bj + 1) * BLOCK; j++) if (T.store.has(tileKey(i, j))) keys.push(tileKey(i, j));
  }
  for (const k of keys) T.store.pin(k);
  await Promise.all(keys.map((k) => T.store.request(k, { priority: -1 })));
  T.world.tileQueue.run(1e9);

  for (let i = bi * BLOCK; i < (bi + 1) * BLOCK; i++) {
    for (let j = bj * BLOCK; j < (bj + 1) * BLOCK; j++) {
      const key = tileKey(i, j);
      if (T.store.has(key)) street.tile(i, j);
    }
  }
  for (const k of keys) T.store.unpin(k);
  if (++done % 20 === 0) console.error(`scenery export: ${done}/${blocks.size} blocks`);
}

const laid = street.finish();
// the street records can run into millions: a binary file beside the JSON
fs.writeFileSync(`${output}.street`, laid.data);
fs.writeFileSync(output, JSON.stringify({ streetKinds: laid.kinds, works: laid.works }));
console.log(JSON.stringify({ street: laid.counts }));
process.exit(0);
