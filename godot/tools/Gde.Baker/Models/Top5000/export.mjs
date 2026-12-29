// The plan of every building of the top 5000 list: what buildDetailGeometry (models3d_buildings.js) decided about it and
// buildTop5000 takes over (main edge, door, roof, floors, height, colours), plus the variants of top5000types.js. Written
// to top5000.json.gz next to this file, which the C# builder embeds (ADR 0116). The plan depends on the whole map, so it is
// recorded by running hero_export.mjs itself (a patched copy, removed afterwards; its landmark output goes to the temp dir):
//   node export.mjs <built world directory>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const world = process.argv[2];
if (!world) throw new Error('usage: node export.mjs <built world directory>');
const here = path.dirname(fileURLToPath(import.meta.url));
const tool = path.join(here, '..', '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'top5000-'));
const planFile = path.join(temp, 'plan.json');
const copy = path.join(tool, 'hero_export.top5000.tmp.mjs');

const mark = 'const near = add(triangles(basis.geometry.clone(), x, y)';
let source = fs.readFileSync(path.join(tool, 'hero_export.mjs'), 'utf8');
if (!source.includes(mark)) throw new Error('hero_export.mjs changed: the top 5000 line is gone');
source = source.replace(mark, `recordPlan(b._geo3dParts, x, y);\n  ${mark}`);
source += `
function recordPlan(parts, x, y) {
  const g = parts.top5000In, rec = parts.top5000Rec;
  const m = rec?.mainEdge, rf = rec?.roof, door = rec?.doors?.[0];
  (globalThis.plan ??= []).push([x, y,
    [g.depth, g.top, g.hmax, g.flat ? 1 : 0, g.cx, g.cy, g.w, g.d, g.wallHex, g.roofHex, rec ? rec.floorH : g.depth, rec ? rec.floorCount : 1],
    m ? [m.ax, m.ay, m.tx, m.ty, m.nx, m.ny, m.len] : null,
    door ? door.c : null,
    rf && !rf.flat ? [rf.a0, rf.a1, rf.topY, rf.R.cMid, rf.R.half, rf.R.A[0], rf.R.A[2], rf.R.C[0], rf.R.C[2]] : null]);
}
`;
// the copy writes the plan when the export is done
const end = 'process.exit(0);';
if (!source.includes(end)) throw new Error('hero_export.mjs changed: the end is gone');
source = source.replace(end, `fs.writeFileSync(${JSON.stringify(planFile)}, JSON.stringify(globalThis.plan));\n${end}`);

try {
  fs.writeFileSync(copy, source);
  execFileSync(process.execPath, [copy, world, path.join(temp, 'landmarks.bin')], { stdio: 'inherit' });
  const { VARIANTS } = await import(new URL('../../../../../game/js/top5000types.js', import.meta.url).href);
  const variants = Object.fromEntries(
    Object.entries(VARIANTS).map(([type, list]) => [
      type,
      list.map((v) => ({ risaliet: v.risaliet, kroning: v.kroning, schoorstenen: v.schoorstenen })),
    ]),
  );
  const plans = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  fs.writeFileSync(
    path.join(here, 'top5000.json.gz'),
    zlib.gzipSync(JSON.stringify({ variants, plans }), { level: 9 }),
  );
  console.log(plans.length);
} finally {
  fs.rmSync(copy, { force: true });
  fs.rmSync(temp, { recursive: true, force: true });
}
