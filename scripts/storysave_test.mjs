// Het verhaal-saveformaat (#845): v:1 is van vóór de tussenstappen A1/A2, v:2 is het huidige formaat. Een v:1-save
// blijft waar hij stond; alleen de tussenstappen die hij al voorbij was gaan dicht, anders zou de speler terugspringen.
// En een v:2-save laadt op dezelfde plek. story.js heeft THREE nodig voor zijn andere imports: scripts/node3d.mjs.
//   node scripts/storysave_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const { applyStorySave, getStorySave, storyApi } = await import('../game/js/story.js');
const A = await import('../game/js/storyarc.js');
const { oudeVolgorde } = await import('./lib/oude_volgorde.mjs');
const { isAgentStep } = await import('./lib/agent_stappen.mjs');

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n').filter(Boolean).slice(0, 5).join(' / ')); } };

const idx = (id) => A.STEPS.findIndex((s) => s.id === id);
// een v:1-save van vóór de tussenstappen: de stappen van toen, dus zonder A1/A2
// een v:1-save staat in de oude volgorde (T2 achter A1, de voetbalstappen achter M19: scripts/lib/oude_volgorde.mjs)
const OUD = oudeVolgorde(A.STEPS);
const voor = (id) => OUD.slice(0, OUD.findIndex((s) => s.id === id)).map((s) => s.id).filter((x) => !A.BETWEEN_STEPS.includes(x) && !isAgentStep(x)); // de verdiepingsstappen van 29-11 (h6x-, d7x-, ...) bestonden in een oude save niet: ze zijn niet gedaan
const v1 = (done, extra = {}) => ({ v: 1, done, skipped: [], fails: {}, waived: [], voorschot: [], cards: [], flags: [], ...extra });
const v2 = (done, extra = {}) => ({ ...v1(done), v: 2, ...extra });
const done = () => new Set(getStorySave().done);
// de volgende stap van het oude verhaal: de verdiepingsstappen van 29-11 (h6x-, d7x-, ...) staan in de nieuwe volgorde ertussen en spelen ook, maar de belofte
// van de migratie gaat over de stappen die de save kende; die telt hier dus niet mee
const AGENT = new Set(A.STEPS.filter((q) => isAgentStep(q.id)).map((q) => q.id));
const huidig = () => { const d = done(); const x = A.nextStoryStep((id) => d.has(id), () => false, null, AGENT); return x.id; };

t('een nieuwe save schrijft formaat v:2', () => {
  applyStorySave(v1(voor('M10')));
  assert.equal(getStorySave().v, 2);
});

t('v:1 vóór M10: de tussenstappen staan nog open en de save blijft bij M10', () => {
  applyStorySave(v1(voor('M10')));
  assert.equal(done().has('A1'), false, 'A1 nog open');
  assert.equal(done().has('A2'), false, 'A2 nog open');
  assert.equal(huidig(), 'T2', 'T2 staat sinds H4 vóór M10: de bus naar Zoutkamp speelt eerst');
});

t('v:1 net na M10: de speler krijgt de bietenoogst (A1 blijft open)', () => {
  applyStorySave(v1(voor('T2')));
  assert.equal(done().has('A1'), false, 'A1 nog open: het tussenstuk komt nog');
  assert.equal(huidig(), 'T2', 'eerst de bus naar Zoutkamp (H4), dan de bietenoogst');
});

t('v:1 voorbij A1 (bij M11): A1 gaat dicht, A2 nog niet; geen terugspringen', () => {
  applyStorySave(v1(voor('M11')));
  assert.equal(done().has('A1'), true, 'A1 voorbij: dicht');
  assert.equal(done().has('A2'), false);
  // M11 (Geleend van de Friezen) staat sinds H11 tot en met H16 in H13: een oude save gaat eerst door met wat in de nieuwe volgorde voor hem ligt
  assert.equal(done().has('M11'), false, 'M11 is nog niet gedaan');
  assert.equal(huidig(), 'K2', 'de volgende stap in de nieuwe volgorde (K2 stond in de oude volgorde achter M11, staat nu in H7 ervoor)');
});

t('v:1 vlak vóór A2 (bij M17): A1 dicht, A2 nog open', () => {
  applyStorySave(v1(voor('M17')));
  assert.equal(done().has('A1'), true);
  assert.equal(done().has('A2'), false, 'A2 nog open: de kermisrit komt nog (bij M16 in H13)');
  assert.equal(huidig(), 'J4', 'de volgende stap in de nieuwe volgorde (H10)');
});

t('v:1 na M16/bij M18: beide tussenstappen dicht en de save blijft bij M18', () => {
  applyStorySave(v1(voor('M18')));
  assert.equal(done().has('A1'), true, 'A1 dicht');
  assert.equal(done().has('A2'), true, 'A2 dicht');
  assert.equal(done().has('M18'), false, 'M18 is nog niet gedaan');
  assert.equal(huidig(), 'N9', 'de volgende stap in de nieuwe volgorde (de nacht op een dijk, H10); M18 staat in H14');
});

t('v:2 wordt niet gemigreerd en laadt op dezelfde plek', () => {
  // een echte v:2-save heeft A1/A2 zelf al of niet; hier mist A1/A2 opzettelijk en de latere missie maakt A1 moot
  applyStorySave(v2(voor('M18'), { skipped: ['M05'], fails: { M03: 2 }, cards: ['kop'], flags: ['met:berend'] }));
  assert.equal(huidig(), 'N9');
  const s = getStorySave();
  assert.equal(s.v, 2);
  assert.deepEqual(s.skipped, ['M05'], 'bestaande velden blijven');
  assert.deepEqual(s.fails, { M03: 2 });
  assert.deepEqual(s.cards, ['kop']);
  assert.ok(s.flags.includes('met:berend'));
  // heen en terug: dezelfde done-set, dezelfde stap
  applyStorySave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual([...done()].sort(), [...s.done].sort());
  assert.equal(huidig(), 'N9');
});

t('een onbekende of kapotte save wordt genegeerd', () => {
  applyStorySave({ v: 3, done: ['A1'] });
  assert.equal(done().has('A1'), false);
  assert.equal(storyApi.current().id, 'M00');
  applyStorySave(null);
  assert.equal(storyApi.current().id, 'M00');
});

console.log(`storysave_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
