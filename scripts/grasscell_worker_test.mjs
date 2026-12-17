// De gras-cel in de worker (#1460, grasscell.js + kernel 'grassCell'): de uitvoer van de worker is byte voor byte
// die van de gewone bouw op de hoofdthread, ook na de reis door structuredClone/transfer, en ook als een orakel
// van de kaart (map.reservedAt, het water van een gestroomde tegel) een punt blokkeert: dan bouwt grass.js de cel
// zelf opnieuw. Een vaste nepkaart, dus geen wereld nodig.
//   node scripts/grasscell_worker_test.mjs
//   GRASS_MODULE=<pad naar een oude grass.js> node scripts/grasscell_worker_test.mjs --print   (de hashes van een oude bouw)
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import './node3d.mjs';
const G = await import(process.env.GRASS_MODULE || '../game/js/grass.js');
const { computeGrassCell, TYPES } = await import('../game/js/grasscell.js');

const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const bb = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
const green = (kind, pts) => ({ kind, pts, bounds: bb(pts) });
const greens = [
  green('park', sq(0, 0, 44, 36)), green('meadow', [[30, 20], [70, 18], [74, 52], [34, 58], [30, 20]]),
  green('grass', sq(4, 40, 26, 66)), green('forest', sq(48, 0, 80, 14)), green('pitch', sq(8, 8, 18, 16)),
  green('garden', sq(60, 56, 80, 76)), green('cemetery', sq(0, 70, 20, 90)),
];
const roads = [
  { pts: [[-5, 38], [30, 39], [90, 40]], width: 6, cat: 'normal' },
  { pts: [[22, -5], [24, 30], [26, 80]], width: 3, cat: 'foot' },
  { pts: [[0, 60], [60, 66]], width: 8, cat: 'major', bridge: true },
];
const mkB = (x0, y0, x1, y1) => { const pts = sq(x0, y0, x1, y1); return { pts, bounds: bb(pts) }; };
const buildings = [mkB(34, 24, 42, 31), mkB(8, 44, 14, 50), mkB(52, 20, 60, 28)];
const near = (list) => (x, y, r) => list.filter((o) => o.bounds[0] < x + r && o.bounds[2] > x - r && o.bounds[1] < y + r && o.bounds[3] > y - r);
const roadNear = (x, y, r) => roads.filter((o) => o.pts.some((p) => Math.abs(p[0] - x) < r + 40 && Math.abs(p[1] - y) < r + 40));
const fakeMap = (extra = {}) => ({ greenNear: near(greens), roadsNear: roadNear, buildingsNear: near(buildings), waterNear: () => [], ...extra });

const bytes = (o) => {
  const h = crypto.createHash('sha256');
  h.update(String(o.full));
  // (een cel zonder groen was in de oude bouw nog gewone lege lijsten: gelijk behandelen)
  for (const t of TYPES) { for (const a of [o[t].m, o[t].c]) { const f = Float32Array.from(a); h.update(Buffer.from(f.buffer, f.byteOffset, f.byteLength)); } }
  return h.digest('hex');
};
const total = (o) => TYPES.reduce((n, t) => n + o[t].c.length / 3, 0);

const cells = [];
for (let cj = -1; cj <= 9; cj++) for (let ci = -1; ci <= 8; ci++) cells.push([ci, cj]);
const variants = [['hoog', true], ['hoog', false], ['middel', true], ['middel', false]];

if (process.argv.includes('--print')) {
  const map = fakeMap();
  const h = crypto.createHash('sha256');
  let n = 0;
  for (const [q, full] of variants) for (const [ci, cj] of cells) { const c = G.generateCell(map, ci, cj, G.QUALITY[q], full); h.update(bytes(c)); n += total(c); }
  console.log(JSON.stringify({ hash: h.digest('hex'), instances: n }));
  process.exit(0);
}

// 1. de gewone bouw (orakels ter plekke) tegen de kern zoals de worker hem draait (zonder orakel, na structuredClone)
const PINNED = { hash: 'b0c3ec0daaaaa39ad1d04fae59ec7f7f6f5c3b06b3d28fe2d443654989b429ea', instances: 17063 }; // van de bouw van vóór de worker (8c31aca8d)
const via = (map, ci, cj, Q, full, withOracle = null) => {
  const { inp, oracle } = G.gatherCell(map, ci, cj, Q, full);
  const sent = structuredClone(inp); // de reis naar de worker
  const res = computeGrassCell(sent, null);
  const transfer = [res.queries.buffer];
  for (const t of TYPES) transfer.push(res[t].m.buffer, res[t].c.buffer);
  const back = structuredClone(res, { transfer }); // en terug, als Transferable
  assert.equal(res.queries.buffer.byteLength, 0, 'de buffers zijn overgedragen');
  return { back, inp, oracle: withOracle || oracle };
};
{
  const map = fakeMap();
  const hs = crypto.createHash('sha256');
  let n = 0, redone = 0;
  for (const [q, full] of variants) {
    for (const [ci, cj] of cells) {
      const sync = G.generateCell(map, ci, cj, G.QUALITY[q], full);
      const w = via(map, ci, cj, G.QUALITY[q], full);
      assert.ok(G.verifyCell(w.back, w.inp, w.oracle), 'zonder orakel-treffers klopt de cel');
      const wc = { ...w.back }; delete wc.queries;
      assert.equal(bytes(wc), bytes(sync), `worker == sync voor cel ${ci},${cj} ${q} full=${full}`);
      hs.update(bytes(sync)); n += total(sync);
    }
  }
  assert.ok(n > 2000, `de nepkaart levert gras (${n})`);
  const got = { hash: hs.digest('hex'), instances: n };
  console.log(`gewone bouw: ${n} instanties, hash ${got.hash.slice(0, 16)}`);
  assert.deepEqual(got, PINNED, 'de uitvoer is nog gelijk aan die van vóór de worker (#1460)');
}

// 2. een orakel dat een punt blokkeert (padelbaan, akker van de boerderij, water): de cel van de worker wordt afgekeurd en
//    de nieuwe bouw is gelijk aan de gewone bouw met datzelfde orakel
{
  const reserved = (x, y) => (x - 15) ** 2 + (y - 12) ** 2 < 7 * 7;
  const map = fakeMap({ reservedAt: reserved });
  let rejected = 0, kept = 0;
  for (const [ci, cj] of cells) {
    const Q = G.QUALITY.hoog;
    const sync = G.generateCell(map, ci, cj, Q, true);
    const w = via(map, ci, cj, Q, true);
    if (G.verifyCell(w.back, w.inp, w.oracle)) {
      kept++;
      const wc = { ...w.back }; delete wc.queries;
      assert.equal(bytes(wc), bytes(sync), `cel ${ci},${cj}: gekeurd goed, dus gelijk`);
    } else {
      rejected++;
      const again = computeGrassCell(w.inp, w.oracle); delete again.queries;
      assert.equal(bytes(again), bytes(sync), `cel ${ci},${cj}: opnieuw gebouwd == sync`);
      const wc = { ...w.back }; delete wc.queries;
      assert.notEqual(bytes(wc), bytes(sync), `cel ${ci},${cj}: het orakel veranderde echt iets`);
    }
  }
  assert.ok(rejected > 0 && kept > 0, `reservedAt raakt een deel van de cellen (${rejected} afgekeurd, ${kept} behouden)`);
  console.log(`reservedAt: ${rejected} cellen afgekeurd en opnieuw gebouwd, ${kept} behouden`);
}
{
  // water: de kern kent alleen de doos, het orakel zegt waar het echt nat is
  const wet = (x, y) => Math.hypot(x - 36, y - 10) < 6;
  const map = fakeMap();
  let rejected = 0;
  for (const [ci, cj] of cells) {
    const Q = G.QUALITY.hoog;
    const { inp, oracle } = G.gatherCell(map, ci, cj, Q, true);
    inp.waterBoxes = new Float64Array([28, 2, 44, 18]);
    const orc = { reserved: null, water: wet };
    const sync = computeGrassCell(inp, orc); delete sync.queries;
    const res = computeGrassCell(structuredClone(inp), null);
    if (G.verifyCell(res, inp, orc)) { const r = { ...res }; delete r.queries; assert.equal(bytes(r), bytes(sync), `water cel ${ci},${cj}`); }
    else rejected++;
  }
  assert.ok(rejected > 0, `water raakt een deel van de cellen (${rejected})`);
  console.log(`water: ${rejected} cellen afgekeurd`);
}

// 3. de kernel staat in de lijst van de worker
{
  const { readFileSync } = await import('node:fs');
  const k = readFileSync(new URL('../game/js/geokernels.js', import.meta.url), 'utf8');
  assert.match(k, /KERNELS = \{[^}]*grassCell/, 'grassCell staat in KERNELS');
  const j = readFileSync(new URL('../game/js/geojobs.js', import.meta.url), 'utf8');
  assert.match(j, /grassCell: \d+/, 'grassCell heeft een wachtrijprioriteit');
}
console.log('grasscell_worker_test: ok');
