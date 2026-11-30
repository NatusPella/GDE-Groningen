// Samen spelen (#1296): een gast die in het spel van de host wordt gepakt betaalt de boete in zijn eigen spel,
// met de boetefactor van de moeilijkheid (zoals een eigen aanhouding in police.js) en als 'Boetes' in het kasboek.
//   node scripts/coop_gepakt_boete_test.mjs
import assert from 'node:assert/strict';
import * as N from '../game/js/coopnet.js';
import { bustFine } from '../game/js/economy.js';
import { createLink } from '../game/js/net/memtransport.js';
import { getLedger, syncLedger, resetBalance } from '../game/js/finance.js';

const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
const mk = (money) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money, wanted: 0, camYaw: 0, time: 0, messages: [], addMessage(m) { this.messages.push(m); } });
const hw = mk(0); N.startHost(hw, INFO, { seed: 3 });
const link = createLink({ latency: 0.02, seed: 7 });
N.addGuest(hw, link.a);
const gw = mk(1000); N.startClient(gw, link.b, INFO, {});
for (let k = 0; k < 120; k++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); }

resetBalance(getLedger(), 1000);
assert.equal(N.handleEvent(gw, { k: 'gepakt', wanted: 3 }, 0), true);
assert.equal(gw.money, 1000 - bustFine(3, 1000), 'drie sterren: de boete van de gewone regels (Standaard, factor 1)');
syncLedger(getLedger(), gw.money, 12);
assert.ok(getLedger().total.out.Boetes > 0, 'het kasboek boekt het als Boetes');
assert.equal(N.handleEvent(hw, { k: 'gepakt', wanted: 3 }, 1), false, 'de host krijgt dit bericht niet');
gw.money = 0;
N.handleEvent(gw, { k: 'gepakt', wanted: 5 }, 0);
assert.equal(gw.money, 0, 'zonder geld geen negatief saldo');
console.log('coop_gepakt_boete_test: ok');
process.exit(0);
