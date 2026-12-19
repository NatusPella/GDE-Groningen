// Kan-stappen (kwaliteitsronde 0.70, G12 #1460; #1357, #1359, #1360; besluit coördinator A2 optie a): in de gaten M10-M12 en M15-M07 van het
// middenstuk zijn een deel van de reis- en dienststappen een kan-stap (storyarc_nieuw.js ELECTIVE_STEP_IDS). Deze test bewaakt:
//  - de keuze: geen ontgrendeling, beat, loopbaan, aankoop, kennismaking van een loopbaan of hoofdstukmijlpaal, en geen personage dat pas in een
//    kan-stap wordt voorgesteld en later in een verplichte stap terugkomt;
//  - het verhaal: nextStoryStep slaat ze over, een gehaalde missie maakt ze niet ongedaan, een gekozen kan-stap speelt waar hij staat;
//  - de saves: een oude save op een stap die nu een kan-stap is, speelt hem verder (pick); wat de oude regels gedaan rekenden, blijft gedaan;
//  - de pacing: de verplichte tijd in beide gaten daalt, en het totaal blijft binnen 40-80 uur (playtime_table.json).
// Puur: geen wereld, geen opslag.   node scripts/story_elective_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as A from '../game/js/storyarc.js';
import { ELECTIVE_STEP_IDS } from '../game/js/storyarc_nieuw.js';
import { STORY_STEPS } from '../game/js/storysteps.js';
import { chainEntry } from '../game/js/career_chains_data.js';
import { CHAIN_STEPS } from '../game/js/career_chains_data.js';
import { summarizeTracks } from './lib/playtime_model.mjs';

A.setElectiveMode(true);   // zoals story.js in het spel (de pure tests en savetools lezen het verhaal zonder, als voorheen)
let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n')[0]); } };
const S = A.STEPS, ix = (id) => S.findIndex((s) => s.id === id);
const EL = new Set(ELECTIVE_STEP_IDS);
const GAPS = [['M10', 'M12'], ['M15', 'M07']];
const inGap = (id) => GAPS.some(([a, b]) => ix(id) > ix(a) && ix(id) < ix(b));
const missionIdx = (s) => (s.kind === 'mission' ? A.missionIndexOf(s.mission) : -1);

// speel het verhaal tot (niet met) stap `until`: elke verplichte stap gedaan, missies gehaald; kan-stappen blijven liggen
function playTo(until, { legacy = false } = {}) {
  const done = new Set(), passed = new Set();
  for (let guard = 0; guard < 2000; guard++) {
    const nx = A.nextStoryStep((id) => done.has(id), (i) => passed.has(i), () => true, null, { legacy });
    if (!nx || nx.end || nx.id === until) return { done, passed, next: nx };
    done.add(nx.id);
    if (nx.kind === 'mission') passed.add(missionIdx(nx));
  }
  throw new Error('het verhaal loopt niet af');
}

t('zevenentwintig kan-stappen, allemaal gebouwde activiteiten in een van de twee gaten', () => {
  assert.equal(ELECTIVE_STEP_IDS.length, 27);
  for (const id of ELECTIVE_STEP_IDS) {
    const s = A.STEP_BY_ID.get(id);
    assert.ok(s && s.elective && s.kind === 'activity' && A.stepAvailable(s), id);
    assert.ok(inGap(id), `${id} staat niet tussen M10-M12 of M15-M07`);
  }
  assert.equal(S.filter((s) => s.elective).length, 27, 'alleen de lijst zet elective');
});

t('een kan-stap draagt geen verhaal: geen ontgrendeling, beat, loopbaan, aankoop, overslagslot, keten of mijlpaal', () => {
  const src = fs.readFileSync(new URL('../game/js/chaptermilestones.js', import.meta.url), 'utf8');
  for (const id of ELECTIVE_STEP_IDS) {
    const s = A.STEP_BY_ID.get(id);
    for (const k of ['unlocks', 'beat', 'loopbanen', 'cost', 'voorschot', 'noSkip', 'optional']) assert.ok(!s[k], `${id}.${k}`);
    assert.ok(!['shop', 'require', 'home', 'night', 'eikea'].includes(s.goal.type), `${id}: ${s.goal.type}`);
    assert.equal(chainEntry(id), null, `${id} hoort bij een loopbaanketen (de kennismaking van een loopbaan blijft verplicht)`);
    assert.ok(!src.includes(`'${id}'`), `${id} is een hoofdstukmijlpaal`);
    const p = STORY_STEPS.find((q) => q.id === id);
    assert.ok(!p || !p.unlocks, `${id} ontgrendelt iets in het plan`);
  }
});

t('geen verplichte stap noemt een personage dat pas in een kan-stap wordt voorgesteld', () => {
  const intro = Object.entries(A.CHARACTERS).filter(([, c]) => c && EL.has(c.step)).map(([key, c]) => ({ key, name: String(c.name).split(' ')[0], step: c.step }));
  const texts = (s) => [s.lead && s.lead[1], s.say && s.say[1], s.done && s.done[1], ...(s.after || []).map((a) => a[1]), ...(s.beat || []).map((a) => a[1])].filter(Boolean).join(' ');
  const bad = [];
  for (const c of intro) for (const s of S) if (!s.elective && ix(s.id) > ix(c.step) && new RegExp(`\\b${c.name}\\b`).test(texts(s))) bad.push(`${c.name} (${c.step}) in ${s.id}`);
  assert.deepEqual(bad, []);
  // het plan (storysteps.js figure): een bijfiguur dat een kan-stap voorstelt, komt niet terug in de tekst van een latere verplichte stap
  const later = [];
  for (const q of STORY_STEPS.filter((x) => EL.has(x.id) && x.figure && /^[A-Z]/.test(x.figure))) {
    const f = q.figure.split(' ')[0];
    for (const s of S) if (!s.elective && ix(s.id) > ix(q.id) && new RegExp(`\\b${f}\\b`).test(texts(s))) later.push(`${f} (${q.id}) in ${s.id}`);
  }
  assert.deepEqual(later, []);
});

t('het verhaal gaat door zonder kan-stappen en speelt ze nooit vanzelf, tot het einde', () => {
  const seen = [];
  const done = new Set(), passed = new Set();
  for (let guard = 0; guard < 2000; guard++) {
    const nx = A.nextStoryStep((id) => done.has(id), (i) => passed.has(i), () => true);
    if (!nx || nx.end) { assert.ok(nx && nx.finale, 'het verhaal eindigt op de finale'); break; }
    seen.push(nx.id);
    done.add(nx.id);
    if (nx.kind === 'mission') passed.add(missionIdx(nx));
  }
  assert.deepEqual(seen.filter((id) => EL.has(id)), []);
  assert.ok(seen.includes('M12') && seen.includes('M07') && seen.includes('M15'));
});

t('een gehaalde missie maakt een kan-stap niet ongedaan: na M07 staan alle zevenentwintig open', () => {
  const r = playTo('M08');
  const open = A.openElectives((id) => r.done.has(id), (i) => r.passed.has(i), () => true);
  assert.deepEqual(open, S.filter((s) => s.elective).map((s) => s.id));
});

t('open is alleen wat het verhaal voorbij is; een gekozen kan-stap speelt waar hij staat, een nog niet bereikte niet', () => {
  const r = playTo('h9-vogelhut');
  const d = (id) => r.done.has(id), p = (i) => r.passed.has(i);
  const open = A.openElectives(d, p, () => true);
  for (const id of ['h6d-tactiek', 'h9-kip', 'h9-veer']) assert.ok(open.includes(id), id);
  assert.ok(!open.includes('d10x-tjeerd'), 'd10x-tjeerd staat nog voor de speler');
  assert.equal(A.nextStoryStep(d, p, () => true).id, 'h9-vogelhut');
  assert.equal(A.nextStoryStep(d, p, () => true, null, { pick: 'h9-kip' }).id, 'h9-kip');
  assert.equal(A.nextStoryStep(d, p, () => true, null, { pick: 'h6d-invaller' }).id, 'h6d-invaller');
  assert.equal(A.nextStoryStep(d, p, () => true, null, { pick: 'd10x-tjeerd' }).id, 'h9-vogelhut', 'niet bereikt: geen sprong vooruit');
  r.done.add('h9-kip');
  assert.equal(A.nextStoryStep(d, p, () => true, null, { pick: 'h9-kip' }).id, 'h9-vogelhut', 'gespeeld: het verhaal gaat verder');
  assert.ok(!A.openElectives(d, p, () => true).includes('h9-kip'), 'gespeeld telt als gedaan');
});

t('save: een oude save op een stap die nu een kan-stap is, speelt die stap verder (geen vastloper, geen sprong)', () => {
  for (const id of ELECTIVE_STEP_IDS) {
    const r = playTo(id, { legacy: true });
    assert.equal(r.next.id, id);
    const m = A.electiveMigrate([...r.done], [A.CHAPTER_LINE_FLAG], (i) => r.passed.has(i), () => true);
    assert.equal(m.pick, id, `${id}: de oude save speelt zijn stap verder`);
    assert.equal(A.nextStoryStep((x) => r.done.has(x), (i) => r.passed.has(i), () => true, null, { pick: m.pick }).id, id);
  }
});

t('save: een oude save voorbij de gaten verliest niets en krijgt de overgeslagen kan-stappen als Kan; met de vlag gebeurt niets', () => {
  const r = playTo('M08', { legacy: false });   // een save die de kan-stappen nooit speelde en M07 haalde (bijvoorbeeld met missies vooruit)
  const m = A.electiveMigrate([...r.done], [A.CHAPTER_LINE_FLAG], (i) => r.passed.has(i), () => true);
  assert.deepEqual(m, { pick: null }, 'niets erbij: een kan-stap als gedaan tellen zou bewijs zijn voor de stappen ervoor');
  assert.equal(A.nextStoryStep((id) => r.done.has(id), (i) => r.passed.has(i), () => true).id, 'M08', 'de save blijft waar hij was');
  assert.equal(A.openElectives((id) => r.done.has(id), (i) => r.passed.has(i), () => true).length, 27);
  assert.deepEqual(A.electiveMigrate([...r.done], [A.CHAPTER_LINE_FLAG, A.ELECTIVE_FLAG], (i) => r.passed.has(i)), { pick: null });
  assert.deepEqual(A.electiveMigrate([], [A.CHAPTER_LINE_FLAG], () => false), { pick: null }, 'een nieuw spel');
});

// Pacing: de verplichte minuten in elk gat (typisch, playtime_table.json), zonder ketenstappen, voor en na.
const T = JSON.parse(fs.readFileSync(new URL('./lib/playtime_table.json', import.meta.url), 'utf8')).rows;
const gapMin = (a, b, withElectives) => { let m = 0, c = 0; for (let k = ix(a) + 1; k < ix(b); k++) { const s = S[k]; if ((CHAIN_STEPS[s.id] && CHAIN_STEPS[s.id].rol === 'keten') || (!withElectives && s.elective)) continue; m += (T[s.id] || {}).typ || 0; c++; } return { min: Math.round(m), steps: c }; };
t('pacing: elk gat verliest minstens een uur verplicht spel; het totaal blijft 40-80 uur', () => {
  for (const [a, b] of GAPS) {
    const voor = gapMin(a, b, true), na = gapMin(a, b, false);
    console.log(`  ${a} tot ${b}: ${voor.steps} verplichte stappen, ${(voor.min / 60).toFixed(1)} uur -> ${na.steps} stappen, ${(na.min / 60).toFixed(1)} uur`);
    assert.ok(voor.min - na.min >= 60, `${a}-${b}: ${voor.min - na.min} minuten`);
  }
  const tr = summarizeTracks(T, CHAIN_STEPS, ELECTIVE_STEP_IDS), oud = summarizeTracks(T, CHAIN_STEPS);
  console.log(`  hoofdlijn ${oud.hoofdlijn.typ} -> ${tr.hoofdlijn.typ} uur, kan-stappen ${tr.kan.typ} uur, alles samen ${tr.totaal.typ} uur`);
  assert.equal(tr.totaal.typ, oud.totaal.typ, 'niets verdwijnt: de kan-stappen tellen in het totaal');
  assert.ok(tr.totaal.typ >= 40 && tr.totaal.typ <= 80, `totaal ${tr.totaal.typ} uur`);
  assert.ok(tr.hoofdlijn.typ >= 24, `hoofdlijn ${tr.hoofdlijn.typ} uur (streef 30, geel vanaf 24)`);
});

t('zonder de schakelaar (pure tests, savetools) leest het verhaal als voorheen: elke stap komt aan de beurt, niets staat open', () => {
  A.setElectiveMode(false);
  try {
    const seen = [], done = new Set(), passed = new Set();
    for (let g = 0; g < 2000; g++) { const nx = A.nextStoryStep((id) => done.has(id), (i) => passed.has(i), () => true); if (!nx || nx.end) break; seen.push(nx.id); done.add(nx.id); if (nx.kind === 'mission') passed.add(missionIdx(nx)); }
    for (const id of ELECTIVE_STEP_IDS) assert.ok(seen.includes(id), id);
    assert.deepEqual(A.openElectives(() => true, () => true), []);
    assert.deepEqual(A.electiveMigrate([], [], () => false), { pick: null });
  } finally { A.setElectiveMode(true); }
});

t('elke kan-stap is na de stappen ervoor zelf aan de beurt als de speler hem kiest (de keten van story_chain_test, met kan-stappen)', () => {
  for (const id of ELECTIVE_STEP_IDS) {
    const k = ix(id), done = new Set(S.slice(0, k).map((s) => s.id));
    const mp = new Set(S.slice(0, k).filter((s) => s.kind === 'mission').map(missionIdx).filter((i) => i >= 0));
    assert.equal(A.nextStoryStep((x) => done.has(x), (i) => mp.has(i), () => true, null, { pick: id }).id, id);
    assert.notEqual(A.nextStoryStep((x) => done.has(x), (i) => mp.has(i), () => true).id, id, `${id}: zonder keuze gaat het verhaal door`);
  }
});

// het echte laden (story.js applyStorySave), zonder wereld: een oude save op h9-kip en een nieuwe save met een gekozen kan-stap
const ST = await import('../game/js/story.js');
t('story.js laadt een oude save op een kan-stap op die stap, bewaart de keuze en zet de vlag', () => {
  const r = playTo('h9-kip', { legacy: true });
  ST.applyStorySave({ v: 2, done: [...r.done], skipped: [], fails: {}, waived: [], voorschot: [], cards: [], flags: [A.CHAPTER_LINE_FLAG] });
  const s = ST.getStorySave();
  assert.equal(s.pick, 'h9-kip');
  assert.ok(s.flags.includes(A.ELECTIVE_FLAG));
  ST.applyStorySave(s);
  assert.equal(ST.getStorySave().pick, 'h9-kip', 'een tweede keer laden houdt de keuze');
  ST.applyStorySave({ ...s, pick: 'M12' });
  assert.equal(ST.getStorySave().pick, undefined, 'een keuze die geen kan-stap is, valt weg');
});

t('Te doen en het verhaal kennen de kan-stappen (bedrading)', () => {
  const story = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8'), todo = fs.readFileSync(new URL('../game/js/todo.js', import.meta.url), 'utf8');
  assert.match(story, /nextStoryStep\(doneId, isMissionCompleted, \(part\) => state\.cards\.has\(part\), null, \{ pick: state\.pick \}\)/);
  assert.match(story, /electiveMigrate\(done, d\.flags/);
  assert.match(story, /!chainExempt\(s\.id\) && !s\.elective\) markDone/, 'een gehaalde missie sluit een kan-stap niet');
  assert.match(story, /\.\.\.\(state\.pick \? \{ pick: state\.pick \} : \{\}\)/, 'de keuze staat in de save');
  assert.match(todo, /kind: 'elective'/);
  assert.match(todo, /pickElective\(it\.goal\.id\)/);
  assert.match(story, /\nsetElectiveMode\(true\);/, 'het spel zet de kan-stappen aan');
});

console.log(`story_elective_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
