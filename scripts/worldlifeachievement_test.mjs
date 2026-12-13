// #1181: de prestatie "Er is altijd wat te doen": evenementen binnen kijkafstand tellen voor de speler zelf (puur, zonder Electron).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const store = new Map(); // tests schrijven nooit naar echte opslag
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { eventsInReach, tickLifeSeen, resetLifeSeen, LIFE_SEEN_SET, LIFE_SEEN_MARGIN_M } = await import('../game/js/worldlifeachievement.js');
const { LIFE_PLACES, LIFE_EVENTS, lifeEvents } = await import('../game/js/worldlife.js');
const { ACHIEVEMENTS } = await import('../game/js/achievements.js');

// de prestatie bestaat en wijst naar de verzameling die de tikker vult
const a = ACHIEVEMENTS.find((x) => x.id === 'wereld_levend');
assert.ok(a && a.set === LIFE_SEEN_SET && a.goal === 5, 'prestatie wereld_levend met doel 5');
const peopleIds = LIFE_EVENTS.filter((e) => e.kind === 'people').map((e) => e.id);
assert.ok(peopleIds.length >= a.goal, 'er zijn genoeg mensen-evenementen om het doel te halen');

// zoek een dag en uur waarop de markt loopt, en kijk of de speler op de Vismarkt hem ziet en ver weg niet
let day = 0, hour = 12;
for (day = 1; day < 40; day++) if (lifeEvents(day, hour).some((e) => e.id === 'markt')) break;
const vm = LIFE_PLACES.vismarkt;
assert.ok(eventsInReach(day, hour, vm.x, vm.y).includes('markt'), 'op de Vismarkt zie je de markt');
assert.ok(eventsInReach(day, hour, vm.x + vm.r + LIFE_SEEN_MARGIN_M - 1, vm.y).includes('markt'), 'net buiten de rand zie je hem nog');
assert.ok(!eventsInReach(day, hour, vm.x + vm.r + LIFE_SEEN_MARGIN_M + 50, vm.y).includes('markt'), 'ver weg niet');
assert.deepEqual(eventsInReach(day, hour, NaN, 0), [], 'een ongeldige plek geeft niets');
assert.ok(!eventsInReach(day, hour, vm.x, vm.y).some((id) => !peopleIds.includes(id)), 'dieren tellen niet mee');

// de tikker telt hooguit elke twee seconden, en een tweede keer hetzelfde evenement telt niet dubbel
const w = { time: 0 };
resetLifeSeen();
assert.deepEqual(tickLifeSeen(w, day, hour, vm.x, vm.y, 0.5), [], 'binnen twee seconden nog niets');
const eerste = tickLifeSeen(w, day, hour, vm.x, vm.y, 2);
assert.ok(eerste.includes('markt'), 'na twee seconden geteld');
assert.deepEqual(tickLifeSeen(w, day, hour, vm.x, vm.y, 2), [], 'niet dubbel');

// bronscan: de tekenkant roept de tikker aan, met dezelfde dag en klok voor host en gast (lifeDay)
const src = readFileSync(new URL('../game/js/worldlife3d.js', import.meta.url), 'utf8');
assert.ok(/tickLifeSeen\(world, day, hour, px, py, dt\)/.test(src), 'updateWorldLife roept tickLifeSeen aan');
console.log('worldlifeachievement_test: ok');
