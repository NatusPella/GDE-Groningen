// Boerderij (#1633): geen klok van 300 s op je eigen land. node scripts/boerderij_klok_test.mjs
import assert from 'node:assert/strict';
import { init, step } from '../game/js/werkgang.js';
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
t('een rij-klus heeft geen limiet en faalt ook na een uur niet; de afleverrit houdt zijn eigen klok', () => {
  const s = init('ploegen');
  assert.equal(s.limit, Infinity);
  let fail = false;
  for (let k = 0; k < 3600; k++) for (const e of step(s, { speed: 0 }, 1)) if (e.type === 'fail') fail = true;
  assert.equal(fail, false, 'na een uur stilstaan is het werk niet mislukt');
  const rit = init('afleveren');
  assert.ok(Number.isFinite(rit.limit), 'de afleverrit blijft een rit met een klok');
});
console.log(n + ' tests ok');
