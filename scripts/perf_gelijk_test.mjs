// De versnelde paden van de tegelbouw geven dezelfde uitkomst als de oorspronkelijke rekensom (#1460, v072-perf-j):
//   - areaOnRoad (propfilter.js): per wegsegment de rasterpunten in zijn doos, snijpuntentelling per rij
//   - SpatialGrid.query / queryRadius (spatialgrid.js): hergebruikte dedupe-set en het cache van de laatste zoekvragen
// De referenties hieronder zijn de oude implementaties letterlijk; de test vergelijkt ze op willekeurige gegevens en, met een
// wereld (GAME_WORLD), op de echte stadstegels.
//   node scripts/perf_gelijk_test.mjs
import assert from 'node:assert/strict';
import { areaOnRoad, outlineOnRoad, inWaterAt, inBuildingAt, onGroundRoad, waterDistance, misplacedBuilding } from '../game/js/propfilter.js';
import { SpatialGrid } from '../game/js/spatialgrid.js';
import { pointInPolygon } from '../game/js/polygon.js';
import { polygonBounds } from '../game/js/util.js';
import { markDryRoad, markDryRoadsAround } from '../game/js/mapdata.js';
import { gridItems } from '../game/js/spatialgrid.js';
import { wereldMap, heeftWereld, laadStadTegels } from './lib/stadtegels.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

// ---- referentie: de oude areaOnRoad met onRoadAmong
const REACH = 12, HOOG_MAAIVELD = 0.5;
const zAt = (r, i, tt) => (!r.z || r.z.length < i + 2 ? 0 : r.z[i] + (r.z[i + 1] - r.z[i]) * tt);
function onRoadAmong(list, x, y, margin, foot) {
  for (const r of list) {
    const P = r.pts;
    if (!P || P.length < 2 || r.bridge || r.tunnel) continue;
    if (r.cat === 'foot' && !foot) continue;
    const room = (r.width || 4) / 2 + margin;
    const b = r.bounds;
    if (b && (x < b[0] - room || x > b[2] + room || y < b[1] - room || y > b[3] + room)) continue;
    const rr = room * room;
    for (let i = 0; i + 1 < P.length; i++) {
      const A = P[i], B = P[i + 1], ax = A[0], ay = A[1], bx = B[0], by = B[1];
      if ((x < ax - room && x < bx - room) || (x > ax + room && x > bx + room) || (y < ay - room && y < by - room) || (y > ay + room && y > by + room)) continue;
      const abx = bx - ax, aby = by - ay, len2 = abx * abx + aby * aby;
      let tt = len2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / len2 : 0;
      tt = tt <= 0 ? 0 : tt >= 1 ? 1 : tt;
      const ex = x - (ax + abx * tt), ey = y - (ay + aby * tt);
      if (ex * ex + ey * ey > rr) continue;
      if (zAt(r, i, tt) > HOOG_MAAIVELD) continue;
      return true;
    }
  }
  return false;
}
function roadsAround(map, q) {
  if (!map || !map.roadsNear) return null;
  const hx = (q[2] - q[0]) / 2, hy = (q[3] - q[1]) / 2;
  const all = map.roadsNear((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, Math.max(hx, hy) + REACH);
  const out = [];
  for (const r of all) {
    const P = r.pts;
    if (!P || P.length < 2 || r.bridge || r.tunnel || r.cat === 'foot') continue;
    const room = (r.width || 4) / 2;
    const b = r.bounds;
    if (b && (q[2] < b[0] - room || q[0] > b[2] + room || q[3] < b[1] - room || q[1] > b[3] + room)) continue;
    out.push(r);
  }
  return out;
}
function areaOnRoadRef(map, P, step = 1) {
  const q = polygonBounds(P);
  const roads = roadsAround(map, q);
  if (!roads) return 0;
  if (!roads.length) return 0;
  let nn = 0, hit = 0;
  for (let x = q[0] + step / 2; x < q[2]; x += step) for (let y = q[1] + step / 2; y < q[3]; y += step) {
    if (!pointInPolygon(x, y, P)) continue;
    nn++;
    if (onRoadAmong(roads, x, y, 0, false)) hit++;
  }
  return nn ? hit / nn : 0;
}

function outlineOnRoadRef(map, P) {
  const roads = roadsAround(map, polygonBounds(P));
  if (!roads) return 0;
  let nn = 0, all = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], c = P[(i + 1) % P.length];
    for (let k = 0; k < 4; k++) { all++; if (onRoadAmong(roads, a[0] + ((c[0] - a[0]) * k) / 4, a[1] + ((c[1] - a[1]) * k) / 4, -0.5, false)) nn++; }
  }
  return all ? nn / all : 0;
}

let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const bnd = (pts) => polygonBounds(pts);

t('areaOnRoad: willekeurige vlakken en wegen (ook met brug, voetpad, hoogte en schuine wegen) geven bit voor bit hetzelfde aandeel', () => {
  let hitsSeen = 0, cmp = 0, outSeen = 0;
  for (let it = 0; it < 4000; it++) {
    const roads = [];
    const nr = Math.floor(rnd() * 4);
    for (let k = 0; k < nr; k++) {
      const pts = [];
      let x = rnd() * 60 - 10, y = rnd() * 60 - 10;
      const ns = 2 + Math.floor(rnd() * 5);
      for (let s = 0; s < ns; s++) { pts.push([x, y]); x += (rnd() - 0.4) * 30; y += (rnd() - 0.5) * 30; }
      const r = { pts, bounds: rnd() < 0.9 ? bnd(pts) : undefined, width: rnd() < 0.2 ? undefined : 2 + rnd() * 8, cat: ['normal', 'minor', 'foot', 'service'][Math.floor(rnd() * 4)] };
      if (rnd() < 0.1) r.bridge = true;
      if (rnd() < 0.05) r.tunnel = true;
      if (rnd() < 0.15) r.z = pts.map(() => rnd() * 1.2);
      roads.push(r);
    }
    const nv = 3 + Math.floor(rnd() * 8);
    const cx = rnd() * 50, cy = rnd() * 50, rad = 3 + rnd() * 25;
    const P = [];
    for (let v = 0; v < nv; v++) { const a = (v / nv) * Math.PI * 2 + rnd() * 0.3; const rr = rad * (0.4 + rnd() * 0.6); P.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    if (rnd() < 0.5) P.push([P[0][0], P[0][1]]);
    const map = { roadsNear: (x, y, r) => roads.filter((o) => !o.bounds || (x >= o.bounds[0] - r && x <= o.bounds[2] + r && y >= o.bounds[1] - r && y <= o.bounds[3] + r)) };
    for (const step of [1, 2]) {
      const a = areaOnRoad(map, P, step), b = areaOnRoadRef(map, P, step);
      assert.ok(Object.is(a, b), `areaOnRoad ${a} <> ${b} (it ${it}, step ${step})`);
      cmp++; if (b > 0) hitsSeen++;
    }
    const o1 = outlineOnRoad(map, P), o2 = outlineOnRoadRef(map, P);
    assert.ok(Object.is(o1, o2), `outlineOnRoad ${o1} <> ${o2} (it ${it})`);
    if (o2 > 0) outSeen++;
  }
  assert.ok(outSeen > 100, `te weinig omtrekken op een weg: ${outSeen}`);
  assert.ok(hitsSeen > 200, `te weinig gevallen met een aandeel > 0: ${hitsSeen}/${cmp}`);
});

t('areaOnRoad: zonder kaart, zonder wegen en een plat vlak', () => {
  assert.equal(areaOnRoad(null, [[0, 0], [1, 0], [1, 1]]), 0);
  assert.equal(areaOnRoad({ roadsNear: () => [] }, [[0, 0], [5, 0], [5, 5], [0, 5]]), 0);
  assert.equal(areaOnRoad({ roadsNear: () => [{ pts: [[0, 0], [9, 0]], width: 4, cat: 'normal' }] }, [[0, 0], [5, 0], [10, 0]]), 0);
});

// ---- SpatialGrid.query: de oude implementatie als referentie
function queryRef(grid, minx, miny, maxx, maxy) {
  const { cx0, cy0, cx1, cy1 } = grid.cellRange(minx, miny, maxx, maxy);
  if (cx0 === cx1 && cy0 === cy1) { const arr = grid.map.get(grid.key(cx0, cy0)); return arr ? arr.slice() : []; }
  const seen = new Set(), out = [];
  for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
    const arr = grid.map.get(grid.key(cx, cy));
    if (!arr) continue;
    for (const item of arr) if (!seen.has(item)) { seen.add(item); out.push(item); }
  }
  return out;
}
t('SpatialGrid.query: zelfde lijst in dezelfde volgorde, ook na insert, remove, update, touch en clear, en een eigen kopie per aanroep', () => {
  const g = new SpatialGrid(80);
  const items = [];
  const mk = (i) => { const x = rnd() * 1000, y = rnd() * 1000, w = rnd() < 0.3 ? rnd() * 300 : rnd() * 20, h = rnd() < 0.3 ? rnd() * 300 : rnd() * 20; return { i, b: [x, y, x + w, y + h] }; };
  for (let i = 0; i < 400; i++) { const o = mk(i); items.push(o); g.insert(o, o.b); }
  const check = () => {
    for (let k = 0; k < 60; k++) {
      const x = rnd() * 1000, y = rnd() * 1000, r = rnd() < 0.5 ? rnd() * 40 : rnd() * 400;
      const want = queryRef(g, x - r, y - r, x + r, y + r);
      const a = g.query(x - r, y - r, x + r, y + r), b = g.queryRadius(x, y, r), c = g.query(x - r, y - r, x + r, y + r);
      assert.deepEqual(a, want); assert.deepEqual(b, want); assert.deepEqual(c, want);
      assert.notEqual(a, c, 'elke aanroep krijgt een eigen array');
      if (a.length) { a.pop(); a.reverse(); assert.deepEqual(g.query(x - r, y - r, x + r, y + r), want, 'een wijziging van het resultaat raakt het cache niet'); }
    }
  };
  check();
  for (let round = 0; round < 6; round++) {
    check();
    for (let k = 0; k < 30; k++) {
      const o = items[Math.floor(rnd() * items.length)], nb = mk(0).b;
      const m = Math.floor(rnd() * 4);
      if (m === 0) { g.update(o, o.b, nb); o.b = nb; }
      else if (m === 1) { g.remove(o, o.b); g.insert(o, o.b); }
      else if (m === 2) { g.remove(o, o.b); o.b = nb; g.insert(o, o.b); }
      else { g.map.clear(); for (const p of items) g.insert(p, p.b); g.touch(); }
    }
    // dezelfde zoekvraag vlak voor en na een wijziging
    const qv = [100, 100, 600, 600];
    const voor = g.query(...qv);
    const extra = { i: -1, b: [300, 300, 310, 310] };
    g.insert(extra, extra.b);
    assert.deepEqual(g.query(...qv), queryRef(g, ...qv));
    assert.ok(g.query(...qv).includes(extra), 'een nieuw item komt direct in de zoekvraag');
    g.remove(extra, extra.b);
    assert.deepEqual(g.query(...qv), voor);
  }
  g.clear();
  assert.deepEqual(g.query(0, 0, 1000, 1000), []);
});

// ---- echte tegels
if (heeftWereld()) {
  const { world: map } = await laadStadTegels(wereldMap());
  const seen = new Set(), list = [];
  seed = 99;
  for (let i = 0; i < 400; i++) for (const b of map.buildingsNear((rnd() - 0.5) * 7000, (rnd() - 0.5) * 7000, 60)) if (!seen.has(b)) { seen.add(b); list.push(b); }
  let cmp = 0, pos = 0;
  for (const b of list) {
    if (!b.pts || b.pts.length < 3) continue;
    for (const step of [1, 2]) {
      const a = areaOnRoad(map, b.pts, step), r = areaOnRoadRef(map, b.pts, step);
      assert.ok(Object.is(a, r), `areaOnRoad echt gebouw: ${a} <> ${r}`);
      cmp++; if (r > 0) pos++;
    }
    assert.ok(Object.is(outlineOnRoad(map, b.pts), outlineOnRoadRef(map, b.pts)), 'outlineOnRoad echt gebouw');
    {
      const fx = b.pts.reduce((p, q) => p + q[0], 0) / b.pts.length, fy = b.pts.reduce((p, q) => p + q[1], 0) / b.pts.length;
      assert.equal(inWaterAt(map, fx, fy, 0.5), waterDistance(map, fx, fy, 0.5) === 0, 'inWaterAt = waterDistance === 0');
      for (const [dx, dy] of [[0, 0], [1, 2], [-3, 1]]) assert.equal(inWaterAt(map, b.pts[0][0] + dx, b.pts[0][1] + dy, 0.5), waterDistance(map, b.pts[0][0] + dx, b.pts[0][1] + dy, 0.5) === 0);
    }
    misplacedBuilding(map, b);
  }
  // de bouwende SpatialGrids van de kaart: dezelfde lijst als de referentie
  let qn = 0;
  for (let k = 0; k < 300; k++) {
    const x = (rnd() - 0.5) * 7000, y = (rnd() - 0.5) * 7000, r = 20 + rnd() * 350;
    for (const gname of ['buildingGrid', 'roadGrid', 'waterGrid']) {
      const g = map[gname]; if (!g || !g.map) continue;
      assert.deepEqual(g.query(x - r, y - r, x + r, y + r), queryRef(g, x - r, y - r, x + r, y + r));
      qn++;
    }
  }
  // droge kruisingen: per water de wegen eromheen toetsen, oud (alle wegen in de cirkel) tegen nieuw (alleen wegen die de doos raken)
  {
    const roads = gridItems(map.roadGrid), waters = gridItems(map.waterGrid).filter((w) => w.bounds);
    const reset = () => { for (const r of roads) if (r.dryCrossing) { r.bridge = false; r.dryCrossing = false; } };
    const flags = () => roads.map((r) => (r.bridge ? 1 : 0) + (r.dryCrossing ? 2 : 0)).join('');
    const echt = flags();
    reset();
    for (const w of waters) { const b = w.bounds; for (const r of map.roadsNear((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.hypot(b[2] - b[0], b[3] - b[1]) / 2)) markDryRoad(map, r); }
    const oud = flags();
    reset();
    for (const w of waters) markDryRoadsAround(map, w);
    const nieuw = flags();
    assert.equal(nieuw, oud, 'markDryRoadsAround markeert dezelfde wegen als de oude cirkelronde');
    reset();
    for (const w of waters) { const b = w.bounds; for (const r of map.roadsNear((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 + 2)) markDryRoad(map, r); }
    const oud2 = flags();
    reset();
    for (const w of waters) markDryRoadsAround(map, w, 2);
    assert.equal(flags(), oud2);
    console.log(`   droge kruisingen: ${oud.split('').filter((c) => c === '3').length} wegen, ${waters.length} watervlakken (gelijk aan de bestaande markering: ${oud === echt})`);
    reset();
    for (const r of roads) markDryRoad(map, r);
  }
  // de zoeklijst-in-een-bestaande-array van de toetsen (…Into) tegen de gewone zoekvragen, op willekeurige punten
  {
    const plain = { roadsNear: (...a) => map.roadsNear(...a), buildingsNear: (...a) => map.buildingsNear(...a), waterNear: (...a) => map.waterNear(...a), flatWaterNear: (...a) => map.flatWaterNear(...a) };
    let wet = 0, huis = 0, weg = 0;
    const pts = [];
    for (const b of list.slice(0, 3000)) { pts.push([b.pts[0][0], b.pts[0][1]], [b.pts[0][0] + 3, b.pts[0][1] - 2]); }
    for (let i = 0; i < 3000; i++) { const g = gridItems(map.waterGrid); const w = g[Math.floor(rnd() * g.length)]; if (w && w.bounds) pts.push([w.bounds[0] + rnd() * (w.bounds[2] - w.bounds[0]), w.bounds[1] + rnd() * (w.bounds[3] - w.bounds[1])]); if (i > 200) break; }
    for (const [x, y] of pts) {
      const a = inWaterAt(map, x, y, 0.5), b = inWaterAt(plain, x, y, 0.5); assert.equal(a, b); if (a) wet++;
      const c = inBuildingAt(map, x, y, 0.2), d = inBuildingAt(plain, x, y, 0.2); assert.equal(c, d); if (c) huis++;
      const e = onGroundRoad(map, x, y, 0.3), g2 = onGroundRoad(plain, x, y, 0.3); assert.equal(e, g2); if (e) weg++;
    }
    for (const b of list.slice(0, 4000)) assert.equal(misplacedBuilding(map, b), misplacedBuilding(plain, b));
    assert.ok(wet > 5 && huis > 100 && weg > 10, `te weinig treffers: water ${wet}, huis ${huis}, weg ${weg}`);
    console.log(`   punttoetsen: ${pts.length} punten, in water ${wet}, in gebouw ${huis}, op weg ${weg}`);
  }
  n++; console.log(`ok echte tegels: ${cmp} aandelen vergeleken (${pos} > 0), ${qn} rasterzoekvragen`);
} else console.log('SKIP echte tegels: geen wereld (GAME_WORLD)');

console.log(`${n} perf_gelijk-tests ok`);
