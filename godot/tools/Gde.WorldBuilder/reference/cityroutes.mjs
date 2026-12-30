// Reference output for `verify-city-routes`: cityroutes.mjs on a built world's province layer, the rail lines on the
// city's rows of reference/city.mjs (with a made-up "inside" strip so both kinds of cutting happen).
//   node cityroutes.mjs <built world> <dir>/city.txt <dir>/routes.txt
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { bakeCityRoutes, railLines } from '../../../../scripts/world/cityroutes.mjs';

const [world, cityText, out] = process.argv.slice(2);
if (!world || !cityText || !out) throw new Error('usage: node cityroutes.mjs <world> <city.txt> <out>');
const index = JSON.parse(fs.readFileSync(path.join(world, 'index-provincie.json'), 'utf8'));
const global = { stations: index.global.stations, routes: index.global.routes };
const rows = [],
  cityRails = [];
for await (const line of readline.createInterface({ input: fs.createReadStream(cityText), crlfDelay: Infinity })) {
  const tab = line.indexOf('\t'),
    tag = line.slice(0, tab);
  if (tag === 'profile.rails') rows.push({ pts: JSON.parse(line.slice(tab + 1)).pts });
  if (tag === 'rail.rails') cityRails.push({ pts: JSON.parse(line.slice(tab + 1)).pts });
}
// half the city's track stands in for the city's own, so the other rows are cut against it
const own = cityRails.filter((_, i) => i % 2 === 0);
const lines = {
  global,
  province: bakeCityRoutes(global, { province: true }),
  strip: bakeCityRoutes(global, {}),
  cityRails: own,
  rows,
  rails: railLines(
    rows,
    (x) => x > -500 && x < 500,
    own.map((r) => r.pts),
  ),
};
fs.writeFileSync(
  out,
  Object.entries(lines)
    .map(([k, v]) => `${k}\t${JSON.stringify(v)}`)
    .join('\n') + '\n',
);
console.log(`${lines.rails.length} rail lines -> ${out}`);
