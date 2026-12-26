// Karren en ladders (#1887): wie krijgt ze, het getal over het net, en lange voertuigen blijven uit krappe straten.
import assert from 'node:assert/strict';
import { KARREN, kleedAan, karCode, karUitCode, isLang } from '../game/js/aanhanger.js';

const van = { name: 'van', len: 5, wid: 2 };
for (const k of KARREN) {
  const m = { ...van, kar: k.id, trailer: k.len };
  assert.equal(m.trailer, k.len);
  assert.ok(isLang(m));
  assert.deepEqual(karUitCode({}, karCode(m)), { kar: k.id, trailer: k.len });
}
assert.deepEqual(karUitCode({}, karCode({ klus: true })), { klus: true });
assert.equal(karCode(van), 0);
assert.ok(!isLang(van));
assert.ok(isLang({ name: 'truck' }));
assert.deepEqual(
  kleedAan('van', van, () => 0),
  { ...van, klus: true, kar: 'bagage', trailer: 2.4 },
);
assert.equal(
  kleedAan('van', van, () => 0.99),
  van,
);
for (const m of [{ name: 'truck' }, { name: 'van', livery: 'pakket' }, { name: 'sport' }, { name: 'taxi' }])
  assert.equal(
    kleedAan(m.name, m, () => 0),
    m,
  );
console.log('aanhanger_test ok');
