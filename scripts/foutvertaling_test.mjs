// Foutvertaaltabel (#1617): node scripts/foutvertaling_test.mjs
import assert from 'node:assert/strict';
import { FOUT_REGELS, vertaalFout, foutZin } from '../game/js/foutvertaling.js';
import { bootErrorText, loadErrorLine } from '../game/js/loaderror.js';
import { frameErrorModel } from '../game/js/fouttoast.js';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };
const geval = (tekst, id) => ok(vertaalFout(new Error(tekst)) && vertaalFout(new Error(tekst)).id === id, `${id}: ${tekst}`);
geval('Error creating WebGL context.', 'webgl');
geval('QuotaExceededError: The quota has been exceeded', 'opslag-vol');
geval('ENOSPC: no space left on device', 'opslag-vol');
geval('Array buffer allocation failed', 'geheugen');
geval('ENOENT: no such file or directory, open tile_12.gdt', 'wereld-bestand');
geval('TypeError: Failed to fetch', 'netwerk');
geval('ICE failed, add a TURN server', 'samenspelen');
geval('The AudioContext was not allowed to start', 'geluid');
geval('Unexpected token < in JSON at position 0', 'bewaarstand');
ok(vertaalFout('NetworkError when attempting to fetch resource.').id === 'netwerk', 'een string werkt ook');
ok(vertaalFout(new Error('iets heel anders')) === null && vertaalFout(null) === null && vertaalFout('') === null, 'onbekend of leeg geeft null');
ok(foutZin(new Error('Failed to fetch')).includes('verbinding') && foutZin(new Error('xx')) === null, 'de zin heeft oorzaak en stap');
// elke regel: Nederlands, een oorzaak die op een punt eindigt en een vervolgstap, geen Engelse technische termen voor de speler
for (const r of FOUT_REGELS) {
  ok(/\.$/.test(r.oorzaak) && /\.$/.test(r.stap) && r.stap.length > 20, `${r.id}: oorzaak en vervolgstap zijn zinnen`);
  ok(!/\b(Error|Exception|undefined|null|stack)\b/.test(r.oorzaak + r.stap), `${r.id}: geen technisch Engels`);
}
ok(new Set(FOUT_REGELS.map((r) => r.id)).size === FOUT_REGELS.length, 'unieke id\'s');
// aanhaking: het laadscherm en de foutkaart gebruiken de tabel; een onbekende fout houdt de oude tekst
ok(bootErrorText(new Error('Failed to fetch')).includes('Controleer je verbinding'), 'het laadscherm vertaalt een netwerkfout');
ok(bootErrorText(new Error('Error creating WebGL context.')).includes('WebGL'), 'WebGL houdt zijn eigen tekst');
ok(bootErrorText(new Error('De tegels zijn weg')) === 'De tegels zijn weg', 'een Nederlandse eigen tekst blijft staan');
ok(loadErrorLine('x').includes('Het laden is mislukt'), 'de laadregel blijft');
const m = frameErrorModel(new Error('QuotaExceededError'));
ok(m.tekst.includes('vol') && m.details.includes('QuotaExceeded'), 'de foutkaart noemt de oorzaak en houdt de details');
ok(frameErrorModel(new Error('rare bug')).tekst.includes('Kopieer het foutrapport'), 'onbekend: de standaardtekst');
console.log(`foutvertaling_test: ${n} controles ok`);
