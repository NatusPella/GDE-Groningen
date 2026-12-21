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
  const over = tail.filter((f) => f.ms > Q.HARD_MS).length / tail.length;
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

// 21-12 (ADR 0095, stabiel 60 fps): de regelaar mikt op 16,7 ms met hysterese; een gesimuleerde frametijdreeks
{
  assert.ok(Math.abs(Q.TARGET_MS - 1000 / 60) < 1e-9, 'doel: 60 fps');
  assert.ok(Q.EMA_LOW > Q.TARGET_MS && Q.EMA_HIGH > Q.EMA_LOW && Q.TAIL_HIGH > Q.TAIL_OK, 'hysterese: de herstelgrens ligt onder de ingrijpgrens, boven het doel');
  assert.ok(Q.STEPS.findIndex((s) => s.knob === 'bloom') < 9 && !Q.STEPS.find((s) => s.knob === 'bloom').emergency, 'bloem is een vroege stap, geen noodstap');
  const feed = (g, n, f) => { let c = 0; for (let i = 0; i < n; i++) if (Q.governorFrame(g, f(i))) c++; return c; };
  // onder 16,7 ms (met vsync-ruis tot 16,9): blijft stil, ook bij 5 minuten
  const a = Q.makeGovernor();
  assert.equal(feed(a, 18000, (i) => 16.2 + (i % 7) * 0.1), 0, 'rond 16,7 ms: geen enkele stap');
  // rond 20 ms: stapt omlaag, binnen 1 s
  const b = Q.makeGovernor();
  let first = -1, t = 0;
  for (let i = 0; i < 600 && first < 0; i++) { const ms = 20 + (i % 3) * 0.2; if (Q.governorFrame(b, ms)) first = t; t += ms; }
  assert.ok(first >= 0 && first < 1000, `rond 20 ms: een stap omlaag binnen 1 s (was ${first.toFixed(0)} ms)`);
  // pendelwisseling: een reeks die precies op de grens zweeft (18 tot 20 ms) geeft geen heen-en-weer
  const c = Q.makeGovernor();
  feed(c, 6000, (i) => 19 + 1.2 * Math.sin(i / 40));
  const swings = c.ups;
  assert.ok(swings <= 1, `grensreeks: hoogstens één stap terug (was ${swings})`);
  // herstel pas na een rustige reeks: na de stap blijft 18 ms (tussen de grenzen) staan; 16,7 ms herstelt na UP_HOLD_MS
  const d = Q.makeGovernor();
  feed(d, 200, () => 21);
  const lvl = d.level;
  assert.ok(lvl >= 1, 'stap omlaag bij 21 ms');
  assert.equal(feed(d, 3000, () => 18), 0, 'tussen de grenzen (18 ms): geen herstel');
  assert.equal(d.level, lvl, 'niveau blijft staan');
  let upAt = -1; t = 0;
  for (let i = 0; i < 6000 && upAt < 0; i++) { if (Q.governorFrame(d, 16.7)) upAt = t; t += 16.7; }
  assert.ok(upAt >= Q.UP_HOLD_MS - 50, `herstel pas na de rustige reeks (na ${upAt.toFixed(0)} ms)`);
}
console.log('qualitygovernor_test (60 fps): OK');

// 21-12 (#1758, productieprotocol van Muse): getrimde pas, simulatie-lange frames, grote stap, vloertest, plafond, onthouden
{
  const feed = (g, n, f) => { let c = 0; for (let i = 0; i < n; i++) if (Q.governorFrame(g, f(i))) c++; return c; };
  // getrimde pas: de langste 10% eruit
  const arr = Array.from({ length: 60 }, (_, i) => (i % 10 === 9 ? 120 : 16));
  assert.ok(Math.abs(Q.trimmedPace(arr) - 16) < 1e-9, 'getrimde pas laat de 10% haperingen weg');
  assert.equal(Q.trimmedPace([16, 16, 16]), 0, 'te weinig frames: geen oordeel');
  assert.ok(Q.trimmedPace(Array.from({ length: 60 }, () => 25)) === 25, 'gelijkmatige reeks: de pas is het gemiddelde');
  // een hapering (1 op 40) zonder trage pas: geen stap (de pas blijft 16,5)
  const a = Q.makeGovernor();
  assert.equal(feed(a, 9000, (i) => (i % 40 === 39 ? 90 : 16.5)), 0, 'losse haperingen op een goede pas: stil');
  assert.ok(Q.governorSnapshot(a).pace <= 17, `pas blijft ${Q.governorSnapshot(a).pace.toFixed(1)}`);
  // simulatie-lange frames tellen niet mee in de meting
  const b = Q.makeGovernor();
  feed(b, 200, () => 16.4);
  let changed = 0;
  for (let i = 0; i < 40; i++) { if (Q.governorFrame(b, 60, 58, NaN, 30)) changed++; feed(b, 20, () => 16.4); }
  assert.equal(changed, 0, 'frames met een lange simulatie veranderen niets');
  assert.ok(b.simSkips >= 20, 'ze worden geteld als overgeslagen: ' + b.simSkips);
  // maar een blijvend lange simulatie blindeert de regelaar niet (hoogstens SIM_SKIP_MAX achter elkaar)
  const c = Q.makeGovernor();
  feed(c, 200, () => 16.4);
  for (let i = 0; i < 200; i++) Q.governorFrame(c, 30, 28, NaN, 20);
  assert.ok(c.level >= 1, 'chronisch trage simulatie: de regelaar grijpt toch in');
  // grote stap onder 45 fps: drie knoppen in één keer
  const d = Q.makeGovernor();
  let maxJump = 0, prevLevel = 0;
  for (let i = 0; i < 80; i++) { Q.governorFrame(d, 28); maxJump = Math.max(maxJump, d.level - prevLevel); prevLevel = d.level; }
  assert.equal(maxJump, 3, `onder 45 fps een grote stap van drie (was ${maxJump})`);
  // vloertest
  assert.equal(Q.judgeFloorTest(0, 10), null);
  const f1 = Q.judgeFloorTest(24, 16);
  assert.ok(f1.pixels && f1.gain > 0.3, 'pixels kosten: de schaal helpt');
  const f2 = Q.judgeFloorTest(24, 23.2);
  assert.ok(!f2.pixels, 'pixels kosten niets: CPU-gebonden');
  const e = Q.makeGovernor(); Object.assign(e, { deferScale: false });
  Q.setFloorVerdict(e, f2);
  feed(e, 400, () => 21);
  assert.ok(e.level >= 2 && !e.applied.some((i) => Q.STEPS[i].knob === 'scale'), 'zonder pixelkosten gaat de renderschaal nooit omlaag');
  const e2 = Q.makeGovernor(); Object.assign(e2, { deferScale: true });
  Q.setFloorVerdict(e2, f2);
  e2.applied = [];
  assert.ok(!Q.settleScale(e2), 'settleScale doet niets zonder pixelkosten');
  const e3 = Q.makeGovernor(); feed(e3, 20, () => 21);
  assert.ok(e3.applied.some((i) => Q.STEPS[i].knob === 'scale'), 'uitgangspunt: zonder oordeel gaat de schaal wel omlaag');
  Q.setFloorVerdict(e3, f2);
  assert.ok(!e3.applied.some((i) => Q.STEPS[i].knob === 'scale'), 'het oordeel haalt de schaalstappen weg');
  // plafond: een klim die terug moet sluit het plafond; daarna geen klim onder dat niveau
  const h = Q.makeGovernor();
  feed(h, 300, () => 22);              // omlaag
  const low = h.level;
  assert.ok(low >= 1);
  let tt = 0, climbed = false;
  for (let i = 0; i < 20000 && !climbed; i++) { if (Q.governorFrame(h, 16.4) && h.level < low) climbed = true; tt += 16.4; }
  assert.ok(climbed, 'klim na een rustige reeks');
  feed(h, 120, () => 22);              // direct terug omlaag: de klim mislukte
  assert.ok(h.ceilLevel >= 1, 'plafond gesloten na de mislukte klim: ' + h.ceilLevel);
  const levelAfter = h.ceilLevel;
  let minSeen = 99;
  for (let i = 0; i < 6000; i++) { Q.governorFrame(h, 16.0); minSeen = Math.min(minSeen, h.level); }
  assert.ok(minSeen >= levelAfter, `geen klim onder het plafond zolang het dicht is (laagste ${minSeen}, plafond ${levelAfter})`);
  h.now = Math.min(h.now, h.ceilUntil - 1);
  let climbed3 = false;
  h.now = h.ceilUntil + 1;             // het plafond gaat na CEIL_OPEN_MS weer open
  h.goodSince = -1; h.lastDown = -1e9; h.lastUp = -1e9;
  for (let i = 0; i < 400; i++) if (Q.governorFrame(h, 16.0) && h.level < levelAfter) climbed3 = true;
  assert.ok(climbed3, 'plafond gaat na CEIL_OPEN_MS weer open');
  // onthouden en inzaaien
  const s = Q.makeGovernor(); feed(s, 400, () => 23); s.applied.push(Q.STEPS.length - 1); // een noodstap hoort niet mee
  const st = Q.exportGovState(s);
  assert.ok(st.steps.length && st.steps.every((i) => !Q.STEPS[i].emergency), 'export laat noodstappen weg');
  const enc = Q.encodeGovState(st), back = Q.parseGovState(enc);
  assert.deepEqual(back, st, 'codering: heen en terug');
  assert.equal(Q.parseGovState('rommel'), null);
  assert.equal(Q.parseGovState(''), null);
  const n = Q.makeGovernor();
  assert.ok(Q.seedGovernor(n, { steps: [6, 6, 99, -1, 1.5, Q.STEPS.length - 1, 7], ceil: 0, pixels: -1 }), 'inzaaien lukt');
  assert.deepEqual(n.applied, [6, 7], 'dubbele, ongeldige en noodstappen vallen af');
  assert.equal(n.knobs.bloom, 0, 'de knoppen volgen');
  assert.ok(!Q.seedGovernor(Q.makeGovernor(), null));
  const n2 = Q.makeGovernor(); Q.seedGovernor(n2, { steps: [0, 6], ceil: 0, pixels: 0 });
  assert.deepEqual(n2.applied, [6], 'zonder pixelkosten geen schaalstap inzaaien');
  const snap = Q.governorSnapshot(n2);
  assert.equal(snap.pixels, false);
}
console.log('qualitygovernor_test (protocol Muse): OK');
