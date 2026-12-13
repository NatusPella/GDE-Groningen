// #1654: één eurofunctie (geldtekst.js); bedragen staan overal als 12.500 met duizendpunt, nooit NaN.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { euro } from '../game/js/geldtekst.js';

assert.equal(euro(12500), '€12.500');
assert.equal(euro(1500.4), '€1.500');
assert.equal(euro(NaN), '€0');
assert.equal(euro(undefined), '€0');
assert.equal(euro('25000'), '€25.000');
const lokaal = /^\s*(?:export\s+)?const euro\s*=/m;
for (const f of ['afleverstaat', 'boerderijdag', 'boerderijui', 'garageui', 'hengelen', 'hengelstatus', 'percelen']) {
  const t = fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8');
  assert.ok(!lokaal.test(t), `${f}.js heeft weer een eigen euro-functie`);
  assert.ok(/geldtekst\.js/.test(t), `${f}.js gebruikt geldtekst.js`);
}
console.log('geldtekst_test OK');
