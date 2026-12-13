// Leestijd (Instellingen) geldt ook voor verhaalregels zonder stem (audit2 bevinding 6, golf5-h4): story.js geeft de instelling aan readingTime mee.
//   node scripts/leestijd_verhaal_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readingTime, READING_RUIM } from '../game/js/storytext.js';

const tekst = 'Tammo kijkt naar de lucht boven de Grote Markt en zucht.';
assert.ok(readingTime(tekst, 'ruim') > readingTime(tekst, 'normaal'), 'ruim rekt de regel');
assert.equal(readingTime(tekst, 'ruim'), Math.round(readingTime(tekst) * READING_RUIM * 100) / 100);
const s = readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
const kaal = s.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /readingTime\((?:text|l\.text)\)/.test(l) && !/^\s*\/\//.test(l));
assert.deepEqual(kaal, [], 'elke readingTime in story.js geeft de instelling mee: ' + kaal.map(([n]) => n).join(','));
assert.match(s, /import \{ getSettings \} from '\.\/settings\.js'/);
console.log('leestijd_verhaal_test: ok');
