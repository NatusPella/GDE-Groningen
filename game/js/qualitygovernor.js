// The adaptive quality governor: the goal "stable 60 fps" with the hard limit "no frame over 100 ms, no dip under 20 fps" (#1460, #1758,
// ADR 0095 which updates ADR 0079; docs/RENDER-STREAMING.md,
// laag 7). Pure: no three.js, no DOM, no clock (the caller feeds frame times), so scripts/qualitygovernor_test.mjs plays synthetic
// frame series through it (convergence, no oscillation, recovery, floors, reaction time).
//
// It watches every frame: an EMA of the frame time (frames clipped at 2x the target, so one hitch does not move it much) and the
// tail of the last TAIL_N frames (the second slowest, ~p98: a single hitch is a hitch, two slow frames in three seconds are load).
// When the frame drifts over the 16.7 ms line (EMA > EMA_HIGH ~ 19 ms, i.e. about 52 fps, or tail > TAIL_HIGH) it lowers one knob, the cheapest and least
// visible first, and never goes under the floors:
//   1-6   render scale 100% -> 70% in steps of 5% (helps the GPU only)
//   7     bloom off (an early step since ADR 0095: ~12 of the ~15 renders per frame at 'hoog'; the grade pass keeps running)
//   8-9   LOD bias 1 -> 0.85 -> 0.7 (lower detail levels sooner; never the view distance or the detail ring of ADR 0079)
//   10-11 shadows: distance 75%, then the shadow map every other frame and one size smaller
//   12-13 crowd: traffic, walkers and props 80%, then 60% (simload.js; mission, story and player vehicles are never thinned)
//   14-15 hero LOD: building facade detail and landmark detail distances 80%, then 65%
//   16-19 EMERGENCY (only while the frame is far over: EMA > EMERGENCY_EMA or tail > EMERGENCY_TAIL; owner decision 19-12, "no freezes,
//         no dips under 20 fps", ADR 0079 addendum): shadow map every 4th frame, render scale 60%, shadow distance 50%, LOD bias 55%, (bloom is an early step now).
//         Up to three steps at once, so a weak machine (2x throttle) lands on its floor within half a second. View distance and detail
//         ring stay out, as before.
// With a GPU timer, a CPU-bound frame skips the steps that only help the GPU (render scale) and a GPU-bound frame takes them first.
// Back up is slow: the last step is undone only after UP_HOLD_MS of good frames (EMA < EMA_LOW, tail < TAIL_OK) and at least
// upWait after the last step down; a step up that has to be undone within FLAP_MS doubles upWait (up to UP_WAIT_MAX): no flapping.
// Production protocol (Muse, #1758; docs/PERF-ANALYSE-21-12.md): the judgement also reads the trimmed pace (the mean of the window without its
// slowest 10%, so a streaming hitch does not count as load), leaves out a frame in which the simulation alone ran long (simMs: nothing a
// graphics step can fix), takes a big step at once under 45 fps, remembers a failed climb as a closed ceiling (no more climbing to the level that
// had to be undone, for CEIL_OPEN_MS), and has a floor test (judgeFloorTest): if the lowest render scale buys nothing, pixels cost nothing and the
// governor leaves the scale alone and goes for the CPU knobs. exportGovState/seedGovernor carry the end level over to the next start.
// Paused under a loading screen and in cutscenes (setPaused); the windows start fresh afterwards.
//
// Samen spelen: local per player (every player's own frames and own picture); nothing goes over the net. The crowd knob thins only
// where this computer simulates (simload.js), exactly like cpuLevel did.

export const TARGET_MS = 1000 / 60;
// Hysteresis: a frame series at or under 16.7 ms stays quiet (EMA_HIGH 19 ms is a vsync frame plus noise, the tail 25 ms), around 20 ms the
// governor steps down, and a step is undone only when the EMA is under EMA_LOW (17.4 ms, a vsync-locked 60 fps lands at 16.7) with a tail
// under TAIL_OK (21 ms) for UP_HOLD_MS. The gap between the two (19 against 17.4) is what keeps it from swinging back and forth.
export const EMA_HIGH = 19, EMA_LOW = 17.4, TAIL_HIGH = 25, TAIL_OK = 21;
export const HARD_MS = 1000 / 30;        // the old 30 fps line: the emergency EMA (hema) clips at 2x this; the normal EMA clips at 2x TARGET_MS, so one hitch moves it little
export const EMA_ALPHA = 0.12, TAIL_N = 90;
export const DOWN_GAP_MS = 120;          // at least this long between two steps down (lets a step show its effect)
export const UP_HOLD_MS = 2500, UP_WAIT_MS = 4000, UP_WAIT_MAX = 64000, FLAP_MS = 12000;
export const SCALE_MIN = 0.7;
export const EMERGENCY_EMA = 40, EMERGENCY_TAIL = 50;
// trimmed pace (#1758): PACE_N frames, the slowest PACE_TRIM share left out; under 45 fps (22.2 ms) the governor takes a big step (three at once)
export const PACE_N = 60, PACE_TRIM = 0.1, BIG_STEP_MS = 1000 / 45, PACE_MIN = 24;
// a frame whose simulation alone took SIM_LONG_MS and that is an outlier (1.5x the pace) is no measure of the graphics load; at most SIM_SKIP_MAX in a row
export const SIM_LONG_MS = 14, SIM_SKIP_MAX = 8;
// a climb that had to be undone within FLAP_MS closes the ceiling for CEIL_OPEN_MS
export const CEIL_OPEN_MS = 180000;
// floor test: the floor scale must lower the trimmed pace by this share, otherwise pixels cost nothing
export const FLOOR_GAIN = 0.1;

// The ladder, cheapest and least visible first. gpu/cpu: whether the step helps a GPU-bound or a CPU-bound frame.
export const STEPS = [
  { knob: 'scale', value: 0.95, gpu: true, cpu: false },
  { knob: 'scale', value: 0.9, gpu: true, cpu: false },
  { knob: 'scale', value: 0.85, gpu: true, cpu: false },
  { knob: 'scale', value: 0.8, gpu: true, cpu: false },
  { knob: 'scale', value: 0.75, gpu: true, cpu: false },
  { knob: 'scale', value: 0.7, gpu: true, cpu: false },
  // 7 (an early step since ADR 0095, was the first emergency step of 20-12): the bloom (UnrealBloomPass) off; the grade pass keeps running (postfx3d.js setBloom)
  { knob: 'bloom', value: 0, gpu: true, cpu: true },
  { knob: 'lodBias', value: 0.85, gpu: true, cpu: true },
  { knob: 'lodBias', value: 0.7, gpu: true, cpu: true },
  { knob: 'shadowDist', value: 0.75, gpu: true, cpu: true },
  { knob: 'shadowStep', value: 1, gpu: true, cpu: true },
  { knob: 'density', value: 0.8, gpu: false, cpu: true },
  { knob: 'density', value: 0.6, gpu: false, cpu: true },
  { knob: 'heroLod', value: 0.8, gpu: true, cpu: true },
  { knob: 'heroLod', value: 0.65, gpu: true, cpu: true },
  { knob: 'shadowStep', value: 2, gpu: true, cpu: true, emergency: true },
  { knob: 'scale', value: 0.6, gpu: true, cpu: false, emergency: true },
  { knob: 'shadowDist', value: 0.5, gpu: true, cpu: true, emergency: true },
  { knob: 'lodBias', value: 0.55, gpu: true, cpu: true, emergency: true },
];
export const BASE_KNOBS = Object.freeze({ scale: 1, lodBias: 1, shadowDist: 1, shadowStep: 0, density: 1, heroLod: 1, bloom: 1 });
// the lowest each knob may go (the floors; the view distance and the detail ring are not knobs at all)
export const FLOORS = Object.freeze({ scale: 0.6, lodBias: 0.55, shadowDist: 0.5, shadowStep: 2, density: 0.6, heroLod: 0.65, bloom: 0 });

export function makeGovernor() {
  return {
    ema: 0, hema: 0, n: 0, tail: new Float32Array(TAIL_N), ti: 0, tn: 0,
    applied: [], knobs: { ...BASE_KNOBS }, level: 0,
    lastDown: -1e9, lastUp: -1e9, goodSince: -1, upWait: UP_WAIT_MS, now: 0, paused: false,
    deferScale: false, emergency: false, changes: 0, downs: 0, ups: 0, bound: 'onbekend', guessed: true, prev: 0, proof: null, scaleBlockedUntil: 0, scaleBlockMs: SCALE_BLOCK_MS,
    pace: new Float32Array(PACE_N), pi: 0, pn: 0, simSkips: 0, simRun: 0, floor: null, ceilLevel: 0, ceilUntil: 0,
  };
}

function knobsFrom(g) {
  const k = g.knobs;
  Object.assign(k, BASE_KNOBS);
  for (const i of g.applied) { const s = STEPS[i]; k[s.knob] = s.value; }
  g.level = g.applied.length;
  return k;
}
// the second slowest of the window (~p98 of 90 frames); the window holds min(frame, previous frame), so a single hitch between two
// fast frames is a hitch (streaming, gc: lowering the quality does not help it) and only slowness of two frames in a row counts
function tailOf(g) {
  let a = 0, b = 0;
  for (let i = 0; i < g.tn; i++) { const v = g.tail[i]; if (v > a) { b = a; a = v; } else if (v > b) b = v; }
  return b;
}

// Pure: the mean of the fastest (1 - trim) of the values (the slowest 10% out). `n` values of `arr` count; fewer than PACE_MIN: 0 (no verdict yet).
export function trimmedPace(arr, n = arr.length, trim = PACE_TRIM) {
  if (n < PACE_MIN) return 0;
  const v = Array.prototype.slice.call(arr, 0, n).sort((a, b) => a - b);
  const keep = Math.max(1, Math.floor(n * (1 - trim)));
  let sum = 0;
  for (let i = 0; i < keep; i++) sum += v[i];
  return sum / keep;
}
export const paceOf = (g) => trimmedPace(g.pace, g.pn);

// Pure: the floor test (title screen, where a resize hitch does not matter): the trimmed pace at the full scale against the one at the floor
// scale. A gain under FLOOR_GAIN means pixels cost nothing: the frame is CPU-bound and the render scale is no knob for this machine.
export function judgeFloorTest(paceFull, paceFloor, minGain = FLOOR_GAIN) {
  if (!(paceFull > 0) || !(paceFloor > 0)) return null;
  const gain = (paceFull - paceFloor) / paceFull;
  return { gain: +gain.toFixed(3), pixels: gain >= minGain, full: +paceFull.toFixed(1), floor: +paceFloor.toFixed(1) };
}
export function setFloorVerdict(g, verdict) {
  g.floor = verdict && typeof verdict === 'object' ? { gain: verdict.gain, pixels: !!verdict.pixels } : null;
  if (g.floor && !g.floor.pixels) { // the scale steps that are down go back: they cost image and gain nothing
    const had = g.applied.length;
    g.applied = g.applied.filter((i) => STEPS[i].knob !== 'scale');
    g.proof = null;
    if (g.applied.length !== had) knobsFrom(g);
  }
  return g.floor;
}

// What the next start keeps (per GPU, see gfxprofile.js): the non-emergency steps that were down, the closed ceiling and the floor verdict.
export function exportGovState(g) {
  return { steps: g.applied.filter((i) => !STEPS[i].emergency), ceil: g.ceilLevel > 0 && g.now < g.ceilUntil ? g.ceilLevel : 0, pixels: g.floor ? (g.floor.pixels ? 1 : 0) : -1 };
}
// Seeds a fresh governor with a remembered state; invalid or emergency indices are dropped. Returns true when anything was taken over.
export function seedGovernor(g, st) {
  if (!st || !Array.isArray(st.steps)) return false;
  const seen = new Set(), steps = [];
  for (const i of st.steps) {
    if (!Number.isInteger(i) || i < 0 || i >= STEPS.length || STEPS[i].emergency || seen.has(i)) continue;
    seen.add(i); steps.push(i);
  }
  if (st.pixels === 0) { g.floor = { gain: 0, pixels: false }; }
  else if (st.pixels === 1) g.floor = { gain: FLOOR_GAIN, pixels: true };
  const ok = !(g.floor && !g.floor.pixels);
  g.applied = steps.filter((i) => ok || STEPS[i].knob !== 'scale');
  if (st.ceil > 0) { g.ceilLevel = Math.min(st.ceil, STEPS.length); g.ceilUntil = g.now + CEIL_OPEN_MS; }
  knobsFrom(g);
  return g.applied.length > 0 || !!g.floor;
}
// '<steps comma-separated>;c<ceil>;p<-1|0|1>' (what gfxGov in gde-settings holds behind the key); null for a bad string
export function encodeGovState(st) { return `${st.steps.join(',')};c${st.ceil | 0};p${st.pixels}`; }
export function parseGovState(str) {
  const m = /^([0-9,]*);c(\d+);p(-1|0|1)$/.exec(typeof str === 'string' ? str : '');
  return m ? { steps: m[1] ? m[1].split(',').map(Number) : [], ceil: Number(m[2]), pixels: Number(m[3]) } : null;
}

export function setPaused(g, on) {
  if (g.paused === !!on) return;
  g.paused = !!on;
  if (!on) { g.ema = 0; g.hema = 0; g.n = 0; g.tn = 0; g.ti = 0; g.pn = 0; g.pi = 0; g.simRun = 0; g.goodSince = -1; }
}

// One frame: ms (interval), cpuMs (main-thread work, optional), gpuMs (GPU timer, optional), simMs (the simulation part of the main-thread
// work, optional). Returns true when the knobs changed.
export function governorFrame(g, ms, cpuMs = NaN, gpuMs = NaN, simMs = NaN) {
  if (!(ms > 0)) return false;
  g.now += ms;
  if (g.paused) return false;
  // a frame in which the simulation alone ran long and that stands out is no measure of the graphics load (a spawn burst, a mission step)
  if (simMs >= SIM_LONG_MS && g.pn >= PACE_MIN && ms > 1.5 * Math.max(paceOf(g), TARGET_MS) && g.simRun < SIM_SKIP_MAX) { g.simRun++; g.simSkips++; g.prev = ms; return false; }
  g.simRun = 0;
  g.pace[g.pi] = ms; g.pi = (g.pi + 1) % PACE_N; if (g.pn < PACE_N) g.pn++;
  const clipped = Math.min(ms, 2 * TARGET_MS), hardClipped = Math.min(ms, 2 * HARD_MS);
  // the first frames of a window are a plain mean (one hitch as the very first frame does not start the EMA high)
  g.ema = g.n < 8 ? (g.ema * g.n + clipped) / (g.n + 1) : g.ema + EMA_ALPHA * (clipped - g.ema);
  g.hema = g.n < 8 ? (g.hema * g.n + hardClipped) / (g.n + 1) : g.hema + EMA_ALPHA * (hardClipped - g.hema);
  g.n++;
  g.tail[g.ti] = Math.min(ms, g.prev); g.ti = (g.ti + 1) % TAIL_N; if (g.tn < TAIL_N) g.tn++;
  g.prev = ms;
  if (g.n < 8) return false; // a fresh window: a few frames before judging
  const tail = tailOf(g);
  // which side is the brake? With the GPU timer it is measured; without it, guessed from the gap between the frame and the main
  // thread's work (as gfxprofile.js did), and a render-scale step then has to prove itself (checkScaleProof)
  if (gpuMs > 0 && cpuMs > 0) { g.bound = gpuMs > cpuMs + 3 ? 'gpu' : cpuMs > gpuMs + 3 ? 'cpu' : 'beide'; g.guessed = false; }
  else if (cpuMs > 0) { g.bound = ms - cpuMs > Math.max(6, ms * 0.35) ? 'gpu' : 'cpu'; g.guessed = true; }
  if (g.proof && checkScaleProof(g)) return true;
  g.emergency = g.hema > EMERGENCY_EMA || tail > EMERGENCY_TAIL;
  const pace = paceOf(g);
  const over = g.ema > EMA_HIGH || tail > TAIL_HIGH || pace > EMA_HIGH;
  if (over) {
    g.goodSince = -1;
    if (g.now - g.lastDown < DOWN_GAP_MS) return false;
    // far over: two steps at once; under 45 fps on the trimmed pace (a steady slowness, not a hitch) a big step of three
    const n = g.emergency || pace > BIG_STEP_MS ? 3 : g.ema > TARGET_MS * 1.5 ? 2 : 1;
    const before = g.applied.length;
    let did = 0;
    for (let k = 0; k < n; k++) {
      const next = nextStep(g);
      if (next < 0) break;
      if (STEPS[next].knob === 'scale' && g.guessed) { if (!g.proof) g.proof = { before: g.ema, at: g.now }; else g.proof.at = g.now; }
      g.applied.push(next); did++;
    }
    if (!did) return false;
    if (g.now - g.lastUp < FLAP_MS) {
      g.upWait = Math.min(UP_WAIT_MAX, g.upWait * 2);
      // the climb failed: the level it went back to is the ceiling (no climbing under it for CEIL_OPEN_MS)
      g.ceilLevel = Math.max(g.ceilLevel, before + 1); g.ceilUntil = g.now + CEIL_OPEN_MS;
    }
    g.lastDown = g.now; g.downs += did; g.changes++;
    // the tail held the slow frames of before the step: start it again, so one burst is not punished twice
    g.tn = 0; g.ti = 0;
    knobsFrom(g);
    return true;
  }
  const good = g.ema < EMA_LOW && tail < TAIL_OK;
  if (!good) { g.goodSince = -1; return false; }
  if (g.goodSince < 0) g.goodSince = g.now;
  if (g.ceilLevel && g.now >= g.ceilUntil) g.ceilLevel = 0;
  if (!g.applied.length) { g.upWait = Math.max(UP_WAIT_MS, g.upWait * 0.999); return false; }
  if (g.ceilLevel && g.applied.length <= g.ceilLevel) return false; // a closed ceiling
  if (g.now - g.goodSince < UP_HOLD_MS || g.now - g.lastDown < g.upWait || g.now - g.lastUp < UP_HOLD_MS) return false;
  g.applied.pop();
  g.lastUp = g.now; g.ups++; g.changes++; g.goodSince = g.now;
  knobsFrom(g);
  return true;
}

// the first step not yet applied that helps the current bound (in ladder order); -1 when everything is down
function nextStep(g) {
  for (let i = 0; i < STEPS.length; i++) {
    if (g.applied.includes(i)) continue;
    const s = STEPS[i];
    // a knob's steps go in order: skip a deeper step of a knob whose earlier step is not applied yet
    let earlier = false;
    for (let j = 0; j < i; j++) if (STEPS[j].knob === s.knob && !g.applied.includes(j)) { earlier = true; break; }
    if (earlier) continue;
    if (s.emergency && !g.emergency) continue;
    if (s.knob === 'scale' && g.floor && !g.floor.pixels) continue; // the floor test said pixels cost nothing: the CPU knobs are the only ones that help
    if (s.knob === 'scale' && (g.deferScale || g.now < g.scaleBlockedUntil)) continue; // deferScale: the scale moves only in settleScale, at a calm moment
    if (g.proof && s.knob !== 'scale') return -1; // a scale step under proof: nothing else moves until it is judged
    if (g.bound === 'cpu' && !s.cpu) continue;
    if (g.bound === 'gpu' && !s.gpu) continue;
    return i;
  }
  return -1;
}

// Render-scale changes resize the drawing buffer (a 70 to 128 ms frame, docs/PERF-ANALYSE-21-12.md), so a game that sets deferScale
// never steps the scale while playing: the other steps act at once, and the game calls this at a calm moment (pause, menu, settings,
// loading screen). With two or more other steps down and a frame that is not CPU-bound the scale goes one step down (the emergency
// step only from five other steps); with no other step down it goes one step back up. Returns true when the knobs changed.
export function settleScale(g) {
  if (!g.deferScale || (g.floor && !g.floor.pixels)) return false;
  const scaleSteps = g.applied.filter((i) => STEPS[i].knob === 'scale');
  const other = g.applied.length - scaleSteps.length;
  if (other >= 2 && g.bound !== 'cpu') {
    const next = STEPS.findIndex((s, i) => s.knob === 'scale' && !g.applied.includes(i) && (!s.emergency || other >= 5));
    if (next < 0) return false;
    g.applied.push(next);
  } else if (other === 0 && scaleSteps.length) {
    g.applied.splice(g.applied.lastIndexOf(scaleSteps[scaleSteps.length - 1]), 1);
  } else return false;
  g.changes++;
  knobsFrom(g);
  return true;
}

// A guessed GPU bound: did the render-scale steps pay off? PROOF_GAIN lower EMA proves them; three steps (or the floor) and PROOF_MS
// after the last one without it and they all go back, and the scale is left alone for scaleBlockMs (doubling up to SCALE_BLOCK_MAX): the
// processor was the brake after all (a frame just over a vsync line reads as GPU time). Returns true when the knobs changed.
export const PROOF_MS = 1500, PROOF_GAIN = 0.08, SCALE_BLOCK_MS = 60000, SCALE_BLOCK_MAX = 600000;
function checkScaleProof(g) {
  const p = g.proof;
  if ((p.before - g.ema) / p.before >= PROOF_GAIN) { g.proof = null; g.scaleBlockMs = SCALE_BLOCK_MS; return false; }
  const scaleSteps = g.applied.filter((i) => STEPS[i].knob === 'scale').length;
  if (g.now - p.at < PROOF_MS || (scaleSteps < 3 && g.knobs.scale > SCALE_MIN)) return false;
  g.applied = g.applied.filter((i) => STEPS[i].knob !== 'scale');
  g.proof = null;
  g.scaleBlockedUntil = g.now + g.scaleBlockMs;
  g.scaleBlockMs = Math.min(SCALE_BLOCK_MAX, g.scaleBlockMs * 2);
  g.changes++; g.lastDown = g.now;
  knobsFrom(g);
  return true;
}

// The game's older cpuLevel (facade detail, every-other-frame shadows, crowd: gfxprofile.js, simload.js, scene3d.js) as the
// governor's knobs say it, without its view-distance cut: shadows every other frame (step 10) or the second crowd step = 1,
// the deepest hero step = 2.
export function cpuLevelOf(k) {
  if (k.heroLod <= 0.65) return 2;
  return k.shadowStep > 0 || k.density < 1 || k.heroLod < 1 ? 1 : 0;
}

// for __scene3d.census() and the perf json (watch.quality)
export function governorSnapshot(g) {
  return { level: g.level, knobs: { ...g.knobs }, ema: +g.ema.toFixed(1), tail: +tailOf(g).toFixed(1), pace: +paceOf(g).toFixed(1), simSkips: g.simSkips, ceil: g.ceilLevel, pixels: g.floor ? g.floor.pixels : null, bound: g.bound, downs: g.downs, ups: g.ups, upWaitMs: Math.round(g.upWait), paused: g.paused, emergency: g.emergency };
}
