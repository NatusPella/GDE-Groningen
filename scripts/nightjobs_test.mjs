// Nachtklussen (G42, besluit eigenaar 11-12): de nachttaxi en de nachtbezorging zijn alleen van 22:00 tot 05:00 te starten,
// met de reden en het uur waarop ze opengaan, en ze betalen nachttoeslag. Een gewone baan is nooit dicht door de klok.
//   node scripts/nightjobs_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NIGHT_ONLY, NIGHT_BONUS, isNightWorkHour, hoursUntilNight, nightGate, nightBonus, hourOfWorld } from '../game/js/nightjobs.js';

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const bron = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');

t('het nachtvenster loopt door middernacht', () => {
  for (const h of [22, 23.5, 0, 2, 4.99]) assert.equal(isNightWorkHour(h), true, `${h} uur is nacht`);
  for (const h of [5, 9, 14, 21.9]) assert.equal(isNightWorkHour(h), false, `${h} uur is dag`);
  assert.equal(isNightWorkHour(NaN), true, 'zonder klok nooit dicht');
  assert.equal(isNightWorkHour(-1), true, '-1 is 23 uur');
});

t('overdag dicht met reden en uren tot het opengaat; nacht open; gewone banen nooit', () => {
  assert.deepEqual([...NIGHT_ONLY].sort(), ['nachtbezorger', 'taxinacht']);
  assert.equal(nightGate('taxinacht', 23), null);
  assert.equal(nightGate('nachtbezorger', 3), null);
  assert.match(nightGate('taxinacht', 14), /Alleen 's nachts, van 22:00 tot 05:00 \(nog 8 uur\)/);
  assert.match(nightGate('nachtbezorger', 21.5), /nog 1 uur/);
  assert.equal(hoursUntilNight(5), 17);
  for (const id of ['taxi', 'bezorger', 'krantenwijk', 'melken']) assert.equal(nightGate(id, 12), null, id);
});

t('nachttoeslag alleen voor nachtklussen', () => {
  assert.equal(NIGHT_BONUS, 1.25);
  assert.equal(nightBonus('taxinacht'), 1.25);
  assert.equal(nightBonus('nachtbezorger'), 1.25);
  assert.equal(nightBonus('taxi'), 1);
});

t('het uur van de wereld: de dag-nachtcyclus, anders de klok', () => {
  assert.equal(hourOfWorld({ dayNight: { hour: 23 }, clock: 3 }), 23);
  assert.equal(hourOfWorld({ clock: 3 }), 3);
  assert.ok(Number.isNaN(hourOfWorld(null)));
});

const { SIDE_JOBS } = await import('../game/js/sidejobs.js');
const { vakVanBaan } = await import('../game/js/loopbaan.js');
const { BIJBAAN_REGELS } = await import('../game/js/coopbijbaan.js');
t('de nachtbezorger is een eigen baan in SIDE_JOBS, met de mechaniek van de bezorger', () => {
  const nacht = SIDE_JOBS.find((j) => j.id === 'nachtbezorger');
  const dag = SIDE_JOBS.find((j) => j.id === 'bezorger');
  assert.ok(nacht && dag);
  assert.equal(nacht.round, dag.round, 'zelfde ronde');
  assert.equal(nacht.update, dag.update, 'zelfde besturing');
  assert.notEqual(nacht.name, dag.name);
  assert.notEqual(nacht.anchor, dag.anchor, 'een eigen startpunt bij de kroegen');
  assert.equal(vakVanBaan('nachtbezorger'), 'bezorg');
  assert.ok(BIJBAAN_REGELS.nachtbezorger && BIJBAAN_REGELS.nachtbezorger.rol === 'tweede bezorger', 'samen: tweede bezorger');
  assert.ok(SIDE_JOBS.some((j) => j.id === 'taxinacht'));
});

t('sidejobs.js: de poort, het verzoek van een gast en de toeslag', () => {
  const sj = bron('sidejobs.js');
  assert.match(sj, /const gateReason = \(job, owner = 0\) => nightGate\(job\.id, hourOfWorld\(world\)\) \|\|/);
  assert.match(sj, /blockReason\(world, slot\) \|\| nightGate\(job\.id, hourOfWorld\(world\)\)/, 'een gast krijgt dezelfde poort');
  assert.match(sj, /\* nightBonus\(c\.job\.id\)(?:, reputatie)? \}/, 'de toeslag zit in de loonfactoren (en dus ook in het deel van de gast)');
  assert.match(bron('coopbijbaan.js'), /pub\.id === 'nachtbezorger'/, 'de adressen van de nachtbezorger gaan ook naar de gast');
});

console.log(`nightjobs_test: ${n} tests ok`);
