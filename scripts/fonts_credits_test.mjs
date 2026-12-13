// Elk meegeleverd lettertype (game/fonts/fonts.css) staat in NOTICE.md, in de credits en heeft zijn OFL-tekst (#1617, J082).
//   node scripts/fonts_credits_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = lees('game/fonts/fonts.css'), notice = lees('NOTICE.md'), credits = lees('game/js/credits.js');
const families = [...new Set([...css.matchAll(/font-family:\s*'([^']+)'/g)].map((m) => m[1]).filter((f) => !f.startsWith('GDE ')))];
let n = 0;
assert.ok(families.length >= 4); n++;
for (const f of families) {
  const sleutel = f.replace(/\s+/g, '');
  assert.ok(notice.includes(f), `${f} in NOTICE.md`); n++;
  assert.ok(credits.includes(f), `${f} in de credits`); n++;
  assert.ok(fs.existsSync(new URL(`../licenses/OFL-${sleutel}.txt`, import.meta.url)), `licenses/OFL-${sleutel}.txt bestaat`); n++;
  assert.ok(notice.includes(`licenses/OFL-${sleutel}.txt`), `${f}: NOTICE verwijst naar de OFL-tekst`); n++;
}
console.log(`fonts_credits_test: ${n} ok`);
