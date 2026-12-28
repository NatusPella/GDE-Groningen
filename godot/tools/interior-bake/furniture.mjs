// The CC0 furniture of Quaternius (game/js/interiorprops_data.js) as data for the Godot game.
//   node godot/tools/interior-bake/furniture.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { INTERIOR_PROP_DATA } = await import(pathToFileURL(path.join(ROOT, 'game/js/interiorprops_data.js')).href);
// the kinds of the Godot planner that have a model
const KINDS = {
  table: 'keukentafel',
  chair: 'keukenstoel',
  sofa: 'zitbank',
  bed: 'bed',
  fridge: 'koelkast',
  wardrobe: 'kledingkast',
  plant: 'kamerplant',
  desk: 'bureau',
};
const out = {};
for (const [kind, name] of Object.entries(KINDS)) {
  const { palet, box, lod } = INTERIOR_PROP_DATA[name];
  out[kind] = { palette: palet, box, v: lod[0].v, t: lod[0].t, data: lod[0].b64 };
}
fs.writeFileSync(path.join(ROOT, 'godot/data-src/interiors/meubels.json'), JSON.stringify(out) + '\n');
