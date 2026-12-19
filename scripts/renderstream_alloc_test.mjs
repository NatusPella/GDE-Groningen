// Geen allocaties per frame in de hete paden van het render- en streamingbudget (#1460, docs/RENDER-STREAMING.md laag 6):
// de occlusiebuffer opbouwen en toetsen, de cullingboom bevragen, de regelaar een frame geven en de streamrang berekenen, 20.000
// keer na het opwarmen; de heap mag daarbij nauwelijks groeien (na een volledige gc).
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import * as O from '../game/js/occlusionraster.js';
import * as T from '../game/js/cullbvh.js';
import { frustumPlanes } from '../game/js/drawpool.js';
import { makeGovernor, governorFrame } from '../game/js/qualitygovernor.js';
import { createStreamAhead, advanceStreamAhead, streamRank } from '../game/js/streambudget.js';

v8.setFlagsFromString('--expose-gc');
const gc = vm.runInNewContext('gc');
let seed = 9;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

const occs = [];
for (let k = 0; k < 60; k++) { const a = rnd() * Math.PI; occs.push({ cx: (rnd() - 0.5) * 200, cz: 8 + rnd() * 140, ux: Math.cos(a), uz: Math.sin(a), hx: 3 + rnd() * 8, hz: 3 + rnd() * 5, y0: 0, y1: 6 + rnd() * 10, area: 100 }); }
const ranked = [];
const buf = O.makeOcclusionBuffer();
const eye = [0, 1.7, 0], fwd = [0, -0.05, 1];
const tree = T.makeCullTree();
for (let i = 0; i < 3000; i++) { const x = (rnd() - 0.5) * 600, z = (rnd() - 0.5) * 600; T.treeAdd(tree, x, 0, z, x + 2, 3, z + 2); }
const flags = new Uint8Array(tree.cap);
const planes = new Float64Array(24);
const occluded = (A, o) => O.boxOccludedAt(buf, A, o);
const opts = { maxDist: 350, focal: T.focalPx(60, 1080), minPx: 1.5, occluded };
const gov = makeGovernor();
const sa = createStreamAhead();
let sink = 0;
function frame(i) {
  eye[0] = Math.sin(i * 0.01) * 5;
  O.setOcclusionView(buf, eye, fwd, 75, 16 / 9);
  O.clearOcclusion(buf, 1);
  O.buildOcclusion(buf, O.rankOccluders(occs, eye[0], eye[2], 40, ranked));
  frustumPlanes(buf.vp, planes);
  T.treeQuery(tree, planes, eye, opts, flags);
  governorFrame(gov, 20 + (i % 7), 10, NaN);
  advanceStreamAhead(sa, eye[0], i * 0.1, 1 / 60);
  sink += streamRank(sa, 100, 200);
}
for (let i = 0; i < 2000; i++) frame(i);
gc(); gc();
const before = process.memoryUsage().heapUsed;
for (let i = 0; i < 20000; i++) frame(i);
gc(); gc();
const grew = process.memoryUsage().heapUsed - before;
// a retained allocation per frame (even 16 bytes) would be 320 kB here
assert.ok(grew < 128 * 1024, `de heap groeit niet per frame (${(grew / 1024).toFixed(0)} kB na 20.000 frames)`);
// transient garbage, counted by V8 itself: a boxed double per object (passing six coordinates to a call, a returned double) was
// 30 to 230 kB per frame before #1460 fixed it; what is left (~1,5 kB) is the bookkeeping of the regelaar and the stream ahead
const a0 = v8.getHeapStatistics().total_allocated_bytes;
const t0 = performance.now();
for (let i = 0; i < 20000; i++) frame(i);
const per = (performance.now() - t0) / 20000;
const bytes = (v8.getHeapStatistics().total_allocated_bytes - a0) / 20000;
assert.ok(bytes < 4096, `hoogstens 4 kB tijdelijk per frame (${bytes.toFixed(0)} bytes)`);
console.log(`renderstream_alloc_test: OK (heap +${(grew / 1024).toFixed(0)} kB na 20.000 frames, ${bytes.toFixed(0)} bytes tijdelijk per frame, ${per.toFixed(3)} ms per frame voor occlusie, boom, regelaar en streamrang)${sink ? '' : ''}`);