// G16 (menu-meta 0.70, #1460): records zijn per niveau, maar niet per eigen aanpassing. Een record dat met aangepaste
// moeilijkheidsopties gezet is, krijgt `aangepast: true` en staat overal als "aangepast"; een gewoon record niet.
// Oude records zonder veld blijven gewoon (geen savebreuk). Tests schrijven nooit naar echte opslag: localStorage is een nep.
//   node scripts/record_aangepast_test.mjs
import './node3d.mjs'; // achievements.js trekt via zijn imports three mee
import assert from 'node:assert/strict';
import fs from 'node:fs';

const mem = new Map();
const nep = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear(), key: () => null, get length() { return mem.size; } };
Object.defineProperty(globalThis, 'localStorage', { value: nep, configurable: true, writable: true });

const D = await import('../game/js/difficulty.js');
const A = await import('../game/js/achievements.js');
const { recLine } = await import('../game/js/standactivity.js');

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message || e).split('\n')[0]); } };
const lees = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');

t('de pure regels: markering, tekst en het zetten na een poging', () => {
  assert.equal(D.aangepastTag({ best: 10, aangepast: true }), ' · aangepast');
  assert.equal(D.aangepastTag({ best: 10 }), '');
  assert.equal(D.aangepastTag(null), '');
  assert.equal(D.aangepastTag({ aangepast: 'ja' }), '', 'alleen true telt');
  const r = { best: 5 };
  assert.deepEqual(D.zetAangepast({ ...r }, true, true), { best: 5, aangepast: true });
  assert.deepEqual(D.zetAangepast({ best: 5, aangepast: true }, true, false), { best: 5 }, 'een nieuw gewoon record haalt de markering weg');
  assert.deepEqual(D.zetAangepast({ best: 5, aangepast: true }, false, false), { best: 5, aangepast: true }, 'geen nieuw beste: de markering blijft bij het record');
});

t('een record met aangepaste opties wordt gemarkeerd, een gewoon beter record haalt het weg', () => {
  const key = Object.keys(D.resolveOptions({ level: 'standaard' }))[0];
  // een optie op een andere waarde dan die van Standaard: de eerste stap die afwijkt
  let custom = null;
  for (const v of [0.5, 0.75, 1.25, 1.5, 1.7, 2, 'weinig', 'veel', 'uit', 'aan', true, false, 0, 3]) {
    if (D.validOptionValue(key, v) && v !== D.presetValue('standaard', key)) { custom = { [key]: v }; break; }
  }
  assert.ok(custom, 'een afwijkende waarde gevonden voor ' + key);
  D.setActiveDifficulty({ level: 'standaard', custom });
  assert.ok(D.isCustomProfile(D.getDifficultyProfile()), 'het profiel is aangepast');
  A.recordChallengeResult(null, 'g16-test', { value: 50, medal: 1 });
  assert.equal(A.getChallengeRecord('g16-test').aangepast, true);
  assert.match(recLine(A.getChallengeRecord('g16-test'), (v) => `${v} punten`, A.MEDALS), / · aangepast$/);
  A.recordChallengeResult(null, 'g16-test', { value: 40, medal: 1 }); // geen nieuw beste
  D.setActiveDifficulty({ level: 'standaard', custom: {} });
  A.recordChallengeResult(null, 'g16-test', { value: 45, medal: 1 }); // gewoon, maar niet beter
  assert.equal(A.getChallengeRecord('g16-test').aangepast, true, 'het beste record blijft gemarkeerd');
  A.recordChallengeResult(null, 'g16-test', { value: 60, medal: 2 }); // gewoon en beter
  assert.equal(A.getChallengeRecord('g16-test').aangepast, undefined, 'een nieuw gewoon record is niet aangepast');
  assert.equal(A.getChallengeRecord('g16-test').best, 60);
});

t('ook een missierecord: met aangepaste opties gemarkeerd', () => {
  const i = 0;
  const key = Object.keys(D.resolveOptions({ level: 'standaard' }))[0];
  let custom = null;
  for (const v of [0.5, 0.75, 1.25, 1.5, 1.7, 2, 'weinig', 'veel', 'uit', 'aan', true, false, 0, 3]) if (!custom && D.validOptionValue(key, v) && v !== D.presetValue('standaard', key)) custom = { [key]: v };
  D.setActiveDifficulty({ level: 'standaard', custom });
  A.recordMissionResult(null, i, { time: 33, medal: 1 });
  assert.equal(A.getMissionRecord(i, 'standaard').aangepast, true);
  D.setActiveDifficulty({ level: 'standaard', custom: {} });
});

t('laden en samenvoegen houden de markering (oude records zonder veld blijven gewoon)', () => {
  const src = lees('achievements.js');
  assert.equal((src.match(/\.\.\.\(r\.aangepast === true \? \{ aangepast: true \} : \{\}\)/g) || []).length, 3, 'missies, missies per stand en uitdagingen lezen het veld');
  assert.equal((src.match(/zetAangepast\((cur|oud), true, r\.aangepast === true\)/g) || []).length, 3, 'een beter record uit een ander venster neemt zijn markering mee');
});

t('Te doen, de medaillelijst en de startkaartregel tonen de markering', () => {
  const td = lees('todo.js');
  assert.ok((td.match(/aangepastTag\(/g) || []).length >= 8, 'Te doen: missies, padel, carbid, botsauto, regatta, minigames, Hogelandrit');
  assert.match(lees('achievementsui.js'), /formatMissionTime\(r\.best\)\}\$\{aangepastTag\(r\)\}/);
  assert.match(lees('standactivity.js'), /\$\{aangepastTag\(rec\)\}`;/);
});

D.setActiveDifficulty({ level: 'standaard', custom: {} });
console.log(fails ? `record_aangepast_test: ${fails} van ${n} mislukt` : `record_aangepast_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
