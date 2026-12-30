// The Godot release gate (ADR 0114): the judgements are honest and its report passes the same verification as the
// JavaScript gate only when every stage is green on this commit.
//   node scripts/godot_gate_test.mjs
import assert from 'node:assert/strict';
import { assemble, judgePerf, judgeShots, MIN_SCENES, ROUTES } from './release/godot_gate.mjs';
import { verifyGate, STAGES } from './release/stages.mjs';

const fine = { frames: 5000, p50Ms: 8, p99Ms: 20, over100Ms: 0 };
const all = Object.fromEntries(Object.keys(ROUTES).map((r) => [r, fine]));
assert.deepEqual(judgePerf(all), []);
assert.equal(judgePerf({ ...all, markt: undefined }).length, 1, 'een route die niet gemeten is');
assert.equal(judgePerf({ ...all, markt: { ...fine, p99Ms: 40 } }).length, 1, 'onder 30 fps');
assert.ok(judgePerf({ ...all, markt: {} }).length >= 3, 'een leeg rapport is niet groen');

const commit = 'a'.repeat(40);
const shots = Array.from({ length: MIN_SCENES }, (_, i) => `s${i}|goed|1|`).join('\n');
assert.deepEqual(judgeShots(shots, `${commit}\n`, commit), []);
assert.equal(judgeShots(shots, 'b'.repeat(40), commit).length, 1, 'beelden van een andere commit');
assert.deepEqual(
  judgeShots(shots.replace('|goed|', '|goed, lucht 0.42|'), commit, commit),
  [],
  'een toelichting achter goed telt als goed',
);
assert.equal(judgeShots(shots.replace('|goed|', '|goedkoop|'), commit, commit).length, 1);
assert.equal(judgeShots(`${shots}\nx|verdacht leeg beeld|1|`, commit, commit).length, 1);
assert.equal(judgeShots('', commit, commit).length, 1, 'geen scenes');

const pass = Object.fromEntries(STAGES.map((s) => [s, { status: 'PASS', code: 0 }]));
const review = { status: 'groen', commit };
const green = assemble({ commit, from: 'v0.74.1', stages: pass, review });
assert.equal(green.verdict.status, 'groen');
assert.ok(verifyGate(green, { commit }).ok);
const partial = assemble({ commit, from: 'v0.74.1', stages: { static: pass.static }, review });
assert.equal(partial.verdict.status, 'onvolledig');
assert.ok(!verifyGate(partial, { commit }).ok);
assert.ok(!verifyGate(green, { commit: 'c'.repeat(40) }).ok, 'andere commit');
console.log('godot_gate_test: ok');
