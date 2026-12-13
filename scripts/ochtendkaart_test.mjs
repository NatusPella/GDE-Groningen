// De ochtendkaart en de dagstaat (#1623).   node scripts/ochtendkaart_test.mjs
import fs from 'node:fs';
import { ochtendKaart, dagStaat, OCHTEND_MAX_REGELS } from '../game/js/ochtendkaart.js';
import { formatDay, specialDay, upcomingSpecials, SPECIAL_DAYS } from '../game/js/calendar.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(ochtendKaart({}) === null && ochtendKaart({ info: formatDay(1) }) === null, 'geen kaart zonder gegevens of regels');
const k = ochtendKaart({ info: formatDay(1), special: { id: 'a', name: 'Markt' }, komt: [{ s: { id: 'a', name: 'Markt' }, label: 'nu' }, { s: { id: 'b', name: 'Kermis' }, label: 'over 2 dagen' }], extra: ['Spaar voor een bank.', 'x', 'y', 'z'], dag: 1 });
ok(k && k.regels.length === OCHTEND_MAX_REGELS && OCHTEND_MAX_REGELS === 4, 'hooguit vier regels');
ok(k.regels[0] === 'Vandaag: Markt.' && k.regels[1].startsWith('Straks: Kermis'), 'vandaag en het volgende, niet dezelfde twee keer', k.regels.join('|'));
ok(k.id === 'ochtend-1' && k.titel === formatDay(1).long, 'id per dag, titel is de datum');
// op de echte kalender: elke dag met een speciale dag of iets wat komt geeft een kaart; nooit meer dan vier regels
let kaarten = 0;
for (let n = 1; n <= 40; n++) {
  const c = ochtendKaart({ info: formatDay(n), special: specialDay(n), komt: upcomingSpecials(n, 4), dag: n });
  if (c) { kaarten++; ok(c.regels.length >= 1 && c.regels.length <= 4 && c.regels.every((r) => r.length < 90), 'dag ' + n + ': regels kort'); }
}
ok(kaarten >= 30 && SPECIAL_DAYS.length > 5, 'de meeste dagen krijgen een ochtendkaart', String(kaarten));
// dagstaat
ok(dagStaat({}) === null && dagStaat({ nu: { geld: 5 }, eerder: { geld: 5 } }) === null, 'geen dagstaat zonder verschil');
const d = dagStaat({ nu: { geld: 1500, missies: 3, prestaties: 1, km: 12.4 }, eerder: { geld: 1000, missies: 1, prestaties: 0, km: 0 } });
ok(d && d.regels.length === 4 && /verdiende/.test(d.regels[0]) && /2 verhaalstappen/.test(d.regels[1]) && /12 km/.test(d.regels[3]), 'dagstaat uit tellers', d && d.regels.join('|'));
ok(/gaf/.test(dagStaat({ nu: { geld: 10 }, eerder: { geld: 50 } }).regels[0]), 'uitgegeven geld ook');
// bedrading
const cal = fs.readFileSync(new URL('../game/js/calendarday.js', import.meta.url), 'utf8');
ok(/ochtendKaart\(/.test(cal), 'calendarday.js toont de ochtendkaart');
console.log(fails ? `ochtendkaart_test: ${fails} fout(en)` : 'ochtendkaart_test: ok'); process.exit(fails ? 1 : 0);
