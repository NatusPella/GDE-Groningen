// What the JavaScript game makes of every building of some tiles, one JSON line per building, to hold the C# port of the
// interiors (tools/Gde.Baker/Interiors) against: `Gde.Baker interior-check <out>`. See docs/GODOT-INTERIEUR-CSHARP.md.
//
//   GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/interior-bake/trace.mjs --world=<the one world> --tiles=<key,...> --out=<file.jsonl>
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const arg = (k) => process.argv.find((x) => x.startsWith(`--${k}=`))?.slice(k.length + 3);
const WORLD = path.resolve(arg('world') || path.join(ROOT, 'godot/data/wereld'));
const INDEX = JSON.parse(fs.readFileSync(path.join(WORLD, 'index.json'), 'utf8'));
const at = (file) => import(pathToFileURL(path.join(ROOT, file)).href);

await at('scripts/node3d.mjs');
registerHooks({
  load(url, ctx, next) {
    const res = next(url, ctx);
    if (!url.endsWith('/game/js/interiorbuild3d.js')) return res;
    return { ...res, source: `${res.source.toString()}\nexport { DRAW as __DRAW, shade as __shade };\n` };
  },
});
const bake = await (await at('godot/tools/interior-bake/building.mjs')).create(ROOT, WORLD);
const frame = await at('game/js/interiorframe.js');
const { dressLayout } = await at('game/js/interiordressing.js');
const { facadeWindows } = await at('game/js/interiorgeom.js');
const { shopTypeFor, placePointFor } = await at('game/js/shopspots.js');
const flat = await at('game/js/interiorflat.js');

const out = fs.openSync(arg('out'), 'w');
const line = (o) => fs.writeSync(out, `${JSON.stringify(o)}\n`);
// the world for the places: where the data files are and which tiles are built from OSM
line({
  game: path.join(ROOT, 'game'),
  built: Object.entries(INDEX.tiles)
    .filter(([, t]) => t.flags & 4)
    .map(([k]) => k),
});

// the arithmetic first: sin, cos, atan2 and String(number), over the sizes the interiors use
let s = 1;
const next = () => {
  s = (s * 48271) % 2147483647;
  return s / 2147483647;
};
const math = [];
for (let i = 0; i < 20000; i++) {
  const x = (next() - 0.5) * 10 ** (Math.floor(next() * 12) - 4);
  const y = (next() - 0.5) * 100;
  math.push([x, y, Math.sin(x), Math.cos(x), Math.atan2(y, x), String(x), String(Math.round(x * 20) / 20)]);
}
line({ math });

let n = 0;
for (const key of arg('tiles').split(',')) {
  bake.tile(INDEX, key, {}, (b, spot, plan, record, before) => {
    const e = b.entrance;
    const row = {
      pts: b.pts,
      sd: b.sd ?? null,
      type: b.type ?? null,
      name: b.name ?? null,
      landmark: b.landmark ?? null,
      shopFront: b.shopFront?.type ?? null,
      h: b.h ?? 0,
      hm: b.hm ?? 0,
      lv: b.lv ?? 0,
      year: Number(b.year) || 0,
      vo: b.vo ?? 0,
      bk: b.bk ?? null,
      mon: !!b.mon,
      gid: b.gid ?? 0,
      hsrc: b.hsrc ?? null,
      hasHm: b.hm !== undefined,
      ug: b.ug ?? null,
      lift: b.lift ?? 0,
      her: !!b.her,
      tint: b.tint !== undefined,
      handMade: !!(b.rooms || b.interior),
      // h and hm as the tile has them, before the facade builder caps them
      cap: before,
    };
    let synth = null;
    if (n++ % 7 === 0) {
      synth = [
        frame.synthEntrance(b, false),
        frame.synthEntrance(b, true),
        frame.synthEntranceBest(b, { w: 6, d: 8 }, true),
      ].map(
        (en) =>
          en && { en, hall: frame.findHall(b.pts, frame.frameOf(en, en.c), { minW: 3, minD: 3, doorClear: 0.7 }) },
      );
    }
    // the small things of the ground floor, as interiorbuild3d.js asks for them
    let dress = null;
    if (plan.ok) {
      const wins = facadeWindows(plan.hall, plan.door, plan.windows, plan.doorC);
      const ctx = { kind: plan.kind, sub: plan.sub, seed: plan.seed >>> 0, era: plan.era || 0, wins };
      dress = {
        wins,
        levels: ['laag', 'middel', 'hoog'].map((detail) => dressLayout(plan.layout, { ...ctx, detail })),
      };
    }
    // the floors of a flat or an office and the homes behind their doors, in the order of building.mjs
    let floors = null;
    if (plan.ok && plan.flatFloors > 1) {
      floors = [];
      const n2 = Math.min(16, plan.flatFloors);
      for (let f = 1; f < n2; f++) {
        const up = flat.flatFloorPlan(plan, f, n2);
        floors.push(up);
        const doors = up?.layout.flat ? up.layout.flat.doors : [];
        for (const door of doors) floors.push(flat.apartmentPlan(plan, f, door, doors.length));
      }
      floors = floors.map((p) => p && { height: p.height, seed: p.seed, layout: p.layout });
    }
    line({
      b: row,
      floors,
      dress,
      // what the facade builder asks of the places (shopspots.js)
      shop: shopTypeFor(b.pts, e ?? null),
      place: placePointFor(b.pts),
      // false: the facade builder never ran (undefined); null: it drew no door
      entrance: e === undefined ? false : e,
      spot: spot ? { kind: spot.kind, sub: spot.sub ?? null } : null,
      synth,
      plan,
      record: record ? record.toString('base64') : null,
    });
  });
  console.error(`${key}: ${n} buildings`);
}
// the furniture of all these buildings, in the order the shapes were first asked for
line({ shapes: [...bake.shapes] });
fs.closeSync(out);
