// Reference output for `verify-trees` (builderhooks.js greeneryHook, greenery.js, treeplacement.js, canopy_trees.mjs,
// greenery.mjs gameplayClearings).
//   node trees.mjs canopy <out.jsonl> <data/world/ahn_chm>                  every tile of the model: a hash of its crowns
//   node trees.mjs hook <out.jsonl> <pack.json.gz> <data/world/ahn_chm>     the hook over the 1 km tiles of one pack
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import '../../../../scripts/node3d.mjs';
import * as WB from '../../../../game/js/worldbuilder.js';
import * as G from '../../../../game/js/gdt.js';
import { greeneryHook, setGreeneryContext } from '../../../../game/js/builderhooks.js';
import { loadCanopyModel } from '../../../../scripts/world/canopy_trees.mjs';
import { gameplayClearings } from '../../../../scripts/world/greenery.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const [mode, out, ...rest] = process.argv.slice(2);
const lines = [];

if (mode === 'canopy') {
  const [dir] = rest;
  const model = loadCanopyModel(G.tileKey, dir);
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  for (const key of Object.keys(index.tiles).sort()) {
    const [a, b] = key.split('_').map(Number);
    const c = model.crownsFor(a - G.RD_TILE_X0, G.RD_TILE_Y0 - b);
    lines.push(JSON.stringify([key, c && c.length, c && G.hash64(new TextEncoder().encode(JSON.stringify(c)))]));
  }
  console.log(`${model.stats.tiles} tiles, ${model.stats.crowns} crowns`);
} else if (mode === 'hook') {
  const [packFile, chm] = rest;
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/stad.json'), 'utf8')).meta || {};
  const clearings = await gameplayClearings({ meta });
  lines.push(JSON.stringify(['clearings', clearings.lines, clearings.circles]));
  const feats = [];
  for (const el of JSON.parse(zlib.gunzipSync(fs.readFileSync(packFile)).toString('utf8')).elements)
    feats.push(...WB.fromOsm(el, { signs: true }));
  const tiles = new Map();
  const tileOf = (i, j) => {
    const k = G.tileKey(i, j);
    if (!tiles.has(k))
      tiles.set(k, {
        i,
        j,
        water: [],
        green: [],
        roads: [],
        rails: [],
        buildings: [],
        edgeBuildings: [],
        groves: [],
        trees: [],
      });
    return tiles.get(k);
  };
  for (const f of feats) {
    let bb,
      mid = null;
    if (f.kind === 'trees') bb = [f.row[0], f.row[1], f.row[0], f.row[1]];
    else if (['water', 'green', 'roads', 'rails', 'groves', 'buildings'].includes(f.kind)) {
      let a = Infinity,
        b = Infinity,
        c = -Infinity,
        d = -Infinity;
      for (const p of f.row.pts) {
        if (p[0] < a) a = p[0];
        if (p[1] < b) b = p[1];
        if (p[0] > c) c = p[0];
        if (p[1] > d) d = p[1];
      }
      bb = [a, b, c, d];
      if (f.kind === 'buildings') {
        let x = 0,
          y = 0;
        const P = f.row.pts,
          n = P.length - 1;
        for (let q = 0; q < n; q++) {
          x += P[q][0];
          y += P[q][1];
        }
        mid = G.tileKey(...G.tileIndexOf(x / n, y / n));
      }
    } else continue;
    const [i0, j0] = G.tileIndexOf(bb[0], bb[1]),
      [i1, j1] = G.tileIndexOf(bb[2], bb[3]);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const kind = f.kind === 'buildings' && G.tileKey(i, j) !== mid ? 'edgeBuildings' : f.kind;
        tileOf(i, j)[kind].push(f.row);
      }
  }
  const model = loadCanopyModel(G.tileKey, chm);
  // the three ways the build calls the hook: with the canopy model, without it (the area rules), and for the city layer
  const variants = [
    { crownsFor: model.crownsFor, city: false },
    { crownsFor: null, city: false },
    { crownsFor: model.crownsFor, city: true },
  ];
  const coverAt = (x, y) => (Math.floor(x / 90) + Math.floor(y / 90)) % 6 === 0;
  let n = 0,
    total = 0;
  for (const t of tiles.values()) {
    const [x0, y0] = G.tileOrigin(t.i, t.j);
    const flags = n % 5 === 4 ? 64 : 0;
    for (let v = 0; v < variants.length; v++) {
      setGreeneryContext({ ...variants[v], coverAt, clearings });
      const trees = t.trees.map((r) => {
        const c = [r[0], r[1]];
        if (r.rowSeed !== undefined) c.rowSeed = r.rowSeed;
        if (r.tags) c.tags = r.tags;
        return c;
      });
      greeneryHook({ ...t, trees, tile: { i: t.i, j: t.j, flags, x0, y0, size: G.TILE_M } });
      total += trees.length;
      lines.push(JSON.stringify(['tile', G.tileKey(t.i, t.j), v, trees.length]));
      for (const r of trees)
        lines.push(JSON.stringify([r[0], r[1], r[2] ?? null, r[3] ?? null, r[4] ?? null, r.gid ?? null]));
    }
    n++;
  }
  console.log(`${tiles.size} tiles, ${total} trees`);
} else throw new Error('mode: canopy | hook');
fs.writeFileSync(out, lines.join('\n') + '\n');
