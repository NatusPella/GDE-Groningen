// Freezes what the scenery bake needs from the JavaScript game and what does not depend on the world: the front of
// every traffic sign of the catalogue as flat triangles and texts, and the look and invented names of the shop types.
// The bake (Gde.Baker, SceneryExport.cs) only reads the two JSON files; run this again when the catalogue or the
// shop types of the JavaScript game change. Needs the vendored three.js.
//   node godot/data-src/scenery/export.mjs
import fs from 'node:fs';
import '../../../scripts/node3d.mjs';

const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const { SIGNS } = await js('roadsigns/catalog.js');
const { signCommands } = await js('roadsigns/draw.js');
const { signTextWidth } = await js('roadsigns/signfont.js');
const { WINKEL, SHOP_KINDS } = await js('winkelkit.js');
const { flatten } = await import('../../tools/Gde.Baker/sign_faces.mjs');
const { ShapeUtils, Vector2 } = await import('three');
const triangulate = (outer, holes) =>
  ShapeUtils.triangulateShape(
    outer.map((p) => new Vector2(...p)),
    holes.map((h) => h.map((p) => new Vector2(...p))),
  );

const catalog = {};
for (const c of SIGNS) {
  const { vh, cmds } = signCommands(c);
  catalog[c.id] = {
    shape: c.shape || '',
    w: c.w,
    h: c.h,
    ...flatten(cmds, c.w / 1000, vh, triangulate, signTextWidth),
  };
}
const kinds = SHOP_KINDS.map((k) => ({
  kind: k,
  sign: WINKEL[k].sign,
  awning: WINKEL[k].awning,
  outside: WINKEL[k].buiten,
  names: WINKEL[k].names,
}));
const out = (name, value) => fs.writeFileSync(new URL(name, import.meta.url), `${JSON.stringify(value)}\n`);
out('signs.json', catalog);
out('shop-kinds.json', kinds);
console.log(`${Object.keys(catalog).length} signs, ${kinds.length} shop types`);
