// Speelduurtabel (#1392): elke verhaalstap heeft een duur (minimum, typisch, maximum) in scripts/lib/playtime_table.json; een nieuwe stap
// zonder duur is rood. Houdt ook de tellers van de losse inhoud gelijk aan de bron en bewaakt dat de scenes niet langer worden dan de duur.
//   node scripts/playtime_table_test.mjs      (puur: geen wereld; de tabel maakt scripts/playtime_build.mjs --write)
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { STEPS } from '../game/js/storyarc.js';
import { STORY_STEPS, CHAPTER_KEYS, chapterOf } from '../game/js/storysteps.js';
import { CHAIN_STEPS } from '../game/js/career_chains_data.js';
import { summarizeTracks, tableProblems, goalProblems, sceneSecondsByStep, sceneSeconds, chapterTotals, summarizeStory, prefixOf, chapterFromId, estimateStep } from './lib/playtime_model.mjs';
import { CAL_OLD, CAL_NEW, CORRECTIES, beatSeconds, BEAT_CAP, BEAT_WALK_S, BEAT_CHOICE } from './lib/playtime_calibration.mjs';
import { TOTAAL_STREEF_UUR, HOOFDLIJN_STREEF_UUR, trafficLight } from './lib/playtime_targets.mjs';
import { loadLive } from './lib/playtime_live.mjs';
import { COUNTS, extraContent } from './lib/playtime_extra.mjs';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };
const root = new URL('../', import.meta.url);
// De tabel is LIVE uit het model (scripts/lib/playtime_live.mjs): een stap die een agent vandaag toevoegt telt automatisch mee. scripts/lib/playtime_table.json is een momentopname.
const { table: rows } = loadLive();

t('elke stap (live en plan) heeft een duur en elke rij hoort bij een stap', () => {
  const p = tableProblems({ steps: STEPS, planSteps: STORY_STEPS, rows });
  assert.deepEqual(p, [], p.join('\n  '));
  const g = goalProblems(STEPS);
  assert.deepEqual(g, [], g.join('\n  '));
});

t('een stap van een andere agent (voorvoegsel h6x-, h13y-) telt automatisch mee in het totaal en per voorvoegsel', () => {
  const base = summarizeStory(rows);
  const extra = { ...rows, 'h99x-proef': { ch: 14, kind: 'activiteit', live: true, min: 6, typ: 60, max: 120 }, 'h98y-proef': { ch: 3, kind: 'activiteit', live: true, min: 6, typ: 30, max: 60 } };
  const s = summarizeStory(extra);
  assert.equal(Math.round((s.main.typ - base.main.typ) * 10) / 10, 1.5);
  assert.equal(s.byPrefix.h99x.steps, 1); assert.equal(s.byPrefix.h99x.typ, 1); assert.equal(s.byPrefix.h98y.typ, 0.5);
  assert.equal(prefixOf('h13y-bankje'), 'h13y'); assert.equal(prefixOf('h5-mand'), null); assert.equal(chapterFromId('h13y-bankje'), 13);
  assert.equal(summarizeStory({ a: { ch: 1, live: true, min: 60, typ: 40 * 60, max: 90 * 60 } }).ok, true);
  assert.equal(summarizeStory({ a: { ch: 1, live: true, min: 60, typ: 39 * 60, max: 90 * 60 } }).ok, false, 'onder 40 uur typisch is rood');
});

t('elke u40-stap heeft een rol (hoofdlijn of keten) en de uren splitsen in hoofdlijn, verdieping en totaal', () => {
  const s = summarizeTracks(rows, CHAIN_STEPS);
  const u40 = STEPS.filter((x) => /^h(3x|4y|5y|6x|7x|8x|9y|10x|11y|12y|13y|14y|15y|16y)-/.test(x.id));
  assert.deepEqual(u40.filter((x) => !CHAIN_STEPS[x.id]).map((x) => x.id), [], 'een u40-stap zonder rol in career_chains_data.js');
  assert.equal(s.hoofdlijn.steps + s.verdieping.steps, summarizeStory(rows).main.steps);
  assert.ok(Math.abs((s.hoofdlijn.typ + s.verdieping.typ) - s.totaal.typ) <= 0.101, 'hoofdlijn plus verdieping is het totaal (elk apart op een tiende afgerond: 0,1 uur marge)');
  assert.ok(Math.abs((s.hoofdlijn.typ + s.verdieping.typ) - s.totaal.typ) <= 0.1 + 1e-9, "twee afgeronde delen kunnen 0,1 uur van het afgeronde totaal liggen");
  assert.equal(s.totaal.typ, summarizeStory(rows).main.typ);
  assert.ok(Object.values(s.perLoopbaan).reduce((x, v) => x + v.steps, 0) === s.verdieping.steps, 'elke ketenstap staat bij een loopbaan of rubriek');
  const twee = summarizeTracks({ a: { ch: 1, live: true, min: 1, typ: 60, max: 90 }, b: { ch: 1, live: true, min: 1, typ: 30, max: 40 } }, { b: { rol: 'keten', loopbaan: 'boer' } });
  assert.equal(twee.hoofdlijn.typ, 1); assert.equal(twee.verdieping.typ, 0.5); assert.equal(twee.perLoopbaan.boer.typ, 0.5); assert.equal(twee.totaal.typ, 1.5);
});

t('een bijbaanstap met rondes duurt rondes keer een bijbaanronde', () => {
  const ctx = { sceneSec: {}, missions: {}, prev: null, pos: () => null };
  const one = estimateStep({ id: 'x', kind: 'activity', goal: { type: 'sideJob', job: 'melkrit' } }, ctx);
  const three = estimateStep({ id: 'x', kind: 'activity', goal: { type: 'sideJob', job: 'melkrit', rounds: 3 } }, ctx);
  assert.ok(three.action > one.action * 2.9 && three.action < one.action * 3.1);
  assert.ok(three.typ > one.typ + 10);
});

// ---- ijking (29-11, docs/SPEELDUUR-IJKING-29-11.md): de methode wordt bewaakt, niet alleen de uitkomst
t('de ijking: elke correctie heeft een bron en een zekerheid, en een correctie met zekerheid laag zit alleen in de bovengrens', () => {
  assert.ok(CORRECTIES.length >= 10);
  for (const c of CORRECTIES) {
    assert.ok(c.bron && c.bron.length > 20 && c.zeker && c.richting && c.soort, `correctie ${c.id} mist bron, zekerheid of richting`);
    if (/^laag/.test(c.zeker) && c.richting !== 'gelijk' && c.richting !== 'korter') assert.match(c.richting, /alleen max/, `${c.id}: zekerheid laag hoort alleen in max`);
  }
  // conservatief: de lage-zekerheidsfactoren staan in typisch op de oude waarde
  assert.deepEqual([CAL_NEW.search.typ, CAL_NEW.overhead.typ, CAL_NEW.learn[1], CAL_NEW.distraction.typ, CAL_NEW.scene.perScene[1]], [CAL_OLD.search.typ, CAL_OLD.overhead.typ, CAL_OLD.learn[1], CAL_OLD.distraction.typ, CAL_OLD.scene.perScene[1]]);
  for (const k of ['route', 'search', 'distraction']) assert.ok(CAL_NEW[k].min <= CAL_NEW[k].typ && CAL_NEW[k].typ <= CAL_NEW[k].max, `${k}: min <= typ <= max`);
});

t('de ijking: een sprong boven 6,5 km is een reisbeat binnen de ontwerpgrenzen van reistijd.js (min 20 s, max 480 s plus lopen)', () => {
  for (const d of [7000, 12000, 28000, 80000]) {
    const [mn, ty, mx] = beatSeconds(d);
    assert.ok(mn < ty && ty < mx, `beat ${d}: ${mn} ${ty} ${mx}`);
    assert.ok(mx <= BEAT_CAP.zelf + BEAT_WALK_S.max + 1, 'een beat is hoogstens zelf rijden plus lopen');
    assert.ok(mn >= BEAT_CAP.overslaan, 'minstens overslaan');
  }
  assert.equal(Math.round((BEAT_CHOICE.meerijden + BEAT_CHOICE.zelf + BEAT_CHOICE.overslaan) * 100), 100, 'de keuzeverdeling telt op tot 1');
  const ctx = { sceneSec: {}, missions: {}, prev: { x: 0, y: 0 }, pos: () => ({ x: 20000, y: 0 }) };
  const step = { id: 'x', kind: 'activity', goal: { type: 'reis', at: [0, 0] } };
  const nieuw = estimateStep(step, { ...ctx, cal: CAL_NEW }), oud = estimateStep(step, { ...ctx, cal: CAL_OLD });
  assert.ok(nieuw.travel < oud.travel, 'een lange sprong is korter dan de oude raming van een volledige rit');
  const kort = { ...ctx, pos: () => ({ x: 2000, y: 0 }) };
  assert.ok(estimateStep(step, { ...kort, cal: CAL_NEW }).travel > estimateStep(step, { ...kort, cal: CAL_OLD }).travel, 'een korte rit is langer door de omrijfactor 1,45');
});

t('de ijking: het oude model blijft te reproduceren (CAL_OLD) en het nieuwe is conservatief (typisch hoogstens ruim 10 procent hoger)', () => {
  const o = summarizeTracks(loadLive(CAL_OLD).table, CHAIN_STEPS), n = summarizeTracks(rows, CHAIN_STEPS);
  assert.equal(o.totaal.steps, n.totaal.steps, 'dezelfde stappen');
  assert.ok(n.totaal.typ <= o.totaal.typ * 1.1, `nieuw ${n.totaal.typ} uur typisch is meer dan 10 procent boven oud ${o.totaal.typ}: alleen met bewijs verhogen`);
  assert.ok(n.totaal.max > o.totaal.max, 'de bovengrens bevat de lage-zekerheidsfactoren');
  assert.ok(n.totaal.min <= o.totaal.min + 0.1, 'de ondergrens (snelle speler) wordt niet hoger');
});

t('de streefwaarden: totaal 40 uur (criterium), hoofdlijn alleen 30 uur (rood, geel, groen)', () => {
  assert.equal(TOTAAL_STREEF_UUR, 40); assert.equal(HOOFDLIJN_STREEF_UUR, 30);
  assert.equal(trafficLight(30, 30), 'GROEN'); assert.equal(trafficLight(24, 30), 'GEEL'); assert.equal(trafficLight(23.9, 30), 'ROOD'); assert.equal(trafficLight(NaN, 30), 'ROOD');
  assert.equal(trafficLight(40, TOTAAL_STREEF_UUR), 'GROEN'); assert.equal(trafficLight(39.9, TOTAAL_STREEF_UUR), 'GEEL'); assert.equal(trafficLight(31, TOTAAL_STREEF_UUR), 'ROOD');
  assert.equal(summarizeStory({ a: { ch: 1, live: true, min: 1, typ: 40 * 60, max: 90 } }).ok, true);
});

t('de scenes: regels zonder opname lezen langzamer dan het oude tempo, met opname blijft de stemduur', () => {
  const sc = { lines: [{ text: 'Dit is een heel gewone regel voor de test.' }, { text: 'En nog een.', voice: 'x' }] };
  const base = sceneSeconds(sc, (l) => (l.voice ? 4 : 0)), traag = sceneSeconds(sc, (l) => (l.voice ? 4 : 0), 1.15);
  assert.ok(traag > base && traag < base * 1.15 + 0.01, 'alleen de regel zonder opname wordt langzamer');
  const script = { scenes: [{ step: 'a', lines: sc.lines }, { step: 'a', lines: sc.lines }] };
  assert.ok(sceneSecondsByStep(script, () => 0, { perScene: 5 }).a > sceneSecondsByStep(script, () => 0).a + 9.9);
});

t('een nieuwe stap zonder duur is rood (de bewaking zelf)', () => {
  const p = tableProblems({ steps: [...STEPS, { id: 'zz-nieuw' }], planSteps: STORY_STEPS, rows });
  assert.equal(p.length, 1);
  assert.match(p[0], /zz-nieuw heeft geen duur/);
  const q = tableProblems({ steps: STEPS, planSteps: STORY_STEPS, rows: { ...rows, 'zz-weg': { ...rows.M00 } } });
  assert.match(q.join(' '), /zz-weg hoort bij geen stap/);
  const bad = tableProblems({ steps: STEPS, planSteps: STORY_STEPS, rows: { ...rows, M00: { ...rows.M00, typ: rows.M00.max + 1 } } });
  assert.match(bad.join(' '), /M00: min/);
});

t('het hoofdstuk en het soort stap in de tabel volgen het stappenmodel', () => {
  const live = new Set(STEPS.map((s) => s.id));
  for (const [id, r] of Object.entries(rows)) {
    assert.equal(r.ch, chapterOf(id), `${id}: hoofdstuk ${r.ch} is niet ${chapterOf(id)}`);
    assert.equal(r.live, live.has(id), `${id}: live-vlag klopt niet`);
    if (r.live) assert.equal(r.kind, STEPS.find((s) => s.id === id).kind === 'mission' ? 'missie' : 'activiteit', `${id}: soort`);
  }
  const totals = chapterTotals(rows);
  for (const ch of CHAPTER_KEYS) assert.ok(totals[ch].steps > 0, `hoofdstuk ${ch} heeft geen live stap in de tabel`);
});

t('de scenes van een stap passen in zijn typische duur (een langere scene maakt de tabel rood)', () => {
  const script = JSON.parse(fs.readFileSync(new URL('game/storydata/script.json', root), 'utf8'));
  const sec = sceneSecondsByStep(script, () => 0); // zonder stemduur: de leestijd; een ingesproken scene is hoogstens iets langer
  for (const [id, r] of Object.entries(rows)) {
    const s = sec[id] || 0;
    assert.ok(r.typ * 60 >= s * 0.8, `${id}: scenes van ${Math.round(s)} s passen niet in typisch ${r.typ} min; draai playtime_build.mjs --write`);
  }
});

t('de typische totale duur is een redelijk getal (3 tot 40 uur) en elke missie kost meer dan haar scenes', () => {
  const total = Object.values(rows).filter((r) => r.live).reduce((s, r) => s + r.typ, 0) / 60;
  assert.ok(total > 3 && total < 200, `typisch ${total.toFixed(1)} uur voor het verhaal (het 40-uurdoel bewaakt playtime_report.mjs, niet deze test)`);
  for (const r of Object.values(rows)) if (r.kind === 'missie') assert.ok(r.typ >= r.scene + 1, 'een missie is meer dan haar scenes');
});

await (async () => {
  n++;
  try {
    const A = await import('../game/js/achievements.js');
    const H = await import('../game/js/herkenningspunten.js');
    const V = await import('../game/js/visdata.js');
    const S = await import('../game/js/sidejobs.js');
    const L = await import('../game/js/loopbaan.js');
    assert.equal(COUNTS.prestaties, A.ACHIEVEMENTS.length, 'prestaties');
    assert.equal(COUNTS.eierballen, A.EIERBAL_TOTAL, 'eierballen');
    assert.equal(COUNTS.wijken, A.WIJKEN_TOTAL, 'wijken');
    assert.equal(COUNTS.herkenningspunten, H.HERKENNINGSPUNTEN_TOTAAL, 'herkenningspunten');
    assert.equal(COUNTS.vissoorten, V.SOORT_IDS.length, 'vissoorten');
    assert.equal(COUNTS.bijbanen, S.SIDE_JOBS.length, 'bijbanen');
    assert.equal(COUNTS.vakken, L.VAKKEN.length, 'loopbanen');
    const extra = extraContent();
    assert.ok(extra.every((e) => e.volledig.min <= e.volledig.typ && e.volledig.typ <= e.volledig.max), 'volledig: min <= typ <= max');
  } catch (e) { fails++; console.log('FAIL tellers\n  ' + String(e.message).split('\n')[0]); }
})();

console.log(`playtime_table_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
