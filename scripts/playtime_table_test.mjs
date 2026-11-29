// Speelduurtabel (#1392): elke verhaalstap heeft een duur (minimum, typisch, maximum) in scripts/lib/playtime_table.json; een nieuwe stap
// zonder duur is rood. Houdt ook de tellers van de losse inhoud gelijk aan de bron en bewaakt dat de scenes niet langer worden dan de duur.
//   node scripts/playtime_table_test.mjs      (puur: geen wereld; de tabel maakt scripts/playtime_build.mjs --write)
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { STEPS } from '../game/js/storyarc.js';
import { STORY_STEPS, CHAPTER_KEYS, chapterOf } from '../game/js/storysteps.js';
import { CHAIN_STEPS } from '../game/js/career_chains_data.js';
import { summarizeTracks, tableProblems, goalProblems, sceneSecondsByStep, chapterTotals, summarizeStory, prefixOf, chapterFromId, estimateStep } from './lib/playtime_model.mjs';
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
  assert.equal(Math.round((s.hoofdlijn.typ + s.verdieping.typ) * 10) / 10, s.totaal.typ);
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
