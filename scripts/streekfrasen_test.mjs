// Een frase per streek en het bankjesboek (#1641): game/js/streekfrasen.js en game/js/bankjesboek.js. Puur.
// Draai: node scripts/streekfrasen_test.mjs
import assert from 'node:assert/strict';
import { STREEKFRASEN, streekFrase } from '../game/js/streekfrasen.js';
import { BANKJESREGELS, bankjesRegel } from '../game/js/bankjesboek.js';
import { STREKEN } from '../game/js/regioleven.js';

let n = 0;
const t = (naam, f) => { f(); n++; };
const ids = STREKEN.map((s) => s.id);
const alleTekst = JSON.stringify([STREEKFRASEN, BANKJESREGELS]);

t('elke streek heeft een frase en elke frase een streek', () => { assert.deepEqual(Object.keys(STREEKFRASEN).sort(), [...ids].sort()); });
t('een frase is een zin van redelijke lengte, zonder dubbele', () => {
  const alle = Object.values(STREEKFRASEN);
  for (const f of alle) assert.ok(f.length > 40 && f.length < 140 && /[.]$/.test(f), f);
  assert.equal(new Set(alle).size, alle.length);
  assert.equal(streekFrase('bestaat-niet'), '');
});
t('het bankjesboek heeft een reeks voor de stad en voor elke streek, drie regels per reeks', () => {
  assert.deepEqual(Object.keys(BANKJESREGELS).sort(), ['stad', ...ids].sort());
  for (const [k, r] of Object.entries(BANKJESREGELS)) { assert.equal(r.length, 3, k); for (const x of r) assert.ok(x.startsWith('In het gastenboek: "') && x.length > 40, x); }
});
t('een bankje houdt zijn eigen regel en de keuze volgt de plek', () => {
  assert.equal(bankjesRegel('hogeland', 'b:12:3:0'), bankjesRegel('hogeland', 'b:12:3:0'));
  const regels = new Set(Array.from({ length: 40 }, (_, i) => bankjesRegel('oldambt', 'b:' + i)));
  assert.equal(regels.size, 3, 'alle drie de regels komen voor');
  assert.equal(bankjesRegel(null, 'x'), bankjesRegel('stad', 'x'), 'buiten een streek geldt de stadsreeks');
  assert.equal(bankjesRegel('onbekend', 'x'), bankjesRegel('stad', 'x'));
});
t('geen echte merken, geen winter, geen "de Grunn", geen leed', () => {
  assert.ok(!/\b(McDonald|KFC|HEMA|Jumbo|Albert Heijn|NS)\b/.test(alleTekst));
  assert.ok(!/\b(winter|sneeuw|schaats|kerst|ijs)\b/i.test(alleTekst));
  assert.ok(!/de Grunn\b/.test(alleTekst));
  assert.ok(!/\b(dood|bloed|gewond|ziek)\b/i.test(alleTekst));
});
console.log(`streekfrasen_test: ${n} blokken OK`);
