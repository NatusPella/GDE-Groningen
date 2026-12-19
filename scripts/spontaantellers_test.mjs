import assert from 'node:assert/strict';
import { drempelBij, spontaanMelding, SPONTAAN_SLEUTELS } from '../game/js/spontaantellers.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
ok('drempels: 10, 25, 50, 100 en elke honderd', () => { for (const [t, d] of [[9, 0], [10, 10], [11, 0], [25, 25], [50, 50], [99, 0], [100, 100], [150, 0], [200, 200], [NaN, 0], [-5, 0]]) assert.equal(drempelBij(t), d, String(t)); });
ok('een melding alleen op de drempel, met het getal, voor elke sleutel', () => {
  for (const k of SPONTAAN_SLEUTELS) { assert.match(spontaanMelding(k, 25), /25/); assert.equal(spontaanMelding(k, 24), ''); }
  assert.equal(spontaanMelding('onbekend', 25), ''); assert.equal(spontaanMelding('kisses', NaN), '');
});
ok('een sprong over een drempel (stap > 1) meldt hem ook, eenmaal', () => { assert.match(spontaanMelding('purchases', 27, 4), /25/); assert.equal(spontaanMelding('purchases', 30, 3), ''); assert.match(spontaanMelding('purchases', 100, 1), /100/); });
ok('geen echte merken of personen en Nederlands: elke zin eindigt met een punt', () => { for (const k of SPONTAAN_SLEUTELS) assert.match(spontaanMelding(k, 10), /\.$/); });
console.log(n + ' tests ok');
