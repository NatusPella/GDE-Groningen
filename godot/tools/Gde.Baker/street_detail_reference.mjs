// Feeds game/js/streetdetail.js the rows of real tiles of a built world and writes per tile the input and the items, for
// the comparison with StreetDetail.cs (Gde.Baker compare-street-detail). The input is taken straight from the tiles, so
// both sides see exactly the same rows. Goes when game/js goes.
//   node street_detail_reference.mjs <built world directory> <output.jsonl> [every=12]
// Takes the built-up tiles of the city and every <every>th tile of the province.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [world, output, every = '12'] = process.argv.slice(2);
if (!world || !output) throw new Error('usage: node street_detail_reference.mjs <built world> <output.jsonl> [every]');
const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const { decodeBlob, SECTION, tileOrigin } = await js('gdt.js');
const { detailForTile } = await js('streetdetail.js');
const { initParkeerdata, automatenIn, PARK } = await js('parkeerdata.js');
const meters = new URL('../../../game/data/parkeren_groningen.json.gz', import.meta.url);
if (fs.existsSync(meters)) initParkeerdata(JSON.parse(zlib.gunzipSync(fs.readFileSync(meters))), null);

const entries = new Map(),
  city = new Set();
const files = new Map();
const file = (name) => files.get(name) ?? files.set(name, fs.readFileSync(path.join(world, name))).get(name);
for (const name of ['index.json', 'index-provincie.json']) {
  const index = JSON.parse(fs.readFileSync(path.join(world, name), 'utf8'));
  for (const [key, t] of Object.entries(index.tiles)) {
    if (name !== 'index.json' && t.in != null) continue;
    const at = `${t.i},${t.j}`;
    if (name === 'index.json' && index.cityTiles.map(String).includes(key)) city.add(at);
    if (!entries.has(at)) entries.set(at, { key, i: t.i, j: t.j, pack: index.packs[t.pack].file, off: t.off, len: t.len });
  }
}

const NAMES = new Map([
  [SECTION.ROADS, 'roads'],
  [SECTION.BUILDINGS, 'buildings'],
  [SECTION.WATER, 'water'],
  [SECTION.RAILS, 'rails'],
  [SECTION.TREES, 'trees'],
]);
const cache = new Map();
function tile(at) {
  let found = cache.get(at);
  if (found) return found;
  const e = entries.get(at);
  found = {};
  if (e) {
    const blob = decodeBlob(zlib.inflateRawSync(file(e.pack).subarray(e.off, e.off + e.len)), null, [SECTION.NAV]);
    for (const s of blob.sections) if (NAMES.has(s.type)) found[NAMES.get(s.type)] = s.rows;
  }
  if (cache.size > 60) cache.clear();
  cache.set(at, found);
  return found;
}

const all = [...entries.keys()].sort();
const chosen = all.filter((at, n) => city.has(at) || n % Number(every) === 0);
const out = fs.openSync(output, 'w');
for (const at of chosen) {
  const e = entries.get(at);
  const [x0, y0] = tileOrigin(e.i, e.j);
  // what lies within 120 m of the tile
  const near = (pts) => {
    let ax = Infinity,
      ay = Infinity,
      bx = -Infinity,
      by = -Infinity;
    for (const [x, y] of pts) {
      ax = Math.min(ax, x);
      ay = Math.min(ay, y);
      bx = Math.max(bx, x);
      by = Math.max(by, y);
    }
    return bx >= x0 - 120 && ax <= x0 + 1120 && by >= y0 - 120 && ay <= y0 + 1120;
  };
  const input = { roads: [], buildings: [], water: [], rails: [], trees: [] };
  for (let i = e.i - 1; i <= e.i + 1; i++) {
    for (let j = e.j - 1; j <= e.j + 1; j++) {
      const t = tile(`${i},${j}`);
      for (const r of t.roads ?? [])
        if (r.pts && near(r.pts))
          input.roads.push({ pts: r.pts, cat: r.cat, type: r.type, width: r.width, tunnel: r.tunnel });
      for (const b of t.buildings ?? [])
        if (b.pts && near(b.pts)) input.buildings.push({ pts: b.pts, h: b.h, kind: b.kind, type: b.type });
      for (const w of t.water ?? []) if (w.pts && near(w.pts)) input.water.push({ pts: w.pts });
      for (const r of t.rails ?? []) if (r.pts && near(r.pts)) input.rails.push({ pts: r.pts });
      for (const r of t.trees ?? []) if (r.p && i === e.i && j === e.j) input.trees.push(...r.p);
    }
  }
  // the functions get what the other side reads back from the JSON
  const text = JSON.stringify(input);
  const items = detailForTile({ x0, y0, size: 1000, ...JSON.parse(text) });
  const rest = JSON.stringify({
    key: e.key,
    x0,
    y0,
    meters: automatenIn(x0, y0, x0 + 1000, y0 + 1000).map((m) => [m.x, m.y]),
    realMeters: PARK.automaten.length > 0,
    items: items.map(({ k, x, y, a, s, h }) => ({ k, x, y, a, s, h })),
  });
  fs.writeSync(out, `${rest.slice(0, -1)},${text.slice(1)}\n`);
}
fs.closeSync(out);
console.log(`street detail reference: ${chosen.length} tiles`);
