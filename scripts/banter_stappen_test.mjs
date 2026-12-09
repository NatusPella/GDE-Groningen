// Autopraat (banterlines.js): elke stap in `needs` en `until` bestaat in het huidige verhaal, direct of via een oude H-code
// in STEP_ALIAS (storyarc_nieuw.js). banter.js leest die alias in gateOk; zonder alias werd een `until` met een oude code
// nooit waar en bleef een regel die al lang voorbij was ("het museum kijkt me aan" na de museumkraak) eeuwig spelen.
// Gebruik: node scripts/banter_stappen_test.mjs
import assert from 'node:assert/strict';
import { BANTER } from '../game/js/banterlines.js';
import { STEPS, STEP_ALIAS } from '../game/js/storyarc.js';

const ids = new Set(STEPS.map((s) => s.id));
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
let n = 0;
const bad = [];
for (const ex of BANTER) {
  for (const id of [...list(ex.needs), ...list(ex.until)]) {
    n++;
    if (!ids.has(id) && !ids.has(STEP_ALIAS[id])) bad.push(`${ex.id}: ${id}`);
  }
}
assert.deepEqual(bad, [], 'onbekende stap in needs/until: ' + bad.join(', '));
// de alias zelf wijst naar bestaande stappen
for (const [oud, nieuw] of Object.entries(STEP_ALIAS)) assert.ok(ids.has(nieuw), `STEP_ALIAS ${oud} -> ${nieuw} bestaat niet`);
// banter.js gebruikt de alias in de poort
const src = (await import('node:fs')).readFileSync(new URL('../game/js/banter.js', import.meta.url), 'utf8');
assert.ok(/STEP_ALIAS\[id\]/.test(src), 'banter.js gateOk leest STEP_ALIAS niet');
console.log(`banter_stappen_test: ok (${n} stapverwijzingen)`);
