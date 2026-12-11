// Test van de rekenstukken van de gepaarde fps- en laadtijdmeting (scripts/perf/fpslaad_lib.mjs, #1460 F4l).
import assert from 'node:assert/strict';
import { orderFor, phaseFigures, summarize, regressions } from './perf/fpslaad_lib.mjs';

// volgorde schuift per ronde op: elke variant staat één keer vooraan
assert.deepEqual(orderFor(0, ['a', 'b', 'c']), ['a', 'b', 'c']);
assert.deepEqual(orderFor(1, ['a', 'b', 'c']), ['b', 'c', 'a']);
assert.deepEqual(orderFor(2, ['a', 'b', 'c']), ['c', 'a', 'b']);
assert.deepEqual(orderFor(3, ['a', 'b']), ['b', 'a']);
assert.deepEqual(orderFor(0, []), []);

// p5 en p1 komen uit de 95e en 99e percentiel van de frametijd
const f = phaseFigures({ frames: 900, avg: 16.7, p95: 20, p99: 40, max: 120, over50: 2, cpuAvg: 9, cpuP95: 14 });
assert.equal(Math.round(f.fps), 60);
assert.equal(f.p5, 50);
assert.equal(f.p1, 25);
assert.equal(phaseFigures({ error: 'x' }), null);
assert.equal(phaseFigures({ frames: 0 }), null);

const ph = (p95, avg = 16.7) => ({ frames: 800, avg, p95, p99: p95 * 2, max: 100, over50: 0, cpuAvg: 8, cpuP95: 12 });
const runs = [];
for (let k = 0; k < 3; k++) {
  runs.push({ round: k, variant: 'main', bootMs: 40000 + k * 100, phases: { stad: ph(20), water: ph(25) } });
  runs.push({ round: k, variant: 'oud', bootMs: 38500 + k * 100, phases: { stad: ph(20), water: ph(22) } });
}
const sum = summarize(runs, ['main', 'oud']);
assert.equal(sum.ref, 'main');
assert.equal(sum.byVar.main.bootMs, 40100);
assert.equal(sum.byVar.oud.phases.stad.p5, 50);
assert.equal(sum.paired.oud.boot.meanMs, 1500);
assert.equal(sum.paired.oud.phases.stad.p5.mean, 0);
assert.ok(sum.paired.oud.phases.water.p5.mean < -10); // 40 fps tegen 45,5 fps
const reg = regressions(sum);
assert.deepEqual(reg.map((r) => r.wat).sort(), ['laadtijd', 'p5 water']);

// ruis (verschil binnen twee standaardfouten) telt niet als verslechtering
const noisy = [];
const p95s = [[20, 18], [20, 23], [20, 19.5]];
p95s.forEach(([a, b], k) => { noisy.push({ round: k, variant: 'main', bootMs: 1000, phases: { stad: ph(a) } }); noisy.push({ round: k, variant: 'oud', bootMs: 1000, phases: { stad: ph(b) } }); });
assert.deepEqual(regressions(summarize(noisy, ['main', 'oud'])), []);

// een mislukte run telt niet mee en breekt de samenvatting niet
const broken = [...runs, { round: 3, variant: 'main', error: 'geen resultaat' }];
assert.equal(summarize(broken, ['main', 'oud']).byVar.main.runs, 3);
console.log('fpslaad_test: ok');
