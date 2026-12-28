// halls.bin of the JavaScript game on its own, to hold the C# port against:
// `Gde.Baker halls <world> <out> <this halls.bin>`. See docs/GODOT-INTERIEUR-CSHARP.md.
//
//   GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/interior-bake/halls-ref.mjs --world=<the one world> --js-world=<built world> --out=<dir>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { bakeHalls } from './halls.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const arg = (k) => process.argv.find((x) => x.startsWith(`--${k}=`))?.slice(k.length + 3);
await import(pathToFileURL(path.join(ROOT, 'scripts/node3d.mjs')).href);
const world = path.resolve(arg('world'));
const index = JSON.parse(fs.readFileSync(path.join(world, 'index.json'), 'utf8'));
fs.mkdirSync(arg('out'), { recursive: true });
console.log(`${await bakeHalls(ROOT, world, path.resolve(arg('js-world')), index, path.resolve(arg('out')))} halls`);
process.exit(0);
