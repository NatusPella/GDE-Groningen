// Het systeemregister (#1652): volgorde, modus, foutafhandeling per systeem zoals de oude handgeschreven regels.
import assert from 'node:assert/strict';
import * as R from '../../game/js/systemregistry.js';

let ok = 0;
const t = (naam, f) => { R._resetRegistryForTests(); f(); ok++; console.log('  ok ' + naam); };
const stil = (f) => { const e = console.error; console.error = () => {}; try { return f(); } finally { console.error = e; } };

t('volgorde op order, bij gelijke order de volgorde van registreren; alleen de gevraagde modus', () => {
  R.registerSystem({ loop: 'gameplay', name: 'b', order: 20, modes: ['guest'] });
  R.registerSystem({ loop: 'gameplay', name: 'a', order: 10, modes: ['guest', 'host'] });
  R.registerSystem({ loop: 'gameplay', name: 'c', order: 20, modes: ['guest'] });
  R.registerSystem({ loop: 'frame', name: 'f', order: 1, modes: ['guest'] });
  assert.deepEqual(R.systemNames('gameplay', 'guest'), ['a', 'b', 'c']);
  assert.deepEqual(R.systemNames('gameplay', 'host'), ['a']);
  assert.deepEqual(R.systemNames('frame', 'guest'), ['f']);
});
t('een fout in de declaratie of een dubbele naam gooit direct', () => {
  R.registerSystem({ loop: 'frame', name: 'x', order: 1, modes: ['guest'] });
  assert.throws(() => R.registerSystem({ loop: 'frame', name: 'x', order: 2, modes: ['guest'] }));
  assert.throws(() => R.registerSystem({ loop: 'nergens', name: 'y', order: 1, modes: ['guest'] }));
  assert.throws(() => R.registerSystem({ loop: 'frame', name: 'z', order: 1, modes: ['gast'] }));
  assert.throws(() => R.bindSystem('frame', 'onbekend', () => {}));
});
t('checkRegistry ziet een afhankelijkheid die later draait of in een andere modus ontbreekt', () => {
  R.registerSystem({ loop: 'gameplay', name: 'na', order: 10, modes: ['guest', 'host'], after: ['voor'] });
  R.registerSystem({ loop: 'gameplay', name: 'voor', order: 20, modes: ['guest'] });
  const p = R.checkRegistry();
  assert.equal(p.length, 2, p.join('; '));
});
t('runLoop: when slaat over zonder aanroep; warn vangt en gaat door; throw stopt de lus', () => {
  const log = [];
  for (const [n, o, errors] of [['a', 1, 'warn'], ['b', 2, 'warn'], ['c', 3, 'throw'], ['d', 4, 'warn']]) R.registerSystem({ loop: 'gameplay', name: n, order: o, modes: ['guest'], errors });
  R.bindSystem('gameplay', 'a', () => { log.push('a'); throw new Error('a stuk'); });
  R.bindSystem('gameplay', 'b', () => log.push('b'), (w) => w.aan);
  R.bindSystem('gameplay', 'c', (w, dt) => { log.push('c' + dt); if (w.gooi) throw new Error('c stuk'); });
  R.bindSystem('gameplay', 'd', () => log.push('d'));
  R.runLoop('gameplay', 'guest', { aan: false }, 0.5);
  assert.deepEqual(log, ['a', 'c0.5', 'd']);
  log.length = 0;
  assert.throws(() => R.runLoop('gameplay', 'guest', { aan: true, gooi: true }, 1), /c stuk/);
  assert.deepEqual(log, ['a', 'b', 'c1']);
});
t('een groep: een fout slaat de rest van de groep over, het systeem erna draait weer', () => {
  const log = [];
  const G = { group: 'g', log: 'gast: gebouwen' };
  R.registerSystem({ loop: 'gameplay', name: 'g1', order: 1, modes: ['guest'], errors: G });
  R.registerSystem({ loop: 'gameplay', name: 'g2', order: 2, modes: ['guest'], errors: G });
  R.registerSystem({ loop: 'gameplay', name: 'los', order: 3, modes: ['guest'] });
  R.bindSystem('gameplay', 'g1', () => { log.push('g1'); throw new Error('stuk'); });
  R.bindSystem('gameplay', 'g2', () => log.push('g2'));
  R.bindSystem('gameplay', 'los', () => log.push('los'));
  stil(() => R.runLoop('gameplay', 'guest', {}, 0));
  assert.deepEqual(log, ['g1', 'los']);
});
t('guard: loopt via de frameguard van main.js met de naam van het systeem', () => {
  const namen = [];
  R.registerSystem({ loop: 'frame', name: 'syncX', order: 1, modes: ['guest'], errors: 'guard' });
  R.bindSystem('frame', 'syncX', (w, dt) => { w.n = dt; });
  const w = {};
  R.runLoop('frame', 'guest', w, 0.25, (naam, fn) => { namen.push(naam); return fn(); });
  assert.deepEqual(namen, ['syncX']);
  assert.equal(w.n, 0.25);
});
t('een systeem zonder koppeling wordt overgeslagen (devWarn, geen crash)', () => {
  R.registerSystem({ loop: 'frame', name: 'los', order: 1, modes: ['solo'] });
  assert.equal(R.isBound('frame', 'los'), false);
  R.runLoop('frame', 'solo', {}, 0);
});
console.log(`systemregistry_test: ${ok}/${ok} ok`);
