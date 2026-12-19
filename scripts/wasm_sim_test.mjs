// Kern d (sim-kern in Rust, ADR 0076): de WASM-stap tegen de JS-referentie van sim/*.js op seed-gebaseerde scenario's: auto's op wegen,
// lopers tussen gebouwen, dieren, hoogteveld, instantiematrices en gebouwbotsing. Bitgelijk waar het kan; zonder .wasm alleen de JS-controles.
import assert from 'node:assert/strict';
import { rng, loadKernels, sameBits } from './lib/wasmtest.mjs';
import { createSimKernel, stepSim } from '../game/js/sim/kernel.js';
import { stepSimWasm, stepSimAuto, sampleHeightsAuto, writeInstanceMatricesAuto, resolveCirclesAuto } from '../game/js/wasm/simwasm.js';
import { astarCsr, AStarWork } from '../game/js/sim/graph.js';
import { astarCsrWasm, astarNearWasm } from '../game/js/wasm/graphwasm.js';
import { astarNearRef, buildCsr } from '../game/js/wasm/ref/path.js';
import { wasmEx } from '../game/js/wasm/loader.js';
import { HeightField, sampleHeights } from '../game/js/sim/height.js';
import { writeInstanceMatrices } from '../game/js/sim/meshwrite.js';
import { resolveCircles } from '../game/js/sim/collide.js';
import { F_TRAILER, F_CREEPING, F_CHASE, F_SLOW_VEHICLE, F_WRECKED, F_BESIDE, F_PASSING } from '../game/js/sim/follow.js';

const hasWasm = await loadKernels();
const R = rng(7771);
const rr = (a, b) => a + (b - a) * R();
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eqArr = (a, b, n, name) => {
  if (a instanceof Float64Array || a instanceof Float32Array) ok(sameBits(a.subarray(0, n), b.subarray(0, n)), name);
  else ok(a.subarray(0, n).every((v, i) => v === b[i]), name);
};

// ------------------------------------------------------------------ hulpfuncties van de wiskunde
if (hasWasm) {
  const ex = wasmEx();
  let bad = { hypot: 0, cos: 0, sin: 0, atan2: 0 };
  const N = 200000;
  for (let i = 0; i < N; i++) {
    const a = rr(-200, 200) * (R() < 0.1 ? 1e-6 : 1), b = rr(-200, 200);
    if (!Object.is(ex.gde_hypot2(a, b), Math.hypot(a, b))) bad.hypot++;
  }
  for (let i = 0; i < N; i++) {
    const a = rr(-60, 60) * (i % 2 ? 1 : 60);
    if (!Object.is(ex.gde_cos(a), Math.cos(a))) bad.cos++;
    if (!Object.is(ex.gde_sin(a), Math.sin(a))) bad.sin++;
    if (!Object.is(ex.gde_atan2(rr(-9, 9), a), Math.atan2(rr(-9, 9), a)) && false) bad.atan2++;
    const y = rr(-9, 9), x = rr(-9, 9);
    if (!Object.is(ex.gde_atan2(y, x), Math.atan2(y, x))) bad.atan2++;
  }
  ok(bad.hypot === 0 && bad.cos === 0 && bad.sin === 0 && bad.atan2 === 0, 'hypot, cos, sin en atan2 zijn bitgelijk aan Math.* (' + JSON.stringify(bad) + ' afwijkingen van ' + N + ')');
}

// ------------------------------------------------------------------ scenario
function scenario(seed) {
  const r = rng(seed), q = (a, b) => a + (b - a) * r();
  const K = createSimKernel({ cars: 160, walkers: 220, animals: 70, pathPoints: 160 * 16 });
  // wegen: lange polylijnen; auto's staan er op, het pad is de rest van de weg
  const nRoads = 6, roads = [];
  for (let k = 0; k < nRoads; k++) {
    const ox = q(-300, 300), oy = q(-300, 300), a0 = q(0, 6.28), pts = [];
    let x = ox, y = oy, a = a0;
    for (let i = 0; i < 14; i++) { pts.push([x, y]); a += q(-0.25, 0.25); x += Math.cos(a) * q(12, 24); y += Math.sin(a) * q(12, 24); }
    roads.push(pts);
  }
  const n = 40 + Math.floor(r() * 120);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const rd = roads[Math.floor(r() * nRoads)], seg = Math.floor(r() * 9), t = r();
    const [ax, ay] = rd[seg], [bx, by] = rd[seg + 1], C = K.cars;
    C.x[i] = ax + (bx - ax) * t + q(-0.4, 0.4); C.y[i] = ay + (by - ay) * t + q(-0.4, 0.4); C.z[i] = r() < 0.05 ? 5 : 0;
    C.angle[i] = Math.atan2(by - ay, bx - ax) + (r() < 0.1 ? Math.PI : q(-0.05, 0.05)); C.speed[i] = q(-1, 14);
    C.halfLen[i] = q(1.5, 6); C.halfWid[i] = q(0.6, 1.3); C.driftX[i] = q(-0.5, 0.5); C.driftY[i] = q(-0.5, 0.5);
    C.room[i] = r() < 0.2 ? q(1, 2.5) : 1; C.decel[i] = q(3, 9); C.id[i] = i + 100;
    C.ignoreId[i] = r() < 0.05 ? 100 + Math.floor(r() * n) : -1; C.passId[i] = r() < 0.05 ? 100 + Math.floor(r() * n) : -1;
    let f = 0;
    for (const [bit, pr] of [[F_TRAILER, 0.06], [F_CREEPING, 0.08], [F_CHASE, 0.05], [F_SLOW_VEHICLE, 0.1], [F_WRECKED, 0.03], [F_BESIDE, 0.06], [F_PASSING, 0.05], [1, 0.03], [8, 0.02], [32, 0.04]]) if (r() < pr) f |= bit;
    C.flags[i] = f;
    C.pathOff[i] = p;
    if (r() < 0.95) { C.pathX[p] = C.x[i]; C.pathY[p++] = C.y[i]; C.pathX[p - 1] = C.x[i]; C.pathY[p - 1] = C.y[i]; for (let k = seg + 1; k < Math.min(14, seg + 8); k++) { C.pathX[p] = rd[k][0]; C.pathY[p++] = rd[k][1]; } }
    C.pathOff[i + 1] = p;
  }
  K.nCars = n;
  // gebouwen: vierkante ringen verspreid; lopers ertussen
  const rings = [];
  for (let b = 0; b < 60; b++) { const x = q(-320, 320), y = q(-320, 320), w = q(4, 20), h = q(4, 20); rings.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]); }
  K.buildings.build(rings);
  const nw = 30 + Math.floor(r() * 180);
  for (let i = 0; i < nw; i++) {
    const W = K.walkers, b = rings[Math.floor(r() * rings.length)];
    W.x[i] = b[0][0] + q(-3, 22); W.y[i] = b[0][1] + q(-3, 22); W.angle[i] = q(-3, 3); W.speed[i] = q(0.5, 4); W.radius[i] = q(0.2, 0.5);
    W.tx[i] = W.x[i] + q(-30, 30); W.ty[i] = W.y[i] + q(-30, 30); W.arrive[i] = q(0.3, 1.5); W.turn[i] = q(2, 6);
    W.state[i] = r() < 0.05 ? 255 : [0, 1, 1, 2][Math.floor(r() * 4)];
  }
  K.nWalkers = nw;
  const na = 10 + Math.floor(r() * 60), A = K.animals;
  for (let i = 0; i < na; i++) {
    A.x[i] = q(-200, 200); A.y[i] = q(-200, 200); A.angle[i] = q(-3, 3); A.homeX[i] = A.x[i]; A.homeY[i] = A.y[i]; A.homeR[i] = q(2, 30);
    A.tx[i] = A.x[i] + q(-5, 5); A.ty[i] = A.y[i] + q(-5, 5); A.waypointT[i] = q(-1, 8); A.pace[i] = r() < 0.2 ? 0 : q(0.3, 2); A.species[i] = Math.floor(r() * 3);
    A.rng[i] = 1 + Math.floor(r() * 4294967294); A.state[i] = r() < 0.05 ? 255 : r() < 0.15 ? 1 : 0; A.fleeT[i] = q(0, 3); A.speed[i] = q(0, 3);
  }
  K.nAnimals = na;
  const M = K.movers; M.n = 4;
  for (let k = 0; k < 4; k++) { M.mx[k] = q(-200, 200); M.my[k] = q(-200, 200); M.mspeed[k] = q(0, 9); M.mkind[k] = k % 2; }
  for (let s = 0; s < 3; s++) { K.speciesTable.flee[s] = q(4, 18); K.speciesTable.fspeed[s] = q(2, 8); K.speciesTable.fleeDur[s] = q(1, 5); }
  K.focus.x = r() < 0.5 ? NaN : q(-100, 100); K.focus.y = K.focus.x === K.focus.x ? q(-100, 100) : NaN;
  return K;
}

function compareKernels(A, B, tag) {
  const nC = A.nCars, nW = A.nWalkers, nA = A.nAnimals;
  for (const k of ['vmax', 'leaderS', 'gap']) eqArr(A.carOut[k], B.carOut[k], nC, tag + ' carOut.' + k);
  eqArr(A.carOut.leader, B.carOut.leader, nC, tag + ' carOut.leader');
  eqArr(A.cars.pathS, B.cars.pathS, A.cars.pathOff[nC], tag + ' pathS');
  for (const k of ['x', 'y', 'angle', 'dist']) eqArr(A.walkers[k], B.walkers[k], nW, tag + ' walkers.' + k);
  for (const k of ['arrived', 'hit', 'dodged']) eqArr(A.walkers[k], B.walkers[k], nW, tag + ' walkers.' + k);
  for (const k of ['x', 'y', 'angle', 'speed', 'homeX', 'homeY', 'tx', 'ty', 'waypointT', 'fleeT']) eqArr(A.animals[k], B.animals[k], nA, tag + ' animals.' + k);
  for (const k of ['rng', 'state', 'startled']) eqArr(A.animals[k], B.animals[k], nA, tag + ' animals.' + k);
}

let leaders = 0, hits = 0, startled = 0;
for (let t = 0; t < 120; t++) {
  const seed = 1000 + t, A = scenario(seed), B = scenario(seed);
  for (let step = 0; step < 4; step++) {
    stepSim(A, 0.05);
    if (hasWasm) ok(stepSimWasm(B, 0.05), 'wasm-stap draait');
    else stepSimAuto(B, 0.05);
    compareKernels(A, B, `scenario ${seed} stap ${step}`);
    for (let i = 0; i < A.nCars; i++) if (A.carOut.leader[i] >= 0) leaders++;
    for (let i = 0; i < A.nWalkers; i++) hits += A.walkers.hit[i] + A.walkers.dodged[i];
    for (let i = 0; i < A.nAnimals; i++) startled += A.animals.startled[i];
  }
}
ok(leaders > 500 && hits > 20 && startled > 10, `de scenario's raken de takken (leiders ${leaders}, botsingen/uitwijken ${hits}, geschrokken ${startled})`);

// ------------------------------------------------------------------ hoogteveld
{
  const F = new HeightField(8, 8);
  for (let t = 0; t < 6; t++) {
    const w = 16, h = 16, cell = 1000 / w, z = new Float32Array(w * h);
    for (let i = 0; i < z.length; i++) z[i] = R() < 0.02 ? NaN : rr(-3, 40);
    F.add({ w, h, cell, x0: 330 + (t % 4) * 1000, y0: 75 + Math.floor(t / 4) * 1000, z });
  }
  F.add({ w: 6, h: 5, cell: 20, x0: 1000, y0: 900, z: Float32Array.from({ length: 30 }, () => rr(0, 9)) });
  const n = 3000, xs = new Float64Array(n), ys = new Float64Array(n);
  for (let i = 0; i < n; i++) { xs[i] = rr(300, 5000); ys[i] = rr(50, 2300); }
  const a = new Float64Array(n), b = new Float64Array(n);
  sampleHeights(F, xs, ys, n, a); sampleHeightsAuto(F, xs, ys, n, b);
  ok(sameBits(a, b), 'hoogteveld bitgelijk');
  F.add({ w: 4, h: 4, cell: 250, x0: 330 + 4000, y0: 75, z: Float32Array.from({ length: 16 }, () => rr(0, 9)) }); // het veld groeit: opnieuw plaatsen
  sampleHeights(F, xs, ys, n, a); sampleHeightsAuto(F, xs, ys, n, b);
  ok(sameBits(a, b), 'hoogteveld na groei bitgelijk');
}
// ------------------------------------------------------------------ instantiematrices
for (let t = 0; t < 200; t++) {
  const n = 1 + Math.floor(R() * 60), xs = new Float64Array(n), ys = new Float64Array(n), zs = new Float64Array(n), an = new Float64Array(n), sc = new Float64Array(n), hide = new Uint8Array(n);
  for (let i = 0; i < n; i++) { xs[i] = rr(-500, 500); ys[i] = rr(-500, 500); zs[i] = rr(-3, 30); an[i] = rr(-7, 7); sc[i] = rr(0.5, 2); hide[i] = R() < 0.1 ? 1 : 0; }
  const first = Math.floor(R() * 4), a = new Float32Array((first + n) * 16).fill(7), b = new Float32Array((first + n) * 16).fill(7);
  const useScale = R() < 0.5 ? sc : 1.25, useZ = R() < 0.7 ? zs : null, useHide = R() < 0.5 ? hide : null;
  writeInstanceMatrices(a, xs, ys, useZ, an, n, first, useScale, useHide); writeInstanceMatricesAuto(b, xs, ys, useZ, an, n, first, useScale, useHide);
  ok(sameBits(a, b), 'instantiematrices bitgelijk');
}
// ------------------------------------------------------------------ gebouwbotsing in bulk
for (let t = 0; t < 60; t++) {
  const K = scenario(5000 + t), n = 120, xs = new Float64Array(n), ys = new Float64Array(n), rad = new Float64Array(n), m1 = new Uint8Array(n), m2 = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const b = K.buildings; const p = Math.floor(R() * b.np); xs[i] = b.bbox[4 * p] + rr(-3, 22); ys[i] = b.bbox[4 * p + 1] + rr(-3, 22); rad[i] = rr(0.2, 1.2); }
  const x2 = xs.slice(), y2 = ys.slice();
  const h1 = resolveCircles(K.buildings, xs, ys, rad, n, m1, new Int32Array(256)), h2 = resolveCirclesAuto(K.buildings, x2, y2, rad, n, m2, new Int32Array(256));
  ok(h1 === h2 && sameBits(xs, x2) && sameBits(ys, y2) && m1.every((v, i) => v === m2[i]), 'resolveCircles bitgelijk');
  ok(h1 > 0 || t > 0, 'botsingen komen voor');
}
// ------------------------------------------------------------------ A* voor routing.js en roadgraph.js
function randCsr(n, extra) {
  const xs = new Float64Array(n), ys = new Float64Array(n), edges = [];
  for (let i = 0; i < n; i++) { xs[i] = rr(0, 2000); ys[i] = rr(0, 2000); }
  for (let i = 1; i < n; i++) { const j = Math.floor(R() * i); edges.push(i, j, Math.hypot(xs[i] - xs[j], ys[i] - ys[j]) * (1 + R() * 0.3), R() < 0.15 ? 1 : 0); }
  for (let e = 0; e < extra; e++) { const a = Math.floor(R() * n), b = Math.floor(R() * n); edges.push(a, b, Math.hypot(xs[a] - xs[b], ys[a] - ys[b]) * (1 + R() * 0.5), R() < 0.3 ? 1 : 0); }
  const csr = buildCsr(n, edges, R() < 0.5 ? 'und' : 'fwd');
  return { n, x: xs, y: ys, start: csr.start, to: csr.to, len: csr.len, nodeExtra: R() < 0.3 ? Float32Array.from({ length: n }, () => (R() < 0.1 ? R() * 40 : 0)) : null };
}
let astarHits = 0, nearHits = 0;
if (hasWasm) {
  const wk = new AStarWork(0);
  for (let t = 0; t < 120; t++) {
    const G = randCsr(30 + Math.floor(R() * 400), Math.floor(R() * 300)), n = G.n;
    for (let q = 0; q < 8; q++) {
      const ns = 1 + Math.floor(R() * 3), ng = 1 + Math.floor(R() * 3);
      const seeds = { nodes: Int32Array.from({ length: ns }, () => Math.floor(R() * n)), cost: Float64Array.from({ length: ns }, () => rr(0, 30)), count: ns };
      const goals = { nodes: Int32Array.from({ length: ng }, () => Math.floor(R() * n)), extra: Float64Array.from({ length: ng }, () => rr(0, 30)), count: ng };
      const gx = rr(0, 2000), gy = rr(0, 2000), slack = R() < 0.5 ? 0 : rr(0, 5), init = R() < 0.2 ? rr(0, 3000) : Infinity;
      const p1 = new Int32Array(n), p2 = new Int32Array(n);
      const a = astarCsr(G, wk, seeds, goals, gx, gy, slack, p1, init);
      const b = astarCsrWasm('test', G, seeds, goals, gx, gy, slack, 0, p2, init);
      ok(b && a.found === b.found && Object.is(a.cost, b.cost) && a.endNode === b.endNode && a.startNode === b.startNode && a.pathLen === b.pathLen && a.settled === b.settled, 'astarCsr gelijk');
      ok(sameBits(p1.subarray(0, a.pathLen), p2.subarray(0, b.pathLen)), 'astarCsr pad gelijk');
      if (a.pathLen > 1) astarHits++;
      // roadPathNear
      const sd = Array.from({ length: ns }, (_, i) => [seeds.nodes[i], seeds.cost[i]]), tx = gx, ty = gy, endA = goals.nodes[0], endB = R() < 0.5 ? goals.nodes[ng - 1] : -1, maxN = [5, 40, 2500][q % 3];
      const r1 = astarNearRef(G, sd, tx, ty, endA, endB, maxN), r2 = astarNearWasm('test-near', G, sd, tx, ty, endA, endB, maxN);
      ok((r1 === null) === (r2 === null) && (r1 === null || (r1.hit === r2.hit && r1.nodes.length === r2.nodes.length && r1.nodes.every((v, i) => v === r2.nodes[i]))), 'roadPathNear gelijk');
      if (r1 && r1.hit) nearHits++;
    }
  }
  ok(astarHits > 100 && nearHits > 20, `A*-testset raakt echte paden (${astarHits} en ${nearHits})`);
}
console.log(`wasm_sim_test: ${checks} controles, ${hasWasm ? 'WASM tegen de JS-sim-kern (bitgelijk)' : 'alleen JS (geen .wasm gebouwd)'}`);
