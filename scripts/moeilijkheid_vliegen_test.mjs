// #800: de vliegschool en de heli-run (ballonjacht) volgen de moeilijkheidsstand: lestijd,
// medailledrempels en records per stand. Broncheck + de pure schaalregel.
//   node scripts/moeilijkheid_vliegen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scaleTarget } from '../game/js/difficulty.js';

const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('de vliegschool zet de stand bij de les en schaalt tijd, drempel en record', () => {
  const v = lees('vliegschool.js');
  assert.match(v, /g\.mode = cleanDifficulty\(getSettings\(\)\.difficulty\)/, 'de stand wordt bij de les vastgezet');
  assert.match(v, /R\.beoordeel\(les, baan, st, g\.mode\)/, 'het oordeel krijgt de stand');
  assert.match(v, /combinedTimeFactor\(g\.mode, getSettings\(\)\)/, 'de lestijd schaalt met stand en hulp');
  assert.match(v, /difficultyRecordKey\(cleanDifficulty\(mode \|\| getSettings\(\)\.difficulty\), recId\(id\)\)/, 'records per stand');
  const r = lees('vliegschoolrules.js');
  assert.match(r, /scaleTarget\(v, mode, lager\)/, 'de lesdrempels schalen');
});

t('de heli-run schaalt de tijdslimiet, de score-drempels en het record', () => {
  const h = lees('helirun.js');
  assert.match(h, /const mode = cleanDifficulty\(getSettings\(\)\.difficulty\)/, 'de stand wordt bij de run vastgezet');
  assert.match(h, /V\.timeLimit = scaleTimeLimit\(V\.timeLimit, mode\)/, 'de tijdslimiet schaalt');
  assert.match(h, /MEDALS\.map\(\(v, m\) => \(m < 2 \? v : Math\.round\(scaleTarget\(v, r\.mode, false\)\)\)\)/, 'de score-drempels schalen');
  assert.match(h, /difficultyRecordKey\(r\.mode, 'ballonjacht'\)/, 'het record is per stand');
});

t('de pure schaalregel houdt Standaard gelijk', () => {
  assert.equal(scaleTarget(2400, 'standaard', false), 2400);
  assert.ok(scaleTarget(2400, 'ontspannen', false) < 2400);
  assert.ok(scaleTarget(2400, 'uitdagend', false) > 2400);
});

console.log(`moeilijkheid_vliegen_test: ${n}/${n} ok`);
