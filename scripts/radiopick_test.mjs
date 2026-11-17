// #985 punt 32: de presentatorpools zijn klein; deze regel zorgt dat nooit twee keer achter elkaar
// dezelfde regel klinkt. Puur, dus zonder radio of wereld na te spelen.
//   node scripts/radiopick_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pickFresh } from '../game/js/radiopick.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); console.log('ok   ' + naam); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + e.message.split('\n')[0]); } };
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

t('een pool van een regel geeft altijd die regel', () => {
  const st = new Map();
  for (let i = 0; i < 20; i++) assert.equal(pickFresh(['enige'], 'k', st), 'enige');
});

t('nooit twee keer achter elkaar dezelfde regel', () => {
  const st = new Map();
  const pool = ['a', 'b', 'c'];
  let vorige = null;
  for (let i = 0; i < 200; i++) {
    const g = pickFresh(pool, 'k', st);
    assert.notEqual(g, vorige, `herhaling op stap ${i}`);
    vorige = g;
  }
});

t('een pool van twee wisselt netjes af', () => {
  const st = new Map();
  const pool = ['a', 'b'];
  const rij = [];
  for (let i = 0; i < 10; i++) rij.push(pickFresh(pool, 'k', st));
  for (let i = 1; i < rij.length; i++) assert.notEqual(rij[i], rij[i - 1]);
});

t('elke pool heeft zijn eigen stand', () => {
  const st = new Map();
  pickFresh(['x1', 'x2'], 'een', st);
  // een andere sleutel mag gewoon dezelfde regel geven als de vorige van een ándere pool
  const g = pickFresh(['x1', 'x2'], 'twee', st);
  assert.ok(['x1', 'x2'].includes(g), 'de tweede pool kiest uit zijn eigen lijst');
  assert.equal(st.size, 2, 'twee sleutels, twee standen');
});

t('lege of kapotte lijsten geven niets', () => {
  const st = new Map();
  assert.equal(pickFresh([], 'k', st), undefined);
  assert.equal(pickFresh(null, 'k', st), undefined);
});

t('zonder stand werkt het ook (dan is er geen geheugen)', () => {
  assert.equal(pickFresh(['enige'], 'k', null), 'enige');
  assert.ok(['a', 'b'].includes(pickFresh(['a', 'b'], 'k', null)));
});

t('de radio gebruikt de regel voor alle presentatorpools', () => {
  const r = read('radio.js');
  for (const pool of ['ident', 'news', 'ads', 'traffic', 'cows', 'rikus']) {
    assert.match(r, new RegExp(`pickVers\\('${pool}'`), `pool ${pool} gaat door pickVers`);
  }
  assert.match(r, /pickVers\('weer-/, 'het weer ook');
  assert.match(r, /const pickVers = \(key, a\) => pickFresh\(a, key, laatstGekozen\)/);
});

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
