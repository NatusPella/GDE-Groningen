// Reference output for `verify-water` (waterlevels.js, waterindex.js), over one pack of the province caches.
//   node water.mjs <out.jsonl> <province.json.gz> <pack.json.gz>
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as WB from '../../../../game/js/worldbuilder.js';
import {
  annotateCityWater,
  annotateProvinceWater,
  repairRibbonRing,
  waterPolyIn,
} from '../../../../game/js/waterlevels.js';
import { createWaterIndex } from '../../../../game/js/waterindex.js';
import { tileIndexOf } from '../../../../game/js/gdt.js';
import { wgsToWorld } from '../../../../game/js/rdnew.js';

const [out, provinceFile, packFile] = process.argv.slice(2);
const read = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const urban = read(provinceFile).urban;
const cell = (urban && urban.cell) || 120;
const grid = new Map();
for (const [i, j, c] of (urban && urban.cells) || []) grid.set(i * 100003 + j, c);
const urbanAt = (x, y) => {
  let n = 0;
  const cx = Math.floor(x / cell),
    cy = Math.floor(y / cell);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += grid.get((cx + i) * 100003 + cy + j) || 0;
  return Math.min(1, n / 45);
};
const village = (x, y) => urbanAt(x, y) >= 0.5;
const els = read(packFile).elements;
const feats = [];
for (const el of els) feats.push(...WB.fromOsm(el, { urbanAt, village, signs: true }));
const water = feats.filter((f) => f.kind === 'water').map((f) => f.row);
const roads = feats.filter((f) => f.kind === 'roads').map((f) => f.row);
// the pack's locks (build_province.mjs), and made-up ones on the water so that chambers occur everywhere
const locks = [];
for (const el of els) {
  const t = el.tags || {};
  if (el.type === 'way' && el.g && el.g.length > 1 && (t.waterway === 'lock_gate' || t.lock === 'yes')) {
    const m = el.g[Math.floor(el.g.length / 2)],
      [x, y] = wgsToWorld(m[0], m[1]);
    locks.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  }
}
water.forEach((w, n) => {
  if (n % 25 === 3) locks.push({ x: w.pts[0][0] + 2, y: w.pts[0][1] + 2 });
});
const copy = (w) => ({ ...w, flat: true });
const lines = [JSON.stringify(['locks', locks])];

const province = water.map(copy);
const pr = annotateProvinceWater(province, { base: 7, village, locks });
lines.push(JSON.stringify(['province', pr.bodies]));
for (const r of province) lines.push(JSON.stringify(r));

// the city profile, with some rows twice (a polygon over a pack edge)
const city = water.map(copy).concat(water.filter((w, n) => n % 7 === 0).map(copy));
const focus = (x, y) => {
  const [i, j] = tileIndexOf(x, y);
  return (i + j) % 2 === 0;
};
const cr = annotateCityWater(city, { base: 3, village, locks, focus, roads });
lines.push(JSON.stringify(['city', cr.bodies]));
for (const r of city) lines.push(JSON.stringify(r));

// ribbons along the roads, sharp bends and all
let repaired = 0;
for (let n = 0; n < roads.length; n++) {
  const P = roads[n].pts,
    half = 2 + (n % 5) * 3;
  if (P.length < 3) continue;
  const L = [],
    R = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(P.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / len) * half,
      ny = ((b[0] - a[0]) / len) * half;
    L.push([P[i][0] + nx, P[i][1] + ny]);
    R.push([P[i][0] - nx, P[i][1] - ny]);
  }
  const ring = [...L, ...R.reverse()];
  ring.push(ring[0]);
  const fixed = repairRibbonRing(ring);
  if (fixed !== ring) {
    repaired++;
    lines.push(JSON.stringify(['ring', n, fixed]));
  }
}

// the edge index and the polygon lookup over the province rows, some of them as gap patches
const rows = province.map((w, n) => (n % 5 === 0 ? { ...w, seam: true } : w));
const idx = createWaterIndex(rows);
let shore = 0;
for (let i = 0; i < idx.count; i++) shore += idx.shore[i];
lines.push(
  JSON.stringify([
    'index',
    idx.count,
    shore,
    idx.welds,
    Array.from(idx.shore).join(''),
    Array.from(idx.weld).reduce((s, v) => s + v, 0),
  ]),
);
const near = new Map();
rows.forEach((w) => {
  for (let k = 0; k < w.pts.length; k += 9) {
    for (const [dx, dy] of [
      [1.3, 0.7],
      [-2.1, -1.9],
    ]) {
      const x = w.pts[k][0] + dx,
        y = w.pts[k][1] + dy;
      const s = idx.nearestShore(x, y, 40);
      const hit = waterPolyIn(rows, x, y);
      if (!near.has(hit)) near.set(hit, hit ? rows.indexOf(hit) : -1);
      lines.push(
        JSON.stringify([
          x,
          y,
          idx.inWater(x, y),
          s.d,
          s.i,
          s.i >= 0 ? s.tx : 1,
          s.i >= 0 ? s.ty : 0,
          idx.rayDist(x, y, 0.6, 0.8, 60),
          near.get(hit),
        ]),
      );
    }
  }
});
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log(`${water.length} water rows, ${locks.length} locks, ${repaired} ribbons repaired, ${idx.count} edges`);
