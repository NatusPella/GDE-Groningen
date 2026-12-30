// Reference output for `verify-corridor`: the strip's tiles with their pack and source.
//   node corridor.mjs <repo with data/> <out.txt>
import fs from 'node:fs';
import { loadPlaces, corridorTiles, tileSources, packOf } from '../../../../scripts/world/corridor.mjs';

const [root, out] = process.argv.slice(2);
if (!root || !out) throw new Error('usage: node corridor.mjs <repo> <out>');
const { keys, tiles } = corridorTiles(loadPlaces(root));
const source = tileSources(root);
fs.writeFileSync(
  out,
  keys
    .map((k) => {
      const t = tiles.get(k);
      return `${k} ${packOf(t.i, t.j)} ${source(t.i, t.j) || 'none'}`;
    })
    .join('\n') + '\n',
);
console.log(`${keys.length} tiles -> ${out}`);
