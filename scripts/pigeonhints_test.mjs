// #989: de duif-modus toont per stand hooguit vier kernregels, de rest is `meer`.
import fs from 'node:fs';
import { hintRijen, HINT_MEER_S } from '../game/js/pigeonhints.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
for (const key of ['fly', 'fly-f', 'landing', 'ride', 'ground', 'ground-food', 'ground-carry-f']) {
  const r = hintRijen(key, key.endsWith('-f'));
  const kern = r.filter((x) => !x.meer);
  ok(kern.length >= 3 && kern.length <= 4, `${key}: 3 of 4 kernregels (${kern.length})`);
  ok(kern.some((x) => x.k === 'X'), `${key}: de uitgang (X) blijft in beeld`);
}
ok(hintRijen('fly-f', true).some((x) => x.label === 'zwerm wegsturen') && hintRijen('fly').some((x) => x.label === 'zwerm roepen'), 'de zwermregel volgt de zwerm');
ok(hintRijen('ground-food').some((x) => x.k === 'E' && x.hot && x.label === 'patat pikken'), 'bij eten in de buurt is E de hete toets');
ok(HINT_MEER_S > 0 && /kort \.meer/.test(fs.readFileSync(new URL('../game/js/pigeonmode.js', import.meta.url), 'utf8')), 'na een tijdje verbergt de css de rest');
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
