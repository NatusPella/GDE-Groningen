// Reference output for `verify-province-map`: the city's rows of reference/city.mjs painted and cut by province_map.mjs.
//   node province_map.mjs <dir>/city.txt <dir>/map
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Raster, paint, writePyramid } from '../../../../scripts/world/province_map.mjs';

const [cityText, out] = process.argv.slice(2);
if (!cityText || !out) throw new Error('usage: node province_map.mjs <city.txt> <out>');
const rows = {};
for await (const line of readline.createInterface({ input: fs.createReadStream(cityText), crlfDelay: Infinity })) {
  const tab = line.indexOf('\t'),
    tag = line.slice(0, tab);
  if (tag === 'data' || tag === 'wegen') rows[tag] = JSON.parse(line.slice(tab + 1));
  if (rows.data && rows.wegen) break;
}
const { data, wegen } = rows;
const feats = [
  ...data.green.map((row) => ({ kind: 'green', row })),
  ...data.water.map((row) => ({ kind: 'water', row })),
  ...data.buildings.map((row) => ({ kind: 'buildings', row })),
  ...wegen.roads.map((row) => ({ kind: 'roads', row })),
];
const b = data.meta.bounds;
const R = new Raster(b[0], b[1], Math.ceil((b[2] - b[0]) / 8), Math.ceil((b[3] - b[1]) / 8), 8);
paint(R, feats, [b[0] + 100, b[1] + 100, b[2] - 100, b[3] - 100]);
fs.mkdirSync(out, { recursive: true });
const { meta } = writePyramid(R, out);
fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta));
console.log(`${feats.length} features -> ${out}`);
