import assert from 'node:assert/strict';
import { GERECHT, gerechtUren, gerechtSmaak, heeftGerecht, verkoperAdvies, verkoperRegel } from '../game/js/gerechten.js';
import { TOONBANK } from '../game/js/eten.js';
import { noteMeal, BONUS_H } from '../game/js/hunger.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
ok('elk eetbaar ding van de toonbank heeft een eigen gerecht met een eigen smaakzin', () => {
  const zinnen = new Set();
  for (const [id] of TOONBANK) { assert.ok(heeftGerecht(id), id); assert.ok(gerechtSmaak(id).length > 8); zinnen.add(gerechtSmaak(id)); }
  assert.equal(zinnen.size, TOONBANK.length, 'elke smaak is anders');
  assert.ok(new Set(TOONBANK.map(([id]) => gerechtUren(id))).size >= 5, 'de bonusduur verschilt per gerecht');
});
ok('uren blijven binnen de bonus van hunger.js; onbekend en f-voorvoegsel', () => {
  for (const g of Object.values(GERECHT)) assert.ok(g.uren >= 0 && g.uren <= BONUS_H);
  assert.equal(gerechtUren('f-kroket'), 1.5); assert.equal(gerechtUren('appel'), 0); assert.equal(gerechtSmaak('appel'), 'lekker'); assert.equal(gerechtUren(null), 0);
});
ok('hunger.noteMeal volgt de duur per gerecht en laat het oude gedrag voor het vet staan', () => {
  assert.equal(noteMeal({ h: 5, b: 0 }, 'frikandel').b, BONUS_H); assert.equal(noteMeal({ h: 5, b: 0 }, 'f-hotdog').b, 1.0);
  assert.equal(noteMeal({ h: 5, b: 0 }, 'koffie').b, 0.6); assert.equal(noteMeal({ h: 5, b: 0 }, 'appel').b, 0); assert.equal(noteMeal({ h: 5, b: 0 }, 'kauwgom').b, 0);
  assert.equal(noteMeal({ h: 5, b: 0.8 }, 'kauwgom').b, 0.8, 'zonder bonus blijft een lopende bonus staan');
  assert.equal(noteMeal({ h: 5, b: 0 }, 'kroket').h, 0);
});
ok('verkoper: een tip per tijdstip voor supermarkt en snackbar, anders niets', () => {
  assert.equal(verkoperAdvies('super', 8).id, 'krentenbol'); assert.equal(verkoperAdvies('super', 14).id, 'koffie'); assert.equal(verkoperAdvies('super', 2).id, 'energie');
  assert.equal(verkoperAdvies('snack', 12).id, 'kroket'); assert.equal(verkoperAdvies('snack', 22).id, 'kapsalon'); assert.equal(verkoperAdvies('snack', 4).id, 'oorlog');
  assert.equal(verkoperAdvies('kleding', 12), null); assert.equal(verkoperRegel('kleding', 12), ''); assert.match(verkoperRegel('snack', 12), /kroket/);
  for (const t of ['super', 'snack']) for (let h = 0; h < 24; h += 0.5) assert.ok(heeftGerecht(verkoperAdvies(t, h).id));
});
console.log(n + ' tests ok');
