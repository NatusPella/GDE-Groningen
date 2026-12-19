import assert from 'node:assert/strict';
import { drukteKlasse, volgendeSpits, dienstPlan, planKop } from '../game/js/busdienstplan.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
ok('drukteklasse per uur', () => { assert.equal(drukteKlasse(8), 'Spits'); assert.equal(drukteKlasse(12), 'Gewoon'); assert.equal(drukteKlasse(16), 'Spits'); assert.equal(drukteKlasse(21), 'Rustig'); assert.equal(drukteKlasse(2), 'Nacht'); assert.equal(drukteKlasse(NaN), 'Gewoon'); });
ok('volgende spits', () => { assert.deepEqual(volgendeSpits(8), { naam: 'ochtendspits', uren: 0 }); assert.equal(volgendeSpits(12).naam, 'middagspits'); assert.equal(volgendeSpits(12).uren, 3); assert.equal(volgendeSpits(20).naam, 'ochtendspits'); assert.equal(volgendeSpits(20).uren, 10.5); });
const opt = (key, haltes) => ({ key, haltes, tekst: 'Lijn ' + key });
ok('plan: de langste dienst is aanbevolen en de volgorde blijft', () => {
  const p = dienstPlan([opt('a', 3), opt('b', 9), opt('c', 5)], 8);
  assert.deepEqual(p.map((r) => r.optie.key), ['a', 'b', 'c']); assert.deepEqual(p.map((r) => r.aanbevolen), [false, true, false]);
  assert.ok(p[1].verwacht > p[0].verwacht); assert.match(p[1].tekst, /Spits: 9 haltes.*aanbevolen/);
});
ok('een enkele dienst is niet aanbevolen en rare invoer is veilig', () => { assert.equal(dienstPlan([opt('a', 1)], 12)[0].aanbevolen, false); assert.match(dienstPlan([opt('a', 1)], 12)[0].tekst, /1 halte,/); assert.deepEqual(dienstPlan(null, 12), []); assert.deepEqual(dienstPlan([null, { key: 'x' }], 12), []); });
ok('nacht verdient minder dan spits voor dezelfde dienst', () => { assert.ok(dienstPlan([opt('a', 6)], 2)[0].verwacht < dienstPlan([opt('a', 6)], 8)[0].verwacht); });
ok('planKop', () => { assert.match(planKop(8), /spits/); assert.match(planKop(12), /middagspits begint over 3 uur/); assert.match(planKop(14.5), /minder dan een uur/); });
console.log(n + ' tests ok');
