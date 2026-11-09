// #813: de pure "Begin hier"-keuze in Te doen — welke drie dingen zijn het dichtstbij en nog niet
// gedaan, en welke regel staat erboven? Geen DOM, geen opslag.
//   node scripts/beginhier_test.mjs
import assert from 'node:assert/strict';
import { beginHierItems, beginHierRegel } from '../game/js/beginhier.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const speler = { x: 0, y: 0 };
const ding = (key, dist, extra = {}) => ({ key, title: key, goal: { kind: 'place', id: key }, dist, status: '', ...extra });

t('zonder items of speler niets', () => {
  assert.deepEqual(beginHierItems([], speler), []);
  assert.deepEqual(beginHierItems(null, speler), []);
  assert.deepEqual(beginHierItems([ding('a', 10)], null), []);
});

t('alleen dingen met een doel, een afstand en nog open', () => {
  const items = [
    ding('klaar', 1, { status: 'klaar' }),
    ding('later', 2, { status: 'later' }),
    ding('slot', 3, { status: 'slot' }),
    { key: 'geendoel', title: 'geendoel', dist: 4, status: '' },
    ding('verhaal', 5, { goal: 'story' }),
    { key: 'geenafstand', title: 'geenafstand', goal: { kind: 'place', id: 'x' }, dist: null, status: '' },
    ding('goed', 30),
  ];
  assert.deepEqual(beginHierItems(items, speler).map((it) => it.key), ['goed']);
});

t('dichtstbij eerst, en hooguit drie', () => {
  const items = [ding('c', 30), ding('a', 1), ding('e', 5), ding('b', 20), ding('d', 10)];
  assert.deepEqual(beginHierItems(items, speler).map((it) => it.key), ['a', 'e', 'd']);
  assert.deepEqual(beginHierItems(items, speler, 2).map((it) => it.key), ['a', 'e']);
  assert.equal(beginHierItems(items, speler, 0).length, 3, 'ongeldig aantal valt terug op drie');
});

t('de regel noemt de telling en de eerste aanbeveling', () => {
  const items = [ding('Rondvaart', 120), ding('Discgolf', 40), ding('Karten', 300)];
  assert.equal(beginHierRegel(items, speler), 'Er is hier 3 te doen · eerstvolgende: Discgolf');
  assert.equal(beginHierRegel([], speler), '');
});

t('twee keer dezelfde invoer geeft dezelfde uitkomst', () => {
  const items = [ding('b', 2), ding('a', 1)];
  assert.deepEqual(beginHierItems(items, speler), beginHierItems(items, speler));
});

console.log(`beginhier_test: ${n}/${n} ok`);
