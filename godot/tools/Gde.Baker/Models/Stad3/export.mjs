// Writes the outlines (stad3data.js) and measured volumes (stad3volumes.js) to stad3.json.gz next to this file, which the
// C# builder embeds (ADR 0116):  node export.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';

const js = (file) => import(new URL(`../../../../../game/js/landmarks/${file}`, import.meta.url).href);
const { STAD3 } = await js('stad3data.js');
const { STAD3_VOLUMES } = await js('stad3volumes.js');

const all = {};
for (const r of STAD3) {
  const v = STAD3_VOLUMES.find((q) => q.id === r.id);
  all[r.id] = {
    ring: r.ring,
    levels: v?.levels.map((l) => ({ h: l.h, open: l.open, rects: l.rects })),
    glass: v?.glass?.map((g) => ({ rect: g.rect, around: g.around })),
  };
}
fs.writeFileSync(new URL('stad3.json.gz', import.meta.url), zlib.gzipSync(JSON.stringify(all), { level: 9 }));
console.log(Object.keys(all).length);
