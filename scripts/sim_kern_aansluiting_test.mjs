// Sim-kern (#1460, v077-b): parity-tests van elke aansluiting op het gameplaypad, kern aan tegen het oude JS-pad (zelfde invoer, exact dezelfde uitkomst),
// plus de terugval bij een fout en de schakelaar ?perfoff=simkern.
//   node scripts/sim_kern_aansluiting_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const B = await import('../game/js/simkernelbridge.js');
const { followSpeedLimit } = await import('../game/js/vehicle/traffic.js');
const { resolveBuildingCollisions } = await import('../game/js/collision.js');
const { TerrainField } = await import('../game/js/terrainraster.js');
const { fleeFrom, SPECIES_IDS } = await import('../game/js/dierenplan.js');
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');

let seed = 20260101;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const queue = [];
const test = (name, f) => queue.push([name, f]);
const same = (a, b, what) => assert.ok(Object.is(a, b) || (a === b), `${what}: ${a} != ${b}`);

// ---- verkeer: followSpeedLimit -----------------------------------------------------------------------------------------------------
function makeScene(n) {
  const vehicles = [];
  for (let i = 0; i < n; i++) {
    const lane = rnd() < 0.5 ? 0 : 1, x = 10 + rnd() * 160, y = lane * 3.5 + (rnd() - 0.5) * 1.2, ang = (lane ? Math.PI : 0) + (rnd() - 0.5) * 0.3;
    const kind = rnd();
    const v = { id: i + 1, x, y, z: rnd() < 0.05 ? 5 : 0, angle: ang, speed: rnd() * 14, halfLen: kind < 0.1 ? 1 : 2.2, halfWid: kind < 0.1 ? 0.4 : 0.9, driftX: (rnd() - 0.5) * 0.4, driftY: (rnd() - 0.5) * 0.4, road: {} };
    if (kind < 0.1) v.isBike = true;
    if (kind > 0.1 && kind < 0.15) { v.parked = true; v.road = null; v.speed = 0; }
    if (kind > 0.15 && kind < 0.2) v.indicator = 'hazard';
    if (kind > 0.2 && kind < 0.25) v.isBoat = true;
    if (kind > 0.25 && kind < 0.3) v.wrecked = true;
    if (kind > 0.3 && kind < 0.36) { v.oplegger = { x: x - Math.cos(ang) * 9, y: y - Math.sin(ang) * 9, angle: ang, halfLen: 6, halfWid: 1.2, coupled: rnd() < 0.5 }; }
    if (kind > 0.36 && kind < 0.4) v.driver = 'player';
    vehicles.push(v);
  }
  return vehicles;
}
function pathFor(v) {
  const pts = []; let s = 0;
  const bend = (rnd() - 0.5) * 0.4;
  for (let k = 0; k < 7; k++) { const a = v.angle + bend * (k / 6); const px = (pts.length ? pts[pts.length - 1].x : v.x) + (k ? Math.cos(a) * 8 : 0), py = (pts.length ? pts[pts.length - 1].y : v.y) + (k ? Math.sin(a) * 8 : 0); if (k) s += 8; pts.push({ x: px, y: py, s }); }
  return pts;
}
test('verkeer: followSpeedLimit identiek met en zonder kern (400 scenes, oplegger, alarmlichten, kruipen, inhalen, negeren, achtervolging)', () => {
  let leaders = 0, trailers = 0, total = 0;
  for (let sc = 0; sc < 400; sc++) {
    const vehicles = makeScene(10 + Math.floor(rnd() * 30));
    const world = { vehicles, time: 100, _vehStamp: sc + 1 };
    for (let k = 0; k < 6; k++) {
      const v = vehicles[Math.floor(rnd() * vehicles.length)];
      if (v.isBoat || v.parked) continue;
      const r = rnd();
      if (r < 0.2) { v.creepUntil = 200; }
      if (r > 0.2 && r < 0.4) { v.ignoreUntil = 200; v.ignoreId = 1 + Math.floor(rnd() * vehicles.length); }
      if (r > 0.4 && r < 0.6) { v.laneMode = 'pass'; v.passId = 1 + Math.floor(rnd() * vehicles.length); }
      if (r > 0.6 && r < 0.7) { v.chaseDodge = true; }
      const path = pathFor(v), decel = 4 + rnd() * 4, chase = rnd() < 0.2;
      B.setSimKernelEnabled(false);
      const a = followSpeedLimit(v, path, world, decel, chase);
      const ra = { vmax: a.vmax, leader: a.leader, leaderS: a.leaderS, gap: a.gap };
      B.setSimKernelEnabled(true);
      const b = followSpeedLimit(v, path, world, decel, chase);
      same(b.vmax, ra.vmax, 'vmax'); same(b.leaderS, ra.leaderS, 'leaderS'); same(b.gap, ra.gap, 'gap');
      assert.ok(b.leader === ra.leader || (b.leader && ra.leader && b.leader.isTrailerBody && ra.leader.isTrailerBody && b.leader.id === ra.leader.id), 'leider');
      total++; if (ra.leader) leaders++; if (ra.leader && ra.leader.isTrailerBody) trailers++;
    }
  }
  assert.ok(leaders > 100 && trailers > 3, `dekking: ${leaders} leiders, ${trailers} opleggers van ${total}`);
  assert.equal(B.simKernelFailed(), false, 'geen stille fout');
});

// ---- botsing ------------------------------------------------------------------------------------------------------------------------
test('botsing: resolveBuildingCollisions identiek met en zonder kern (concaaf, op de rand, binnen)', () => {
  const blds = [];
  for (let i = 0; i < 40; i++) {
    const cx = rnd() * 200, cy = rnd() * 200, w = 5 + rnd() * 15, h = 5 + rnd() * 15;
    const pts = rnd() < 0.4 ? [[cx, cy], [cx + w, cy], [cx + w, cy + h / 2], [cx + w / 2, cy + h / 2], [cx + w / 2, cy + h], [cx, cy + h], [cx, cy]] : [[cx, cy], [cx + w, cy], [cx + w, cy + h], [cx, cy + h], [cx, cy]];
    blds.push({ pts, bounds: [cx, cy, cx + w, cy + h] });
  }
  const map = { roadsNear: () => [], footwaysNear: () => [], buildingsNear: (x, y, r) => blds.filter((b) => !(x + r < b.bounds[0] || x - r > b.bounds[2] || y + r < b.bounds[1] || y - r > b.bounds[3])) };
  let moved = 0;
  for (let t = 0; t < 1500; t++) {
    let x = rnd() * 220, y = rnd() * 220;
    if (t % 10 === 0) { const b = blds[t % blds.length]; x = b.pts[1][0]; y = b.pts[1][1] + 1; } // precies op een rand
    const r = 0.25 + rnd() * 0.6;
    B.setSimKernelEnabled(false); const a = resolveBuildingCollisions(x, y, r, map);
    B.setSimKernelEnabled(true); const c = resolveBuildingCollisions(x, y, r, map);
    same(c[0], a[0], 'x'); same(c[1], a[1], 'y');
    if (a[0] !== x || a[1] !== y) moved++;
  }
  assert.ok(moved > 100, 'er wordt echt geduwd: ' + moved);
  assert.equal(B.simKernelFailed(), false);
});

// ---- terrein ------------------------------------------------------------------------------------------------------------------------
test('terrein: TerrainField.at (kern) = atJs (oud) na toevoegen, vervangen en weghalen', () => {
  const F = new TerrainField();
  const mk = (x0, y0, w, h, cell) => { const z = new Float32Array(w * h); for (let k = 0; k < z.length; k++) z[k] = rnd() * 6 - 2; if (rnd() < 0.5) z[Math.floor(rnd() * z.length)] = NaN; return { w, h, cell, x0, y0, z, codec: 1, data: new Uint8Array(0) }; };
  const keys = [];
  const check = () => { for (let i = 0; i < 400; i++) { const x = 280 + rnd() * 3500, y = 30 + rnd() * 2500; same(F.at(x, y), F.atJs(x, y), `punt ${x.toFixed(1)},${y.toFixed(1)}`); } };
  for (let i = 0; i < 6; i++) { F.add('t' + i, mk(330 + (i % 3) * 1000, 75 + Math.floor(i / 3) * 1000, 50, 50, 20)); keys.push('t' + i); }
  F.add('l1', mk(500, 400, 30, 30, 5)); F.add('l2', mk(900, 500, 40, 20, 8)); F.add('rand', mk(1330, 75, 30, 30, 10));
  check();
  F.drop('t1'); F.drop('l1'); check();
  F.add('n1', mk(1330, 75, 50, 50, 20)); F.add('t3', mk(330, 1075, 50, 50, 20)); check(); // hergebruik van een vrij slot, vervanging op dezelfde sleutel
  F.add('t3', mk(330, 1075, 50, 50, 20)); F.add('t0', mk(330, 75, 20, 20, 50)); check(); // andere grootte op dezelfde sleutel
  assert.ok(F.hf && F.hf.order.length === F.rasters.size, 'spiegel loopt gelijk');
  assert.equal(B.simKernelFailed(), false);
});

// ---- voetgangers en dieren --------------------------------------------------------------------------------------------------------
test('voetgangers: kernelDodge = de oude formule', () => {
  let dodged = 0;
  for (let t = 0; t < 3000; t++) {
    const ped = { x: rnd() * 30, y: rnd() * 10 - 5 }, v = { x: 5 + rnd() * 10, y: rnd() * 6 - 3, angle: (rnd() - 0.5) * 1.6, speed: rnd() * 12 - 2, halfLen: 2.2, halfWid: 0.9 };
    const fx = Math.cos(v.angle), fy = Math.sin(v.angle), dx = ped.x - v.x, dy = ped.y - v.y, fwd = dx * fx + dy * fy, lat = dy * fx - dx * fy, reach = v.halfLen + 2.5 + Math.max(0, v.speed) * 1.1;
    const ref = (fwd < 0 || fwd > reach || Math.abs(lat) > v.halfWid + 1.2) ? null : Math.atan2(fx * (lat >= 0 ? 1 : -1), -fy * (lat >= 0 ? 1 : -1));
    const got = B.kernelDodge(ped, v);
    same(got, ref, 'koers'); if (ref !== null) dodged++;
  }
  assert.ok(dodged > 100);
});
test('dieren: fleeFrom identiek met en zonder kern voor alle soorten', () => {
  let flee = 0;
  for (const kind of SPECIES_IDS) for (let t = 0; t < 400; t++) {
    const mover = { x: rnd() * 30, y: rnd() * 30, speed: rnd() < 0.3 ? 0 : rnd() * 12, kind: rnd() < 0.5 ? 'voertuig' : 'speler' }, ax = rnd() * 30, ay = rnd() * 30;
    B.setSimKernelEnabled(false); const a = fleeFrom(kind, ax, ay, mover);
    B.setSimKernelEnabled(true); const b = fleeFrom(kind, ax, ay, mover);
    if (!a) { assert.equal(b, null); continue; }
    flee++; same(b.ux, a.ux, 'ux'); same(b.uy, a.uy, 'uy'); same(b.speed, a.speed, 'speed'); assert.equal(b.move, a.move);
  }
  assert.ok(flee > 200);
});

// ---- beeld ----------------------------------------------------------------------------------------------------------------------------------
test('beeld: kernelMatrix = Matrix4.compose (rotation.y = -hoek) tot op float-afronding', () => {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const arr = new Float32Array(16 * 3);
  for (let t = 0; t < 200; t++) {
    const x = rnd() * 1000, y = rnd() * 1000, z = rnd() * 5, a = (rnd() - 0.5) * 12;
    assert.equal(B.kernelMatrix(arr, 2, x, z, y, a, 1), true);
    q.setFromAxisAngle(up, -a); m.compose(p.set(x, z, y), q, s);
    for (let i = 0; i < 16; i++) assert.ok(Math.abs(arr[32 + i] - m.elements[i]) < 1e-3 * Math.max(1, Math.abs(m.elements[i])) && Math.abs(arr[32 + i] - m.elements[i]) < 2e-3, `element ${i}: ${arr[32 + i]} vs ${m.elements[i]}`);
  }
});

// ---- terugval en schakelaar -----------------------------------------------------------------------------------------------------------
test('terugval: een fout in de kern zet hem uit en het oude pad levert het antwoord', () => {
  B.setSimKernelEnabled(true);
  const vehicles = makeScene(12), world = { vehicles, time: 5, _vehStamp: 999 }, v = vehicles[0];
  const path = pathFor(v);
  B.setSimKernelEnabled(false); const ref = followSpeedLimit(v, path, world, 5, false); const rv = ref.vmax, rl = ref.leader;
  B.setSimKernelEnabled(true);
  const warn = console.warn; let warned = 0; console.warn = () => { warned++; };
  const bad = path.slice(); bad[2] = null; // laat de kern struikelen op het pad
  try { followSpeedLimit(v, bad, world, 5, false); } catch { /* het oude pad struikelt op dit pad ook: we testen alleen dat de kern uitgaat */ }
  console.warn = warn;
  assert.equal(B.simKernelFailed(), true, 'de kern is uit na de fout');
  assert.equal(B.simKernelOn(), false);
  assert.equal(warned, 1, 'een melding');
  const again = followSpeedLimit(v, path, world, 5, false);
  same(again.vmax, rv, 'oud pad na de fout'); assert.equal(again.leader, rl);
  B.setSimKernelEnabled(true);
  assert.equal(B.simKernelOn(), true, 'herstel');
});
test('schakelaar: ?perfoff=simkern (window.__perfOffDyn) zet de kern uit', () => {
  B.setSimKernelEnabled(true);
  globalThis.window = { __perfOffDyn: new Set(['simkern']) };
  try { assert.equal(B.simKernelOn(), false); assert.equal(B.kernelDodge({ x: 0, y: 0 }, { x: 0, y: 0, angle: 0, speed: 1, halfLen: 2, halfWid: 1 }), undefined); } finally { delete globalThis.window; }
  assert.equal(B.simKernelOn(), true);
});

let fails = 0;
for (const [name, f] of queue) { try { await f(); console.log('ok  ' + name); } catch (e) { fails++; console.log('FAIL ' + name + '\n' + (e && e.stack)); } }
if (fails) process.exit(1);
console.log(`sim_kern_aansluiting_test: ${queue.length} tests ok`);
