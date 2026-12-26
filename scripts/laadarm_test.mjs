// De laadarm: grenzen, rust zonder invoer en de toetsen.
import assert from 'node:assert/strict';
import { stapArm, armInvoer } from '../game/js/laadarm.js';
const ARM_MAX = 0.75,
  BAK_MIN = -0.9,
  BAK_MAX = 0.45; // de grenzen uit laadarm.js

const input = (...k) => ({ isDown: (t) => k.includes(t) });
assert.deepEqual(armInvoer(input()), { arm: 0, bak: 0 });
assert.deepEqual(armInvoer(input('z', '.')), { arm: 1, bak: -1 });
assert.deepEqual(armInvoer(input('z', 'x')), { arm: 0, bak: 0 });
assert.deepEqual(armInvoer(null), { arm: 0, bak: 0 });

const rust = stapArm(undefined, { arm: 0, bak: 0 }, 0.1);
assert.deepEqual(rust, { arm: 0, bak: 0 });
assert.equal(stapArm(rust, { arm: 0, bak: 0 }, 1), rust, 'zonder invoer blijft de stand dezelfde');
assert.equal(stapArm(rust, { arm: 1, bak: 0 }, 60).arm, ARM_MAX);
assert.equal(stapArm(rust, { arm: -1, bak: 0 }, 60).arm, 0, 'de arm zakt niet onder de rijstand');
assert.equal(stapArm(rust, { arm: 0, bak: -1 }, 60).bak, BAK_MIN);
assert.equal(stapArm(rust, { arm: 0, bak: 1 }, 60).bak, BAK_MAX);
console.log('laadarm_test ok');
