// #800: de verhaalmissies volgen de moeilijkheidsstand — tijd, medailles, schadebudget, loon
// en records per stand. Broncheck + de pure loonregel; de missierunner heeft three en een wereld.
//   node scripts/difficulty_missies_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scaleReward, DIFFICULTY } from '../game/js/difficulty.js';

const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('het loon schaalt omgekeerd met de medailledrempel', () => {
  assert.equal(scaleReward(100, 'standaard'), 100);
  assert.equal(scaleReward(100, 'ontspannen'), Math.round(100 / DIFFICULTY.ontspannen.target));
  assert.equal(scaleReward(100, 'uitdagend'), Math.round(100 / DIFFICULTY.uitdagend.target));
  assert.ok(scaleReward(100, 'uitdagend') > scaleReward(100, 'standaard'));
  assert.ok(scaleReward(100, 'ontspannen') < scaleReward(100, 'standaard'));
  assert.equal(scaleReward(Infinity, 'uitdagend'), Infinity);
});

t('de missie zet de stand bij de start vast en schaalt tijd en loon', () => {
  const m = lees('missions.js');
  assert.match(m, /cleanDifficulty\(getSettings\(\)\.difficulty\)/, 'de stand komt uit de instellingen');
  assert.match(m, /chainState\(\)\.difficulty = cleanDifficulty/, 'de stand wordt bij de start vastgezet');
  assert.match(m, /scaleTimeLimit\(assistTime\(def\.timeLimit\)/, 'de tijdslimiet schaalt');
  assert.match(m, /scaleTimeLimit\(assistTime\(def\.window\.secs\)/, 'het venster schaalt');
  assert.match(m, /scaleReward\(baseRaw, chainState\(\)\.difficulty/, 'het loon schaalt');
});

t('de medaille en het record gebruiken de stand', () => {
  const tr = lees('achievementtracker.js');
  assert.match(tr, /scaleTarget\(g\.gold, mode, true\)/, 'de gouden tijd schaalt');
  assert.match(tr, /scaleTarget\(g\.silver, mode, true\)/, 'de zilveren tijd schaalt');
  assert.match(tr, /scaleTarget\(GOLD_DAMAGE, mode, true\)/, 'het schadebudget schaalt');
  assert.match(tr, /recordMissionResult\(world, r\.index, \{[\s\S]{0,120}difficulty/, 'de stand gaat mee in het resultaat');
  const a = lees('achievements.js');
  assert.match(a, /difficultyRecordKey\(cleanDifficulty\(mode \|\| getSettings\(\)\.difficulty\), i\)/, 'records zijn per stand gescheiden');
  assert.match(a, /function missionIndexFromKey/, 'oude en nieuwe missiesleutels worden gelezen');
  assert.match(a, /function missionRecs\(\)/, 'de prestaties tellen een missie niet per stand dubbel');
});

t('de medaillebonus schaalt mee en de stand ligt vast tijdens een run', () => {
  const m = lees('missions.js');
  assert.match(m, /medalBonus\(scaleReward\(d\.reward/, 'de medaillebonus volgt het loon');
  assert.match(m, /const reward = scaleReward\(d\.reward/, 'ook de nog te halen bonus volgt het loon');
  const p = lees('pausemenu.js');
  assert.match(p, /playerBusy\(world\)\.busy/, 'de knop controleert of er iets loopt');
  assert.match(p, /Moeilijkheid wissel je buiten een missie of activiteit/, 'de speler krijgt uitleg');
});

t('de drempels in Te doen volgen de stand', () => {
  const td = lees('todo.js');
  assert.match(td, /function scaledMissionGoal\(g\)/, 'de missiedoelen worden geschaald');
  assert.match(td, /scaleTarget\(g\.gold, mode, true\)/, 'de gouden drempel schaalt');
  assert.match(td, /medalRows\(scaledMissionGoal\(g\), left\)/, 'de detailregel gebruikt de geschaalde drempels');
});

t('sidejobs schalen hun loon met de stand', () => {
  const s = lees('sidejobs.js');
  assert.match(s, /cleanDifficulty\(getSettings\(\)\.difficulty\)/, 'de stand komt uit de instellingen');
  assert.match(s, /scaleReward\(base, stand\)/, 'het rondebasisloon schaalt mee');
});

console.log(`difficulty_missies_test: ${n}/${n} ok`);
