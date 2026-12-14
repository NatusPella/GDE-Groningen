// #1606 (30): 'Missie stoppen' tijdens de vluchtboot-scène ruimt H op voor de scène afloopt; onEnd mag dan niet op H = null lopen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../game/js/heist.js', import.meta.url), 'utf8');
const a = s.indexOf('const vrijVooruit = bootVrijeRun');
const blok = s.slice(a, s.indexOf('world.companionHold = null;', a));
assert.ok(a > 0 && blok.length > 100);
for (const m of blok.matchAll(/H\.path/g)) {
  const voor = blok.slice(Math.max(0, m.index - 40), m.index);
  assert.ok(/H &&\s*(H\.path\s*\))?\s*$|if \(H\) $|H && $/.test(voor) || /\(H && $/.test(voor), 'onbewaakte H.path bij: ' + voor);
}
console.log('heist_onend_test: ok');
