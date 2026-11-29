// Mijlpalen per hoofdstuk als data (game/js/chaptermilestones.js, bijbel 4.1; gat 6 van docs/SPEELDUUR-29-11.md):
//   node scripts/chaptermilestones_test.mjs
// - elk hoofdstuk 1 tot 16 heeft een mijlpaal met een tekst, en geen ander hoofdstuk heeft er een
// - de mijlpaalstap bestaat in de live stappen, valt in het eigen hoofdstuk van het plan en staat in de volgorde van de hoofdstukken
// - de typische speeltijd tussen twee opeenvolgende mijlpalen (duurtabel, live volgorde) blijft onder MAX_GAP_HOURS
// Pure data: geen wereld, geen opslag.
import './node3d.mjs';
import fs from 'node:fs';

const A = await import('../game/js/storyarc.js');
const S = await import('../game/js/storysteps.js');
const M = await import('../game/js/chaptermilestones.js');
const table = JSON.parse(fs.readFileSync(new URL('./lib/playtime_table.json', import.meta.url), 'utf8')).rows;

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const chapters = Object.keys(M.CHAPTER_MILESTONES).map(Number);
ok(chapters.length === 16 && chapters.every((c, i) => c === i + 1), 'precies de hoofdstukken 1 tot 16', chapters.join(','));
const idx = new Map(A.STEPS.map((s, i) => [s.id, i]));
let prev = -1;
for (let ch = 1; ch <= 16; ch++) {
  const m = M.milestoneOf(ch);
  ok(m && typeof m.text === 'string' && m.text.length > 8, `H${ch} heeft een mijlpaaltekst`);
  if (!m) continue;
  ok(idx.has(m.step), `H${ch}: stap ${m.step} is live`);
  ok(S.chapterOf(m.step) === ch, `H${ch}: ${m.step} valt in het eigen hoofdstuk`, S.chapterOf(m.step));
  ok(M.chapterOfMilestone(m.step) === ch, `H${ch}: ${m.step} is maar van een hoofdstuk`);
  const k = idx.get(m.step);
  ok(k > prev, `H${ch}: de mijlpaal komt na die van het vorige hoofdstuk`, `${m.step} op ${k}, vorige op ${prev}`);
  prev = Math.max(prev, k);
}

// cumulatieve typische tijd (uren) tot en met elke mijlpaalstap, in de live volgorde
let cum = 0;
const at = {};
for (const s of A.STEPS) {
  const r = table[s.id];
  cum += r ? r.typ / 60 : 0;
  if (M.isMilestoneStep(s.id)) at[s.id] = cum;
}
let last = 0;
const gaps = [];
for (let ch = 1; ch <= 16; ch++) {
  const m = M.milestoneOf(ch);
  if (!m || at[m.step] === undefined) continue;
  const gap = at[m.step] - last;
  gaps.push([ch, gap]);
  const ex = M.GAP_EXCEPTIONS[ch];
  if (ex) {
    ok(gap > M.MAX_GAP_HOURS, `H${ch}: de uitzondering is niet meer nodig (${gap.toFixed(1)} uur): haal hem weg`);
    ok(gap <= ex.max, `H${ch}: ${gap.toFixed(1)} uur sinds de vorige mijlpaal groeit voorbij de uitzondering (${ex.max})`);
    ok(typeof ex.reason === 'string' && ex.reason.length > 20, `H${ch}: de uitzondering heeft een reden`);
  } else ok(gap <= M.MAX_GAP_HOURS, `H${ch}: ${gap.toFixed(1)} uur sinds de vorige mijlpaal (grens ${M.MAX_GAP_HOURS})`);
  last = at[m.step];
}
console.log('uren tussen mijlpalen: ' + gaps.map(([c, g]) => `H${c} ${g.toFixed(1)}`).join(', '));
console.log(`chaptermilestones_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
