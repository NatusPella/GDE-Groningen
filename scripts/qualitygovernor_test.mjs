// De adaptieve kwaliteitsregelaar (game/js/qualitygovernor.js, #1460, ADR 0079; docs/RENDER-STREAMING.md laag 7).
// Een synthetische machine (frametijd = max(cpu, gpu) met ruis, de knoppen werken in op cpu en gpu) speelt frametijdreeksen af.
// Bewijst: rust bij een licht beeld; snelle reactie (< 1 s) op een plotselinge piek; convergentie onder 30 fps-grens; geen
// oscillatie in de stabiele toestand; traag herstel; nooit onder de ondergrenzen; losse haperingen veranderen niets;
// pauze (laadscherm, filmpje) verandert niets; CPU-gebonden slaat de renderschaal over.
import assert from 'node:assert/strict';
import * as Q from '../game/js/qualitygovernor.js';

let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
function plant(k, cpuBase, gpuBase) {
  let cpu = cpuBase, gpu = gpuBase * k.scale * k.scale;
  if (k.lodBias < 1) { cpu *= 1 - (1 - k.lodBias) * 0.35; gpu *= 1 - (1 - k.lodBias) * 0.35; }
  if (k.shadowDist < 1) { cpu *= 0.95; gpu *= 0.95; }
  if (k.shadowStep > 0) { cpu *= 0.9; gpu *= 0.9; }
  if (k.density < 1) cpu *= 1 - (1 - k.density) * 0.4;
  if (k.heroLod < 1) { cpu *= 1 - (1 - k.heroLod) * 0.3; gpu *= 1 - (1 - k.heroLod) * 0.25; }
  return { cpu, gpu };
}
// run `secs` seconds of a load (cpuBase, gpuBase as functions of time) through the governor; returns the frame log
function run(g, secs, load, opts = {}) {
  const log = [];
  let t = 0;
  while (t < secs * 1000) {
    const [cb, gb] = load(t);
    const { cpu, gpu } = plant(g.knobs, cb, gb);
    let ms = Math.max(cpu, gpu) * (0.95 + rnd() * 0.1);
    if (opts.hitchEvery && (log.length % opts.hitchEvery) === opts.hitchEvery - 1) ms = 85;
    const changed = Q.governorFrame(g, ms, opts.noTimers ? NaN : cpu, opts.noTimers ? NaN : gpu);
    log.push({ t, ms, level: g.level, changed, knobs: { ...g.knobs } });
    t += ms;
  }
  return log;
}

// 1. a light picture: nothing changes
{
  const g = Q.makeGovernor();
  const log = run(g, 30, () => [14, 12]);
  assert.equal(g.changes, 0, 'licht beeld: geen enkele stap');
}
// 2. single hitches (85 ms every 2 s) on a light picture: nothing changes
{
  const g = Q.makeGovernor();
  run(g, 30, () => [16, 14], { hitchEvery: 120 });
  assert.equal(g.changes, 0, 'losse haperingen zijn geen last');
}
// 3. a sudden GPU-bound peak: the first step within 1 s, settles under the line, does not oscillate, then recovers slowly
{
  const g = Q.makeGovernor();
  run(g, 10, () => [15, 18]);
  const peak = run(g, 40, () => [17, 40]);
  const first = peak.find((f) => f.changed);
  assert.ok(first && first.t < 1000, `reactie op de piek binnen 1 s (was ${first && first.t.toFixed(0)} ms)`);
  assert.ok(first.knobs.scale < 1, 'GPU-gebonden: eerst de renderschaal');
  const tail = peak.filter((f) => f.t > 20000);
  const over = tail.filter((f) => f.ms > Q.TARGET_MS).length / tail.length;
  assert.ok(over < 0.01, `na 20 s minder dan 1% frames boven 33,3 ms (was ${(over * 100).toFixed(1)}%)`);
  const changesLate = peak.filter((f) => f.t > 20000 && f.changed).length;
  assert.ok(changesLate <= 2, `geen oscillatie in de stabiele toestand (${changesLate} wissels na 20 s)`);
  assert.ok(g.knobs.scale >= Q.SCALE_MIN, 'renderschaal nooit onder 70%');
  // recovery: the load goes away; the first step up waits UP_HOLD_MS at least, then all the way back
  const lvl = g.level;
  const rec = run(g, 120, () => [12, 12]);
  const firstUp = rec.find((f) => f.changed);
  assert.ok(firstUp && firstUp.t >= Q.UP_HOLD_MS - 50, `herstel traag (eerste stap omhoog na ${firstUp && firstUp.t.toFixed(0)} ms)`);
  assert.equal(g.level, 0, `volledig hersteld (van niveau ${lvl})`);
}
// 4. a CPU-bound load: the render scale is left alone (it would not help), the CPU knobs go first
{
  const g = Q.makeGovernor();
  run(g, 30, () => [36, 14]);
  assert.equal(g.knobs.scale, 1, 'CPU-gebonden: de renderschaal blijft 100%');
  assert.ok(g.knobs.lodBias < 1 || g.knobs.density < 1, 'CPU-gebonden: LOD-bias of drukte omlaag');
  assert.equal(g.bound, 'cpu');
  // and without timers both kinds are fair game, in ladder order
  const h = Q.makeGovernor();
  run(h, 30, () => [36, 14], { noTimers: true });
  assert.ok(h.knobs.scale < 1, 'zonder GPU-timer: de ladder in volgorde');
}
// 5. an impossible load: everything goes down to its floor and never below
{
  const g = Q.makeGovernor();
  run(g, 60, () => [120, 150]);
  for (const [k, v] of Object.entries(Q.FLOORS)) {
    const ok = k === 'shadowStep' ? g.knobs[k] <= v : g.knobs[k] >= v - 1e-9;
    assert.ok(ok, `${k} niet voorbij de ondergrens (${g.knobs[k]} tegen ${v})`);
  }
  assert.equal(g.level, Q.STEPS.length, 'alle stappen genomen');
}
// 6. paused (loading screen, cutscene): nothing changes, and the windows start fresh after
{
  const g = Q.makeGovernor();
  Q.setPaused(g, true);
  run(g, 10, () => [60, 60]);
  assert.equal(g.changes, 0, 'pauze: niets');
  Q.setPaused(g, false);
  run(g, 0.1, () => [15, 15]);
  assert.equal(g.changes, 0, 'na de pauze eerst een vers venster');
}
// 7. a load on the edge (EMA about 27 ms): no flapping between two levels over two minutes
{
  const g = Q.makeGovernor();
  const log = run(g, 120, () => [18, 27.5]);
  const late = log.filter((f) => f.t > 30000 && f.changed).length;
  assert.ok(late <= 2, `aan de rand geen geflipper (${late} wissels in 90 s)`);
  // a load that swings slowly (period ~19 s) is followed, but the flap rule keeps it to a few steps a minute
  const h = Q.makeGovernor();
  const sw = run(h, 120, (t) => [18, 27 + 2 * Math.sin(t / 3000)]);
  const n = sw.filter((f) => f.t > 30000 && f.changed).length;
  assert.ok(n <= 8, `een golvende last: hoogstens 8 wissels in 90 s (was ${n})`);
}
// 8. cpuLevel for the older consumers never comes from the view distance
assert.equal(Q.cpuLevelOf(Q.BASE_KNOBS), 0);
assert.equal(Q.cpuLevelOf({ ...Q.BASE_KNOBS, shadowStep: 1 }), 1);
assert.equal(Q.cpuLevelOf({ ...Q.BASE_KNOBS, heroLod: 0.65 }), 2);
console.log('qualitygovernor_test: OK');
