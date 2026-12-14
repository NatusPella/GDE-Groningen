// #1606 (22): het wiel met snelle zinnen en de controller. Zolang het wiel openstaat, doen de knoppen niets in het spel
// (A sprong, B stopte, de stick liep nog): gamepad.js kiest dan de indeling zinnenwiel.
//   node scripts/zinnenwiel_pad_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { PAD_MAPS } = await import('../game/js/controls.js');
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

const m = PAD_MAPS.zinnenwiel;
assert.ok(m, 'PAD_MAPS.zinnenwiel bestaat');
for (const slot of Object.keys(PAD_MAPS.foot)) {
  if (slot === 'stick' || slot === 'start') continue;
  assert.equal(m[slot], null, `knop ${slot} doet niets bij het open wiel`);
}
assert.equal(m.stick, 'none', 'de stick loopt niet mee');
assert.equal(m.start, 'escape', 'Start sluit het wiel (Escape)');

const gp = bron('gamepad.js');
const ctx = gp.slice(gp.indexOf('function context()'));
assert.ok(ctx.indexOf("w.zinnenwielOpen) return 'zinnenwiel'") > 0, 'context() kent het open wiel');
assert.ok(ctx.indexOf("'zinnenwiel'") < ctx.indexOf("return 'pigeon'"), 'het open wiel gaat vóór de voertuig- en duifindeling');

const wiel = bron('multiplayerphrasesradial.js');
assert.ok(/world\.zinnenwielOpen = open/.test(wiel), 'het wiel meldt zijn stand elk beeld');
assert.ok(/function close\(\) \{ open = false; if \(worldRef\) worldRef\.zinnenwielOpen = false;/.test(wiel), 'sluiten laat de indeling meteen los');
console.log('zinnenwiel_pad_test: ok');
