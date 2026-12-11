// Water wins over green (game/js/greenwater.js, used by grass.js):
//   node scripts/greenwater_test.mjs
// - the helper drops triangles whose centre is in water;
// - on the city map: green polygons that overlap water keep no triangle in water.
import fs from 'node:fs';

globalThis.requestAnimationFrame = (f) => setImmediate(f);
const { dryIndices, dryPavedIndices, dryPavedSplit, pavedTester, triangleOnPaved } = await import('../game/js/greenwater.js');
const { createWaterIndex } = await import('../game/js/waterindex.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const pos = [0, 0, 0, 10, 0, 0, 0, 0, 10, 20, 0, 20, 30, 0, 20, 20, 0, 30];
const kept = dryIndices(pos, [0, 1, 2, 3, 4, 5], (x) => x > 15);
ok(kept.length === 3 && kept[0] === 0, 'helper keeps the dry triangle, drops the wet one', String(kept));

// #883: een grote driehoek van een akker ligt met zijn zwaartepunt naast de weg maar met zijn
// randen over het asfalt. Alleen het zwaartepunt toetsen liet hem staan; de hele driehoek toetsen
// haalt hem weg.
{
  const fake = { roadsNear: () => [{ pts: [[-50, 20], [50, 20]], width: 6 }] };
  const on = pavedTester(fake, 0, 0, 100);
  ok(on && !on(0, 0), 'pavedTester: het zwaartepunt naast de weg is droog');
  ok(on && on(0, 21), 'pavedTester: op de rijbaan is verhard');
  ok(triangleOnPaved(on, -30, 0, 30, 0, 0, 40), 'driehoek met de rand over de weg telt als verhard');
  ok(!triangleOnPaved(on, -30, 0, 30, 0, 0, 10), 'driehoek die de weg niet raakt blijft groen');
  const p3 = [-30, 0, 0, 30, 0, 0, 0, 0, 40];
  const cut = dryPavedIndices(p3, [0, 1, 2], null, on);
  ok(cut.length === 0, 'dryPavedIndices haalt de driehoek over de weg weg', String(cut));
}

// #1460 G10 (Essen, heli op 60 m): een weiland van honderden meters is een paar grote driehoeken. Een pad erdoor nam de
// hele driehoek mee: een kale wig met een rechte naad. dryPavedSplit deelt hem en laat alleen de stukjes op het pad weg.
{
  const fake = { roadsNear: () => [{ pts: [[-400, 150], [400, 150]], width: 2 }] };
  const on = pavedTester(fake, 0, 150, 500);
  const big = [-300, 0, 0, 300, 0, 0, 0, 0, 400];
  const A = (a) => { let s = 0; for (let i = 0; i < a.idx.length; i += 3) { const P = (k) => (k < 3 ? [big[k * 3], big[k * 3 + 2]] : [a.extra[(k - 3) * 3], a.extra[(k - 3) * 3 + 2]]); const [p, q, r] = [P(a.idx[i]), P(a.idx[i + 1]), P(a.idx[i + 2])]; s += Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])) / 2; } return s; };
  ok(dryPavedIndices(big, [0, 1, 2], null, on).length === 0, 'de oude toets liet het hele weiland weg');
  const cut = dryPavedSplit(big, [0, 1, 2], null, on);
  const full = 600 * 400 / 2, kept = A(cut);
  ok(kept > full * 0.97, 'dryPavedSplit houdt het weiland groen', `${Math.round(kept)} van ${full} m2`);
  let onRoad = 0;
  for (let i = 0; i < cut.idx.length; i += 3) { const P = (k) => (k < 3 ? [big[k * 3], big[k * 3 + 2]] : [cut.extra[(k - 3) * 3], cut.extra[(k - 3) * 3 + 2]]); const [p, q, r] = [P(cut.idx[i]), P(cut.idx[i + 1]), P(cut.idx[i + 2])]; if (triangleOnPaved(on, p[0], p[1], q[0], q[1], r[0], r[1])) onRoad++; }
  ok(onRoad === 0, 'geen driehoekje op het pad', String(onRoad));
  ok(cut.idx.length / 3 < 4000, 'het delen blijft bij het pad', `${cut.idx.length / 3} driehoeken`);
  // en een sloot door het zwaartepunt van het weiland (het water wint, #918)
  const wcut = dryPavedSplit(big, [0, 1, 2], (x, z) => z > 130 && z < 136, null);
  ok(A(wcut) > full * 0.97 && A(wcut) < full, 'een sloot neemt alleen zijn eigen strook mee', String(Math.round(A(wcut))));
  // een driehoek die niets raakt blijft één driehoek
  const free = dryPavedSplit([-30, 0, 0, 30, 0, 0, 0, 0, 10], [0, 1, 2], null, on);
  ok(free.idx.length === 3 && free.extra.length === 0, 'een droge driehoek blijft heel');
}

const { loadCityData } = await import('./lib/loadworld.mjs');
const map = await loadCityData({ extras: false });
const wi = createWaterIndex(map.water);
let overlaps = 0, dropped = 0, wet = 0;
for (const g of map.green) {
  const pts = g.pts;
  if (pts.length < 3 || !pts.some((p) => wi.inWater(p[0], p[1]))) continue;
  overlaps++;
  const tri = []; for (let i = 1; i + 1 < pts.length; i++) tri.push([0, i, i + 1]);
  const p3 = []; for (const p of pts) p3.push(p[0], 0, p[1]);
  const idx = tri.flat();
  const out = dryIndices(p3, idx, wi.inWater);
  dropped += idx.length - out.length;
  for (let i = 0; i < out.length; i += 3) {
    const a = out[i] * 3, b = out[i + 1] * 3, c = out[i + 2] * 3;
    if (wi.inWater((p3[a] + p3[b] + p3[c]) / 3, (p3[a + 2] + p3[b + 2] + p3[c + 2]) / 3)) wet++;
  }
}
ok(overlaps > 0, 'the city map has green overlapping water', String(overlaps));
ok(wet === 0, 'no green triangle left in water', String(wet));
console.log(`${n - fails}/${n} ok (${overlaps} overlapping greens, ${dropped / 3} triangles dropped)`);
process.exit(fails ? 1 : 0);
