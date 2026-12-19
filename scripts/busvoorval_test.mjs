// Voorvallen in de bus (#1631). node scripts/busvoorval_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kiesVoorval, nieuwVoorval, VOORVALLEN, VOORVAL_KANS } from '../game/js/busvoorval.js';
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
t('nooit twee haltes achter elkaar, nooit twee keer hetzelfde, en met kans nul gebeurt er niets', () => {
  const st = nieuwVoorval(); const gezien = [];
  let vorige = false;
  for (let h = 0; h < 40; h++) { const v = kiesVoorval(st, () => 0.01); if (v) { assert.equal(vorige, false, 'twee achter elkaar'); gezien.push(v.id); } vorige = !!v; }
  assert.equal(new Set(gezien).size, gezien.length); assert.equal(gezien.length, VOORVALLEN.length, 'alles komt aan bod, dan is het op');
  const st2 = nieuwVoorval(); for (let h = 0; h < 20; h++) assert.equal(kiesVoorval(st2, () => 0.99), null);
  assert.equal(kiesVoorval(null), null);
});
t('met de echte kans komt er in een rondje van zes haltes hoogstens drie keer iets', () => {
  let z = 7; const rng = () => (z = (z * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) { const st = nieuwVoorval(); let c = 0; for (let h = 0; h < 6; h++) if (kiesVoorval(st, rng)) c++; assert.ok(c <= 3); }
  assert.ok(VOORVAL_KANS > 0 && VOORVAL_KANS < 1);
});
t('de teksten zijn Nederlands, zonder merk of host en zonder winter, en elk voorval heeft een eigen id', () => {
  assert.equal(new Set(VOORVALLEN.map((v) => v.id)).size, VOORVALLEN.length);
  for (const v of VOORVALLEN) { assert.ok(v.tekst.length > 20 && v.tekst.length < 160); assert.ok(!/\b(host|sneeuw|winter|ijs\b(?! )?)/i.test(v.tekst.replace('ijsje', '')), v.id); }
});
t('de lijnbus roept het voorval aan bij elke halte en begint elk rondje opnieuw', () => {
  const src = fs.readFileSync(new URL('../game/js/sidejob_bus.js', import.meta.url), 'utf8');
  assert.match(src, /kiesVoorval\(d\.voorval/); assert.match(src, /d\.voorval = nieuwVoorval\(\)/);
});
console.log(n + ' tests ok');
