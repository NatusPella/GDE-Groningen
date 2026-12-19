// workers/mainslices.js: de ene framesnijder van het spel (met framebudget als budgetbron en de tellers voor PERF_DIAG).
import assert from 'node:assert/strict';
const { slice, sliceFrame, mainSlicer } = await import('../game/js/workers/mainslices.js');
const { workerSnapshot } = await import('../game/js/workers/workerstats.js');
let done = 0;
slice(function* () { for (let i = 0; i < 4; i++) { done++; yield; } }, { label: 'proef' });
slice(() => { done += 10; }, { label: 'los', priority: -1 });
assert.equal(mainSlicer.pending, 2);
for (let f = 0; f < 10 && mainSlicer.pending; f++) sliceFrame();
assert.equal(mainSlicer.pending, 0);
assert.equal(done, 14);
const snap = workerSnapshot();
assert.equal(snap.sources.slicer.byLabel.proef.units, 5);
assert.equal(sliceFrame(), 0, 'zonder werk kost een frame niets');
console.log('mainslices_test: ok');
