// #1654: seededRandom woont in een eigen bestand; devflags.js laadt de botlogica (82 kB) niet meer voor elke speler.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { seededRandom } from '../game/js/seededrandom.js';
import * as L from '../game/js/botlogic.js';

const a = seededRandom(7), b = seededRandom(7), c = seededRandom(8);
const ra = [a(), a(), a()], rb = [b(), b(), b()];
assert.deepEqual(ra, rb, 'zelfde seed, zelfde reeks voor alle spelers');
assert.notDeepEqual(ra, [c(), c(), c()]);
assert.ok(ra.every((v) => v >= 0 && v < 1));
assert.equal(L.seededRandom, seededRandom, 'botlogic exporteert dezelfde functie (bots en tests blijven werken)');
const dev = fs.readFileSync(new URL('../game/js/devflags.js', import.meta.url), 'utf8');
assert.ok(!/botlogic/.test(dev.replace(/\/\/.*$/gm, '')), 'devflags.js importeert botlogic.js niet');
assert.ok(/seededrandom\.js/.test(dev));
console.log('seededrandom_test OK');
