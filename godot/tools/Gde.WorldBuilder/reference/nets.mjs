// Reference output for `verify-nets` (farprops.mjs and the build half of navgraph.js).
//   node nets.mjs <out.txt> [--roads=c0_0,c-1_0] <data/cache/province> [<data/cache/province-drenthe>]
// The far props come from every pack of the directories, the road edges and chains from the packs named by --roads.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as WB from '../../../../game/js/worldbuilder.js';
import { edgeRows, globalChains } from '../../../../game/js/navgraph.js';
import { collectFarNodes, finishFarProps } from '../../../../scripts/world/farprops.mjs';

const args = process.argv.slice(2);
const withRoads = (args.find((a) => a.startsWith('--roads=')) || '--roads=c0_0,c-1_0').slice(8).split(',');
const [out, ...dirs] = args.filter((a) => !a.startsWith('--'));
if (!out || !dirs.length) throw new Error('usage: node nets.mjs <out.txt> [--roads=packs] <province cache>...');
const fd = fs.openSync(out, 'w');
const line = (kind, v) => fs.writeSync(fd, `${kind}\t${typeof v === 'string' ? v : JSON.stringify(v)}\n`);

const far = { turbines: new Map(), towers: new Map(), lines: new Map() };
const roads = [];
for (const [at, dir] of dirs.entries())
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.json.gz')).sort()) {
    const { elements } = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, name))).toString('utf8'));
    if (!elements) continue;
    line('pack', `${at}/${name}`);
    collectFarNodes(elements, far);
    if (withRoads.includes(name.slice(0, -8)))
      for (const el of elements) for (const f of WB.fromOsm(el, { signs: true })) if (f.kind === 'roads') roads.push(f.row);
  }
for (const r of roads) line('road', r);
line('far', finishFarProps(far));
const edges = edgeRows(roads);
for (const e of edges) line('edge', e);
const chains = globalChains(roads);
for (const c of chains) line('chain', c);
line('counts', { edges: edges.length, chains: chains.length });
fs.closeSync(fd);
console.log(`${roads.length} roads, ${edges.length} edges, ${chains.length} chains, ${far.turbines.size} turbines, ${far.towers.size} towers`);
