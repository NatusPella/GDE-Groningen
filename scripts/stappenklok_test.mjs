// #1613: de lokale stappenklok telt speelseconden per missiecode, niet in pauze, en per poging.
import { readFileSync } from 'node:fs';
import { nieuweStappenklok, tikStappenklok, stappenOverzicht } from '../game/js/stappenklok.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

const k = nieuweStappenklok();
for (let i = 0; i < 100; i++) tikStappenklok(k, 0.1, 'M01');
ok(Math.round(k.stappen.M01.totaal) === 10 && k.stappen.M01.pogingen === 1, 'tien seconden op M01, een poging');
for (let i = 0; i < 50; i++) tikStappenklok(k, 0.1, 'M01', true);
ok(Math.round(k.stappen.M01.totaal) === 10, 'pauze telt niet mee');
for (let i = 0; i < 50; i++) tikStappenklok(k, 0.1, '');
for (let i = 0; i < 30; i++) tikStappenklok(k, 0.1, 'M01');
ok(k.stappen.M01.pogingen === 2 && Math.round(k.stappen.M01.laatste) === 3 && Math.round(k.stappen.M01.totaal) === 13, 'tweede poging: laatste 3 s, totaal 13 s');
for (let i = 0; i < 200; i++) tikStappenklok(k, 0.1, 'M02');
const o = stappenOverzicht(k);
ok(o[0].code === 'M02' && o[0].totaal === 20 && o[1].code === 'M01', 'overzicht: langste stap eerst');
tikStappenklok(null, 1, 'x'); tikStappenklok(k, -1, 'x'); tikStappenklok(k, NaN, 'x');
ok(!k.stappen.x, 'rommelinvoer verandert niets');
ok(/tikStappenklok\(w\.stappenklok/.test(readFileSync(new URL('../game/js/progressionwire.js', import.meta.url), 'utf8')), 'de klok hangt aan de wereld');
const bron = readFileSync(new URL('../game/js/stappenklok.js', import.meta.url), 'utf8');
ok(!/localStorage|fetch\(|sendBeacon|XMLHttpRequest/.test(bron), 'niets bewaard of verstuurd');
console.log(fails ? `${fails} mislukt` : 'stappenklok_test: alles ok');
process.exit(fails ? 1 : 0);
