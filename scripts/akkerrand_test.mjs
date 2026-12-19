// De rand van de akker (#1633). node scripts/akkerrand_test.mjs
import assert from 'node:assert/strict';
import { akkerRand, RAND_BREED, PAAL_AFSTAND } from '../game/js/akkerrand.js';
import { akkerRijen } from '../game/js/bietenrules.js';
import { rijPositie } from '../game/js/bietenrules.js';
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
const maat = { rijen: 4, len: 100 };
t('vier stroken (twee lange kanten, twee koppen) en palen langs beide lange kanten', () => {
  const r = akkerRand({ x: 10, y: 20, a: 0.7 }, maat);
  assert.equal(r.stroken.length, 4); assert.equal(r.stroken.filter((s) => s.soort === 'lang').length, 2);
  assert.ok(r.palen.length >= 2 * (Math.floor(100 / PAAL_AFSTAND) + 1));
});
t('de rand ligt buiten alle rijen: geen paal of strook midden op een rij', () => {
  const pos = { x: 0, y: 0, a: 1.1 };
  const rijen = akkerRijen({ x: pos.x, y: pos.y }, pos.a, { rijen: maat.rijen, len: maat.len });
  const r = akkerRand(pos, maat);
  for (const p of r.palen) for (const rij of rijen) { const q = rijPositie(rij, p.x, p.y); assert.ok(Math.abs(q.across) > 1.5, 'paal op een rij: ' + q.across); }
  for (const s of r.stroken.filter((x) => x.soort === 'lang')) for (const rij of rijen) assert.ok(Math.abs(rijPositie(rij, s.x, s.y).across) > RAND_BREED / 2 + 1);
});
t('een groter veld heeft een bredere rand en meer palen; ongeldige invoer geeft niets', () => {
  const klein = akkerRand({ x: 0, y: 0, a: 0 }, { rijen: 4, len: 100 }), groot = akkerRand({ x: 0, y: 0, a: 0 }, { rijen: 8, len: 200 });
  assert.ok(groot.palen.length > klein.palen.length);
  assert.ok(Math.abs(groot.stroken[0].y) > Math.abs(klein.stroken[0].y));
  assert.deepEqual(akkerRand(null, maat), { stroken: [], palen: [] }); assert.deepEqual(akkerRand({ x: 0, y: 0 }, { rijen: 0, len: 5 }), { stroken: [], palen: [] });
});
console.log(n + ' tests ok');
