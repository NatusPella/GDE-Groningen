// Karren en ladders (#1887): wie krijgt ze, het getal over het net, en lange voertuigen blijven uit krappe straten.
import assert from 'node:assert/strict';
import { KARREN, kleedAan, karCode, karUitCode, isLang } from '../game/js/aanhanger.js';
import { encodeSnapshot, decodeSnapshot } from '../game/js/net/codec.js';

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
// de lading gaat echt over het net, met en zonder catalogusmodel en tuning (#1887)
const basis = { model: 6, fl: 0, len: 6.4, wid: 2.5, color: 0x123456, color2: 0, extra: 3, dents: [] };
const extraVelden = [
  { lading: 1 },
  { lading: 11 },
  { lading: 0, tune: 'ab' },
  { lading: 5, mk: 7, mkv: 1, mkl: 4 },
  { mk: 7, mkv: 1, mkl: 4 },
  {},
];
const looks = extraVelden.map((x, i) => ({ ...basis, ...x, id: i + 1 }));
for (let i = 0; i < looks.length; i += 4) {
  const deel = looks.slice(i, i + 4);
  const terug = decodeSnapshot(encodeSnapshot(1, 1, 0, { looks: deel })).looks;
  for (const [j, l] of deel.entries()) {
    assert.equal(terug[j].lading, l.lading);
    assert.equal(terug[j].mk, l.mk);
    assert.equal(terug[j].tune, l.tune);
  }
}
console.log('aanhanger_test ok');
