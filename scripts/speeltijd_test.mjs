// Speeltijd (#1647): slapen, een trein of een cheat zet de klok vooruit; dat is geen gespeelde tijd.   node scripts/speeltijd_test.mjs
// Puur, geen opslag.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { speelUren } from '../game/js/speeltijd.js';
import { paceAt } from '../game/js/clockpace.js';

let n = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name); throw e; } };

t('een gewone tik telt helemaal mee, ook met een haperend beeld', () => {
  const pace = paceAt(12);
  assert.ok(Math.abs(speelUren(pace / 60 / 60, 1 / 60, 12) - pace / 3600) < 1e-12, 'een beeld van 1/60 s');
  assert.ok(Math.abs(speelUren((pace * 0.5) / 60, 0.5, 12) - (pace * 0.5) / 60) < 1e-12, 'een tik van een halve seconde');
});
t('slapen: acht uur vooruit in een tik telt niet als speeltijd', () => {
  assert.ok(speelUren(8, 0.016, 23) < 0.01, 'minder dan een honderdste uur');
});
t('vier keer slapen is geen speldag: samen geen tiende uur', () => {
  let som = 0;
  for (let i = 0; i < 4; i++) som += speelUren(7, 0.016, 23);
  assert.ok(som < 0.1, `som ${som}`);
});
t('een cheat die de klok versnelt, telt niet harder dan het gewone tempo', () => {
  assert.ok(speelUren(1, 1 / 60, 12) < 0.05, 'een uur in een beeld');
});
t('zonder echte tijd telt alleen een kleine stap', () => {
  assert.equal(speelUren(0.1, null, 12), 0.1);
  assert.equal(speelUren(8, null, 12), 0);
  assert.equal(speelUren(8, NaN, 12), 0);
});
t('geen negatieve of kapotte invoer', () => {
  for (const d of [0, -1, NaN, undefined]) assert.equal(speelUren(d, 1, 12), 0);
});
t('de boerderijklok en de dagtik gebruiken speelUren (bronscan)', () => {
  const src = fs.readFileSync(new URL('../game/js/boerderijlive.js', import.meta.url), 'utf8');
  assert.ok(/speelUren\(/.test(src), 'boerderijTijd meet de klokstap aan de echte tijd');
});
console.log(`speeltijd_test: ${n}/${n} ok`);
