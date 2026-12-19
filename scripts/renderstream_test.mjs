// Render- en streamingprofiel op de echte tegels (scripts/perf/renderstream_lib.mjs, #1460, docs/RENDER-STREAMING.md).
// Op elk camerapad (ring, spoor, a7, stad) een paar plekken: wat de occlusie weglaat, is met zichtlijnen tegen de echte
// gebouwprisma's nagerekend (nul ten onrechte), de hiërarchie doet minder vlaktoetsen dan brute force, en in de stad verbergt de
// occlusie een flink deel van wat in beeld staat. Zonder gebouwde wereld: SKIP (game/world, GAME_WORLD, GDE_PREBUILT_WORLD).
import assert from 'node:assert/strict';
import { worldDir } from './lib/worldlocator.mjs';
import { openWorld, cameraPaths, profilePose } from './perf/renderstream_lib.mjs';

const W = openWorld(worldDir());
if (!W) { console.log('SKIP renderstream_test: geen gebouwde wereld (game/world, GAME_WORLD of GDE_PREBUILT_WORLD)'); process.exit(0); }
const paths = cameraPaths(W, 10);
assert.ok(paths.ring && paths.stad, 'ring en stad als camerapad');
let checked = 0, wrong = 0;
const bad = [];
const res = {};
for (const [name, poses] of Object.entries(paths)) {
  const r = poses.map((p) => profilePose(W, p, { check: true, bad, maxCheck: 40 }));
  const sum = (f) => r.reduce((a, x) => a + f(x), 0);
  checked += sum((x) => x.checked); wrong += sum((x) => x.wrong);
  res[name] = { voor: sum((x) => x.visibleA), na: sum((x) => x.visibleD), boom: sum((x) => x.planeTree), brute: sum((x) => x.planeBrute) };
  assert.ok(res[name].boom < res[name].brute, `${name}: de hiërarchie doet minder vlaktoetsen`);
  assert.ok(res[name].na <= res[name].voor, `${name}: na de lagen nooit meer zichtbaar`);
}
assert.equal(wrong, 0, `niets ten onrechte weggelaten (nagerekend ${checked}): ${JSON.stringify(bad.slice(0, 3))}`);
assert.ok(checked > 50, `genoeg nagerekend (${checked})`);
const stad = res.stad;
assert.ok(stad.na < stad.voor * 0.85, `in de stad verbergt de occlusie meer dan 15% van wat in beeld staat (${stad.voor} -> ${stad.na})`);
console.log(`renderstream_test: OK (${checked} weglatingen nagerekend, 0 ten onrechte; stad ${stad.voor} -> ${stad.na} zichtbaar)`);
