// golf4-g1 (audit voertuigen B11): the delivery price grows with the distance, EUR 10 to 60.
//   node scripts/afleverprijs_test.mjs
import { afleverPrijs, AFLEVER_MIN, AFLEVER_MAX } from '../game/js/afleverprijs.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
ok(afleverPrijs(0) === AFLEVER_MIN && afleverPrijs(300) === AFLEVER_MIN && afleverPrijs(NaN) === AFLEVER_MIN && afleverPrijs(undefined) === AFLEVER_MIN, 'near or unknown: the old EUR 10');
ok(afleverPrijs(3000) === AFLEVER_MAX && afleverPrijs(90000) === AFLEVER_MAX, 'far: EUR 60 at most');
let vorig = 0, stijgt = true; for (let d = 0; d <= 4000; d += 50) { const p = afleverPrijs(d); if (p < vorig) stijgt = false; vorig = p; }
ok(stijgt, 'never cheaper when further away');
ok(afleverPrijs(1500) > 10 && afleverPrijs(1500) < 60, 'in between in between');
const sh = readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8'), ov = readFileSync(new URL('../game/js/ownedvehicles.js', import.meta.url), 'utf8');
ok(sh.includes('afleverPrijs(') && ov.includes('afleverPrijs('), 'the dealer and the phone both use it (source scan)');
console.log(`afleverprijs_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
