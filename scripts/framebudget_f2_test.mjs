// F2 (#1460): de updateGameplay-winst van het frame-budgetraamwerk blijft gelijk aan wat hij verving.
//  - getStoryBoundsView geeft dezelfde end, part, id en ending als getStoryView (de kalender rekent ermee);
//  - storyGateProgress onthoudt alleen met een levend meetpunt, en elke wijziging van de eigen voortgang maakt hem ongeldig;
//  - activityRelevant onthoudt de afstandstoets alleen met een levend meetpunt en rekent opnieuw na 20 m of na zijn tijd.
//   node scripts/framebudget_f2_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
import { frameBudget } from '../game/js/framebudget.js';
const Story = await import('../game/js/story.js');
const { activityRelevant } = await import('../game/js/activityfilter.js');

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log(`FAIL ${name}: ${String(e.message).split('\n').slice(0, 4).join(' / ')}`); } };
const live = () => { frameBudget.openFrame(); frameBudget.closeFrame(16); };

t('zonder levend meetpunt is het meetpunt uit', () => assert.equal(frameBudget.active(), false));

t('getStoryBoundsView valt samen met getStoryView op het begin van het verhaal', () => {
  const a = Story.getStoryView(), b = Story.getStoryBoundsView();
  assert.equal(b.end, a.end);
  if (a.end) { assert.equal(b.part, a.part); assert.equal(!!b.ending, !!a.ending); } else assert.equal(b.id, a.id);
});

t('storyGateProgress: zonder levend meetpunt telkens een nieuw antwoord', () => {
  assert.notEqual(Story.storyGateProgress(), Story.storyGateProgress());
});

t('storyGateProgress: met een levend meetpunt hetzelfde antwoord, tot de voortgang verandert', () => {
  live();
  const a = Story.storyGateProgress();
  assert.equal(Story.storyGateProgress(), a, 'binnen de tijd en zonder wijziging');
  Story.markStoryFlag('f2-test-vlag'); // een vlag verandert de eigen voortgang
  const b = Story.storyGateProgress();
  assert.notEqual(b, a, 'een nieuwe vlag maakt het antwoord ongeldig');
  assert.equal(Story.storyGateProgress(), b);
});

t('activityRelevant: de afstandstoets is zonder levend meetpunt altijd vers', () => {
  frameBudget.reset();
  assert.equal(frameBudget.active(), false);
  let calls = 0;
  const a = { spots: () => { calls++; return [{ x: 0, y: 0 }]; } };
  assert.equal(activityRelevant(a, { x: 10, y: 0 }), true);
  assert.equal(activityRelevant(a, { x: 10, y: 0 }), true);
  assert.equal(calls, 2);
});

t('activityRelevant: met een levend meetpunt eenmaal per 20 m, en een verre speler valt buiten', () => {
  live();
  let calls = 0;
  const a = { spots: () => { calls++; return [{ x: 0, y: 0 }]; } };
  assert.equal(activityRelevant(a, { x: 10, y: 0 }), true);
  assert.equal(activityRelevant(a, { x: 12, y: 0 }), true);
  assert.equal(calls, 1, 'tweede vraag uit het geheugen');
  assert.equal(activityRelevant(a, { x: 900, y: 0 }), false, 'ver weg: opnieuw gerekend');
  assert.equal(calls, 2);
  assert.equal(activityRelevant({ active: () => true, spots: () => [] }, { x: 9e3, y: 0 }), true, 'een actieve activiteit blijft altijd relevant');
});

console.log(`framebudget_f2_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
