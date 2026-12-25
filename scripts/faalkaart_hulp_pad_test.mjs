// #1845: Lichte hulp op de faalkaart is ook met controller en aanraking te kiezen.
//   node scripts/faalkaart_hulp_pad_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PAD_MAPS, FAALHULP_SLOT, faalHulpSlot } from '../game/js/controls.js';

assert.equal(faalHulpSlot('foot'), FAALHULP_SLOT, 'te voet: D-pad rechts');
assert.equal(faalHulpSlot('vehicle'), 'x', 'in een voertuig blijft X de knop voor H');
assert.equal(faalHulpSlot('menu'), null, 'in een menu verandert er niets');
for (const [ctx, map] of Object.entries(PAD_MAPS)) {
  const slot = faalHulpSlot(ctx);
  if (slot) assert.ok(map[slot] === 'h' || slot === FAALHULP_SLOT, ctx);
}
const lees = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
assert.match(lees('gamepad.js'), /slot === faalHulpSlot\(ctx\) && faalHulpOpen\(\)\) a = 'h'/, 'de controller stuurt H');
assert.match(lees('glyphs.js'), /closest\('\.bm-i-hulp'\) && faalHulpSlot\(ctx\)/, 'de kaart toont de juiste knop');
assert.match(lees('touch.js'), /hulpKaart && !heeftH \? \[\{ action: 'h', label: 'Lichte hulp' \}/, 'op aanraak staat de knop achter Meer');
assert.match(lees('touch.js'), /nctx !== ctx \|\| hulpAnders/, 'en de knoppen worden opnieuw opgebouwd als de kaart komt of gaat');
console.log('faalkaart_hulp_pad_test: ok');
