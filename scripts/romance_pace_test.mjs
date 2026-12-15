// Het tempo van de romantiek (29-11): geen kus, knuffel als liefde of hand vasthouden vóór zijn `vanafStap`, de poort van de
// vrije kus (toets K) over de echte stappenlijst, de lieve vervanging (hoge vijf), Samen spelen (zelfde regel per speler) en de
// scripts van de scènes vóór de kus.
// node scripts/romance_pace_test.mjs
import fs from 'node:fs';
import { ROMANCE_MOMENTS, momentOf, momentOpen, kissOrHighFive, gestureHeal, gestureMessage, KISS_STEP_ID, KISS_HEAL, HIGH_FIVE_HEAL, gestureQuiet } from '../game/js/romancepace.js';
import { STEPS, stepDone } from '../game/js/storyarc.js';
import { PHRASES } from '../game/js/multiplayerphrases.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const idx = (id) => STEPS.findIndex((s) => s.id === id);
const KISS_AT = idx('F5');    // besluit eigenaar 29-11: M16 is een bijna; canon eigenaar 11-12: de eerste echte kus is in F5, waar ze een stel worden
const NEAR_AT = idx('M16');

// --- de tabel zelf ---
ok(new Set(ROMANCE_MOMENTS.map((m) => m.id)).size === ROMANCE_MOMENTS.length, 'ids zijn uniek');
for (const m of ROMANCE_MOMENTS) {
  ok(typeof m.toon === 'string' && m.toon.length > 20, `${m.id}: een toelichting`);
  ok(idx(m.vanafStap) >= 0, `${m.id}: vanafStap ${m.vanafStap} bestaat in de stappenlijst`);
  ok(['vrij', 'scene'].includes(m.bron), `${m.id}: bron vrij of scene`);
  ok(typeof m.romantisch === 'boolean', `${m.id}: romantisch is een boolean`);
  if (m.bron === 'scene') ok(idx(m.stap) >= 0, `${m.id}: de stap ${m.stap} bestaat`);
  // het kernpunt: een scène staat nooit vóór zijn vanafStap (een verplaatste stap of een te vroege scène valt hier op)
  if (m.bron === 'scene') ok(idx(m.stap) >= idx(m.vanafStap), `${m.id}: scène ${m.stap} (#${idx(m.stap)}) staat niet vóór vanafStap ${m.vanafStap} (#${idx(m.vanafStap)})`);
  if (m.vervanger) ok(momentOf(m.vervanger) && momentOf(m.vervanger).romantisch === false, `${m.id}: de vervanger ${m.vervanger} is vriendschappelijk`);
  if (!m.romantisch) ok(idx(m.vanafStap) === 0 || m.vanafStap === 'M00', `${m.id}: een vriendschappelijk moment is altijd toegestaan (vanafStap M00)`);
}

// --- de bijbel (§5.3) en het besluit van 29-11: M16 een bijna, knuffel in M22, kus en stel pas na het slot ---
const kuss = ROMANCE_MOMENTS.filter((m) => m.soort === 'kus');
ok(kuss.length >= 1 && kuss.every((m) => idx(m.vanafStap) >= KISS_AT), 'elke echte kus komt op of na F5 (het stel)');
ok(momentOf('kus-vrij').vanafStap === 'F5', 'de eerste echte kus (vrij) opent als ze een stel zijn (F5)');
ok(momentOf('kus-stel') && momentOf('kus-stel').stap === 'F5' && idx('M26') < idx('F5'), 'de kus van het stel staat in F5, na het Ontzet');
ok(!momentOf('kus-botsauto') && momentOf('bijna-botsauto').soort === 'bijna' && momentOf('bijna-botsauto').stap === 'M16', 'M16 is een bijna, geen kus');
ok(KISS_STEP_ID === 'F5', 'story.js opent de vrije kus op dezelfde stap');
ok(idx('M16') < idx('M20') && idx('M20') < idx('M26') && momentOf('knuffel-verzoening').stap === 'M22' && idx('M20') < idx('M22'), 'de knuffel (M22) komt na de breuk (M20)');
const stel = ['kus-stel', 'dansen-nazomer'].map(momentOf);
ok(stel.every((m) => idx(m.vanafStap) >= idx('F5')), 'de kus en het dansen komen pas als ze een stel zijn (F5)');
ok(momentOf('hand-vasthouden-slot').romantisch === false && idx('h16-oudwoude') === idx('M06') + 1, 'Oudwoude volgt M06 (canon 11-12): de hand is troost tussen vrienden');
ok(ROMANCE_MOMENTS.filter((m) => m.romantisch && m.soort !== 'kus').every((m) => idx(m.vanafStap) >= idx('M13')), 'elk romantisch gebaar komt vanaf de flirtgrens M13');
ok(idx('M13') < idx('M14') && idx('M14') < NEAR_AT, 'de flirt (M14) staat tussen M13 en het bijna');

// --- de poort van de vrije kus over de echte stappenlijst: nooit vóór F5 ---
// Zoals story.js kissUnlockedNow: M16 zelf door én elke eerdere missie door; `done` = de eerste j stappen gespeeld.
const doneFirst = (j) => { const ids = new Set(STEPS.slice(0, j).map((s) => s.id)); return (id) => ids.has(id); };
const unlockedAfter = (j) => {
  const doneId = doneFirst(j);
  const k = idx(KISS_STEP_ID);
  if (!stepDone(k, doneId, () => false)) return false;
  return STEPS.slice(0, k).every((s, i) => s.kind !== 'mission' || stepDone(i, doneId, () => false));
};
let early = null, firstOpen = -1;
for (let j = 0; j <= STEPS.length; j++) {
  const open = unlockedAfter(j);
  if (open && firstOpen < 0) firstOpen = j;
  if (open && j <= KISS_AT && early === null) early = j;
}
ok(early === null, 'de vrije kus is dicht zolang F5 niet gespeeld is', early);
ok(firstOpen === KISS_AT + 1, 'de vrije kus opent precies na F5', firstOpen);
// ook als alleen M16 gespeeld is (vooruit gespeeld vanuit Te doen): nog dicht
ok(!(() => { const ids = new Set(['F5']); const doneId = (id) => ids.has(id); return STEPS.slice(0, KISS_AT).every((s, i) => s.kind !== 'mission' || stepDone(i, doneId, () => false)); })(), 'F5 vooruit gespeeld opent de kus niet');
// momentOpen volgt dezelfde regel
const passedSet = (ids) => (id) => ids.includes(id);
ok(!momentOpen('kus-vrij', passedSet([])) && !momentOpen('kus-vrij', passedSet(['M16'])) && !momentOpen('kus-vrij', passedSet(['M26'])) && momentOpen('kus-vrij', passedSet(['F5'])), 'momentOpen: kus-vrij pas na F5');
ok(momentOpen('hoge-vijf', passedSet([])) && momentOpen('aaien', passedSet([])), 'momentOpen: vriendschappelijke gebaren altijd');
ok(!momentOpen('bestaat-niet', passedSet(['M16'])), 'momentOpen: een onbekend moment is dicht');

// --- de vervanging: een lief gebaar, geen foutmelding ---
ok(kissOrHighFive(false) === 'hoge-vijf' && kissOrHighFive(true) === 'kus' && kissOrHighFive(undefined) === 'hoge-vijf' && kissOrHighFive(null) === 'hoge-vijf', 'K: hoge vijf zonder kus-poort (ook onbekend), kus ermee');
ok(gestureHeal('kus') === KISS_HEAL && gestureHeal('hoge-vijf') === HIGH_FIVE_HEAL && HIGH_FIVE_HEAL < KISS_HEAL && HIGH_FIVE_HEAL > 0, 'de hoge vijf geneest iets minder dan de kus');
const msg = gestureMessage('hoge-vijf', 'Tessa');
ok(/^Hoge vijf met Tessa!/.test(msg) && !/fout|niet|kan niet|geblokkeerd|nog niet/i.test(msg), 'de melding is vriendelijk', msg);
ok(/^Kusje voor Tammo!/.test(gestureMessage('kus', 'Tammo')), 'de kusmelding blijft');

// --- Samen spelen: per speler dezelfde regel, geen rol, geen gedeelde stand ---
const tammoProg = passedSet(['M16']), tessaProg = passedSet(['F5']);   // twee spelers op hun eigen stand
ok(momentOpen('kus-vrij', tessaProg) && !momentOpen('kus-vrij', tammoProg), 'twee spelers: elk zijn eigen poort (voortgang per speler)');
ok(kissOrHighFive.length === 1 && momentOpen.length === 2, 'de regel kent geen rol (Tammo of Tessa) en geen gastheer');
ok(PHRASES.filter((e) => e.soort !== 'doel').every((e) => !/kus|knuffel|zoen|omhels|verliefd|liefje|schat/i.test(e.tekst + e.id)), 'de snelle zinnen en emotes (ADR 0047) hebben geen romantische emote');

// --- bron: de code gebruikt de tabel ---
const player = read('game/js/player.js'), prompts = read('game/js/prompts.js'), story = read('game/js/story.js'), tracker = read('game/js/achievementtracker.js');
ok(/kissOrHighFive\(/.test(player) && !/if \(!world\.kissUnlocked\) return false/.test(player), 'player.js: tryKiss kiest via romancepace.js');
ok(/kissOrHighFive\(/.test(prompts), 'prompts.js: de prompt kiest via romancepace.js');
ok(/KISS_STEP_ID/.test(story), 'story.js: de kus-stap komt uit de tabel');
ok(/pt\.kind !== 'kiss'/.test(tracker), 'een hoge vijf telt niet als kusje voor de prestatie');

// --- de scripts van de scènes vóór de kus: geen romantische kus-, knuffel- of handtekst zonder moment in de tabel ---
const ROM = /\bkus(je|jes)?\b|\bkuste\b|\bzoen|knuffel|omhels|elkaars hand( vast)?|hand in hand|hoofd[^.]{0,30}tegen zijn schouder|arm om (hem|haar)|schouder tegen de zijne/i;
const sceneSteps = new Map(ROMANCE_MOMENTS.filter((m) => m.bron === 'scene').map((m) => [m.stap, m]));
const dir = new URL('../docs/verhaal/nieuw/', import.meta.url);
let scanned = 0;
for (const f of fs.readdirSync(dir).filter((x) => /^09-script-.*\.md$/.test(x))) {
  let scene = null;
  for (const line of fs.readFileSync(new URL(f, dir), 'utf8').split(/\r?\n/)) {
    const h = line.match(/^## \[([^\]]+)\]/);
    if (h) { scene = h[1]; continue; }
    if (!scene || !ROM.test(line)) continue;
    const step = scene.replace(/\..*$/, '');
    const i = idx(step);
    if (i < 0) continue;
    scanned++;
    if (i < KISS_AT && !['M16.4', 'M26.7'].includes(scene)) ok(false, `${f} [${scene}] heeft romantische tekst vóór F5 zonder moment in de tabel: ${line.slice(0, 80)}`);
  }
}
// M16.4 is een bijna: de scène noemt de kus alleen om hem te weigeren ("Geen kus"), nooit als gebeurtenis
{
  const src = read('docs/verhaal/nieuw/09-script-akte3.md');
  const m = src.match(/## \[M16\.4\][\s\S]*?(?=\r?\n## \[)/);
  ok(!!m, 'M16.4 staat in het script');
  const rest = (m ? m[0] : '').replace(/Geen kus/g, '');
  ok(!ROM.test(rest) && /Geen kus/.test(m ? m[0] : ''), 'M16.4: een bijna, geen kus, knuffel of hand in de tekst');
}
ok(scanned >= 3, 'de scriptscan vond de latere kus-, knuffel- en handscènes', scanned);

// --- F3c (#1485): geen K-prompt van de metgezel tijdens het sluipen (de M13-stappen zelf: akte3_aaa_test) ---
{
  ok(gestureQuiet({ heist: { bare: true } }, { kind: 'timing' }), 'in een heist is elke stap stil');
  ok(gestureQuiet(null, { kind: 'goto', watch: { guards: 1 } }), 'een stap met bewakers is stil');
  ok(gestureQuiet(null, { kind: 'hold', light: {} }), 'een stap in het zoeklicht is stil');
  ok(!gestureQuiet(null, null), 'buiten een missie mag K');
  ok(!gestureQuiet({ label: 'x' }, { kind: 'goto' }), 'een gewone stap mag K');
  const pr = read('game/js/prompts.js');
  ok(pr.includes('!gestureQuiet(activeMissionDef(), activeStage())'), 'prompts.js vraagt gestureQuiet voor de K-prompt');
}

console.log(`romance_pace_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
