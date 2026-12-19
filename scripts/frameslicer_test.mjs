// Test van game/js/workers/slicer.js: budget, volgorde, veroudering, uithongeren, generatoren, annuleren, idle.
import assert from 'node:assert/strict';
import { createSlicer } from '../game/js/workers/slicer.js';

let t = 0;
const clock = { now: () => t };
const work = (ms) => () => { t += ms; };
let n = 0; const ok = (m) => { n++; console.log('ok', m); };

// 1. het budget: eenheden van 1 ms met budget 2,5 ms -> 3 per frame (een eenheid wordt niet geknipt)
{
  t = 0;
  const s = createSlicer({ ...clock, budgetMs: 2.5 });
  let done = 0;
  for (let i = 0; i < 10; i++) s.add(() => { t += 1; done++; }, { label: 'a' });
  s.frame();
  assert.equal(done, 3);
  assert.equal(s.pending, 7);
  s.frame(); s.frame(); s.frame();
  assert.equal(done, 10);
  assert.equal(s.stats.byLabel.a.units, 10);
  ok('budget per frame');
}
// 2. een generator is één eenheid per yield en loopt over frames
{
  t = 0;
  const s = createSlicer({ ...clock, budgetMs: 1 });
  let steps = 0;
  s.add(function* () { for (let i = 0; i < 5; i++) { t += 1; steps++; yield; } }, { label: 'gen' });
  s.frame(); assert.equal(steps, 1);
  s.frame(); s.frame(); s.frame();
  assert.equal(steps, 4);
  s.frame(); s.frame();
  assert.equal(steps, 5);
  assert.equal(s.pending, 0);
  ok('generator over frames');
}
// 3. volgorde op prioriteit
{
  t = 0;
  const s = createSlicer({ ...clock, budgetMs: 100 });
  const o = [];
  s.add(() => o.push('c'), { priority: 3 }); s.add(() => o.push('a'), { priority: 1 }); s.add(() => o.push('b'), { priority: 2 });
  s.frame();
  assert.deepEqual(o, ['a', 'b', 'c']);
  ok('prioriteit');
}
// 4. veroudering en uithongeren: urgent werk dat elk frame terugkomt laat het lage werk toch eens doorlopen
{
  t = 0;
  const s = createSlicer({ ...clock, budgetMs: 1, starveFrames: 5, agePerFrame: 0 });
  let low = 0;
  s.add(() => { low++; t += 1; }, { priority: 100, label: 'laag' });
  for (let f = 0; f < 12; f++) {
    s.add(() => { t += 1; }, { priority: 0, label: 'hoog' });
    s.add(() => { t += 1; }, { priority: 0, label: 'hoog' });
    s.frame();
  }
  assert.equal(low, 1, 'het lage werk kreeg een eenheid door het uithongeren');
  assert.ok(s.stats.starved >= 1);
  ok('uithongeren');
}
// 5. veroudering zonder uithongeren: een oud lage taak haalt een nieuwe hoge in
{
  t = 0;
  const s = createSlicer({ ...clock, budgetMs: 100, starveFrames: 1e9, agePerFrame: 10 });
  const o = [];
  s.add(() => o.push('oud'), { priority: 20 });
  s.frame = s.frame.bind(s);
  // laat de taak ouder worden zonder dat hij loopt: frames met budget 0 en geen garantie
  for (let i = 0; i < 5; i++) s.frame(0, false);
  s.add(() => o.push('nieuw'), { priority: 0 });
  s.frame();
  assert.deepEqual(o, ['oud', 'nieuw']);
  ok('veroudering');
}
// 6. annuleren, clear per label, fout in een taak
{
  t = 0;
  const s = createSlicer({ ...clock, budgetMs: 100 });
  let ran = 0;
  const h = s.add(() => ran++, {}); h.cancel();
  s.add(() => ran++, { label: 'x' }); s.add(() => ran++, { label: 'y' });
  s.clear('x');
  const warn = console.warn; console.warn = () => {};
  s.add(() => { throw new Error('boem'); }, { label: 'bad' });
  s.frame();
  console.warn = warn;
  assert.equal(ran, 1);
  assert.equal(s.pending, 0);
  ok('annuleren, clear, fout');
}
// 7. nulbudget: toch één eenheid per frame (garantie); zonder garantie niets
{
  t = 0;
  const s = createSlicer({ ...clock, budgetMs: 0 });
  let r = 0;
  s.add(() => { r++; t += 1; }); s.add(() => { r++; t += 1; });
  s.frame(0, false); assert.equal(r, 0);
  s.frame(0); assert.equal(r, 1);
  ok('garantie bij nulbudget');
}
// 8. idle: blijft binnen de tijd die over is
{
  t = 0;
  const s = createSlicer({ ...clock });
  let r = 0;
  for (let i = 0; i < 20; i++) s.add(() => { r++; t += 1; });
  s.idle(() => 0.5); assert.equal(r, 0);
  s.idle(() => 6); // 5 ms bruikbaar
  assert.ok(r >= 5 && r <= 6, 'r=' + r);
  assert.ok(s.stats.idleUnits >= 5);
  ok('idle');
}
// 9. budget als functie
{
  t = 0;
  let b = 3;
  const s = createSlicer({ ...clock, budgetMs: () => b });
  let r = 0;
  for (let i = 0; i < 10; i++) s.add(() => { r++; t += 1; });
  s.frame(); assert.equal(r, 3);
  b = 1; s.frame(); assert.equal(r, 4);
  ok('budget als functie');
}
console.log(`frameslicer_test: ${n} groepen ok`);
