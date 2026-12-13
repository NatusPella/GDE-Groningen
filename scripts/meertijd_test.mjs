// #1655: Meer tijd (assist.js) zit in scaleTimeLimit, dus ook in bijbanen en minigames; wedstrijden tegen
// andere spelers (pvparena) en de achtervolgerstijd blijven erbuiten.   node scripts/meertijd_test.mjs
import fs from 'node:fs';
import { scaleTimeLimit, setAssistTimeFactor, getAssistTimeFactor } from '../game/js/difficulty.js';
let fails = 0;
const ok = (c, n, x) => { if (!c) { fails++; console.log('FAIL', n, x ?? ''); } };
ok(scaleTimeLimit(60, 'standaard') === 60, 'zonder hulp ongewijzigd');
setAssistTimeFactor(1.5);
ok(scaleTimeLimit(60, 'standaard') === 90, 'Meer tijd rekt de limiet', scaleTimeLimit(60, 'standaard'));
ok(scaleTimeLimit(60, 'standaard', { assist: false }) === 60, 'assist:false laat de limiet staan');
ok(scaleTimeLimit(Infinity, 'standaard') === Infinity && scaleTimeLimit(null, 'standaard') === null, 'geen limiet blijft geen limiet');
setAssistTimeFactor(NaN); ok(getAssistTimeFactor() === 1, 'onzin valt terug op 1');
setAssistTimeFactor(0.5); ok(getAssistTimeFactor() === 1, 'hulp maakt nooit krapper');
setAssistTimeFactor(1);
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
ok(/scaleTimeLimit\(ARENA\.rondeS, mode, \{ assist: false \}\)/.test(read('pvparena.js')), 'pvp-ronde krijgt geen eigen rek');
ok(!/scaleTimeLimit\(assistTime\(/.test(read('missions.js')), 'missions telt Meer tijd niet dubbel');
ok(/setAssistTimeFactor/.test(read('settings.js')), 'settings zet de factor');
console.log(fails ? `${fails} FAIL` : 'meertijd_test: ok');
process.exit(fails ? 1 : 0);
