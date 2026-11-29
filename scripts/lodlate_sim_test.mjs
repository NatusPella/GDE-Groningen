// Regressietest op de simulatie "tijd tot het goede detailniveau" (scripts/perf/lodlate_sim.mjs, docs/LOD-TEMPO-29-11.md): met de echte
// planner en streamregels, een route van 5 minuten en een zwaardere bouwlast (stress 1,6) moet het goede niveau op Ultra snel genoeg
// komen. De getallen zijn die van de simulatie, geen meting in het spel.
//   node scripts/lodlate_sim_test.mjs
import assert from 'node:assert/strict';
import { simulate } from './perf/lodlate_sim.mjs';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const opts = { seed: 1, stress: 1.6, machine: 'snel' };

const before = simulate('hoog', { ...opts, neutral: true });
const ultra = simulate('hoog', opts);
const hoog = simulate('vlot', opts);
const laag = simulate('laag', opts);

const line = (k, r) => `${k}: grof ${(r.badFrac * 100).toFixed(2)}% p95 ${r.t95.toFixed(0)} ms max ${r.tMax.toFixed(0)} ms sprong ${Math.max(...r.jump).toFixed(0)} ms`;
console.log(line('Ultra voor ', before)); console.log(line('Ultra na   ', ultra)); console.log(line('Hoog na    ', hoog)); console.log(line('Laag na    ', laag));

// doelen (29-11): Ultra het goede niveau binnen 0,5 s (p95 < 1 s) en minder dan 0,5 % van de frames met een zichtbaar grof niveau
ok(ultra.n > 500, 'de run heeft genoeg gebouwen gezien');
ok(ultra.badFrac < 0.005, `Ultra: minder dan 0,5 % frames met grof niveau in beeld (${(ultra.badFrac * 100).toFixed(2)} %)`);
ok(ultra.t50 <= 500 && ultra.t95 < 1000, `Ultra: p50 binnen 0,5 s en p95 onder 1 s (${ultra.t50.toFixed(0)} / ${ultra.t95.toFixed(0)} ms)`);
ok(hoog.badFrac < 0.01 && hoog.t95 < 1000, 'Hoog: binnen 1 s en weinig grove frames');
ok(laag.badFrac < 0.02, 'Laag mag trager, maar niet slecht');
// de verbetering is er echt: zonder voorbouwpoort en tempoprofiel was het veel slechter
ok(before.badFrac > 0.05 && ultra.badFrac < before.badFrac / 10, `voor ${(before.badFrac * 100).toFixed(1)} % tegen na ${(ultra.badFrac * 100).toFixed(2)} %`);
ok(Math.max(...ultra.jump) <= Math.max(...before.jump) * 1.02, 'het herstel na een sprong wordt niet trager');
// geen nieuwe haperingen: het bouwwerk per frame blijft binnen het plafond van de planner (4 ms, op Ultra tot 8) en er komen geen trage frames bij
ok(ultra.spentAvg < 4 && ultra.spentMax < 12, `bouwwerk per frame: gemiddeld ${ultra.spentAvg.toFixed(2)} ms, hoogstens ${ultra.spentMax.toFixed(1)} ms`);
ok(ultra.slowFrames <= before.slowFrames + 2, 'geen extra frames boven 25 ms');
ok(ultra.planner.sumMs <= before.planner.sumMs * 1.15, `het totale bouwwerk groeit hoogstens 15 % (${(ultra.planner.sumMs / before.planner.sumMs * 100 - 100).toFixed(1)} %)`);
ok(ultra.planner.overMs <= before.planner.overMs * 1.1 && ultra.planner.maxMs < 20, 'de overschrijding van het plafond groeit niet en geen enkel frame krijgt meer dan 20 ms bouwwerk');

console.log(`lodlate_sim_test: ${n} controles groen`);
