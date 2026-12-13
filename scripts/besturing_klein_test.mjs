// #1616: buitenste dode zone van de stick en de bronkoppeling (input, gamepad en combat gebruiken ze).
import { readFileSync } from 'node:fs';
import { radialDeadzone, OUTER_DEAD, padLookYSign } from '../game/js/padlogic.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// buitenste dode zone
const [x1] = radialDeadzone(1 - OUTER_DEAD, 0, 0.2, OUTER_DEAD);
ok(Math.abs(x1 - 1) < 1e-9, 'een stick die net niet aan de rand zit, geeft volle uitslag');
const [x0] = radialDeadzone(1 - OUTER_DEAD, 0, 0.2);
ok(x0 < 1, 'zonder outer is het oude gedrag ongewijzigd');
ok(radialDeadzone(0.1, 0.1, 0.2, OUTER_DEAD)[0] === 0, 'binnen de dode zone nog steeds niets');
const [a] = radialDeadzone(0.6, 0, 0.2, OUTER_DEAD);
ok(a > 0 && a < 1, 'een tussenstand blijft analoog');

ok(padLookYSign(true) === -1 && padLookYSign(false) === 1 && padLookYSign(undefined) === 1, 'stick los omkeren');
ok(/invertPadY: false/.test(readFileSync(new URL('../game/js/settings.js', import.meta.url), 'utf8')), 'invertPadY staat standaard uit');

console.log(fails ? `${fails} mislukt` : 'besturing_klein_test: alles ok');
process.exit(fails ? 1 : 0);
