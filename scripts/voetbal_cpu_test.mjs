// De CPU-meting van het voetbalpubliek en de wedstrijd (#1115, scripts/perf/voetbal_cpu_meet.mjs) loopt en blijft ruim binnen een ruime grens: tien keer het budget, zodat een
// trage of drukke machine de test niet laat falen maar een echte verslechtering (een lus per figuur per beeld) wel. Geen beeld, geen fps: dat is een exclusieve meting.
//   node scripts/voetbal_cpu_test.mjs
import assert from 'node:assert/strict';
import { meet, oordeel, BUDGET_MS } from './perf/voetbal_cpu_meet.mjs';

let n = 0;
const t = async (naam, f) => { try { await f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

const r = await meet({ n: 200 });
await t('de meting geeft getallen voor publiek, ploegen en wedstrijd', () => {
  assert.equal(r.figuren, 140, 'het maximum publiek');
  for (const k of ['publiekViering', 'publiekRust', 'syncTrainers', 'trainers', 'wedstrijdStap']) { assert.ok(Number.isFinite(r[k].gem) && r[k].gem >= 0 && r[k].p99 >= r[k].p50, k); }
});
await t('elke gemeten stap blijft binnen tien keer het budget (een ruime grens voor trage machines)', () => {
  assert.ok(r.publiekViering.gem < BUDGET_MS.publiekViering * 10, `viering ${r.publiekViering.gem}`);
  assert.ok(r.trainers.gem < BUDGET_MS.trainers * 10, `ploegen ${r.trainers.gem}`);
  assert.ok(r.wedstrijdStap.gem < BUDGET_MS.wedstrijdStap * 10, `wedstrijd ${r.wedstrijdStap.gem}`);
});
await t('het oordeel noemt een overschrijding bij naam en laat een goede meting door', () => {
  const goed = { publiekViering: { gem: 0.1 }, publiekRust: { gem: 0.01 }, trainers: { gem: 0.1 }, wedstrijdStap: { gem: 0.5 } };
  assert.deepEqual(oordeel(goed), []);
  const slecht = oordeel({ ...goed, publiekViering: { gem: 0.9 }, wedstrijdStap: { gem: NaN } });
  assert.equal(slecht.length, 2); assert.match(slecht[0], /publiek in de viering/); assert.match(slecht[1], /wedstrijdstap/);
});
console.log(`voetbal_cpu_test: ${n}/3 ok`);
