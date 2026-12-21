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
  assert.ok(h.downs >= 3 && h.scaleBlockedUntil > 0 && h.knobs.scale === 1 && h.knobs.lodBias < 1, 'zonder timers: de schaal wordt geprobeerd, helpt niet, gaat terug; dan de processorknoppen');
}
// 5. an impossible load: everything goes down to its floor and never below
{
  const g = Q.makeGovernor();
  run(g, 60, () => [240, 300]);
  for (const [k, v] of Object.entries(Q.FLOORS)) {
    const ok = k === 'shadowStep' ? g.knobs[k] <= v : g.knobs[k] >= v - 1e-9;
    assert.ok(ok, `${k} niet voorbij de ondergrens (${g.knobs[k]} tegen ${v})`);
  }
  assert.ok(g.level >= Q.STEPS.length - 1, `alle stappen genomen, behalve de renderschaal bij een processorlast (${g.applied}, ${g.bound})`);
  assert.equal(g.knobs.shadowStep, 2, 'noodtrede: schaduwkaart om de 4e frame');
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
// 9. many isolated hitches (a 60 ms frame every 9 frames, 180 ms every 40: streaming, gc) on a fast picture: no steps
{
  const g = Q.makeGovernor();
  let i = 0;
  for (let t = 0; t < 120000; i++) { const ms = i % 40 === 0 ? 180 : i % 9 === 0 ? 60 : 7; Q.governorFrame(g, ms, ms === 7 ? 4 : ms - 10); t += ms; }
  assert.equal(g.changes, 0, 'losse haperingen tussen snelle frames zijn geen last');
}
// 10. without a GPU timer a frame just over a vsync line looks GPU-bound (35 ms frame, 20 ms work) but a lower scale does not help:
// the scale steps prove nothing and go back, and the CPU knobs take over
{
  const g = Q.makeGovernor();
  let t = 0;
  while (t < 40000) {
    const k = g.knobs;
    let cpu = 20 * (k.lodBias < 1 ? 0.85 : 1) * (k.density < 1 ? 0.85 : 1) * (k.shadowStep ? 0.9 : 1);
    const ms = cpu > 16.7 ? 33.4 + (cpu - 16.7) : 16.7; // vsync on 60 Hz: work over 16.7 ms reads as 33 ms or more
    Q.governorFrame(g, ms, cpu);
    t += ms;
  }
  assert.equal(g.knobs.scale, 1, `de renderschaal staat weer op 100% (was ${g.knobs.scale})`);
  assert.ok(g.scaleBlockedUntil > 0, 'en blijft een tijd met rust');
}
// 8. cpuLevel for the older consumers never comes from the view distance
assert.equal(Q.cpuLevelOf(Q.BASE_KNOBS), 0);
assert.equal(Q.cpuLevelOf({ ...Q.BASE_KNOBS, shadowStep: 1 }), 1);
assert.equal(Q.cpuLevelOf({ ...Q.BASE_KNOBS, heroLod: 0.65 }), 2);
console.log('qualitygovernor_test: OK');
// 7. emergency steps only when the frame is far over (EMA > 40 ms or tail > 50 ms): a plain 36 ms load stops at the normal ladder
{
  const g = Q.makeGovernor();
  run(g, 60, () => [34, 44]);
  assert.ok(g.applied.every((i) => !Q.STEPS[i].emergency), 'een lichte overbelasting gebruikt de noodtreden niet');
  const h = Q.makeGovernor();
  run(h, 3, () => [200, 200]);
  assert.ok(h.applied.some((i) => Q.STEPS[i].emergency) && h.emergency, 'ver boven de norm: noodtreden, tot 3 stappen per keer');
}

// 21-12 (#1758, S3): met deferScale wisselt de renderschaal niet tijdens het spelen, alleen in settleScale (pauze, menu, laadscherm)
{
  const g = Q.makeGovernor(); g.deferScale = true;
  run(g, 30, () => [40, 40]);
  assert.ok(g.applied.length > 0 && g.knobs.scale === 1 && g.applied.every((i) => Q.STEPS[i].knob !== 'scale'), 'in het spel: de overige knoppen werken, de schaal blijft 1');
  assert.ok(g.proof === null, 'geen schaalbewijs zonder schaalstap');
  const before = g.applied.filter((i) => Q.STEPS[i].knob !== 'scale').length;
  if (before >= 2) {
    g.bound = 'gpu';
    assert.ok(Q.settleScale(g) && g.knobs.scale < 1, 'op een rustig moment gaat de schaal een stap omlaag');
  }
  const h = Q.makeGovernor(); h.deferScale = true; h.bound = 'cpu';
  h.applied.push(0, 6, 7); Object.assign(h.knobs, { lodBias: 0.7, scale: 0.95 });
  assert.ok(!Q.settleScale(h) || h.knobs.scale === 0.95, 'CPU-gebonden: geen schaalstap erbij');
  const k = Q.makeGovernor();
  assert.ok(!Q.settleScale(k), 'zonder deferScale doet settleScale niets');
}
