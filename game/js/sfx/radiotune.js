import { devWarn } from '../devwarn.js';
// The short tuning sound between two channels (kwaliteitsronde 0.70, F3q): instead of a hard cut, a 0,2 s sweep of band-filtered
// noise with a faint whistle, like turning the dial of an old car radio. Synthesised with Web Audio (no file, no download) and played
// through the music bus, so the music volume, the mute and the duck under a voice all apply (audio/radio.js calls it on a switch while
// music was playing). tuneParams is pure and node-safe (scripts/radiocard_test.mjs); playTune builds and stops its own nodes.

export const TUNE_S = 0.22;        // length of the sweep
// peak level on the music bus. F4i measured the sweep on the real output: at 0.16 it sat only 2 to 4 dB under the music (RMS against the
// usual music level of a run, scripts/qa/radiogeluid_analyse.mjs); at 0.1 it is 6 to 8 dB under it: heard, never louder than a record
export const TUNE_GAIN = 0.1;
export const TUNE_MIN_GAP_S = 0.09; // two taps closer together share one sweep

// One sweep, varied a little per tap: the filter goes up or down through the band and the whistle follows. rng: () => 0..1.
export function tuneParams(rng = Math.random) {
  const r = () => { const v = Number(rng()); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5; };
  const up = r() < 0.5;
  const lo = 520 + r() * 260, hi = 2600 + r() * 1400;
  const w0 = 1700 + r() * 900, w1 = w0 * (up ? 1.6 : 0.6);
  return {
    dur: TUNE_S + r() * 0.06,
    f0: up ? lo : hi, f1: up ? hi : lo,
    q: 1.1 + r() * 0.8,
    whistle0: w0, whistle1: w1,
    whistleGain: 0.031 + r() * 0.019, // the same share of the sweep as before F4i (0.05 to 0.08 at a gain of 0.16)
    gain: TUNE_GAIN,
    attack: 0.012,
  };
}

// One noise buffer per audio context, made once (0,5 s of white noise, a fixed seed so every sweep sounds alike).
const buffers = new WeakMap();
function noiseBuffer(ctx) {
  let b = buffers.get(ctx);
  if (b) return b;
  const n = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
  b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 0x2f6e2b1;
  for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
  buffers.set(ctx, b);
  return b;
}

let lastAt = -1;
// Play one sweep into `dest` (the music bus). Returns the end time, or 0 when nothing played (no context, too soon after the last).
export function playTune(ctx, dest, { rng = Math.random } = {}) {
  if (!ctx || !dest || typeof ctx.createBufferSource !== 'function') return 0;
  const t0 = ctx.currentTime;
  if (t0 - lastAt < TUNE_MIN_GAP_S) return 0;
  lastAt = t0;
  const p = tuneParams(rng);
  const end = t0 + p.dur;
  try {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(p.gain, t0 + p.attack);
    env.gain.setValueAtTime(p.gain, end - 0.07);
    env.gain.linearRampToValueAtTime(0.0001, end);
    env.connect(dest);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = p.q;
    bp.frequency.setValueAtTime(p.f0, t0);
    bp.frequency.exponentialRampToValueAtTime(p.f1, end);
    src.connect(bp);
    bp.connect(env);
    const fluit = ctx.createOscillator();
    fluit.type = 'sine';
    fluit.frequency.setValueAtTime(p.whistle0, t0);
    fluit.frequency.exponentialRampToValueAtTime(p.whistle1, end);
    const fg = ctx.createGain();
    fg.gain.value = p.whistleGain / Math.max(0.01, p.gain);
    fluit.connect(fg);
    fg.connect(env);
    src.start(t0);
    src.stop(end + 0.02);
    fluit.start(t0);
    fluit.stop(end + 0.02);
    // everything leaves the graph once the sweep is over
    src.onended = () => { try { src.disconnect(); bp.disconnect(); fluit.disconnect(); fg.disconnect(); env.disconnect(); } catch (e) { /* already gone */ devWarn('radiotune', e); } };
  } catch (e) {
    return 0;
  }
  return end;
}
