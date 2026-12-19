// Aanraakknoppen: grootte en doorzichtigheid als keuze van de speler (#1656):  node scripts/touchgrootte_test.mjs
import assert from 'node:assert/strict';
import { touchGrootteFactor, touchDoorzichtAlpha, TOUCH_GROOTTE_KEUZES, TOUCH_DOORZICHT_KEUZES, touchScale, MIN_BTN_PX, BTN_H } from '../game/js/touchlogic.js';
import { defaultSettings } from '../game/js/settings.js';

assert.equal(touchGrootteFactor('normaal'), 1);
assert.ok(touchGrootteFactor('groot') > 1 && touchGrootteFactor('extra') > touchGrootteFactor('groot'));
assert.equal(touchGrootteFactor('onzin'), 1, 'onbekend valt terug op normaal');
assert.equal(touchDoorzichtAlpha('normaal'), 1);
assert.ok(touchDoorzichtAlpha('zacht') < touchDoorzichtAlpha('helder') && touchDoorzichtAlpha('zacht') >= 0.4, 'nooit onzichtbaar');
assert.equal(touchDoorzichtAlpha(undefined), 1);
// een duim blijft 48 px: de grootte maakt alleen groter
for (const k of TOUCH_GROOTTE_KEUZES) assert.ok(touchScale({ width: 800, height: 400 }) * touchGrootteFactor(k) * BTN_H >= MIN_BTN_PX);
assert.equal(defaultSettings().touchGrootte, 'normaal');
assert.equal(defaultSettings().touchDoorzicht, 'normaal');
console.log('touchgrootte_test: ok', TOUCH_GROOTTE_KEUZES.length + TOUCH_DOORZICHT_KEUZES.length, 'keuzes');
