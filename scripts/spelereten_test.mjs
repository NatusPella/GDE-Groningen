// De speler eet of drinkt zichtbaar (spelereten.js, #1756): starten, afloop, verbod tijdens rijden of dragen, voorwerp uit propgrips.
import { startSpelerEten, spelerEtenUpper, ETEN_DUUR } from '../game/js/spelereten.js';
import { ITEMS } from '../game/js/propgrips.js';
import fs from 'node:fs';
let bad = 0;
const check = (n, ok) => { if (!ok) { bad++; console.log('FAIL', n); } };
const p = {};
check('niets gestart: geen actie', spelerEtenUpper(p, 10) === null);
check('start eat', startSpelerEten(p, 10, 'eat') === true);
check('actie tijdens de duur', spelerEtenUpper(p, 10 + ETEN_DUUR - 0.1).act === 'eat');
check('afgelopen na de duur', spelerEtenUpper(p, 10 + ETEN_DUUR) === null);
check('onbekende soort geweigerd', startSpelerEten({}, 1, 'rook') === false && startSpelerEten({}, NaN, 'eat') === false);
startSpelerEten(p, 0, 'drink', 'glas');
check('gekozen voorwerp', spelerEtenUpper(p, 1).item === 'glas');
startSpelerEten(p, 0, 'drink', 'broodje');
check('voorwerp van de verkeerde soort valt terug op het zaad', spelerEtenUpper(p, 1).item === null);
check('alle voorwerpen kiesbaar', Object.keys(ITEMS).every((k) => ITEMS[k].every((it) => startSpelerEten({}, 0, k, it))));
for (const [k, v] of [['inVehicle', true], ['carrying', {}], ['ragdoll', true], ['sofaSeat', 0]]) { const q = { etenAct: 'eat', etenTot: 99, [k]: v }; check(`geen actie bij ${k}`, spelerEtenUpper(q, 1) === null); }
const src = fs.readFileSync(new URL('../game/js/horeca.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
check('horeca start en scene3d leest', src.includes('startSpelerEten(') && src.includes('spelerEtenUpper(player'));
console.log(bad ? `${bad} mislukt` : 'spelereten_test: ok');
process.exit(bad ? 1 : 0);
