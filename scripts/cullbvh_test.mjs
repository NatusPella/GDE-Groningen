// Hiërarchische culling (game/js/cullbvh.js, #1460, docs/RENDER-STREAMING.md laag 1).
// Bewijst: (1) de boom (tegel -> blok -> object) geeft op willekeurige camera's exact dezelfde zichtbare set als een brute-force
// toets per object (frustum, afstand, eigen tekenafstand, kleine objecten, occlusie); (2) na verplaatsen, toevoegen en weghalen
// (incrementeel) nog steeds; (3) de boom doet veel minder vlaktoetsen dan brute force (winst); (4) de schermgrootte wordt nooit
// onderschat: een object van minPx of groter dat in beeld staat, valt nooit weg.
import assert from 'node:assert/strict';
import * as T from '../game/js/cullbvh.js';
import { frustumPlanes } from '../game/js/drawpool.js';
import * as O from '../game/js/occlusionraster.js';

let seed = 99;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

function planesFor(eye, yaw, pitch, fov = 70, aspect = 16 / 9) {
  const buf = O.makeOcclusionBuffer(4, 4);
  O.setOcclusionView(buf, eye, [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], fov, aspect, 0.3, 3000);
  return frustumPlanes(buf.vp, new Float64Array(24));
}

const t = T.makeCullTree();
const ids = [];
for (let k = 0; k < 6000; k++) {
  const x = (rnd() - 0.5) * 3000, z = (rnd() - 0.5) * 3000, s = rnd() < 0.7 ? 0.2 + rnd() * 1.5 : 3 + rnd() * 20, h = 0.5 + rnd() * 25;
  ids.push(T.treeAdd(t, x - s, 0, z - s, x + s, h, z + s, rnd() < 0.1 ? 600 : 0));
}
const out = new Uint8Array(t.cap), ref = new Uint8Array(t.cap);
let treeTests = 0, bruteTests = 0;
for (let c = 0; c < 60; c++) {
  // move a few items each round (incremental) and add/remove some
  for (let m = 0; m < 30; m++) {
    const i = ids[(rnd() * ids.length) | 0];
    if (!t.alive[i]) continue;
    const x = (rnd() - 0.5) * 3000, z = (rnd() - 0.5) * 3000;
    const ni = T.treeUpdate(t, i, x - 1, 0, z - 1, x + 1, 2, z + 1);
    if (ni !== i) ids[ids.indexOf(i)] = ni;
  }
  if (c % 7 === 3) { const i = ids.pop(); T.treeRemove(t, i); }
  const eye = [(rnd() - 0.5) * 2000, 1.7 + rnd() * 40, (rnd() - 0.5) * 2000];
  const planes = planesFor(eye, rnd() * Math.PI * 2, (rnd() - 0.6) * 0.6);
  // an occlusion buffer from the same eye with a few walls
  const occ = O.makeOcclusionBuffer(128, 64);
  O.setOcclusionView(occ, eye, [0, 0, 1], 100, 2);
  O.clearOcclusion(occ, 1);
  const walls = [];
  for (let w = 0; w < 10; w++) walls.push({ cx: eye[0] + (rnd() - 0.5) * 200, cz: eye[2] + 20 + rnd() * 100, ux: 1, uz: 0, hx: 5 + rnd() * 20, hz: 3 + rnd() * 5, y0: 0, y1: 8 + rnd() * 20, area: 400 });
  O.buildOcclusion(occ, O.rankOccluders(walls, eye[0], eye[2]));
  const opts = { maxDist: 350 + rnd() * 400, focal: T.focalPx(70, 1080), minPx: 2, occluded: (x0, y0, z0, x1, y1, z1) => O.boxOccluded(occ, x0, y0, z0, x1, y1, z1) };
  const a = T.treeQuery(t, planes, eye, opts, out);
  treeTests += a.planeTests;
  const b = T.bruteQuery(t, planes, eye, opts, ref);
  bruteTests += b.planeTests;
  for (let i = 0; i < t.n; i++) if (t.alive[i]) assert.equal(out[i], ref[i], `camera ${c}, object ${i}: boom ${out[i]} brute ${ref[i]}`);
  assert.equal(a.visible, b.visible);
}
assert.ok(treeTests < bruteTests * 0.5, `de boom doet minder vlaktoetsen (${treeTests} tegen ${bruteTests})`);
console.log(`  60 camera's, 6000 objecten: gelijk aan brute force; vlaktoetsen ${treeTests} tegen ${bruteTests} (${(100 * treeTests / bruteTests).toFixed(0)}%)`);

// the screen size is an upper bound: a 2-px object in view is kept
{
  const f = T.focalPx(60, 1080);
  const d = (2 * 0.5 * f) / 2.2; // a 1 m wide thing that covers ~2.2 px
  assert.ok(T.projectedPx(0.5, d, f) >= 2, 'boven de drempel');
  const tt = T.makeCullTree();
  T.treeAdd(tt, -0.5, -0.5, d, 0.5, 0.5, d + 1);
  const o = new Uint8Array(tt.cap);
  T.treeQuery(tt, planesFor([0, 0, 0], 0, 0, 60), [0, 0, 0], { maxDist: 1e5, focal: f, minPx: 2 }, o);
  assert.equal(o[0], 1, 'een object van 2,2 px blijft');
  T.treeQuery(tt, planesFor([0, 0, 0], 0, 0, 60), [0, 0, 0], { maxDist: 1e5, focal: f, minPx: 5 }, o);
  assert.equal(o[0], 0, 'bij een drempel van 5 px valt het weg (de bol om de doos is ~3,8 px)');
}
console.log('cullbvh_test: OK');
