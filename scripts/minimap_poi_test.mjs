// Pure unit tests for minimap POI spatial indexing, top-k selection, flat priority sort,
// screen-space occupancy grid, and top-3 police selection against the linear baseline:
//   node scripts/minimap_poi_test.mjs
import assert from 'node:assert/strict';
import {
  POI_GRID_CELL_M,
  POI_GRID_MIN_ITEMS,
  getStaticPoiGrid,
  nearestWithinInto,
  sortFlatPoisByPriority,
  PoiOccupancyGrid,
  pushTopPolice,
} from '../game/js/minimappoi.js';

let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; };

// Deterministic PRNG (Mulberry32) so tests are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Reference linear baseline matching the original hud_panel.js implementation.
function baselineNearestWithin(list, x, y, r, max, predicate = null) {
  const hits = [];
  for (const it of list) {
    if (!it) continue;
    if (predicate && !predicate(it)) continue;
    const dx = it.x - x, dy = it.y - y;
    if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
    const d2 = dx * dx + dy * dy;
    if (d2 <= r * r) hits.push([d2, it]);
  }
  hits.sort((a, b) => a[0] - b[0]);
  return hits.slice(0, max).map((h) => h[1]);
}

// 1. Randomized equivalence against linear baseline (indexed spatial grid & linear modes)
{
  const rand = mulberry32(20261224);
  const items = [];
  for (let i = 0; i < 600; i++) {
    items.push({
      id: i,
      x: (rand() - 0.5) * 4000,
      y: (rand() - 0.5) * 4000,
      hidden: rand() < 0.25,
      layer: rand() < 0.2 ? 'rondvaarttour' : null,
    });
  }
  const out = [];
  const visible = (it) => !it.hidden;
  const tourVisible = (it) => it.layer === 'rondvaarttour' && !it.hidden;

  for (let trial = 0; trial < 40; trial++) {
    const px = (rand() - 0.5) * 3600;
    const py = (rand() - 0.5) * 3600;
    const r = [150, 420, 900][trial % 3];
    const max = [1, 2, 3, 24][trial % 4];

    const expectedAll = baselineNearestWithin(items, px, py, r, max);
    nearestWithinInto(items, px, py, r, max, out, null, true);
    assert.deepEqual(out, expectedAll, `indexed nearestWithin matches baseline (trial ${trial})`);

    const expectedVis = baselineNearestWithin(items, px, py, r, max, visible);
    nearestWithinInto(items, px, py, r, max, out, visible, true);
    assert.deepEqual(out, expectedVis, `indexed nearestWithin with hidden-area predicate matches baseline (trial ${trial})`);

    const expectedTour = baselineNearestWithin(items, px, py, r, max, tourVisible);
    nearestWithinInto(items, px, py, r, max, out, tourVisible, true);
    assert.deepEqual(out, expectedTour, `indexed nearestWithin with layer+hidden predicate matches baseline (trial ${trial})`);

    nearestWithinInto(items, px, py, r, max, out, visible, false);
    assert.deepEqual(out, expectedVis, `unindexed nearestWithin matches baseline (trial ${trial})`);
  }
  ok(true, '40 randomized queries match linear baseline across indexed/unindexed and predicates');
}

// 2. Exact radius cutoff boundary and equal-distance tie-breaking order
{
  const list = [];
  // Pad beyond POI_GRID_MIN_ITEMS so the spatial grid path is exercised.
  for (let i = 0; i < POI_GRID_MIN_ITEMS; i++) list.push({ id: `far-${i}`, x: 10000 + i * 300, y: 10000 });
  const a = { id: 'tie-a', x: 300, y: 0 };
  const b = { id: 'tie-b', x: -300, y: 0 };
  const c = { id: 'tie-c', x: 0, y: 300 };
  const d = { id: 'tie-d', x: 0, y: -300 };
  const edgeIn = { id: 'edge-in', x: 500, y: 0 };
  const edgeOut = { id: 'edge-out', x: 500.001, y: 0 };
  const diagOut = { id: 'diag-out', x: 400, y: 400 }; // inside box [-500,500] but d=565.7 > 500
  list.push(a, b, c, d, edgeIn, edgeOut, diagOut);

  const out = [];
  const expected = baselineNearestWithin(list, 0, 0, 500, 10);
  nearestWithinInto(list, 0, 0, 500, 10, out, null, true);
  assert.deepEqual(out.map((it) => it.id), ['tie-a', 'tie-b', 'tie-c', 'tie-d', 'edge-in']);
  assert.deepEqual(out, expected);

  // Truncated top-2 preserves exact input order among equal-distance ties across distinct grid cells.
  nearestWithinInto(list, 0, 0, 500, 2, out, null, true);
  assert.deepEqual(out.map((it) => it.id), ['tie-a', 'tie-b']);
  ok(true, 'exact radius boundary (d2 === r*r) and cross-cell tie ordering match baseline');
}

// 3. Mutable flags (wrakduik gedoken), dynamic moving lists, and grid length invalidation
{
  const wrecks = [];
  for (let i = 0; i < POI_GRID_MIN_ITEMS + 5; i++) {
    wrecks.push({ id: i, x: i * 20, y: 0, gedoken: false });
  }
  const out = [];
  const activeWreck = (w) => !w.gedoken;
  const g1 = getStaticPoiGrid(wrecks);
  nearestWithinInto(wrecks, 0, 0, 100, 1, out, activeWreck, true);
  ok(out.length === 1 && out[0].id === 0, 'nearest uncompleted wreck is selected first');

  // Marking wreck 0 as completed updates immediately without rebuilding the static grid.
  wrecks[0].gedoken = true;
  const g2 = getStaticPoiGrid(wrecks);
  ok(g1 === g2, 'static grid is reused when array reference and length are unchanged');
  nearestWithinInto(wrecks, 0, 0, 100, 1, out, activeWreck, true);
  ok(out.length === 1 && out[0].id === 1, 'completed wrakduik is excluded immediately via live predicate');

  // Appending to the static array invalidates the cached grid via length check.
  wrecks.push({ id: 999, x: 5, y: 0, gedoken: false });
  const g3 = getStaticPoiGrid(wrecks);
  ok(g3 !== g1, 'static grid rebuilds when source array length changes');
  nearestWithinInto(wrecks, 0, 0, 100, 1, out, activeWreck, true);
  ok(out.length === 1 && out[0].id === 999, 'newly appended POI is found after length invalidation');

  // Dynamic moving list (live buses) bypasses the static grid when indexed=false.
  const buses = Array.from({ length: POI_GRID_MIN_ITEMS + 4 }, (_, i) => ({ id: i, x: 2000 + i * 50, y: 0 }));
  nearestWithinInto(buses, 0, 0, 200, 2, out, null, false);
  ok(out.length === 0, 'distant dynamic buses are out of range');
  buses[10].x = 40;
  nearestWithinInto(buses, 0, 0, 200, 2, out, null, false);
  ok(out.length === 1 && out[0].id === 10, 'moved dynamic bus is picked up immediately when indexed=false');
  ok(POI_GRID_CELL_M === 250, 'static spatial grid cell size is 250 m');
}

// 4. Flat [kind, x, y, ...] priority sorting matches tuple sort (including tie stability)
{
  const priMap = { home: 90, hospital: 80, garage: 70, shop: 50, landmark: 40, horeca: 20 };
  const pri = (k) => priMap[k] || 0;
  const tuples = [
    ['horeca', 10, 20],
    ['shop', 30, 40],
    ['home', 50, 60],
    ['shop', 70, 80],
    ['landmark', 90, 100],
    ['hospital', 110, 120],
    ['garage', 130, 140],
    ['shop', 150, 160],
  ];
  const expectedTuples = tuples.slice().sort((a, b) => pri(b[0]) - pri(a[0]));
  const flat = [];
  for (const [k, x, y] of tuples) flat.push(k, x, y);
  sortFlatPoisByPriority(flat, pri);
  const actualTuples = [];
  for (let i = 0; i < flat.length; i += 3) actualTuples.push([flat[i], flat[i + 1], flat[i + 2]]);
  assert.deepEqual(actualTuples, expectedTuples);
  ok(true, 'flat POI priority sort matches tuple sort with stable tie ordering');
}

// 5. Screen-space PoiOccupancyGrid matches linear placed[] scan
{
  const rand = mulberry32(998877);
  const sizePx = 250;
  const gapPx = 22;
  const gap2 = gapPx * gapPx;
  const grid = new PoiOccupancyGrid(sizePx, gapPx);

  for (let frame = 0; frame < 10; frame++) {
    grid.clear();
    const placed = [];
    for (let i = 0; i < 80; i++) {
      // Include points near borders and slightly outside [0, 250] to test clamping.
      const sx = -15 + rand() * (sizePx + 30);
      const sy = -15 + rand() * (sizePx + 30);
      let linearBlocked = false;
      for (let j = 0; j < placed.length && !linearBlocked; j += 2) {
        const dx = placed[j] - sx;
        const dy = placed[j + 1] - sy;
        linearBlocked = dx * dx + dy * dy < gap2;
      }
      const gridBlocked = grid.isBlocked(sx, sy, gap2);
      assert.equal(gridBlocked, linearBlocked, `occupancy grid matches linear scan (frame ${frame}, i ${i})`);
      if (!linearBlocked) {
        placed.push(sx, sy);
        grid.add(sx, sy);
      }
    }
  }
  ok(true, 'PoiOccupancyGrid matches linear placed[] scan across 10 frames x 80 candidates');
}

// 6. Top-3 police selection matches full sort + slice without allocating
{
  const rand = mulberry32(13579);
  const out = [];
  const pool = [];
  const MAX_POLITIE = 3;

  for (const count of [0, 1, 2, 3, 4, 15, 25]) {
    const units = [];
    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * 800;
      const y = (rand() - 0.5) * 800;
      units.push({ x, y, kind: i % 3 === 0 ? 'policeFoot' : 'police', angle: rand() * 6.28, d: x * x + y * y });
    }
    const expected = units.slice().sort((a, b) => a.d - b.d).slice(0, MAX_POLITIE);

    out.length = 0;
    for (const u of units) pushTopPolice(out, pool, MAX_POLITIE, u.x, u.y, u.kind, u.angle, u.d);

    assert.equal(out.length, expected.length, `top-3 police length matches for count=${count}`);
    for (let i = 0; i < expected.length; i++) {
      assert.equal(out[i].x, expected[i].x);
      assert.equal(out[i].y, expected[i].y);
      assert.equal(out[i].kind, expected[i].kind);
      assert.equal(out[i].angle, expected[i].angle);
      assert.equal(out[i].d, expected[i].d);
    }
  }
  ok(pool.length <= MAX_POLITIE, `police pool bounded to ${MAX_POLITIE} reusable objects`);
  ok(true, 'top-3 police selection matches full sort + slice across 0..25 units');
}

console.log(`minimap_poi_test: ${passed} controles ok`);
