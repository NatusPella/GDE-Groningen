import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createNitro, nitroFill, nitroStep, nitroFactor, nitroFraction, nitroCapacity, NITRO } from '../game/js/vehicle/nitro.js';
const { playerTune } = await import('../game/js/vehicle/tuning.js');

const n = createNitro();
assert.equal(nitroFraction(n), 0);
// te weinig lef: Shift doet niets
nitroStep(n, { press: true, speed: 20, dt: 0.1 });
assert.equal(n.active, false);
// vullen met rakelings, begrensd
nitroFill(n, 'nearMiss', 1); nitroFill(n, 'nearMiss', 2);
assert.ok(n.fill >= NITRO.minToFire);
for (let i = 0; i < 20; i++) nitroFill(n, 'nearMiss', 3);
assert.equal(n.fill, n.cap);
assert.equal(nitroFill(n, 'driftBank', 5000) , 0, 'vol: niets erbij');
// driftpunten tellen gemaximeerd
const d = createNitro(); assert.equal(nitroFill(d, 'driftBank', 99999), NITRO.fill.driftBankMax);
// aan, leegloop in 3 s, daarna uit
nitroStep(n, { press: true, speed: 20, dt: 0.016 });
assert.equal(n.active, true);
assert.ok(nitroFactor(n).accel > 1);
let t = 0; while (n.active && t < 10) { nitroStep(n, { press: true, speed: 20, dt: 0.1 }); t += 0.1; }
assert.ok(t >= 2.9 && t <= 3.3, 'leeg na ~3 s: ' + t);
assert.deepEqual(nitroFactor(n), { top: 1, accel: 1 });
// loslaten stopt
nitroFill(n, 'nearMiss', 3); nitroStep(n, { press: true, speed: 20, dt: 0.1 }); nitroStep(n, { press: false, speed: 20, dt: 0.1 });
assert.equal(n.active, false);
// stilstaand: niets
const s = createNitro(); s.fill = 100; nitroStep(s, { press: true, speed: 0, dt: 0.1 }); assert.equal(s.active, false);
// driften vult
const g = createNitro(); for (let i = 0; i < 50; i++) nitroStep(g, { speed: 15, slip: 0.4, dt: 0.1 }); assert.ok(g.fill > 20);
// grotere fles
assert.ok(nitroCapacity({ bruisfles: true }) > nitroCapacity({}));
// playerTune: factor werkt op top en trek (en niet zonder nitro)
const m = { name: 'sedan', maxSpeed: 30, accel: 6, brake: 9 };
const base = playerTune({ model: m });
const on = playerTune({ model: m, nitro: { active: true, fill: 50, cap: 100 } });
assert.ok(on.accel > base.accel * 1.4 && on.top > base.top);
assert.ok(on.top <= 76 * NITRO.topBonus + 1e-9);
assert.deepEqual(playerTune({ model: m, nitro: { active: false, fill: 50, cap: 100 } }), base);
// bedrading (bronscan): tikken in player.js, rakelings in achievementtracker.js
assert.match(fs.readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8'), /nitroStep\(/);
assert.match(fs.readFileSync(new URL('../game/js/achievementtracker.js', import.meta.url), 'utf8'), /nitroFill\(/);
console.log('nitro_test: ok');
