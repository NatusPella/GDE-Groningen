// #1481: een treindienst starten bij de kaartautomaat (treindienststart.js). De lijm laadt three en de spoorwereld en is
// hier niet te importeren; deze test leest de bron: een oude dienst blokkeert de start niet meer, en wie instapt zonder dienst
// staat niet in een cabine met de melding dat de trein niet klaarstaat.
//   node scripts/treindienststart_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const src = lees('treindienststart.js'), st = lees('stationtravel.js'), mach = lees('machinist.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

const fn = src.slice(src.indexOf('function startTreindienst'), src.indexOf('zetDienstStarter(startTreindienst)'));
ok(fn.length > 100, 'startTreindienst gevonden');
ok(fn.indexOf('if (serviceRunning()) endService(w);') >= 0 && fn.indexOf('endService(w)') < fn.indexOf('board(w'), 'een oude dienst sluit vóór het instappen');
const na = fn.slice(fn.indexOf('board(w'));
ok(/startDienst\(w, t, null\) === false\) \{[\s\S]*?quitTrainDrive\(w, true\);[\s\S]*?return '[^']+';/.test(na), 'geen dienst: weer uitstappen en een eigen tekst');
ok(!/startDienst\(w, t, null\) === false\) return false/.test(na), 'niet meer: ingestapt en toch "staat niet klaar"');
ok(/typeof r === 'string' \? r/.test(st), 'stationtravel.js toont de tekst van de starter');
ok(/export const serviceRunning/.test(mach) && /export function endService/.test(mach), 'machinist.js levert serviceRunning en endService');
console.log(`treindienststart_test: ${n} controles ok`);
