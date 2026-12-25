// De planner van de taxi (#1622, #1676). node scripts/taxiplanner_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plannerAanbod, volgendeKeuze, aanbodTekst, AANBOD_AANTAL } from '../game/js/taxiplanner.js';
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
const fares = [{ who: 'A', from: 'a' }, { who: 'B', from: 'b' }, { who: 'C', from: 'c', rush: true }, { who: 'D', from: 'd' }, { who: 'E', from: 'e' }];
const d = { a: 800, b: 200, c: 300, d: 1500, e: 100 };
const afstandVan = (f) => d[f.from];
t('drie klanten, de dichtstbijzijnde eerst, met een label en nooit de vorige klant', () => {
  const a = plannerAanbod(fares, { afstandVan, laatste: fares[4], rng: () => 0.5 });
  assert.equal(a.length, AANBOD_AANTAL);
  assert.deepEqual(a.map((x) => x.fare.who), ['B', 'C', 'A']);
  assert.deepEqual(a.map((x) => x.label), ['Dichtbij', 'Haast', 'Verder weg']);
  assert.ok(!a.some((x) => x.fare.who === 'E'));
});
t('een stamgast die terugbelt staat altijd bovenaan, zonder dubbel', () => {
  const a = plannerAanbod(fares, { afstandVan, stamgast: 'D', rng: () => 0.5 });
  assert.equal(a[0].fare.who, 'D'); assert.equal(a[0].label, 'Stamgast'); assert.equal(a[0].stamgast, true);
  assert.equal(new Set(a.map((x) => x.fare.who)).size, a.length);
});
t('zonder afstanden of met weinig klanten gaat het ook goed', () => {
  assert.equal(plannerAanbod(fares, { rng: () => 0.1 }).length, 3);
  assert.equal(plannerAanbod([fares[0]], { afstandVan }).length, 1);
  assert.deepEqual(plannerAanbod([], {}), []); assert.deepEqual(plannerAanbod(null, {}), []);
  assert.equal(plannerAanbod([fares[0]], { laatste: fares[0] }).length, 1, 'als er maar een klant is, is dat de klant');
});
t('de keuze loopt rond en de tekst zegt wat je kiest', () => {
  assert.equal(volgendeKeuze(0, 3), 1); assert.equal(volgendeKeuze(2, 3), 0); assert.equal(volgendeKeuze(0, 1), 0); assert.equal(volgendeKeuze(0, 0), 0);
  const a = plannerAanbod(fares, { afstandVan, laatste: fares[4], rng: () => 0.5 });
  assert.match(aanbodTekst(a, 0), /^Dichtbij: B \(200 m\)\. Andere klant\? Druk op \{X\} \(nog 2\)\.$/);
  assert.match(aanbodTekst(a, 2), /Verder weg: A \(800 m\)/);
  assert.equal(aanbodTekst([], 0), '');
});
t('de taxibaan gebruikt de planner: aanbod bij de ronde, X tijdens het aanrijden en alleen voor de eigen dienst', () => {
  const src = fs.readFileSync(new URL('../game/js/sidejob_taxi.js', import.meta.url), 'utf8');
  assert.match(src, /plannerAanbod\(FARES/); assert.match(src, /wasPressed\('x'\)/); assert.match(src, /!c\.owner && d\.aanbod/);
});
console.log(n + ' tests ok');
