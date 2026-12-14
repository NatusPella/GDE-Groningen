// input.reset() laat ook de controller los (#1606, bevinding 40): bedradingsregels, geen DOM nodig.   node scripts/invoer_reset_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const input = lees('game/js/input.js'), pad = lees('game/js/gamepad.js');
let n = 0;
const t = (naam, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

t('reset() roept de haak van de controller aan, na het wissen van de tikstanden', () => {
  const i = input.indexOf('  reset() {');
  assert.ok(i > 0);
  const body = input.slice(i, input.indexOf('\n  }\n', i));
  assert.ok(body.includes('this.padReset()'), 'de haak wordt aangeroepen');
  assert.ok(body.indexOf('this._tikWis()') < body.indexOf('this.padReset()'));
});
t('de controller meldt zich aan en laat alle vastgehouden acties los', () => {
  assert.ok(pad.includes('inp.padReset = () => { if (active) releaseAll(); }'));
  const i = pad.indexOf('function releaseAll()');
  const body = pad.slice(i, pad.indexOf('\n}\n', i));
  assert.ok(body.includes('release(s)') && body.includes('heldAction'), 'heldAction wordt losgelaten');
  const r = pad.indexOf('function release(');
  assert.ok(pad.slice(r, r + 300).includes('delete repeatAt[slot]'), 'en de toetsherhaling verdwijnt');
});
console.log(`invoer_reset_test: ${n}/${n} ok`);
