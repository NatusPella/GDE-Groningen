// Audit 13-12, bevinding 7: een gast die als machinist een eigen trein bestuurt en wegvalt (verbinding kwijt, niet netjes weg) laat zijn
// trein niet in dienst: de host ruimt de rijder op, net als bij een gast die het spel verlaat. node scripts/coop/treinlost_test.mjs
import assert from 'node:assert/strict';
import { startMem, installeerOpslag } from './netsessie.mjs';
import { zetRijderHaken } from '../../game/js/treinrijders.js';

installeerOpslag();
const log = [];
zetRijderHaken({
  rijderGebruik: () => {}, updateTrainDriving: () => true, neemDienstStaat: () => ({}), neemCabStaat: () => ({}), zetDienstStaat: () => {}, zetCabStaat: () => {},
  quitTrainDrive: (wereld, buiten) => { log.push('quit'); }, endService: () => { log.push('einde'); },
});
const s = await startMem({ gasten: 2 });
await s.step(4);
const [g1] = s.gasten, slot = s.slotVan(g1);
s.host.treinRijders = { [slot]: { slot, wereld: { trainDriving: true }, dienst: {}, cab: {}, toets: new Set(), druk: new Set(), laatst: 0 } };
s.valWeg(g1);
await s.step(30, () => !s.host.treinRijders || !s.host.treinRijders[slot]);
assert.ok(!s.host.treinRijders[slot], 'de rijder is opgeruimd nadat zijn verbinding wegviel');
assert.ok(log.includes('quit') && log.includes('einde'), 'zijn dienst is beëindigd: ' + log.join(','));
console.log('treinlost_test: ok');
process.exit(0);
