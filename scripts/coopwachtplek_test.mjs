// Het wachtscherm sluit als de plek van de weggevallen speler vervalt (#1603, bevinding 29).   node scripts/coopwachtplek_test.mjs
import assert from 'node:assert/strict';
import { wachtPlekWeg } from '../game/js/coopwachtplek.js';

let n = 0;
const t = (naam, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const net = (...slots) => ({ hub: { roster: { spelers: slots.map((slot) => ({ slot })) } } });

t('de plek staat er nog (ook als de speler weg is): het scherm blijft', () => assert.equal(wachtPlekWeg({ rol: 'host', slot: 2 }, net(0, 1, 2)), false));
t('de plek is verwijderd: het scherm sluit', () => assert.equal(wachtPlekWeg({ rol: 'host', slot: 2 }, net(0, 1)), true));
t('een gast heeft het speleroverzicht niet: het scherm blijft', () => assert.equal(wachtPlekWeg({ rol: 'client', slot: 2 }, { hub: null }), false));
t('zonder wachtstand of net valt niets om', () => { assert.equal(wachtPlekWeg(null, net(0)), false); assert.equal(wachtPlekWeg({ rol: 'host', slot: 2 }, null), false); assert.equal(wachtPlekWeg({ rol: 'host', slot: 0 }, net(1)), false); });
// #1298: het echte wachtscherm van coophold.js, met een grove DOM-stub (geen regex op de bron)
await import('./node3d.mjs');
(await import('./lib/domstub.mjs')).domStub();
const H = await import('../game/js/coophold.js');
const roster = { spelers: [0, 1, 2].map((slot) => ({ slot, verbinding: slot === 2 ? 'lost' : 'ok' })) };
const w = { addMessage() {}, coopRoster: [], coopNet: { role: 'host', hub: { roster, announce() {} } } };
await H.openHold(w, 'host', 2);
t('het wachtscherm staat open en de wereld wacht', () => { assert.equal(H.isHoldOpen(), true); assert.equal(!!w.coopHold, true); });
t('zolang de plek bestaat blijft het staan', () => { H.checkHold(w); assert.equal(H.isHoldOpen(), true); });
t('is de plek verwijderd, dan sluit checkHold het scherm en loopt de wereld weer', () => {
  roster.spelers = roster.spelers.filter((p) => p.slot !== 2);
  H.checkHold(w);
  assert.equal(H.isHoldOpen(), false);
  assert.equal(!!w.coopHold, false);
});
console.log(`coopwachtplek_test: ${n}/${n} ok`);
