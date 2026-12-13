// Bus (#1631): drukte per tijdstip (G12) en een oordeel per halte (G2).   node scripts/bus_oordeel_drukte_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { drukteFactor, halteOordeel, stopExchange } from '../game/js/busservice.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
// drukte
ok(drukteFactor(8) > drukteFactor(11) && drukteFactor(17) > drukteFactor(11), 'spits drukker dan een gewone middag');
ok(drukteFactor(3) < drukteFactor(20) && drukteFactor(20) < drukteFactor(11), "nacht leger dan avond, avond leger dan middag");
ok(drukteFactor(NaN) === 1 && drukteFactor(26) === drukteFactor(2) && drukteFactor(-1) === drukteFactor(23), 'NaN en buiten 0..24 vallen veilig terug');
const rngVast = () => 0.5;
const spits = stopExchange(rngVast, { index: 2, count: 8, onBoard: 5, demand: drukteFactor(8) }).board;
const nacht = stopExchange(rngVast, { index: 2, count: 8, onBoard: 5, demand: drukteFactor(3) }).board;
ok(spits > nacht, `in de spits stappen er meer in dan in de nacht (${spits} > ${nacht})`);
// oordeel
ok(halteOordeel({ delta: 1 }).cijfer === 5 && halteOordeel({ delta: 1 }).state === 'op tijd', 'op de seconde: 5');
ok(halteOordeel({ delta: 8 }).cijfer === 4, 'iets te laat maar op tijd: 4');
ok(halteOordeel({ delta: 8, voordeur: true }).cijfer === 5, 'voor de deur een punt erbij');
ok(halteOordeel({ delta: -30 }).state === 'vroeg' && halteOordeel({ delta: -30 }).cijfer <= 2, 'te vroeg: laag');
ok(halteOordeel({ delta: 60 }).cijfer === 1 && /Ruim te laat/.test(halteOordeel({ delta: 60 }).tekst), 'ruim te laat: 1');
ok(halteOordeel().cijfer >= 1 && halteOordeel({ delta: NaN }).cijfer >= 1, 'zonder gegevens een cijfer');
// in een rit: het oordeel zit in het doorsopen-event en in ride.oordelen (bronscan; de bediening zelf staat in busbestuur_test)
const src = fs.readFileSync(new URL('../game/js/busride.js', import.meta.url), 'utf8');
ok(/oordelen: \[\]/.test(src) && /ride\.oordelen\.push\(oordeel\.cijfer\)/.test(src) && /type: 'doorsopen'.*oordeel \}\)/.test(src), 'het oordeel zit in doorsopen en in ride.oordelen');
ok(/haltecijfers/.test(src), 'de uitslag draagt de cijfers per halte');
const sj = fs.readFileSync(new URL('../game/js/sidejob_lijn.js', import.meta.url), 'utf8');
ok((sj.match(/demand: drukteFactor\(hourOf\(c\.world\)\)/g) || []).length === 2, 'nieuwe rit en overgenomen dienst gebruiken de drukte van het tijdstip');
ok(/e\.oordeel \? e\.oordeel\.tekst/.test(sj), 'het oordeel staat in de melding bij de halte');
console.log(`bus_oordeel_drukte_test: ${n} ok`);
