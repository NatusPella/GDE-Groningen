// Streaming per laag (game/js/streamlayers.js, #1460, docs/RENDER-STREAMING.md laag 4): laad- en ontlaadafstand met hysterese en
// de ondergrenzen van ADR 0079, must-have eerst, progressief detail, verouderd werk, geheugen (LRU, zacht budget, harde grens) en
// het opwarmen na een sprong.
import assert from 'node:assert/strict';
import * as S from '../game/js/streamlayers.js';

// 1. floors and hysteresis: at the shortest view distance the detail layers keep their floors; drop > load; no flipping on the edge
for (const view of [150, 350, 600, 1200]) {
  for (const l of S.LAYERS) {
    const d = S.layerDistances(l, view);
    assert.ok(d.drop > d.load, `${l} @ ${view}: drop > load`);
    if (S.LAYER_FLOORS[l]) assert.ok(d.load >= S.LAYER_FLOORS[l], `${l} @ ${view}: nooit onder de ondergrens`);
  }
}
{
  const d = S.layerDistances('buildings', 350);
  let res = false, flips = 0;
  for (let t = 0; t < 400; t++) { const dist = d.load + Math.sin(t / 5) * 8; const w = S.wantResident('buildings', dist, res); if (w !== res) flips++; res = w; }
  assert.ok(flips <= 1, `rond de laadgrens geen geflipper (${flips})`);
}
// 2. must-have first: the ground 100 m away before a bench at 20 m; in view before behind
assert.ok(S.partRank('terrain', 100) < S.partRank('props', 20), 'grond voor een bankje');
assert.ok(S.partRank('buildings', 60) < S.partRank('props', 30), 'het dichtste gebouw voor de props');
assert.ok(S.partRank('props', 50, true) < S.partRank('props', 50, false), 'in beeld eerst');
// 3. progressive detail and stale work
assert.ok(S.wantDetailStage(80, 140, 3) && !S.wantDetailStage(200, 140, 3) && !S.wantDetailStage(80, 140, 0.5), 'detail alleen binnen de ring en met ruimte');
assert.ok(S.jobStale({ layer: 'props', dist: 400, gen: 3 }, 3), 'voorbij de ontlaadgrens: verouderd');
assert.ok(S.jobStale({ layer: 'buildings', dist: 50, gen: 2 }, 3), 'van voor de sprong: verouderd');
assert.ok(!S.jobStale({ layer: 'buildings', dist: 50, gen: 3 }, 3), 'dichtbij en actueel: niet');
// 4. memory: soft budget, hard cap, LRU, never the must-keep radius
{
  const c = S.makePartCache(100, 150);
  for (let i = 0; i < 40; i++) S.touchPart(c, 'p' + i, 'buildings', 5, 50 + i * 20, i);
  assert.equal(c.mb, 200);
  assert.ok(S.overHardCap(c), 'boven de harde grens');
  const ev = S.evictable(c);
  let mb = c.mb;
  for (const k of ev) { const p = c.parts.get(k); assert.ok(p.dist > S.MUST_KEEP_M, 'nooit binnen de houdstraal'); mb -= p.mb; S.dropPart(c, k); }
  assert.ok(c.mb <= 100 && mb === c.mb, `onder het zachte budget (${c.mb} MB)`);
  assert.equal(ev[0], 'p4', 'de oudste buiten de houdstraal gaat eerst');
}
// 5. warm-up: what must be there before the loading screen lifts
{
  const parts = [];
  for (let x = -300; x <= 300; x += 50) for (let y = -300; y <= 300; y += 50) for (const layer of ['terrain', 'roads', 'buildings', 'props', 'trees']) parts.push({ key: `${layer}:${x}:${y}`, layer, x, y });
  const plan = S.warmupPlan(parts, 0, 0, 1, 0);
  assert.ok(plan.length > 0 && plan.every((p) => p.layer !== 'trees'), 'bomen wachten niet op het laadscherm');
  assert.ok(plan.some((p) => p.key === 'props:100:0') && !plan.some((p) => p.key === 'props:-100:0'), 'props verder dan 60 m alleen in de kijkrichting');
  assert.equal(plan[0].layer, 'terrain', 'de grond eerst');
  const res = new Set();
  assert.equal(S.warmupReady(plan, (k) => res.has(k)).ready, false);
  for (const p of plan) if (p.layer !== 'props') res.add(p.key);
  assert.equal(S.warmupReady(plan, (k) => res.has(k), 1000).ready, false, 'zonder props nog niet klaar binnen de wachttijd');
  assert.equal(S.warmupReady(plan, (k) => res.has(k), 9000).ready, true, 'na de wachttijd volstaan grond, wegen en gebouwen');
  for (const p of plan) res.add(p.key);
  assert.deepEqual(S.warmupReady(plan, (k) => res.has(k)), { ready: true, share: 1 });
}
console.log('streamlayers_test: OK');
