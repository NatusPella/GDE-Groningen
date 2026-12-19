// Test van game/js/workers/tileprep.js: de dozen en de watertweelingen uit de worker zijn gelijk aan wat de hoofdthread zelf uitrekent,
// en ze overleven het knippen in delen (tileparts.js) en het weer samenstellen.
import assert from 'node:assert/strict';
import { prepareTile, preparedBounds, preparedTwins } from '../game/js/workers/tileprep.js';
import { splitTile, createAssembler } from '../game/js/tileparts.js';
import { dropWaterDuplicates } from '../game/js/waterdupes.js';
import { polygonBounds } from '../game/js/util.js';
import { SECTION } from '../game/js/gdt.js';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const poly = (cx, cy, r, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 6.283) * r * (0.8 + 0.2 * rnd()), cy + Math.sin((i / n) * 6.283) * r * (0.8 + 0.2 * rnd())]);
const makeTile = () => {
  const buildings = Array.from({ length: 900 }, (_, i) => ({ pts: poly(rnd() * 1000, rnd() * 1000, 6 + rnd() * 10, 5), h: 8, type: 'house', i }));
  const roads = Array.from({ length: 300 }, () => ({ pts: poly(rnd() * 1000, rnd() * 1000, 60, 9), class: 3 }));
  const lake = poly(400, 400, 120, 40);
  const water = [
    { pts: lake, kind: 'meer', lv: 0, nav: 0, name: 'Meer' }, { pts: lake.map(([x, y]) => [x + 0.3, y]), kind: 'meer', lv: 0, nav: 0 },
    { pts: poly(800, 100, 30, 10), kind: 'vijver', lv: 0, nav: 0 }, { pts: poly(100, 800, 3, 4), kind: 'sloot', lv: 0, nav: 0 }, { pts: null, kind: 'sloot' },
  ];
  return { i: 3, j: 4, sections: [
    { type: SECTION.BUILDINGS, rows: buildings, gids: buildings.map((_, i) => 100 + i) },
    { type: SECTION.ROADS, rows: roads, gids: roads.map((_, i) => 5000 + i) },
    { type: SECTION.WATER, rows: water, gids: water.map((_, i) => 9000 + i) },
    { type: SECTION.TREES, rows: [{ g: 1, p: [[1, 2]] }] },
  ] };
};
let n = 0; const ok = (m) => { n++; console.log('ok', m); };

// 1. dozen en tweelingen gelijk aan de hoofdthread
{
  const ref = makeTile(); seed = 7; const t = makeTile();
  const refTwins = dropWaterDuplicates(ref.sections[2].rows);
  const { ms } = prepareTile(t);
  assert.ok(ms >= 0);
  for (const s of t.sections.slice(0, 2)) for (let k = 0; k < s.rows.length; k++) assert.deepEqual(preparedBounds(s, k), polygonBounds(s.rows[k].pts));
  const w = t.sections[2];
  assert.equal(preparedBounds(w, 4), null, 'een rij zonder punten moet de hoofdthread zelf afhandelen');
  assert.equal(preparedBounds(w, 3), null, 'een sloot krijgt zijn doos na de lintreparatie op de hoofdthread');
  assert.deepEqual(preparedBounds(w, 2), polygonBounds(w.rows[2].pts));
  const twins = preparedTwins(w);
  assert.equal(twins.size, refTwins.size);
  assert.equal(twins.size, 1);
  const refIdx = [...refTwins].map((r) => ref.sections[2].rows.indexOf(r));
  assert.deepEqual([...twins].map((r) => w.rows.indexOf(r)), refIdx, 'dezelfde rij als de hoofdthread');
  assert.ok(refIdx[0] <= 1, 'een van de twee dubbele meren');
  assert.equal(w.rows[0].name || w.rows[1].name, 'Meer');
  assert.equal(preparedTwins(t.sections[3]), null);
  assert.equal(preparedBounds(t.sections[3], 0), null, 'bomen krijgen geen doos');
  ok('dozen en tweelingen gelijk aan de hoofdthread');
}
// 2. door het knippen in delen en terug
{
  seed = 7; const t = makeTile();
  prepareTile(t);
  const sp = splitTile(t, 400, 1000);
  assert.ok(sp.parts && sp.parts.length > 3, 'de tegel is geknipt');
  assert.ok(!sp.head.sections[0].bnd && sp.head.sections[0].bn, 'de kop draagt de dozen niet, alleen de vlag');
  const asm = createAssembler(sp.head);
  for (const p of sp.parts) asm.add(p);
  const back = asm.tile();
  for (let si = 0; si < 3; si++) {
    const a = t.sections[si], b = back.sections[si];
    assert.equal(b.rows.length, a.rows.length);
    assert.equal(b.bn, undefined); assert.equal(b.n, undefined);
    assert.deepEqual([...b.bnd], [...a.bnd].map((v) => v), 'sectie ' + si);
  }
  assert.deepEqual([...back.sections[2].twins], [...t.sections[2].twins]);
  ok('dozen overleven delen en samenstellen');
}
// 3. een kleine tegel gaat in één bericht, ook met dozen
{
  const t = { i: 0, j: 0, sections: [{ type: SECTION.BUILDINGS, rows: [{ pts: [[0, 0], [2, 0], [2, 3]] }], gids: [1] }] };
  prepareTile(t);
  const sp = splitTile(t);
  assert.ok(sp.tile && sp.tile.sections[0].bnd instanceof Float64Array);
  assert.deepEqual(preparedBounds(sp.tile.sections[0], 0), [0, 0, 2, 3]);
  ok('kleine tegel');
}
console.log(`tileprep_test: ${n} groepen ok`);
