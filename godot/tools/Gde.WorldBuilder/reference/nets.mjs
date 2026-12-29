// Reference output for `verify-nets` (farprops.mjs and the build half of navgraph.js).
//   node nets.mjs <out.txt> [--roads=c0_0,c-1_0] <data/cache/province> [<data/cache/province-drenthe>]
// The far props come from every pack of the directories, the road edges and chains from the packs named by --roads.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as WB from '../../../../game/js/worldbuilder.js';
import { edgeRows, globalChains } from '../../../../game/js/navgraph.js';
import { collectFarNodes, finishFarProps } from '../../../../scripts/world/farprops.mjs';
import { edgeFromOsm } from '../../../../game/js/worldedge.js';
import { railLines } from '../../../../scripts/world/cityroutes.mjs';
import { borderLines, simplify } from '../../../../scripts/world/build_province.mjs';
import { wgsToWorld } from '../../../../game/js/rdnew.js';

const args = process.argv.slice(2);
const withRoads = (args.find((a) => a.startsWith('--roads=')) || '--roads=c0_0,c-1_0').slice(8).split(',');
const [out, ...dirs] = args.filter((a) => !a.startsWith('--'));
if (!out || !dirs.length) throw new Error('usage: node nets.mjs <out.txt> [--roads=packs] <province cache>...');
const fd = fs.openSync(out, 'w');
const line = (kind, v) => fs.writeSync(fd, `${kind}\t${typeof v === 'string' ? v : JSON.stringify(v)}\n`);

const far = { turbines: new Map(), towers: new Map(), lines: new Map() };
const roads = [];
const rails = [];
const coast = new Map();
for (const [at, dir] of dirs.entries())
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.json.gz')).sort()) {
    const { elements } = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, name))).toString('utf8'));
    if (!elements) continue;
    line('pack', `${at}/${name}`);
    collectFarNodes(elements, far);
    for (const el of elements) if (el.tags && el.tags.natural === 'coastline' && el.g && !coast.has(el.id)) coast.set(el.id, el);
    if (withRoads.includes(name.slice(0, -8)))
      for (const el of elements) for (const f of WB.fromOsm(el, { signs: true })) {
          if (f.kind === 'roads') roads.push(f.row);
          if (f.kind === 'rails') rails.push(f.row);
        }
  }
for (const r of roads) line('road', r);
line('far', finishFarProps(far));
const edges = edgeRows(roads);
for (const e of edges) line('edge', e);
const chains = globalChains(roads);
for (const c of chains) line('chain', c);
line('counts', { edges: edges.length, chains: chains.length });
const r1 = (v) => Math.round(v * 10) / 10;
const edge = edgeFromOsm([...coast.values()], (la, lo) => wgsToWorld(la, lo).map(r1));
for (const c of edge.coast) line('coast', { ...c, pts: simplify(c.pts, 5) });
const province = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dirs[0], 'province.json.gz'))).toString('utf8'));
for (const b of borderLines(province, 2500)) line('border', b);
for (const r of rails) line('rail', r);
// the city's cover and track are made up here: a disc, and every 7th way standing in for its own rails
const inside = (x, y) => Math.hypot(x, y) < 2500;
for (const l of railLines(rails, inside, rails.filter((_, i) => i % 7 === 0).map((r) => r.pts))) line('railline', l);
line('totals', { coast: edge.coast.length, rails: rails.length });
fs.closeSync(fd);
console.log(`${roads.length} roads, ${edges.length} edges, ${chains.length} chains, ${far.turbines.size} turbines, ${far.towers.size} towers`);
