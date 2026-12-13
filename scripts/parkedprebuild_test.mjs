// Geparkeerde auto's voorbouwen in idle-tijd (#1534): hoogstens één per PREBUILD_EVERY beelden, alleen dichtbij en slapend, niet bij
// een gemist budget, hoogstens PREBUILD_MAX tegelijk, vrijgeven bij weglopen, en take() levert het model één keer.
import assert from 'node:assert/strict';
import { createParkedPrebuild, PREBUILD_R, PREBUILD_MAX, PREBUILD_EVERY, PREBUILD_KEEP } from '../game/js/parkedprebuild.js';

const built = [], disposed = [], meshes = new Set();
const pb = createParkedPrebuild({ build: (v) => { const m = { v }; built.push(v.id); return m; }, dispose: (m) => disposed.push(m.v.id), hasMesh: (id) => meshes.has(id) });
const car = (id, x) => ({ id, x, y: 0 });
const player = { x: 0, y: 0 };
const FAR = Infinity, NOW = 0;
const run = (sleepers, deadline = FAR) => { let r = false; for (let i = 0; i < PREBUILD_EVERY; i++) r = pb.tick(new Set(sleepers), player, deadline, NOW) || r; return r; };

// niets te doen: geen bouw
assert.equal(run([]), false);
// een auto dichtbij: precies één bouw per PREBUILD_EVERY beelden
const a = car(1, 6), b = car(2, 10), far = car(3, PREBUILD_R + 1), wreck = { ...car(4, 3), wrecked: true };
for (let i = 0; i < PREBUILD_EVERY - 1; i++) assert.equal(pb.tick(new Set([a, b, far, wreck]), player, FAR, NOW), false);
assert.equal(pb.tick(new Set([a, b, far, wreck]), player, FAR, NOW), true);
assert.deepEqual(built, [1], 'de dichtstbijzijnde eerst; ver weg en wrak niet');
// de volgende ronde de volgende
assert.equal(run([a, b, far, wreck]), true);
assert.deepEqual(built, [1, 2]);
assert.equal(run([a, b, far, wreck]), false, 'niets meer dichtbij om te bouwen');
// take levert het model één keer
const m = pb.take(1);
assert.equal(m.v.id, 1);
assert.equal(pb.take(1), null);
assert.equal(pb.has(2), true);
// een auto die al een live model heeft wordt niet voorgebouwd
meshes.add(1);
run([a]);
assert.equal(built.includes(1) && built.filter((x) => x === 1).length, 1);
meshes.clear();
// geen tijd in dit beeld: geen bouw
const pb2 = createParkedPrebuild({ build: (v) => ({ v }), dispose: () => {}, hasMesh: () => false });
let n = 0; for (let i = 0; i < PREBUILD_EVERY; i++) n += pb2.tick(new Set([a]), player, 10, 20) ? 1 : 0;
assert.equal(n, 0);
// de bovengrens
const pb3 = createParkedPrebuild({ build: (v) => ({ v }), dispose: () => {}, hasMesh: () => false });
const many = Array.from({ length: 10 }, (_, i) => car(100 + i, 2 + i));
for (let r = 0; r < 12; r++) for (let i = 0; i < PREBUILD_EVERY; i++) pb3.tick(new Set(many), player, FAR, NOW);
assert.equal(pb3.size(), PREBUILD_MAX);
// weglopen geeft vrij (buiten PREBUILD_R + PREBUILD_KEEP)
const farPlayer = { x: PREBUILD_R + PREBUILD_KEEP + 50, y: 0 };
run([b]);
assert.equal(pb.has(2), true);
disposed.length = 0;
for (let i = 0; i < PREBUILD_EVERY; i++) pb.tick(new Set([b]), farPlayer, FAR, NOW);
assert.deepEqual(disposed, [2]);
assert.equal(pb.size(), 0);
console.log('parkedprebuild_test ok');
