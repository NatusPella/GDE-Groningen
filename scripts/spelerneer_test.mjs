// spelerNeer (#1605, bevinding 36): één helper voor "de speler is neer".   node scripts/spelerneer_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spelerNeer } from '../game/js/spelerneer.js';

let n = 0;
const t = (naam, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

t('een gewone speler is niet neer', () => assert.equal(spelerNeer({ health: 100 }, {}), false));
t('wachten op de terugkeer is neer', () => assert.equal(spelerNeer({ pendingRespawn: true, health: 100 }, {}), true));
t('zonder gezondheid over is neer, ook als niemand p.dead zette', () => assert.equal(spelerNeer({ health: 0 }, {}), true));
t('p.dead blijft gelden', () => assert.equal(spelerNeer({ health: 50 }, { dead: true }), true));
t('kapotte invoer is niet neer en valt niet om', () => { assert.equal(spelerNeer(null, null), false); assert.equal(spelerNeer({ health: NaN }, undefined), false); });
t('de plekken met een eigen dood-regel gebruiken de helper (bronscan)', () => {
  for (const f of ['muggings', 'roadrage', 'worldevents', 'atc']) {
    const src = fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8');
    assert.ok(src.includes('spelerNeer(w, p)'), f);
    assert.ok(!src.includes('p.dead || w.pendingRespawn'), `${f}: geen losse variant meer`);
  }
});
console.log(`spelerneer_test: ${n}/${n} ok`);
