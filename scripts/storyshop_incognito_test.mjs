// Het verhaal vraagt zwart incognito: de kledingwinkel moet dat ook echt tellen (golf4-g2-npc, storyshop.js).
// #1298: de eis (REQ_BUY.heist.ok) wordt nu uitgevoerd in plaats van uit de bron gehaald.
import './node3d.mjs';
import assert from 'node:assert/strict';
const { REQ_BUY } = await import('../game/js/storyshop.js');
const ok = REQ_BUY.heist.ok;
assert.equal(typeof ok, 'function', 'de heist-eis is een functie');
assert.ok(ok('cs-tammo:incognito') && ok('cs-anita:incognito') && ok('o-incognito'), 'de set van Tammo en Tessa uit de kledingwinkel telt');
assert.ok(ok('r-sloep') && !ok('cs-tammo:stadjer') && !ok('w-pistol'), 'een huurboot telt, een andere set niet');
assert.ok(ok(REQ_BUY.heist.prefer), 'de voorkeur van de eis voldoet zelf aan de eis');
console.log('storyshop_incognito_test: 4/4');
