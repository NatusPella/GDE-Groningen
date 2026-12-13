// #1611: the story shop recognises the black incognito set (shop item id 'cs-<set id>') as "needed for your mission".
//   node scripts/storyshop_incognito_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../game/js/storyshop.js', import.meta.url), 'utf8');
assert.ok(!src.includes("'o-incognito'"), 'storyshop.js kijkt nog naar het verouderde id o-incognito');
const { SETS } = await import('../game/js/clothingdata.js');
const sets = SETS.filter((x) => x.key === 'incognito');
assert.ok(sets.length >= 2, 'zwart incognito bestaat voor Tammo en Anita');
const panel = readFileSync(new URL('../game/js/clothingpanel.js', import.meta.url), 'utf8');
assert.ok(panel.includes("id: 'cs-' + s.id"), 'de winkel verkoopt een set als cs-<id>');
assert.ok(src.includes("'cs-' + x.id"), 'storyshop leidt de winkel-id van de set af');
console.log('storyshop_incognito_test ok (' + sets.length + ' sets)');
