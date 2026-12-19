// De hele keuring van één testbank-run als pure functie (borging, #1460): wat scripts/coop/testbank.mjs na de run met de
// events doet, zonder Electron, sockets of bestanden. Zo kan een groene run als fixture bewaard worden (--bewaar-fixture) en
// draait scripts/testbank_fixtures_test.mjs de keuring in seconden opnieuw op die events: een regressietest van de keuring zelf.
//
//   keurRun({ suite, gasten, E, ctx }) -> { problems: [tekst], notes: [tekst] }
//     E   = { host, gast, gast2, gast3 } (de regels van events.jsonl per venster)
//     ctx = testbankContext(...) uit testbank_check.mjs (uitslag per venster, route, headless gasten, nep-tracker, nep-broker)
//   maakFixture({ suite, route, gasten, mock, E, ctx, uitslag }) -> object om als scripts/coop/fixtures/<suite>.json.gz te bewaren
//   schoonFixture(fixture) -> dezelfde fixture zonder machinepaden (geen gebruikersnaam of map in git)
import { keurVenster } from './vensterstappen_check.mjs';
import { keurBoeren } from './boeren_check.mjs';
import { keurSuite, SAMEN_SUITES } from './samen_check.mjs';
import { keurTestbank, TESTBANK_SUITES } from './testbank_check.mjs';

export const FIXTURE_SCHEMA = 1;
export const VENSTERS = ['fatbikes', 'missiesamen', 'penaltyserie', 'duivenspot', 'plaatsbord', 'filmpjewissel', 'besloten', 'venster', 'figuurkeuze'];

/** De keuring zoals testbank.mjs hem na de run doet. Puur: alleen de events en de context. */
export function keurRun({ suite, gasten = 1, E, ctx }) {
  const problems = [], notes = [];
  // doorloop: de beoordeling is de analyse van scripts/qa/doorloop.mjs (tijdlijn, vastlopers, desyncs, wie zag wat), niet de testbankkeuring
  if (suite === 'doorloop') return { problems, notes: ['doorloop: geen testbankkeuring; zie rapport.html van scripts/qa/doorloop.mjs'] };
  const H = (E && E.host) || [];
  const keuring = keurTestbank(suite, E, ctx);
  problems.push(...keuring.fouten);
  notes.push(...keuring.notities);
  if (gasten > 0) {
    // #1061: de venstertests (Fatbikes, penaltyserie, duivenspot, plaatsbord, hostwissel tijdens een filmpje, Besloten spelen)
    if (VENSTERS.includes(suite)) problems.push(...keurVenster(suite, E));
    // #1476: Samen boeren faalt op elke ontbrekende stap van de eindtoets (de stap zelf meldt alleen, faalt niet)
    if (suite === 'boeren') problems.push(...keurBoeren(E));
    // F3b (#1474): samenqa, gastacties, rijden, samenbaan, bijbaan, vier en overname falen op elke stap die in het spel niet echt gebeurde
    if (SAMEN_SUITES[suite]) problems.push(...keurSuite(suite, E));
    if (suite === 'gastacties') { const rg = H.filter((e) => e && e.type === 'gastrit-gereden-door-gast')[0]; notes.push('rit: het voertuig reed ' + (rg && rg.m) + ' m op de stick van de gast'); }
  }
  const gekeurd = gasten > 0 ? new Set([...TESTBANK_SUITES, ...VENSTERS, 'boeren', ...Object.keys(SAMEN_SUITES)]) : new Set(['basis', 'net', 'figuren', 'wedstrijd', 'bestuur', 'meerijden', 'meerijdengast', 'uitelkaar', 'verhaal']);
  if (!gekeurd.has(suite)) notes.push(`suite ${suite} met ${gasten} Electron-gasten heeft geen eigen keuring: alleen het algemene deel`);
  return { problems, notes };
}

// Machinepaden (C:\Users\<naam>\..., /home/<naam>/...) horen niet in git: vervangen door <pad>.
const PAD = /([A-Za-z]:[\\/]+|\/(home|Users)\/)[^"'\s]*/g;
function schoon(x) {
  if (typeof x === 'string') return x.replace(PAD, '<pad>');
  if (Array.isArray(x)) return x.map(schoon);
  if (x && typeof x === 'object') { const o = {}; for (const [k, v] of Object.entries(x)) o[k] = schoon(v); return o; }
  return x;
}
export const schoonFixture = (f) => schoon(f);

/** Een fixture van een run: de events, de context en de uitslag van de keuring (wat de test straks opnieuw moet vinden). */
export function maakFixture({ suite, route, gasten, mock = 0, E, ctx, uitslag = null, datum = new Date().toISOString().slice(0, 10), commit = '' }) {
  const u = uitslag || keurRun({ suite, gasten, E, ctx });
  return schoonFixture({ schema: FIXTURE_SCHEMA, suite, route, gasten, mock, datum, commit, verwacht: { problems: u.problems, notes: u.notes }, ctx, E });
}
