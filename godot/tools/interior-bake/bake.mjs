// Bakes the interiors of the JavaScript game for the Godot port: the planner, the furniture, the set dressing, the floors,
// the flats and the hand made halls of game/js run headlessly. Nothing is typed over; a change in the JavaScript game
// comes across by baking again.
//
//   GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/interior-bake/bake.mjs [--world=<world>] [--out=<dir>] [--jobs=4]
//     [--tiles=<key,...>] [--limit=<tiles>]
//
// Out: c_<tile>.gin and p_<tile>.gin (the buildings of a tile, gzip), shapes.bin (the furniture as boxes) and
// halls.bin (Forum, the churches, the station hall, the Groninger Museum, ...). Read by Gde.Simulation/Interiors/Baked.cs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { registerHooks } from 'node:module';
import { fork } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Writer } from './format.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const arg = (k, d = null) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const WORLD = path.resolve(arg('world', path.join(ROOT, 'godot/data/world')));
const OUT = path.resolve(arg('out', path.join(ROOT, 'godot/data/interiors')));
const PART = Number(arg('part', -1));
const JOBS = Number(arg('jobs', Math.max(1, Math.min(6, os.cpus().length - 2))));

const readIndex = (name) =>
  fs.existsSync(path.join(WORLD, name)) ? JSON.parse(fs.readFileSync(path.join(WORLD, name), 'utf8')) : null;
const cityIndex = readIndex('index.json');
const provinceIndex = readIndex('index-provincie.json');

// every tile once: the tiles of index.json, the rest of the province from index-provincie.json (the city wins, as in WorldIndex)
function work() {
  const only = arg('tiles') ? new Set(arg('tiles').split(',')) : null;
  const list = (cityIndex.cityTiles || []).map((k) => ['c', k]);
  for (const k of Object.keys(provinceIndex ? provinceIndex.tiles : {})) if (!cityIndex.tiles[k]) list.push(['p', k]);
  return list.filter(([, k]) => !only || only.has(k)).slice(0, Number(arg('limit', 1e9)));
}

async function main() {
  if (!cityIndex) throw new Error(`no index.json in ${WORLD}`);
  fs.mkdirSync(OUT, { recursive: true });
  if (PART >= 0) return worker();
  const t0 = Date.now();
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--jobs='));
  const parts = await Promise.all(
    Array.from(
      { length: JOBS },
      (_, i) =>
        new Promise((done, fail) => {
          const child = fork(fileURLToPath(import.meta.url), [...args, `--part=${i}`, `--jobs=${JOBS}`], {
            stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
            serialization: 'advanced',
          });
          let result = null;
          child.on('message', (m) => {
            result = m;
          });
          child.on('exit', (code) =>
            code === 0 && result ? done(result) : fail(new Error(`worker ${i} failed (${code})`)),
          );
        }),
    ),
  );

  const shapes = new Map(),
    counts = {};
  for (const p of parts) {
    for (const [k, v] of p.shapes) shapes.set(k, v);
    for (const [k, v] of Object.entries(p.counts)) counts[k] = (counts[k] || 0) + v;
  }
  const w = new Writer();
  w.u32(shapes.size);
  for (const [k, boxes] of [...shapes].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    w.u64(BigInt(k));
    w.u16(boxes.length);
    for (const b of boxes) {
      for (let i = 0; i < 6; i++) w.cm(b[i]);
      w.rgb(b[6]);
      w.u8(b[7]);
    }
  }
  fs.writeFileSync(path.join(OUT, 'shapes.bin'), zlib.gzipSync(w.done()));
  // the hand made halls need the whole city at once
  if (!arg('tiles') && !arg('limit'))
    counts.halls = await (await import('./halls.mjs')).bakeHalls(ROOT, WORLD, cityIndex, OUT);
  counts.shapes = shapes.size;
  counts.seconds = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(path.join(OUT, 'counts.json'), `${JSON.stringify(counts, null, 1)}\n`);
  console.log(counts);
}

async function worker() {
  await import(pathToFileURL(path.join(ROOT, 'scripts/node3d.mjs')).href);
  // the drawing table of the furniture is private to interiorbuild3d.js: add an export while loading
  registerHooks({
    load(url, ctx, next) {
      const res = next(url, ctx);
      if (!url.endsWith('/game/js/interiorbuild3d.js')) return res;
      return { ...res, source: `${res.source.toString()}\nexport { DRAW as __DRAW, shade as __shade };\n` };
    },
  });
  const bake = await (await import('./building.mjs')).create(ROOT, WORLD);
  const mine = work().filter((_, i) => i % JOBS === PART);
  const counts = {};
  let done = 0;
  for (const [layer, key] of mine) {
    const records = bake.tile(layer === 'c' ? cityIndex : provinceIndex, key, counts);
    const file = path.join(OUT, `${layer}_${key}.gin`);
    if (++done % 100 === 0)
      console.error(`  part ${PART}: ${done}/${mine.length} tiles, ${counts.enterable || 0} interiors`);
    // an empty file too: the game then knows this tile was baked and nothing in it can be entered
    const w = new Writer();
    w.u32(0x314e4947); // 'GIN1'
    w.u32(records.length);
    let off = 0;
    for (const [id, data] of records) {
      w.u64(id);
      w.u32(off);
      w.u32(data.length);
      off += data.length;
    }
    for (const [, data] of records) w.bytes(data);
    fs.writeFileSync(file, zlib.gzipSync(w.done(), { level: 6 }));
  }
  process.send({ shapes: [...bake.shapes], counts }, () => process.exit(0));
}

await main();
