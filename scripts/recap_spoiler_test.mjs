// "Eerder in GDE" loopt nooit vooruit op het verhaal (#1472, kwaliteitsronde 0.70 S6).   node scripts/recap_spoiler_test.mjs
// De radiorecap van een deel (PARTS.<deel>.recap: [plek, tekst, na]) speelt bij de eerste stap van dat deel. Sinds de hoofdstuklijn
// lopen de delen door elkaar, dus een regel mag pas spelen als zijn stap `na` gedaan is (storyrecap.js recapLinesFor, story.js playRecap).
// Deze test:
// - elke recapregel heeft een `na` die als stap bestaat;
// - op het moment dat de recap speelt (de eerste stap van het deel, alles ervoor gedaan) speelt geen regel van een latere stap;
// - de bekende spoilers van #1472 (de lege vitrine bij T1, de bal in de koffer en Mem bij M12) spelen niet meer te vroeg;
// - de recap van Zuidwaarts zegt bijna-kus (besluit 29-11), nergens staat nog "een kus" zonder "bijna";
// - story.js filtert echt via recapLinesFor.
// Samen spelen: de recap is per speler (eigen gedane stappen); er gaat niets over het net.
import fs from 'node:fs';
import './node3d.mjs';
const { STEPS, PARTS, stepAvailable } = await import('../game/js/storyarc.js');
const { recapLinesFor } = await import('../game/js/storyrecap.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FOUT ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const order = new Map(STEPS.map((s, i) => [s.id, i]));
let played = 0;
for (const [id, P] of Object.entries(PARTS)) {
  if (!P.recap) continue;
  for (const l of P.recap) ok(typeof l[2] === 'string' && order.has(l[2]), `${id}: recapregel heeft een bestaande stap als na`, `${l[1].slice(0, 40)} -> ${l[2]}`);
  // het moment van de recap: de eerste beschikbare stap van het deel; alles in STEPS daarvoor is gedaan
  const first = STEPS.findIndex((s) => s.part === id && stepAvailable(s));
  if (first < 0) continue;
  const done = (sid) => order.has(sid) && order.get(sid) < first;
  const open = recapLinesFor(P.recap, done);
  for (const l of open) ok(order.get(l[2]) < first, `${id}: regel loopt niet vooruit (speelt bij ${STEPS[first].id})`, `${l[1].slice(0, 50)} na ${l[2]}`);
  if (id !== 'kop') ok(open.length >= 1, `${id}: bij ${STEPS[first].id} blijft er minstens één regel over`, open.length);
  played += open.length;
  // een latere speler (alles gedaan) hoort alle regels
  ok(recapLinesFor(P.recap, () => true).length === P.recap.length, `${id}: met alles gedaan spelen alle regels`);
}
ok(played > 0, 'er speelt nog recap', played);

// de bekende spoilers van #1472
const at = (part) => { const first = STEPS.findIndex((s) => s.part === part && stepAvailable(s)); return recapLinesFor(PARTS[part].recap, (sid) => order.has(sid) && order.get(sid) < first).map((l) => l[1]).join(' '); };
ok(!/vitrine|gestolen/i.test(at('romp')), 'romp bij T1: geen lege vitrine en geen diefstal (dat is M06)', at('romp'));
ok(!/koffer/i.test(at('staart')) && !/Mem appt/i.test(at('staart')), 'staart bij M12: geen bal in de koffer (M20) en geen appjes van Mem (h11-mem)', at('staart'));
const all = Object.values(PARTS).flatMap((P) => (P.recap || []).map((l) => l[1]));
ok(all.some((t) => /bijna een kus/.test(t)) && !all.some((t) => /(^|[^a])een kus/i.test(t.replace(/bijna een kus/g, ''))), 'de recap zegt bijna-kus, nergens "een kus" (besluit 29-11)');

// randgevallen van de filter
ok(recapLinesFor(null, () => true).length === 0 && recapLinesFor([['x', 'tekst']], null).length === 1, 'een regel zonder na speelt altijd; geen recap is geen regel');

// de bedrading
const story = read('game/js/story.js');
const play = story.slice(story.indexOf('function playRecap('), story.indexOf('function playRecap(') + 900);
ok(/recapLinesFor\(P\.recap/.test(play) && /if \(!open\.length\) return false;/.test(play) && /open\.map\(/.test(play), 'story.js speelt alleen de regels die al gespeeld zijn');

console.log(`recap_spoiler_test: ${n - fails}/${n} ok${fails ? `, ${fails} FOUT` : ''}`);
process.exit(fails ? 1 : 0);
