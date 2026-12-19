// Render- en streamingprofiel (#1460, docs/RENDER-STREAMING.md "Meten en bewijzen"): per camerapad (ring, spoor, a7, stad) de
// zichtbare telling per laag en soort voor en na, op de echte tegels, in node (geen GPU, geen Electron).
//   node scripts/perf/renderstream_profile.mjs [--poses=60] [--check=5] [--json=uit.json]
// --poses: cameraplekken per pad (gelijk verdeeld), --check: elke zoveelste plek de occlusie narekenen tegen de gebouwprisma's.
// Lagen: A = frustum + zichtafstand (wat het spel al deed), C = + kleine objecten (< 1,5 px), D = + occlusie (gebouwen als occluders).
// De hiërarchie verandert de set niet (cullbvh_test bewijst dat), alleen het aantal vlaktoetsen: kolom 'vlakken boom/brute'.
// Driehoeken en draw calls zijn schattingen (gebouw detail 14 per hoekpunt binnen 140 m, ver 2 + dak; prop 60; boom 300/2;
// draw calls = 48 m-cellen x 4 materialen binnen 140 m): de verhouding voor/na telt, niet het absolute getal.
// De ms van de occlusie zijn node-tijden op een drukke machine: alleen een orde van grootte.
import fs from 'node:fs';
import { worldDir } from '../lib/worldlocator.mjs';
import { openWorld, cameraPaths, profilePose } from './renderstream_lib.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=').slice(1).join('=') : d; };
const W = openWorld(worldDir());
if (!W) { console.log('SKIP: geen gebouwde wereld (game/world, GAME_WORLD of GDE_PREBUILT_WORLD)'); process.exit(0); }
const poses = Number(arg('poses', 60)), every = Number(arg('check', 5));
const paths = cameraPaths(W, poses);
const out = { wereld: W.dir, poses, routes: {} };
const pct = (a, b) => (a ? `${(100 * (1 - b / a)).toFixed(0)}%` : '-');
const rows = [];
for (const [name, list] of Object.entries(paths)) {
  const bad = [];
  const res = list.map((p, i) => profilePose(W, p, { check: every > 0 && i % every === 0, bad, maxCheck: 60 }));
  const sum = (f) => res.reduce((a, r) => a + f(r), 0);
  const n = res.length;
  const kinds = {};
  for (const r of res) for (const [k, v] of Object.entries(r.kinds)) { const t = kinds[k] || (kinds[k] = { A: 0, C: 0, D: 0, trisA: 0, trisD: 0 }); for (const f of Object.keys(t)) t[f] += v[f]; }
  const ms = res.map((r) => r.buildMs + r.testMs).sort((a, b) => a - b);
  const R = out.routes[name] = {
    plekken: n, occlusieActief: sum((r) => (r.useOcc ? 1 : 0)),
    perPlek: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, { frustum: +(v.A / n).toFixed(1), klein: +(v.C / n).toFixed(1), occlusie: +(v.D / n).toFixed(1), driehoekenVoor: Math.round(v.trisA / n), driehoekenNa: Math.round(v.trisD / n) }])),
    zichtbaarVoor: +(sum((r) => r.visibleA) / n).toFixed(1), zichtbaarNa: +(sum((r) => r.visibleD) / n).toFixed(1),
    drawsVoor: +(sum((r) => r.drawsA) / n).toFixed(1), drawsNa: +(sum((r) => r.drawsD) / n).toFixed(1),
    vlakkenBrute: Math.round(sum((r) => r.planeBrute) / n), vlakkenBoom: Math.round(sum((r) => r.planeTree) / n),
    occluders: +(sum((r) => r.occluders) / n).toFixed(1), occlusieMsMediaan: +ms[n >> 1].toFixed(2), occlusieMsMax: +ms[n - 1].toFixed(2),
    nagerekend: sum((r) => r.checked), tenOnrechte: sum((r) => r.wrong), fout: bad,
  };
  const trisA = Object.values(kinds).reduce((a, v) => a + v.trisA, 0), trisD = Object.values(kinds).reduce((a, v) => a + v.trisD, 0);
  R.driehoekenVoor = Math.round(trisA / n); R.driehoekenNa = Math.round(trisD / n);
  rows.push(`| ${name} | ${n} | ${R.zichtbaarVoor} | ${R.zichtbaarNa} (${pct(R.zichtbaarVoor, R.zichtbaarNa)}) | ${R.driehoekenVoor} | ${R.driehoekenNa} (${pct(R.driehoekenVoor, R.driehoekenNa)}) | ${R.drawsVoor} | ${R.drawsNa} (${pct(R.drawsVoor, R.drawsNa)}) | ${R.vlakkenBoom}/${R.vlakkenBrute} | ${R.occluders} | ${R.occlusieMsMediaan}/${R.occlusieMsMax} | ${R.nagerekend}/${R.tenOnrechte} |`);
}
console.log('| pad | plekken | zichtbaar voor | na | driehoeken voor | na | draw calls voor | na | vlakken boom/brute | occluders | occlusie ms med/max | nagerekend/ten onrechte |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(r);
for (const [name, R] of Object.entries(out.routes)) console.log(`${name} per soort: ${Object.entries(R.perPlek).map(([k, v]) => `${k} ${v.frustum} -> klein ${v.klein} -> occlusie ${v.occlusie}`).join('; ')}`);
const j = arg('json', '');
if (j) fs.writeFileSync(j, JSON.stringify(out, null, 1));
const wrong = Object.values(out.routes).reduce((a, r) => a + r.tenOnrechte, 0);
if (wrong) { console.log(`FOUT: ${wrong} objecten ten onrechte weggelaten`); process.exit(1); }
