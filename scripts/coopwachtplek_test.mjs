// Het wachtscherm sluit als de plek van de weggevallen speler vervalt (#1603, bevinding 29).   node scripts/coopwachtplek_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { wachtPlekWeg } from '../game/js/coopwachtplek.js';

let n = 0;
const t = (naam, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const net = (...slots) => ({ hub: { roster: { spelers: slots.map((slot) => ({ slot })) } } });

t('de plek staat er nog (ook als de speler weg is): het scherm blijft', () => assert.equal(wachtPlekWeg({ rol: 'host', slot: 2 }, net(0, 1, 2)), false));
t('de plek is verwijderd: het scherm sluit', () => assert.equal(wachtPlekWeg({ rol: 'host', slot: 2 }, net(0, 1)), true));
t('een gast heeft het speleroverzicht niet: het scherm blijft', () => assert.equal(wachtPlekWeg({ rol: 'client', slot: 2 }, { hub: null }), false));
t('zonder wachtstand of net valt niets om', () => { assert.equal(wachtPlekWeg(null, net(0)), false); assert.equal(wachtPlekWeg({ rol: 'host', slot: 2 }, null), false); assert.equal(wachtPlekWeg({ rol: 'host', slot: 0 }, net(1)), false); });
t('coophold.js controleert het in checkHold (bronscan)', () => {
  const src = fs.readFileSync(new URL('../game/js/coophold.js', import.meta.url), 'utf8');
  assert.ok(src.includes('wachtPlekWeg(wachtOp, world.coopNet)'));
  assert.ok(src.includes('wachtOp = { rol: role, slot }'));
});
console.log(`coopwachtplek_test: ${n}/${n} ok`);
