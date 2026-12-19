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
// #1654: nergens meer een eigen euro-opmaak met toLocaleString: één formatter (geldtekst.euro) voor het hele spel.
{
  const dir = new URL('../game/js/', import.meta.url);
  const eigen = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.js') || f === 'geldtekst.js') continue;
    const t = fs.readFileSync(new URL(f, dir), 'utf8');
    if (/€\$\{[\w.]+\.toLocaleString\('nl-NL'\)\}/.test(t) || /'€' \+ [\w.]+\.toLocaleString/.test(t) || /const \w*(?:euro|Euro)\w* = \(\w+\) => .*€.*toLocaleString/.test(t)) eigen.push(f);
  }
  assert.deepEqual(eigen, [], 'eigen euro-opmaak in: ' + eigen.join(', '));
}
console.log('geldtekst_test OK');
