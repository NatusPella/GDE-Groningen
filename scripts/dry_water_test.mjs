// Water that must not be there: OSM's reflecting pool by the Grote Markt read as a pond (owner, 28-12), and dry
// (intermittent, seasonal) water in a game where it is always summer.
//   node scripts/dry_water_test.mjs                 the builder rule
//   GDE_WORLD=<built world> node ...                also: no water on the squares of that world
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fromOsm } from '../game/js/worldbuilder.js';
import { features } from './world/build_corridor.mjs';
import { decodeBlob, SECTION, tileIndexX, tileIndexY, tileKey } from '../game/js/gdt.js';

const g = [
  [53.2191, 6.5678],
  [53.2191, 6.5681],
  [53.2193, 6.5681],
  [53.2193, 6.5678],
  [53.2191, 6.5678],
];
const water = (rows) => rows.filter((f) => f.kind === 'water').length;
const way = (tags) => ({ type: 'way', id: 1, tags, g });
const relation = (tags) => ({
  type: 'relation',
  id: 2,
  tags: { type: 'multipolygon', ...tags },
  members: [{ role: 'outer', g }],
});

assert.equal(water(fromOsm(way({ natural: 'water', water: 'pond' }))), 1);
for (const dry of [{ water: 'reflecting_pool' }, { intermittent: 'yes' }, { seasonal: 'yes' }]) {
  const tags = { natural: 'water', ...dry };
  assert.equal(water(fromOsm(way(tags))), 0, JSON.stringify(dry));
  assert.equal(water(features([relation(tags)], {})), 0, 'relation ' + JSON.stringify(dry));
}
assert.equal(water(features([relation({ natural: 'water' })], {})), 1);

// world frame points on squares and pavement: the Grote Markt (west, middle, the former pool), the Vismarkt
const DRY = [
  [100.6, 76.2],
  [162.8, 76.2],
  [182, 46],
  [172, 50],
  [21.2, 245.6],
];
const world = process.env.GDE_WORLD;
if (world) {
  const index = JSON.parse(fs.readFileSync(path.join(world, 'index.json')));
  const inside = (r, x, y) =>
    r.reduce((c, a, i) => {
      const b = r[(i + r.length - 1) % r.length];
      return a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0] ? !c : c;
    }, false);
  for (const [x, y] of DRY) {
    const t = index.tiles[tileKey(tileIndexX(x), tileIndexY(y))];
    const file = fs.readFileSync(path.join(world, index.packs[t.pack].file)).subarray(t.off, t.off + t.len);
    const blob = file[0] === 0x1f ? zlib.gunzipSync(file) : file[0] === 0x47 ? file : zlib.inflateRawSync(file);
    const rows =
      Object.values(decodeBlob(new Uint8Array(blob)).sections).find((s) => s.type === SECTION.WATER)?.rows || [];
    const wet = rows.find((w) => inside(w.pts, x, y));
    assert.ok(!wet, `water (${wet?.kind}, gid ${wet?.gid}) on dry ground at ${x}, ${y}: build the world again`);
  }
  console.log('dry_water: the squares of the built world are dry');
}
console.log('dry_water OK');
