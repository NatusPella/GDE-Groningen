// #1682: stap-eigen tips: elke tip hoort bij een bestaande missiestap, is kort en Nederlands; story.js gebruikt ze.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { STEP_TIPS, stepTip } from '../game/js/steptips.js';
import { STEPS } from '../game/js/storyarc.js';

const missionIds = new Set(STEPS.filter((s) => s.kind === 'mission').map((s) => s.id));
const ids = Object.keys(STEP_TIPS);
assert.ok(ids.length >= 10, 'minstens tien stappen hebben een tip');
for (const id of ids) {
  assert.ok(missionIds.has(id), `tip voor onbekende missiestap ${id}`);
  const t = STEP_TIPS[id];
  assert.ok(t.length > 20 && t.length < 160, `${id}: tip te kort of te lang (${t.length})`);
  assert.ok(!/\b(winter|sneeuw|ijs)\b/i.test(t), `${id}: altijd zomer`);
  assert.equal(stepTip(id), t);
}
assert.equal(stepTip('bestaat-niet'), null);
const story = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
assert.ok(/stepTip\(step\.id\)/.test(story), 'onFailed toont de stap-tip');
console.log('steptips_test OK (' + ids.length + ' tips)');
