// #1616: aanvalsbuffer, buitenste dode zone van de stick en de bronkoppeling (input, gamepad en combat gebruiken ze).
import { readFileSync } from 'node:fs';
import { markPress, clearPress, pressWanted, ATTACK_BUFFER_MS } from '../game/js/attackbuffer.js';
import { radialDeadzone, OUTER_DEAD, padLookYSign } from '../game/js/padlogic.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

const m = { down: false };
ok(!pressWanted(m, 1000), 'zonder tik niets');
markPress(m, 1000);
ok(pressWanted(m, 1000 + ATTACK_BUFFER_MS - 1), 'een tik van net geleden telt nog');
ok(!pressWanted(m, 1000 + ATTACK_BUFFER_MS + 1), 'een oude tik telt niet meer');
markPress(m, 2000); clearPress(m);
ok(!pressWanted(m, 2010), 'een gebruikte tik telt niet twee keer');
m.down = true;
ok(pressWanted(m, 5000), 'knop ingedrukt houden werkt altijd');
ok(!pressWanted(null, 0), 'zonder muisobject geen aanval');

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

// koppeling in de bron
const lees = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
ok(/pressWanted\(input\.mouse/.test(lees('../game/js/combat.js')) && /clearPress\(input\.mouse\)/.test(lees('../game/js/combat.js')), 'combat gebruikt de buffer');
ok(/markPress\(this\.mouse/.test(lees('../game/js/input.js')), 'de muisknop legt de tik vast');
ok(/markPress\(input\.mouse/.test(lees('../game/js/gamepad.js')), 'de controller legt de tik vast');
ok(/requestRawLock\(canvas\)/.test(lees('../game/js/input.js')), 'de pointerlock vraagt de rauwe muis');
console.log(fails ? `${fails} mislukt` : 'besturing_klein_test: alles ok');
process.exit(fails ? 1 : 0);
