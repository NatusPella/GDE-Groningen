// Tegeldata van de decoder-worker compact herpakken (#1534): zelfde waarden, gedeelde strings, ook via de delen van tileparts.
import assert from 'node:assert/strict';
import { packValue } from '../game/js/tilepack.js';
import { createAssembler, splitTile } from '../game/js/tileparts.js';

const row = (i) => ({ k: 'residential', p: [[1.5 + i, 2], [3, 4.25]], h: [1, 2.5, 3], n: null, o: { t: true, v: [], s: ['a', [1, 2]] }, data: new Float32Array([1, 2]) });
const rows = Array.from({ length: 400 }, (_, i) => row(i));
const want = structuredClone(rows);
assert.deepEqual(packValue(structuredClone(rows)), want);
const long = 'x'.repeat(100);
assert.equal(packValue(long), long);

const sp = splitTile({ i: 1, j: 2, sections: [{ type: 1, rows: structuredClone(rows) }] }, 500, 500);
assert.ok(sp.parts.length > 1);
const as = createAssembler(sp.head);
for (const p of sp.parts) as.add(structuredClone(p));
assert.deepEqual(as.tile().sections[0].rows, want);
console.log('tilepack_test: ok');
