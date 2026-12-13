// #1310: de handelingsparameters van de speler (bukken, E/F, pakken) zetten de toestand van de animatie-state-machine.
// Zonder de pickupUntil-parameter bleef 'pickup' een toestand zonder aansturing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zetHandelingParams } from '../game/js/animstate.js';

const qp = {};
zetHandelingParams(qp, false, false, 10, false, 0);
assert.equal(qp.interact, null, 'zonder handeling geen interactie');
zetHandelingParams(qp, false, true, 10, false, 0);
assert.equal(qp.interact, 'open', 'E stilstaand: hand naar het ding');
zetHandelingParams(qp, false, false, 10.2, false, 0);
assert.equal(qp.interact, 'open', 'de handeling loopt 0,9 s door');
zetHandelingParams(qp, false, false, 11, false, 0);
assert.equal(qp.interact, null, 'daarna weer niets');
zetHandelingParams(qp, false, true, 20, false, 21.1);
assert.equal(qp.interact, 'pickup', 'net opgeraapt wint van open');
zetHandelingParams(qp, false, false, 21.2, false, 21.1);
assert.notEqual(qp.interact, 'pickup', 'na 1,1 s is het pakken voorbij');
zetHandelingParams(qp, true, false, 30, false);
assert.equal(qp.crouch, true);
zetHandelingParams(qp, false, true, 40, true, 0);
assert.equal(qp.interact, null, 'gepauzeerd telt E niet');

// bronscan: het oprapen zet de tijd op de eigen speler, scene3d geeft hem door
const wd = readFileSync(new URL('../game/js/weapondrops.js', import.meta.url), 'utf8');
assert.ok(/me\.pickupUntil\s*=/.test(wd), 'usePickup zet pickupUntil op de eigen speler');
const sc = readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
assert.ok(/zetHandelingParams\(.*player\.pickupUntil\)/.test(sc), 'scene3d geeft pickupUntil door');
console.log('animatie_handeling_test: ok');
