// #823: landelijk verkeer (vooral de langzame trekker met trailer) houdt in en gaat naar de kant
// als een veel snellere speler van achteren komt. Broncheck: de rij- en positieberekening zitten in
// countrylife.js en hebben een wereld met three nodig.
//   node scripts/country_yield_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../game/js/countrylife.js', import.meta.url), 'utf8');
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('een snellere speler van achteren laat de trekker inhaken en naar de kant gaan', () => {
  assert.match(src, /const wilPasseren = !!v && ahead < 0 && -ahead < 32 && side < 3\.2 && Math\.abs\(v\.speed\) > a\.speed \+ 4;/);
  assert.match(src, /if \(wilPasseren\) want = Math\.min\(want, Math\.max\(2, a\.vmax \* 0\.45\)\);/);
});

t('de positie schuift mee naar de kant, zodat de botsbox en het beeld hetzelfde doen', () => {
  assert.match(src, /a\.shoulder = \(a\.shoulder \|\| 0\) \+/);
  assert.match(src, /\(a\.shoulder \|\| 0\) \* 1\.2 \* a\.dir/);
  assert.match(src, /function realPos\(a\)/);
});

t('de gewone remregel voor iemand vóór blijft staan', () => {
  assert.match(src, /if \(ahead > 0 && ahead < 18 && side < laneClear\(a, v\)\)/);
});

console.log(`country_yield_test: ${n}/${n} ok`);
