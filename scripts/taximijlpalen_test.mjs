import assert from 'node:assert/strict';
import { MIJLPALEN, behaald, betaaldAantal, mijlpaalNaRit, volgendeMijlpaal, nieuweRoute, routeStap, binnendoorBonus, BINNENDOOR_BONUS } from '../game/js/taximijlpalen.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
ok('behaald telt de drempels', () => { assert.equal(behaald(0), 0); assert.equal(behaald(9), 0); assert.equal(behaald(10), 1); assert.equal(behaald(99), 3); assert.equal(behaald(9999), MIJLPALEN.length); assert.equal(behaald(NaN), 0); });
ok('mijlpaal wordt één keer betaald', () => {
  const a = mijlpaalNaRit(10, 0); assert.equal(a.bedrag, 30); assert.equal(a.betaald, 1);
  const b = mijlpaalNaRit(11, a.betaald); assert.equal(b.bedrag, 0); assert.deepEqual(b.nieuw, []);
  const c = mijlpaalNaRit(25, b.betaald); assert.equal(c.bedrag, 60);
});
ok('twee drempels tegelijk (gast met een bulk) betalen beide, nooit dubbel', () => { const a = mijlpaalNaRit(50, 0); assert.equal(a.nieuw.length, 3); assert.equal(a.bedrag, 190); assert.equal(mijlpaalNaRit(50, a.betaald).bedrag, 0); });
ok('migratie: oude save zonder mijl krijgt niets terug', () => { assert.equal(betaaldAantal({ rounds: 120 }), 4); assert.equal(mijlpaalNaRit(120, betaaldAantal({ rounds: 120 })).bedrag, 0); assert.equal(betaaldAantal({ rounds: 120, mijl: 1 }), 1); assert.equal(betaaldAantal(null), 0); assert.equal(betaaldAantal({ rounds: 5, mijl: 99 }), MIJLPALEN.length); });
ok('volgende mijlpaal', () => { assert.equal(volgendeMijlpaal(3, 0).ritten, 10); assert.equal(volgendeMijlpaal(900, 6), null); });
ok('binnendoor-bonus', () => {
  const r = nieuweRoute(); routeStap(r, 50, false); routeStap(r, 300, false); routeStap(r, 100, true); assert.equal(binnendoorBonus(r), 0, 'een stap van 300 m is een sprong en telt niet; 150 m is te kort');
  const s = nieuweRoute(); for (let i = 0; i < 40; i++) routeStap(s, 12, i % 5 === 0); assert.equal(binnendoorBonus(s), BINNENDOOR_BONUS);
  const t = nieuweRoute(); for (let i = 0; i < 40; i++) routeStap(t, 12, i % 2 === 0); assert.equal(binnendoorBonus(t), 0);
  const kort = nieuweRoute(); routeStap(kort, 50, false); assert.equal(binnendoorBonus(kort), 0);
  routeStap(kort, 5000, false); assert.equal(kort.binnendoor, 50, 'een sprong telt niet');
});
console.log(n + ' tests ok');
