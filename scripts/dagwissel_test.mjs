// #1647: kalender, kasboek, meubels en voetbalagenda delen één drempel voor "een nacht gaat voorbij" (game/js/dagwissel.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NACHT_SPRONG, nachtVoorbij } from '../game/js/dagwissel.js';
import { nightPassed, NIGHT_JUMP } from '../game/js/voetbalagenda.js';
import { createLedger, syncLedger } from '../game/js/finance.js';

assert.equal(NACHT_SPRONG, 4); assert.equal(NIGHT_JUMP, NACHT_SPRONG);
assert.equal(nachtVoorbij(23.9, 0.1), true, 'middernacht');
assert.equal(nachtVoorbij(22, 7), true, 'slapen tot de ochtend');
assert.equal(nachtVoorbij(11.5, 7.2), true, 'een dutje van 11.30 tot 7.15 naar de volgende ochtend: meer dan vier uur terug');
assert.equal(nachtVoorbij(12, 9), false, 'drie uur terug (cheat of scene) is geen nacht');
assert.equal(nachtVoorbij(10, 12), false); assert.equal(nachtVoorbij(null, 3), false); assert.equal(nachtVoorbij(5, NaN), false);
assert.equal(nightPassed(22, 7), nachtVoorbij(22, 7));

// het kasboek telt een sprong van 5 tot 12 uur terug nu ook als nieuwe dag (was: alleen meer dan 12), zoals de kalender
const l = createLedger();
syncLedger(l, 0, 14, 0.1); const dag = l.day;
syncLedger(l, 0, 8, 0.1);
assert.equal(l.day, dag + 1, 'kasboek en kalender zijn het eens over deze nacht');
syncLedger(l, 0, 8.2, 0.1); assert.equal(l.day, dag + 1, 'een tweede meting op dezelfde dag telt niet nog eens');

// alle vier lezen dezelfde functie: geen eigen drempel meer
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
for (const f of ['calendarday.js', 'voetbalagenda.js', 'finance.js', 'furniture.js']) assert.ok(/dagwissel\.js/.test(bron(f)), f + ' gebruikt dagwissel.js');
assert.ok(!/h < l\.hour - 12/.test(bron('finance.js')) && !/h < prevHour - 12/.test(bron('furniture.js')), 'geen eigen drempel van 12 uur meer');
console.log('dagwissel_test: ok');
