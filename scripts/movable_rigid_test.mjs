// Beweegbare bruggen: het dek draait, tilt of schuift star (geen vervorming), het scharnier ligt op de juiste plek,
// de hoek blijft binnen het maximum, en een wegdriehoek langs de hele brug wordt per helft van een dubbele klapbrug
// geknipt (de Werkmanbrug bij het Groninger Museum: een driehoek van 37 m draaide mee met een helft).
//   node scripts/movable_rigid_test.mjs   (het deel op de echte kaart: SKIP zonder game/world)
import fs from 'node:fs';
import './node3d.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const MB = await import('../game/js/movablebridges.js');
const M3 = await import('../game/js/movablebridges3d.js');
const { leafMarkings } = M3;

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

// 1. leafMarkings cuts a triangle as long as the span to the leaf
{
  const len = 40, b = { ax: 10, ay: 5, ux: 0.6, uy: 0.8, len };
  const at = (s, o) => [b.ax + b.ux * s - b.uy * o, 0.02, b.ay + b.uy * s + b.ux * o];
  const q = [at(0, -1), at(0, 1), at(len, -1), at(len, 1)];
  const P = [], U = [];
  for (const k of [0, 2, 1, 1, 2, 3]) { P.push(...q[k]); U.push(k < 2 ? 0 : 1, k % 2); }
  const area = (pos) => { let a = 0; for (let i = 0; i < pos.length; i += 9) a += Math.abs((pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]) - (pos[i + 6] - pos[i]) * (pos[i + 5] - pos[i + 2])) / 2; return a; };
  const m1 = leafMarkings(P, U, b, 0, len / 2, 1), m2 = leafMarkings(P, U, b, len, len / 2, -1);
  for (const [m, name] of [[m1, 'first'], [m2, 'second']]) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < m.pos.length; i += 3) { lo = Math.min(lo, m.pos[i]); hi = Math.max(hi, m.pos[i]); }
    ok(m.pos.length > 0 && lo > -1e-6 && hi < len / 2 + 1e-6, `${name} half: paint stays within its leaf (x ${lo.toFixed(2)}..${hi.toFixed(2)})`);
    ok(Math.abs(area(m.pos) - len / 2 * 2) < 1e-6, `${name} half: it gets exactly its half of the area`);
    ok(m.uv.length / 2 === m.pos.length / 3 && m.nrm.length === m.pos.length, `${name} half: uv and normals follow`);
  }
  // uv is interpolated: at the cut (the middle) it is 0.5 along the strip
  let found = false;
  for (let i = 0; i < m1.pos.length; i += 3) if (Math.abs(m1.pos[i] - len / 2) < 1e-9) { found = true; ok(Math.abs(m1.uv[i / 3 * 2] - 0.5) < 1e-9, 'uv at the cut is interpolated'); break; }
  ok(found, 'the first half reaches its cut');
  // a triangle past the end of the leaf is cut off at its end
  const m3 = leafMarkings(P, U, b, 0, 25, 1);
  let hi = -Infinity; for (let i = 0; i < m3.pos.length; i += 3) hi = Math.max(hi, m3.pos[i]);
  ok(Math.abs(hi - 25) < 1e-9, 'a triangle past the leaf is cut at its end');
}

// 2. the leaf moves as one rigid piece, about the right hinge, within the maximum angle
const mk = (kind, pts, over = {}) => ({ kind, movable: kind, bridge: true, pts, width: 6, cat: 'normal', name: kind + 'test', ...over });
const roads = [mk('bascule', [[100, 50], [112, 66]]), mk('bascule', [[300, 50], [324, 82]]), mk('swing', [[500, 50], [519.2, 64.4]]), mk('lift', [[700, 50], [719.2, 64.4]]), mk('retractable', [[900, 50], [919.2, 64.4]])];
MB.addMovableRoads(roads);
M3.initMovableBridges3D({ add() {}, remove() {} });
const views = M3._bridgeViewsForTest();
ok(views.length === roads.length, `a view per bridge (${views.length})`);
const MAXA = 1.25;
for (const v of views) {
  const { b } = v;
  const label = `${b.kind} ${b.len.toFixed(0)} m`;
  for (const L of v.leaves) {
    const pts = [];
    for (const x of [0, L.L / 2, L.L]) for (const z of [-b.half, 0, b.half]) for (const y of [0, 1]) pts.push(new THREE.Vector3(x, y, z));
    const dists = (ps) => { const d = []; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) d.push(ps[i].distanceTo(ps[j])); return d; };
    const ref = dists(pts);
    let worst = 0, hingeDrift = 0, maxTilt = 0;
    for (let k = 0; k <= 20; k++) {
      b.open = k / 20;
      M3.updateMovableBridges3D(b.x, b.y);
      L.pivot.updateMatrixWorld(true);
      const world = pts.map((p) => L.leaf.localToWorld(p.clone()));
      const d = dists(world);
      for (let i = 0; i < d.length; i++) worst = Math.max(worst, Math.abs(d[i] - ref[i]));
      if (b.kind === 'bascule' && k > 0) hingeDrift = Math.max(hingeDrift, L.leaf.localToWorld(new THREE.Vector3(0, 0, 0)).distanceTo(new THREE.Vector3(L.ex, 0, L.ey)));
      if (b.kind === 'swing') hingeDrift = Math.max(hingeDrift, L.leaf.localToWorld(new THREE.Vector3(L.L / 2, 0, 0)).distanceTo(L.pivot.localToWorld(new THREE.Vector3(L.L / 2, 0, 0))));
      const up = new THREE.Vector3(0, 1, 0).transformDirection(L.leaf.matrixWorld);
      maxTilt = Math.max(maxTilt, Math.acos(Math.min(1, up.y)));
    }
    ok(worst < 1e-6, `${label}: distances between deck points stay equal during the move (${worst.toExponential(1)})`);
    if (b.kind === 'bascule' || b.kind === 'swing') ok(hingeDrift < 1e-6, `${label}: the hinge stays on its place (${hingeDrift.toExponential(1)})`);
    if (b.kind === 'bascule') ok(Math.abs(maxTilt - MAXA) < 1e-6, `${label}: the leaf rises to ${MAXA} rad, not further (${maxTilt.toFixed(3)})`);
    else ok(maxTilt < 1e-6, `${label}: the deck stays level`);
    b.open = 1; M3.updateMovableBridges3D(b.x, b.y);
    L.pivot.updateMatrixWorld(true);
    const end = L.leaf.localToWorld(new THREE.Vector3(L.L, 0, 0));
    if (b.kind === 'bascule') ok(end.y > L.L * Math.sin(1.2) && end.y < L.L, `${label}: the far end of the leaf is up (${end.y.toFixed(1)} m)`);
    if (b.kind === 'lift') ok(Math.abs(end.y - 7) < 1e-6, `${label}: lifts 7 m`);
    b.open = 0; M3.updateMovableBridges3D(b.x, b.y);
  }
  if (v.leaves.length === 2) {
    for (const L of v.leaves) L.pivot.updateMatrixWorld(true);
    const e1 = v.leaves[0].leaf.localToWorld(new THREE.Vector3(v.leaves[0].L, 0, 0)), e2 = v.leaves[1].leaf.localToWorld(new THREE.Vector3(v.leaves[1].L, 0, 0));
    ok(e1.distanceTo(e2) < 0.01, `${label}: the halves meet in the middle when closed`);
  }
}

// 3. the real bridge in front of the Groninger Museum (H.N. Werkmanbrug, a double bascule with a two-point road)
const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) console.log('SKIP echte kaart: geen game/world');
else {
  const S = await import('../game/js/tilestore.js');
  const TW = await import('../game/js/tileworld.js');
  const PW = await import('../game/js/provinceworld.js');
  const RS = await import('../game/js/roadsurface.js');
  const G = await import('../game/js/gdt.js');
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
  const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
  const map = T.world;
  PW.initProvince({ index: T.index, world: map });
  const X = 86, Y = 820;
  const keys = new Set();
  for (let dx = -200; dx <= 200; dx += 100) for (let dy = -200; dy <= 200; dy += 100) { const [i, j] = G.tileIndexOf(X + dx, Y + dy); const k = G.tileKey(i, j); if (T.index.tiles[k]) keys.add(k); }
  await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
  map.tileQueue.run(1e9);
  RS.setRoadNetwork(map);
  const real = map.roadsNear(X, Y, 200).filter((r) => r.movable && /Werkman/.test(r.name || ''));
  ok(real.length === 1, 'the Werkmanbrug is on the map');
  if (real.length) {
    MB.resetMovableBridges();
    MB.addMovableRoads(real);
    M3.initMovableBridges3D({ add() {}, remove() {} }, map);
    const v = M3._bridgeViewsForTest().find((q) => q.b.r === real[0]);
    ok(v && v.leaves.length === 2, 'the Werkmanbrug has two leaves');
    for (const L of v ? v.leaves : []) {
      let lo = Infinity, hi = -Infinity;
      for (const c of L.leaf.children) {
        const pos = c.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) { lo = Math.min(lo, pos.getX(i)); hi = Math.max(hi, pos.getX(i)); }
      }
      ok(lo > -1e-4 && hi < L.L + 1e-4, `Werkmanbrug leaf ${L.dir}: all road triangles lie on the leaf (x ${lo.toFixed(2)}..${hi.toFixed(2)} of ${L.L.toFixed(1)})`);
    }
  }
}

console.log(fails ? `${fails} of ${n} FAILED` : `${n} movable-bridge rigidity checks passed`);
process.exit(fails ? 1 : 0);
