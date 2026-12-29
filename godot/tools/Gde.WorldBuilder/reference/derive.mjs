// Reference output of the derivation per pack (package P5), for `verify-derive` (docs/GODOT-WERELDBOUW-CSHARP.md).
//   node derive.mjs <out dir> <cache dir> [<cache dir> ...] [--packs=0_0,1_0]
// The cache dirs are data/cache/province and its neighbours (province-drenthe); the 3D BAG is this repository's data/world.
// Per pack <out>/<pk>.in.jsonl.gz (the features before the derivation) and .out.jsonl.gz (after it); shared.json: the spans
// over the pack edges.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as WB from '../../../../game/js/worldbuilder.js';
import { refineByNeighbours } from '../../../../game/js/buildingtype.js';
import { features } from '../../../../scripts/world/build_corridor.mjs';
import { urbanFromGrid } from '../../../../scripts/world/build_province.mjs';
import { deriveFeatures, dropStaleBoxes } from '../../../../scripts/world/derive_tiles.mjs';
import { clearPackTrees } from '../../../../scripts/world/tegel_schoon.mjs';
import { loadProvinceBag, bagMatcher, monumentMatcher, dakkleurMatcher } from '../../../../scripts/world/bag3d.mjs';

const args = process.argv.slice(2);
const only = args
  .find((a) => a.startsWith('--packs='))
  ?.slice(8)
  .split(',');
const [out, ...dirs] = args.filter((a) => !a.startsWith('--'));
fs.mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const urban = read(path.join(dirs[0], 'province.json.gz')).urban;
for (const d of dirs.slice(1)) {
  const q = read(path.join(d, 'province.json.gz'));
  if (q.urban && urban) urban.cells = urban.cells.concat(q.urban.cells);
}
const urbanAt = urbanFromGrid(urban);
const ctx = {
  urbanAt,
  village: (x, y) => urbanAt(x, y) >= 0.5,
  bag3d: bagMatcher(loadProvinceBag()),
  monument: monumentMatcher(),
  dakkleur: dakkleurMatcher(),
  signs: true,
};
const names = new Set(dirs.flatMap((d) => fs.readdirSync(d).filter((f) => /^c-?\d+_-?\d+\.json\.gz$/.test(f))));
const packKey = (k) => {
  const [a, b] = k.split('_').map(Number);
  return a * 1000 + b;
};
const packs = [...names]
  .map((f) => f.slice(1, -8))
  .filter((p) => !only || only.includes(p))
  .sort((a, b) => packKey(a) - packKey(b));

const line = (f) =>
  JSON.stringify(
    f.line ? [f.kind, f.row, f.line] : f.kind === 'trees' ? [f.kind, [f.row[0], f.row[1]]] : [f.kind, f.row],
  );
const parse = (l) => {
  const [kind, row, ln] = JSON.parse(l);
  return ln ? { kind, row, line: ln } : { kind, row };
};

const save = (name, lines) =>
  fs.writeFileSync(path.join(out, `${name}.jsonl.gz`), zlib.gzipSync(lines.join('\n') + '\n', { level: 1 }));
const collect = new Map();
for (const pk of packs) {
  const els = [];
  for (const d of dirs) {
    const f = path.join(d, `c${pk}.json.gz`);
    if (fs.existsSync(f)) for (const el of read(f).elements) els.push(el);
  }
  const feats = features(els, ctx);
  refineByNeighbours(feats.filter((f) => f.kind === 'buildings').map((f) => f.row));
  WB.applyDuals(feats.filter((f) => f.kind === 'roads').map((f) => f.row));
  const input = feats.map(line);
  save(`${pk}.in`, input);
  deriveFeatures(input.map(parse), { share: { collect } });
  console.log(`${pk}: ${feats.length} features`);
}
const shared = new Map();
for (const [k, spans] of collect) {
  const seen = new Set();
  shared.set(
    k,
    spans.filter((q) => {
      const id = `${q.s0}|${q.s1}|${q.w}`;
      return !seen.has(id) && seen.add(id);
    }),
  );
}
fs.writeFileSync(path.join(out, 'shared.json'), JSON.stringify([...shared]));
for (const pk of packs) {
  const input = zlib
    .gunzipSync(fs.readFileSync(path.join(out, `${pk}.in.jsonl.gz`)))
    .toString('utf8')
    .split('\n')
    .filter(Boolean);
  const d = deriveFeatures(input.map(parse), { share: { shared } });
  const trees = { moved: 0, removed: 0 };
  const lines = clearPackTrees(d.feats, trees).map(line);
  const old = input.map(parse);
  const stale = dropStaleBoxes(old);
  save(`${pk}.out`, [JSON.stringify(['stats', d.stats, trees, stale]), ...lines]);
  console.log(`${pk}: ${JSON.stringify(d.stats)} trees ${trees.moved}/${trees.removed} stale ${stale}`);
}
