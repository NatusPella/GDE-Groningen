// Klussenbord per wijk (#1671). node scripts/wijkklussen_test.mjs
import assert from 'node:assert/strict';
import { klussenPerWijk, wijkRegel, BUITEN } from '../game/js/wijkklussen.js';

let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
const punten = [{ name: 'Paddepoel', x: 0, y: 0 }, { name: 'Vinkhuizen', x: 1000, y: 0 }, { name: 'Hoogkerk', x: 0, y: 5000 }];
const opts = { district: { grenzen: null, maxAfstand: 700 } };
const klussen = [
  { id: 'a', x: 100, y: 0 }, { id: 'b', x: 50, y: 0 }, { id: 'c', x: 1000, y: 100 }, { id: 'd', x: 9000, y: 9000 }, { id: 'e', x: NaN, y: 1 }, null,
];

t('de wijk van de speler staat vooraan, daarna de dichtstbijzijnde; klussen op afstand', () => {
  const r = klussenPerWijk(klussen, punten, { x: 0, y: 0 }, opts);
  assert.deepEqual(r.map((x) => x.wijk), ['Paddepoel', 'Vinkhuizen', BUITEN]);
  assert.equal(r[0].hier, true); assert.equal(r[1].hier, false);
  assert.deepEqual(r[0].klussen.map((k) => k.id), ['b', 'a'], 'dichtstbij eerst');
  assert.equal(r[0].klussen[0].afstand, 50);
});
t('wie in een andere wijk staat, ziet die vooraan, ook als er daar niets hangt', () => {
  const r = klussenPerWijk(klussen, punten, { x: 0, y: 5000 }, opts);
  assert.equal(r[0].wijk, 'Hoogkerk'); assert.equal(r[0].totaal, 0); assert.equal(r[0].hier, true);
  assert.match(wijkRegel(r[0]), /hier hangt nu niets op het bord/);
});
t('buiten de stad geen stadswijk als thuis, rommel valt weg en het aantal per wijk is begrensd', () => {
  const r = klussenPerWijk(klussen, punten, { x: 9000, y: 9000 }, opts);
  assert.ok(r.every((x) => !x.hier), 'geen wijk op de plek van de speler');
  const veel = Array.from({ length: 20 }, (_, i) => ({ id: 'k' + i, x: i, y: 0 }));
  const g = klussenPerWijk(veel, punten, { x: 0, y: 0 }, { ...opts, maxPerWijk: 4 });
  assert.equal(g[0].klussen.length, 4); assert.equal(g[0].totaal, 20);
  assert.deepEqual(klussenPerWijk(null, punten, null, opts), []);
});
t('de uitkomst hangt alleen aan de eigen positie en lijst: geen slot, geen host', () => {
  assert.equal(klussenPerWijk.length, 3);
  const a = klussenPerWijk(klussen, punten, { x: 0, y: 0 }, opts), b = klussenPerWijk(klussen, punten, { x: 0, y: 0 }, opts);
  assert.deepEqual(a, b);
  assert.equal(wijkRegel(a[0]), 'Paddepoel (hier): 2 klussen.');
});
console.log(n + ' tests ok');
