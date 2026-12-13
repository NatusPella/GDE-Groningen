// Overslaan door vasthouden (#1551): een druk korter dan de drempel doet niets, de ring vult zich lineair, kapotte waarden breken niets.
import { SKIP_HOLD_MS, holdProgress, holdDone } from '../game/js/skiphold.js';

let n = 0, fails = 0;
const ok = (c, naam) => { n++; if (!c) { fails++; console.log('FAIL ' + naam); } };

ok(SKIP_HOLD_MS >= 400 && SKIP_HOLD_MS <= 1200, 'de drempel is lang genoeg om een tik te negeren en kort genoeg om niet te vervelen');
ok(holdProgress(null, 1000) === 0, 'zonder druk geen voortgang');
ok(holdProgress(1000, 1000) === 0, 'net ingedrukt: nul');
ok(Math.abs(holdProgress(1000, 1000 + SKIP_HOLD_MS / 2) - 0.5) < 1e-9, 'halverwege: een half');
ok(!holdDone(1000, 1000 + SKIP_HOLD_MS - 1), 'net onder de drempel (druk < drempel) doet niets');
ok(holdDone(1000, 1000 + SKIP_HOLD_MS), 'op de drempel telt het');
ok(holdProgress(1000, 99999) === 1, 'de voortgang blijft op één');
ok(holdProgress(2000, 1000) === 0, 'een klok die terugloopt geeft nul');
ok(holdProgress(NaN, 1000) === 0 && holdProgress(1000, Infinity) === 0, 'kapotte waarden geven nul');

console.log(`skiphold_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
