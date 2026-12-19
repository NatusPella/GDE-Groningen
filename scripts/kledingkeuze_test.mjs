// Vermomming als keuze (#1639): node scripts/kledingkeuze_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vermommingKeuzes, vermommingTekst, besteVermomming } from '../game/js/kledingkeuze.js';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };
const huidig = { top: 'tshirt.wit', outer: 'jack.blauw' };
const presets = [{ name: 'Gelijk', worn: { ...huidig } }, null, { name: 'Anders', worn: { top: 'hoodie.zwart', outer: 'regenjas.mosterd' } }, { name: 'Bandje', worn: { ...huidig, wrist: 'polsbandje.rood' } }];
const lijst = vermommingKeuzes(huidig, presets);
ok(lijst.length === 3 && lijst[0].naam === 'Anders' && lijst[0].sterren >= 1, 'de beste vermomming eerst');
ok(lijst.find((k) => k.naam === 'Gelijk').sterren === 0 && lijst.find((k) => k.naam === 'Bandje').sterren === 0, 'een gelijke outfit of een polsbandje is geen vermomming');
ok(besteVermomming(huidig, presets) === 2 && besteVermomming(huidig, [presets[0]]) === -1 && besteVermomming(huidig, []) === -1, 'de beste, of geen');
ok(vermommingKeuzes(huidig, null).length === 0 && vermommingKeuzes(huidig, [null, null]).length === 0, 'zonder outfits geen keuze');
ok(vermommingTekst(0) === '' && /een ster/.test(vermommingTekst(1)) && /2 sterren/.test(vermommingTekst(2)), 'de zin');
ok(vermommingKeuzes(huidig, presets, { stealth: 2 })[0].sterren === 2, 'een set met incognito-bonus haalt er twee af');
const panel = readFileSync(new URL('../game/js/clothingpanel.js', import.meta.url), 'utf8');
ok(/vermommingTekst\(/.test(panel), 'de outfitlijst van de kast noemt de vermomming');
console.log(`kledingkeuze_test: ${n} controles ok`);
