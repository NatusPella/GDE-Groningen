// #1655: de leesstand (Instellingen > Leestijd) geldt ook voor verhaalregels zonder stem in story.js.
//   node scripts/leestijd_verhaal_test.mjs
import fs from 'node:fs';
import { readingTime } from '../game/js/storytext.js';
let fails = 0;
const ok = (c, n) => { if (!c) { fails++; console.log('FAIL', n); } };
const src = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
const kaal = src.match(/readingTime\((?:text|l\.text)\)/g) || [];
ok(kaal.length === 0, 'geen readingTime zonder leesstand in story.js: ' + kaal.length);
ok(readingTime('Een zin van gemiddelde lengte voor de proef.', 'ruim') > readingTime('Een zin van gemiddelde lengte voor de proef.', 'normaal'), 'ruim is langer dan normaal');
console.log(fails ? fails + ' FAIL' : 'leestijd_verhaal_test: ok');
process.exit(fails ? 1 : 0);
