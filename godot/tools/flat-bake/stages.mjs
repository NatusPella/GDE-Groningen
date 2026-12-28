// Which stage of which mission is played in a room (game/js/missions*.js `set`), found in the converted story by the
// text of its label: godot/data-src/home/stages.json, "M03:2": "loket". Run after tools/story/convert.mjs:
//   node godot/tools/flat-bake/stages.mjs
import fs from 'node:fs';
import { register } from 'node:module';

register('../story/stub-hook.mjs', import.meta.url);
const root = new URL('../../../', import.meta.url);
const load = (name) => import(new URL(`game/js/${name}.js`, root));
const json = (path) => JSON.parse(fs.readFileSync(new URL(path, root)));
const nieuw = await load('missions_nieuw');
const defs = await load('missions_defs');
const spot = (x, y) => ({ x, y, road: null });
const world = { map: { graph: null, spawnZ: () => 0 }, walk: spot, drive: spot };
const list = [
  ...defs.buildDefsVoorMuseum(world),
  ...defs.buildDefsNaMuseum(world),
  ...nieuw.buildNieuwDefs({ ...world, models: {} }),
];
nieuw.applyNieuw(list);
const texts = json('godot/text/story.nl.json');
const steps = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => json(`godot/data-src/story/act${n}.json`).steps);

const out = {};
for (const def of list) {
  const step = steps.find((s) => texts[s.title] === def.label);
  for (const stage of def.stages ?? []) {
    if (!stage.set) continue;
    const found = step?.stages.map((g, i) => [g, i]).filter(([g]) => texts[g.label] === stage.label);
    if (!found?.length) throw new Error(`${def.label}: no stage "${stage.label}" in the story`);
    for (const [, i] of found)
      out[`${step.id}:${i}`] = stage.setVariant ? `${stage.set}.${stage.setVariant}` : stage.set;
  }
}
fs.writeFileSync(new URL('godot/data-src/home/stages.json', root), `${JSON.stringify(out)}\n`);
console.log(out);
