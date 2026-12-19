// HLOD per blok voor de verre gebouwlaag (#1460, ADR 0081; game/js/hlodblocks.js) op de echte tegels rond de stadscamerapunten:
// zonder gaten (elke voetafdruk ligt helemaal in zijn proxy, de grenzen van de proxy bevatten die van het gebouw, dezelfde wandhoogte)
// en met minder driehoeken in de verre laag (DETAIL tot FAR m), terwijl de fout op het scherm onder HLOD_MAX_ERR_PX blijft.
// De draw calls veranderen niet: de verre laag tekent al één multidraw-cel per tegel van 320 m (farlod.js); dat staat in de uitvoer.
// Zonder gebouwde wereld: alleen de synthetische delen (SKIP voor de echte tegels).
import assert from 'node:assert/strict';
import { worldDir } from './lib/worldlocator.mjs';
import { openWorld, cameraPaths, gather, wallOf, FOV, H_PX, DETAIL } from './perf/renderstream_lib.mjs';
import { hlodBlocks, footprintBox, boxError, blockTris, blockDist, farTris, HLOD_MAX_ERR_PX } from '../game/js/hlodblocks.js';
import { focalPx } from '../game/js/cullbvh.js';

// synthetic: a rectangle has no error, an L-shape has the size of its missing corner
const rect = [[0, 0], [10, 0], [10, 6], [0, 6]];
assert.equal(boxError(rect, footprintBox(rect)), 0);
const L = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]];
const eL = boxError(L, footprintBox(L));
assert.ok(eL >= 6 - 0.01 && eL < 7, `L-vorm: de fout is de afstand van de ontbrekende hoek tot de vorm (6 m) (${eL.toFixed(2)})`);
const rot = rect.map(([x, y]) => [x * Math.cos(0.5) - y * Math.sin(0.5), x * Math.sin(0.5) + y * Math.cos(0.5)]);
const fr = footprintBox(rot);
assert.ok(Math.abs(fr.hu * fr.hv * 4 - 60) < 1e-6, 'een gedraaide rechthoek krijgt zijn eigen doos');

// shared walls: two houses in a row of the same height both lose the wall between them; a lower one only its own; a neighbour
// 30 cm off (no coinciding wall) or on another base keeps everything
const hid = (list) => { const ks = hlodBlocks(list, 1000); const out = new Array(list.length).fill(0); for (const k of ks) k.members.forEach((i, m) => { out[i] = k.hidden[m]; }); return out; };
const A = [[0, 0], [5, 0], [5, 8], [0, 8]], B = [[5, 0], [10, 0], [10, 8], [5, 8]], Bo = [[5.3, 0], [10, 0], [10, 8], [5.3, 8]];
assert.deepEqual(hid([{ pts: A, wall: 6 }, { pts: B, wall: 6 }]), [1, 1], 'gelijke hoogte: beide kanten weg');
assert.deepEqual(hid([{ pts: A, wall: 4 }, { pts: B, wall: 9 }]), [1, 0], 'alleen de lagere verliest zijn muur');
assert.deepEqual(hid([{ pts: A, wall: 6 }, { pts: Bo, wall: 6 }]), [0, 0], 'geen samenvallende muur: niets weg');
assert.deepEqual(hid([{ pts: A, wall: 6, base: 0 }, { pts: B, wall: 6, base: 1.5 }]), [0, 0], 'een andere voet (helling): niets weg');

const focal = focalPx(FOV, H_PX), FAR = 2000;
const inside = (fb, x, y) => { const dx = x - fb.cx, dy = y - fb.cy, u = dx * fb.ux + dy * fb.uy, v = -dx * fb.uy + dy * fb.ux; return Math.abs(u) <= fb.hu + 1e-6 && Math.abs(v) <= fb.hv + 1e-6; };
const dir = worldDir();
const W = dir ? openWorld(dir) : null;
if (!W) { console.log('hlodblocks_test: OK (synthetisch; SKIP echte tegels: geen gebouwde wereld)'); process.exit(0); }
const paths = cameraPaths(W, 12);
assert.ok(paths.stad && paths.stad.length, 'stadscamerapunten');
// the buildings once round the centre of the city points (FAR + a block), then per point the far ring DETAIL..FAR
let cx = 0, cy = 0;
for (const p of paths.stad) { cx += p.x / paths.stad.length; cy += p.y / paths.stad.length; }
const g = gather(W, cx, cy, FAR + 800);
const bs = g.buildings.map((b) => ({ pts: b.pts, wall: wallOf(b) }));
const blocks = hlodBlocks(bs);
let members = 0, gaps = 0;
for (const k of blocks) {
  for (let m = 0; m < k.members.length; m++) {
    const b = bs[k.members[m]], fb = k.proxies[m];
    members++;
    for (const q of b.pts) if (!inside(fb, q[0], q[1])) gaps++;
  }
  for (const i of k.members) for (const q of bs[i].pts) if (q[0] < k.box[0] - 1e-9 || q[0] > k.box[2] + 1e-9 || q[1] < k.box[1] - 1e-9 || q[1] > k.box[3] + 1e-9) gaps++;
}
assert.ok(members > 5000, `genoeg gebouwen (${members})`);
assert.equal(gaps, 0, 'geen gaten: elke hoek van elke voetafdruk ligt in zijn proxy en in de grenzen van het blok');
let full = 0, hl = 0, nBlocks = 0, boxed = 0, members2 = 0, worst = 0;
for (const p of paths.stad) {
  for (const k of blocks) {
    const d = blockDist(k, p.x, p.y);
    if (d < DETAIL || d > FAR) continue;
    nBlocks++;
    const t = blockTris(k, d, focal);
    full += t.full; hl += t.proxy; boxed += t.boxed; members2 += k.members.length;
    if (t.worstPx > worst) worst = t.worstPx;
  }
}
// the exact step alone (no boxes): what the shared walls save at every distance
let exact = 0, exactFull = 0;
for (const k of blocks) for (let m = 0; m < k.members.length; m++) { exactFull += farTris(k.n[m]); exact += farTris(k.n[m]) - 2 * k.hidden[m]; }
assert.ok(worst <= HLOD_MAX_ERR_PX + 1e-9, `de fout op het scherm blijft onder ${HLOD_MAX_ERR_PX} px (${worst.toFixed(2)})`);
assert.ok(exact < exactFull * 0.95, `de gedeelde muren alleen al: minstens 5% minder (${exactFull} -> ${exact})`);
assert.ok(hl < full * 0.88, `de verre laag heeft minstens 12% minder driehoeken (${full} -> ${hl})`);
console.log(`hlodblocks_test: OK (${members} gebouwen in ${blocks.length} blokken, 0 gaten; gedeelde muren ${((1 - exact / exactFull) * 100).toFixed(0)}% minder op elke afstand; stad ${DETAIL}-${FAR} m: ${(full / paths.stad.length).toFixed(0)} -> ${(hl / paths.stad.length).toFixed(0)} driehoeken per punt (${((1 - hl / full) * 100).toFixed(0)}% minder, ${((boxed / members2) * 100).toFixed(0)}% van de gebouwen als doos, fout max ${worst.toFixed(2)} px); draw calls gelijk: de verre laag is al een cel per tegel)`);