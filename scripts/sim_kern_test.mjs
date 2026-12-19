// Sim-kern (#1460, v077-b): snelle tests van game/js/sim/* (heap, A*, raster, botsing, volgafstand, hoogte, lopers, dieren, mesh, transfer).
//   node scripts/sim_kern_test.mjs
import assert from 'node:assert/strict';
import { TypedHeap } from '../game/js/sim/heap.js';
import { AStarWork, astarCsr, buildCsr } from '../game/js/sim/graph.js';
import { PointGrid } from '../game/js/sim/grid.js';
import { PolyStore, pushOutOfPolys, resolveCircles, segmentHitsPolys } from '../game/js/sim/collide.js';
import { makeFollowState, makeFollowOut, fillPathS, stepFollow, PATH_LEN, F_CREEPING, F_TRAILER, F_PLAYER } from '../game/js/sim/follow.js';
import { HeightField, sampleHeights } from '../game/js/sim/height.js';
import { makeWalkerState, stepWalkers } from '../game/js/sim/walkers.js';
import { makeAnimalState, stepAnimals } from '../game/js/sim/animals.js';
import { writeInstanceMatrices } from '../game/js/sim/meshwrite.js';
import { createSimKernel, stepSim, SIM_API_VERSION } from '../game/js/sim/kernel.js';
import { handleSimMessage } from '../game/js/sim/transfer.js';
import { sampleRaster, TerrainField } from '../game/js/terrainraster.js';

let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const T = [];
const queue = [];
const test = (name, f) => queue.push([name, f]);

test('heap: oplopende volgorde en gelijk aan een sortering', () => {
  const h = new TypedHeap(4); const vals = [];
  for (let i = 0; i < 5000; i++) { const f = Math.floor(rnd() * 500); vals.push(f); h.push(f, i); }
  const out = [];
  while (h.size) { out.push(h.peekF()); h.pop(); }
  assert.deepEqual(out, vals.slice().sort((a, b) => a - b));
});

test('A*: kosten gelijk aan Dijkstra op een willekeurige graaf, pad geldig', () => {
  const n = 400, xs = [], ys = [];
  for (let i = 0; i < n; i++) { xs.push(rnd() * 1000); ys.push(rnd() * 1000); }
  const ef = [], et = [], el = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    const j = Math.floor(rnd() * n); if (j === i) continue;
    const d = Math.hypot(xs[i] - xs[j], ys[i] - ys[j]) * (1 + rnd() * 0.5);
    ef.push(i, j); et.push(j, i); el.push(d, d);
  }
  const G = buildCsr(n, xs, ys, ef, et, el);
  const W = new AStarWork(n), path = new Int32Array(n);
  for (let r = 0; r < 30; r++) {
    const s = Math.floor(rnd() * n), g = Math.floor(rnd() * n);
    // Dijkstra
    const dist = new Float64Array(n).fill(Infinity); dist[s] = 0; const done = new Uint8Array(n);
    for (;;) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0 || dist[u] === Infinity) break; done[u] = 1; for (let e = G.start[u]; e < G.start[u + 1]; e++) dist[G.to[e]] = Math.min(dist[G.to[e]], dist[u] + G.len[e]); }
    const res = astarCsr(G, W, { nodes: Int32Array.of(s), cost: Float64Array.of(0), count: 1 }, { nodes: Int32Array.of(g), extra: Float64Array.of(0), count: 1 }, xs[g], ys[g], 0, path);
    if (dist[g] === Infinity) { assert.equal(res.found, false); continue; }
    assert.ok(Math.abs(res.cost - dist[g]) < 1e-3, 'kosten ' + res.cost + ' vs ' + dist[g]);
    assert.equal(path[0], s); assert.equal(path[res.pathLen - 1], g);
    let len = 0; for (let i = 1; i < res.pathLen; i++) { let ok = false; for (let e = G.start[path[i - 1]]; e < G.start[path[i - 1] + 1]; e++) if (G.to[e] === path[i]) { ok = true; len += G.len[e]; break; } assert.ok(ok); }
    assert.ok(len >= res.cost - 1e-3);
  }
});

test('raster: queryRadius is een superset van de echte buren, herhaalbaar', () => {
  const n = 600, xs = new Float64Array(n), ys = new Float64Array(n);
  for (let i = 0; i < n; i++) { xs[i] = 500 + rnd() * 300; ys[i] = 500 + rnd() * 300; }
  const g = new PointGrid(16, 64, 64, n); g.centerOn(650, 650);
  assert.equal(g.build(xs, ys, n), n);
  const out = new Int32Array(n);
  for (let t = 0; t < 40; t++) {
    const x = 500 + rnd() * 300, y = 500 + rnd() * 300, r = 5 + rnd() * 40;
    const k = g.queryRadius(out, x, y, r); const got = new Set(out.subarray(0, k));
    assert.equal(got.size, k, 'geen dubbelen');
    for (let i = 0; i < n; i++) if (Math.hypot(xs[i] - x, ys[i] - y) <= r) assert.ok(got.has(i), 'mist ' + i);
  }
  const skip = new Uint8Array(n); skip[3] = 1;
  assert.equal(g.build(xs, ys, n, skip), n - 1);
});

test('botsing: gelijk aan resolveBuildingCollisions van collision.js (zonder passages) en blijft buiten', async () => {
  const rings = [];
  for (let b = 0; b < 60; b++) { const cx = rnd() * 400, cy = rnd() * 400, w = 6 + rnd() * 14, h = 6 + rnd() * 14; rings.push([[cx, cy], [cx + w, cy], [cx + w, cy + h], [cx, cy + h], [cx, cy]]); }
  const S = new PolyStore(32).build(rings), cand = new Int32Array(64);
  let real = null;
  try {
    await import('./node3d.mjs');
    const C = await import('../game/js/collision.js');
    const blds = rings.map((pts) => ({ pts, bounds: [pts[0][0], pts[0][1], pts[2][0], pts[2][1]] }));
    const map = { roadsNear: () => [], footwaysNear: () => [], buildingsNear: (x, y, r) => blds.filter((b) => !(x + r < b.bounds[0] || x - r > b.bounds[2] || y + r < b.bounds[1] || y - r > b.bounds[3])) };
    real = (x, y, r) => C.resolveBuildingCollisions(x, y, r, map);
  } catch (e) { console.log('(collision.js niet te laden in Node, alleen de eigen controle: ' + String(e.message).slice(0, 60) + ')'); }
  let compared = 0;
  for (let t = 0; t < 400; t++) {
    const x = rnd() * 400, y = rnd() * 400, r = 0.3 + rnd() * 0.5;
    const nc = S.near(cand, x, y, r + 2);
    const o = pushOutOfPolys(S, cand, nc, x, y, r);
    if (nc === 0) { assert.equal(o.x, x); assert.equal(o.y, y); }
    if (real) { try { const [rx, ry] = real(x, y, r); assert.ok(Math.abs(rx - o.x) < 1e-9 && Math.abs(ry - o.y) < 1e-9, `afwijking bij ${t}: ${rx},${ry} vs ${o.x},${o.y}`); compared++; } catch (e) { if (e.name === 'AssertionError') throw e; real = null; } }
  }
  if (real) assert.ok(compared > 300);
  // een punt midden in een los gebouw komt eruit
  const one = new PolyStore(32).build([[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]);
  const o1 = pushOutOfPolys(one, Int32Array.of(0), 1, 9, 5, 0.5);
  assert.ok(o1.x >= 10.49 && o1.x <= 10.51, 'naar de dichtstbijzijnde rand: ' + o1.x);
  const xs = Float64Array.of(5, -3), ys = Float64Array.of(5, 5), rs = Float64Array.of(0.4, 0.4), mv = new Uint8Array(2);
  assert.equal(resolveCircles(one, xs, ys, rs, 2, mv, new Int32Array(8)), 1);
  assert.deepEqual(Array.from(mv), [1, 0]);
  assert.ok(segmentHitsPolys(one, Int32Array.of(0), 1, -5, 5, 15, 5));
  assert.ok(!segmentHitsPolys(one, Int32Array.of(0), 1, -5, 20, 15, 20));
});

// referentie: object-per-voertuig, een letterlijke vertaling van followSpeedLimit (zonder de bijzondere hazard- en oplegger-lijst)
function refFollow(vs, i) {
  const v = vs[i], path = v.path;
  const proj = (x, y) => { let bi = -1, bt = 0, bd = Infinity; for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k]; if (b.s - a.s < 0.05) continue; const abx = b.x - a.x, aby = b.y - a.y, l2 = abx * abx + aby * aby; let t = l2 > 1e-9 ? ((x - a.x) * abx + (y - a.y) * aby) / l2 : 0; t = t <= 0 ? 0 : t >= 1 ? 1 : t; const cx = a.x + abx * t, cy = a.y + aby * t, d2 = (x - cx) ** 2 + (y - cy) ** 2; if (d2 < bd) { bd = d2; bi = k; bt = t; } } if (bi < 0) return null; const a = path[bi - 1], b = path[bi], L = b.s - a.s; return { s: a.s + L * bt, lat: Math.sqrt(bd), tx: (b.x - a.x) / L, ty: (b.y - a.y) / L }; };
  let vmax = Infinity, leader = -1, ls = Infinity, lg = Infinity;
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle), stopGap = 1.8, timeGap = 0.9, corridor = v.halfLen + 3 + Math.abs(v.speed) * 0.8;
  for (let oi = 0; oi < vs.length; oi++) {
    const o = vs[oi];
    if (oi === i || Math.abs(o.z - v.z) > 3) continue;
    const dx = o.x - v.x, dy = o.y - v.y;
    if (dx * dx + dy * dy > (PATH_LEN + 5) ** 2) continue;
    const rel = Math.cos(o.angle - v.angle);
    if (rel > 0.8 && dx * fx + dy * fy < 0) continue;
    const ofx = Math.cos(o.angle), ofy = Math.sin(o.angle), reach = v.halfWid + o.halfWid + (rel < -0.5 ? 0.1 : 0.3);
    let hit = null;
    for (const k of [0, 0.8, -0.8]) {
      const qx = o.x + ofx * o.halfLen * k, qy = o.y + ofy * o.halfLen * k, fwd = (qx - v.x) * fx + (qy - v.y) * fy;
      if (fwd < 0.3) continue;
      const pr = proj(qx, qy);
      if (pr && pr.lat < reach && (!hit || pr.s < hit.s)) hit = pr;
      const side = Math.abs((qy - v.y) * fx - (qx - v.x) * fy);
      if (fwd < corridor && side < reach - 0.2 && (!hit || fwd < hit.s)) hit = { s: fwd, lat: side, tx: fx, ty: fy };
    }
    if (!hit) continue;
    let along = (ofx * o.speed) * hit.tx + (ofy * o.speed) * hit.ty;
    if (along < -1) { const pc = proj(o.x, o.y); if (!pc || pc.lat > v.halfWid + o.halfWid - 0.1) continue; along = 0; }
    const lead = Math.max(0, along), gap = hit.s - v.halfLen - Math.max(o.halfWid, o.halfLen * 0.2);
    const vf = Math.max(0, Math.min(lead + 0.5 * (gap - stopGap - timeGap * Math.max(0, v.speed)), Math.sqrt(Math.max(0, 2 * v.decel * (gap - stopGap))) + lead * 0.7));
    if (vf < vmax) { vmax = vf; leader = oi; ls = hit.s; lg = gap; }
  }
  return { vmax, leader, ls, lg };
}

test('volgafstand: identiek aan de objectversie op een drukke weg', () => {
  const n = 80, S = makeFollowState(n, n * 8), out = makeFollowOut(n), vs = [];
  let p = 0;
  for (let i = 0; i < n; i++) {
    const lane = i % 2, x = 10 + Math.floor(i / 2) * 11 + rnd() * 3, y = lane * 3.5 + rnd() * 0.4, ang = lane ? Math.PI + (rnd() - 0.5) * 0.1 : (rnd() - 0.5) * 0.1;
    const v = { x, y, z: 0, angle: ang, speed: rnd() * 14, halfLen: 2.2, halfWid: 0.9, decel: 5 + rnd() * 3, path: [] };
    let s = 0; const pts = []; for (let k = 0; k < 6; k++) { const px = x + Math.cos(ang) * k * 9, py = y + Math.sin(ang) * k * 9; if (k) s += 9; pts.push({ x: px, y: py, s }); }
    v.path = pts; vs.push(v);
    S.x[i] = x; S.y[i] = y; S.z[i] = 0; S.angle[i] = ang; S.speed[i] = v.speed; S.halfLen[i] = 2.2; S.halfWid[i] = 0.9; S.decel[i] = v.decel; S.room[i] = 1; S.id[i] = i;
    S.pathOff[i] = p; for (const q of pts) { S.pathX[p] = q.x; S.pathY[p] = q.y; p++; } S.pathOff[i + 1] = p;
  }
  fillPathS(S, n);
  const g = new PointGrid(16, 128, 128, n); g.centerOn(300, 0); g.build(S.x, S.y, n);
  stepFollow(S, n, g, new Int32Array(256), out);
  let leaders = 0;
  for (let i = 0; i < n; i++) {
    const r = refFollow(vs, i);
    assert.equal(out.leader[i], r.leader, 'leider ' + i);
    if (r.leader >= 0) { leaders++; assert.ok(Math.abs(out.vmax[i] - r.vmax) < 1e-9, 'vmax ' + i); assert.ok(Math.abs(out.gap[i] - r.lg) < 1e-9); } else assert.equal(out.vmax[i], Infinity);
  }
  assert.ok(leaders > 10, 'er zijn leiders: ' + leaders);
});

test('hoogte: gelijk aan TerrainField.at op tegels, losse rasters en daarbuiten', () => {
  const F = new HeightField(16, 16), field = new TerrainField();
  const mk = (x0, y0, w, h, cell) => { const z = new Float32Array(w * h); for (let k = 0; k < z.length; k++) z[k] = rnd() * 4 - 1; z[3] = NaN; return { w, h, cell, x0, y0, z, codec: 1, data: new Uint8Array(0) }; };
  const rasters = [mk(330, 75, 100, 100, 10), mk(1330, 75, 50, 50, 20), mk(500, 500, 30, 30, 5)];
  rasters.forEach((R, k) => { F.add(R); field.rasters.set('r' + k, R); if (R.w * R.cell === 1000) field.byTile.set(`${Math.floor((R.x0 - 330 + 1) / 1000)},${Math.floor((R.y0 - 75 + 1) / 1000)}`, R); });
  const n = 500, xs = new Float64Array(n), ys = new Float64Array(n), o = new Float64Array(n);
  for (let i = 0; i < n; i++) { xs[i] = 300 + rnd() * 1500; ys[i] = 50 + rnd() * 1000; }
  sampleHeights(F, xs, ys, n, o);
  for (let i = 0; i < n; i++) assert.ok(Math.abs(o[i] - Math.fround(field.atJs(xs[i], ys[i]))) < 1e-4 || Math.abs(o[i] - field.atJs(xs[i], ys[i])) < 1e-4, `punt ${i}: ${o[i]} vs ${field.atJs(xs[i], ys[i])}`);
});

test('lopers: lopen naar het doel, houden afstand, komen niet in een gebouw, wijken voor een auto', () => {
  const n = 40, W = makeWalkerState(n);
  for (let i = 0; i < n; i++) { W.x[i] = 40 + (i % 8) * 0.3; W.y[i] = 50 + Math.floor(i / 8) * 0.3; W.speed[i] = 1.4; W.radius[i] = 0.3; W.tx[i] = 100; W.ty[i] = 50; W.arrive[i] = 1; W.turn[i] = 6; W.state[i] = 1; }
  const store = new PolyStore(32).build([[[60, 52], [70, 52], [70, 62], [60, 62], [60, 52]]]);
  const g = new PointGrid(8, 64, 64, n), near = new Int32Array(64), cand = new Int32Array(16);
  let arrived = 0;
  for (let t = 0; t < 4000; t++) {
    g.centerOn(70, 50); g.build(W.x, W.y, n);
    stepWalkers(W, n, 0.05, g, near, null, store, cand);
    for (let i = 0; i < n; i++) { assert.ok(Number.isFinite(W.x[i]) && Number.isFinite(W.y[i])); assert.ok(!store.contains(0, W.x[i], W.y[i]), 'in gebouw'); if (W.arrived[i]) { arrived++; W.state[i] = 0; } }
  }
  assert.ok(arrived > 0, 'er komen lopers aan: ' + arrived);
  const A = makeWalkerState(1); A.x[0] = 10; A.y[0] = 1.5; A.speed[0] = 1.3; A.radius[0] = 0.3; A.state[0] = 0; A.turn[0] = 4;
  const V = { n: 1, x: Float64Array.of(5), y: Float64Array.of(0), angle: Float64Array.of(0), speed: Float64Array.of(8), halfLen: Float64Array.of(2), halfWid: Float64Array.of(0.9) };
  const g1 = new PointGrid(8, 16, 16, 1); g1.centerOn(10, 0); g1.build(A.x, A.y, 1);
  stepWalkers(A, 1, 0.1, g1, near, V, null, null);
  assert.equal(A.dodged[0], 1); assert.ok(A.y[0] > 1.5, 'stapt zijwaarts weg');
});

test('dieren: schrikken, vluchten, rust, deterministisch', () => {
  const run = () => {
    const A = makeAnimalState(4), M = { n: 1, mx: Float64Array.of(0), my: Float64Array.of(0), mspeed: Float64Array.of(6), mkind: Uint8Array.of(0) };
    const Tb = { flee: Float64Array.of(10), fspeed: Float64Array.of(4), fleeDur: Float64Array.of(3) };
    for (let i = 0; i < 4; i++) { A.x[i] = 5 + i * 30; A.y[i] = 0; A.homeX[i] = A.x[i]; A.homeY[i] = 0; A.homeR[i] = 8; A.pace[i] = 0.6; A.tx[i] = A.x[i]; A.ty[i] = 0; A.rng[i] = 77 + i; A.angle[i] = 0; }
    const log = [];
    for (let t = 0; t < 600; t++) { stepAnimals(A, 4, 0.1, M, Tb); if (t === 0) log.push(A.startled[0], A.state[0], A.startled[1]); }
    log.push(Array.from(A.x).join(','), Array.from(A.y).join(','), A.state[0]);
    return log;
  };
  const a = run(), b = run();
  assert.deepEqual(a, b);
  assert.equal(a[0], 1); assert.equal(a[1], 1); assert.equal(a[2], 0); assert.equal(a[a.length - 1], 0, 'na het vluchten weer rustig');
});

test('mesh: de matrix draait de kijkrichting en zet (x, z, y)', () => {
  const o = new Float32Array(32);
  writeInstanceMatrices(o, Float64Array.of(3, 9), Float64Array.of(4, 8), Float64Array.of(1.5, 0), Float64Array.of(Math.PI / 2, 0), 2, 0, 2, Uint8Array.of(0, 1));
  assert.ok(Math.abs(o[0]) < 1e-6 && Math.abs(o[2] - 2) < 1e-6, 'x-as wijst naar +z (wereld +y)');
  assert.equal(o[12], 3); assert.equal(o[13], 1.5); assert.equal(o[14], 4); assert.equal(o[15], 1);
  assert.equal(o[28], 0, 'verborgen is nul');
});

test('kernel en transfer: stap via bericht = directe stap, versie wordt bewaakt', () => {
  const mk = () => createSimKernel({ cars: 8, walkers: 8, animals: 4 });
  const req = { v: SIM_API_VERSION, dt: 0.05, n: { cars: 2, walkers: 2, animals: 1, movers: 1 },
    cars: { x: Float64Array.of(0, 8), y: Float64Array.of(0, 0), z: new Float64Array(2), angle: new Float64Array(2), speed: Float64Array.of(10, 5), halfLen: Float64Array.of(2, 2), halfWid: Float64Array.of(1, 1), driftX: new Float64Array(2), driftY: new Float64Array(2), room: Float64Array.of(1, 1), decel: Float64Array.of(6, 6), id: Int32Array.of(1, 2), ignoreId: Int32Array.of(-1, -1), passId: Int32Array.of(-1, -1), flags: new Uint16Array(2), pathX: Float64Array.of(0, 20, 8, 28), pathY: new Float64Array(4), pathOff: Int32Array.of(0, 2, 4) },
    walkers: { x: Float64Array.of(2, 3), y: Float64Array.of(20, 20), angle: new Float64Array(2), speed: Float64Array.of(1.3, 1.3), radius: Float64Array.of(0.3, 0.3), tx: Float64Array.of(10, 10), ty: Float64Array.of(20, 20), arrive: Float64Array.of(1, 1), turn: Float64Array.of(4, 4), state: Uint8Array.of(1, 1) },
    animals: { x: Float64Array.of(1), y: Float64Array.of(0), pace: Float64Array.of(0.6), homeR: Float64Array.of(3), rng: Uint32Array.of(5) }, movers: { mx: Float64Array.of(100), my: Float64Array.of(100), mspeed: Float64Array.of(0), mkind: Uint8Array.of(0) } };
  const K1 = mk(); K1.speciesTable.flee[0] = 10;
  const { antwoord } = handleSimMessage(K1, req);
  assert.equal(antwoord.cars.leader[0], 1); assert.ok(antwoord.cars.vmax[0] < 10, 'auto 0 remt voor auto 1');
  assert.ok(antwoord.walkers.x[0] > 2);
  const K2 = mk(); K2.speciesTable.flee[0] = 10; K2.nCars = 2; K2.nWalkers = 2; K2.nAnimals = 1; K2.movers.n = 1;
  for (const k of ['x', 'y', 'z', 'angle', 'speed', 'halfLen', 'halfWid', 'driftX', 'driftY', 'room', 'decel', 'id', 'ignoreId', 'passId', 'flags', 'pathX', 'pathY']) K2.cars[k].set(req.cars[k]);
  K2.cars.pathOff.set(req.cars.pathOff);
  for (const k of Object.keys(req.walkers)) K2.walkers[k].set(req.walkers[k]);
  for (const k of Object.keys(req.animals)) K2.animals[k].set(req.animals[k]);
  for (const k of Object.keys(req.movers)) K2.movers[k].set(req.movers[k]);
  stepSim(K2, 0.05);
  assert.equal(K2.carOut.vmax[0], antwoord.cars.vmax[0]); assert.equal(K2.walkers.x[0], antwoord.walkers.x[0]);
  assert.throws(() => handleSimMessage(mk(), { ...req, v: 99 }));
});

test('brug: objecten in, kern stapt, uitkomst terug (twee auto\'s achter elkaar, twee lopers)', async () => {
  await import('./node3d.mjs');
  const B = await import('../game/js/simkernelbridge.js');
  assert.equal(B.simKernelOn(), true);
  const K = createSimKernel({ cars: 8, walkers: 8, animals: 2 });
  const car = (id, x, speed) => ({ id, x, y: 0, z: 0, angle: 0, speed, halfLen: 2, halfWid: 0.9, road: {}, _path: [{ x, y: 0, s: 0 }, { x: x + 40, y: 0, s: 40 }] });
  const vs = [car(1, 0, 12), null, car(2, 7, 2)];
  assert.equal(B.packCars(K, vs, 0), 2);
  const walkers = [{ x: 3, y: 10, angle: 0, goal: { x: 20, y: 10 } }, { x: 3, y: 12, angle: 0, dead: true }];
  assert.equal(B.packWalkers(K, walkers), 2);
  K.speciesTable.flee[0] = 5;
  stepSim(K, 0.05);
  const res = [];
  assert.equal(B.unpackFollow(K, vs, res), 2);
  assert.equal(res[0].leader, 1); assert.ok(res[0].vmax < 12);
  assert.equal(B.unpackWalkers(K, walkers), 1);
  assert.ok(walkers[0].x > 3 && walkers[1].x === 3, 'de dode loper blijft staan');
  const h = B.routingHeap(); h.push(2, 1); h.push(1, 2); assert.equal(h.pop(), 2); assert.equal(B.routingHeap().size, 0);
});

for (const [name, f] of queue) { try { await f(); T.push([name, true]); } catch (e) { T.push([name, false, e]); } }
let fails = 0;
for (const [name, ok, e] of T) { if (ok) console.log('ok  ' + name); else { fails++; console.log('FAIL ' + name + '\n' + (e && e.stack)); } }
if (fails) process.exit(1);
console.log(`sim_kern_test: ${T.length} tests ok`);
