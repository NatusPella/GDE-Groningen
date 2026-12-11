// Renders the engine and road-noise synthesis of the game (game/js/sfx/engineworklet.js) offline to a WAV file, so the owner can hear
// the motor and the tyre/wind/rain noise layer without playing (luistertest 0.70, #1084, #1021). The worklet's own code runs here
// unchanged in a small sandbox (sampleRate, currentTime, AudioWorkletProcessor, registerProcessor); the parameters follow audio.js
// updateEngineSynth for a passenger car (kind 0) or another engine kind. Without the buses, early reflections and limiter of the
// game: the timbre is real, the level in the mix is not.
//   node scripts/audio/motor_render.mjs uit.wav [--kind=0] [--nat] [--alleenweg]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WORKLET = path.join(ROOT, 'game', 'js', 'sfx', 'engineworklet.js');
export const SR = 48000;
const BLOCK = 128;

// engine specs of audio.js ENGINE_SPECS (idle, red, level) for the kinds this render offers
const SPECS = { 0: { idle: 800, red: 6200, level: 0.38 }, 2: { idle: 600, red: 2300, level: 0.38 }, 3: { idle: 1700, red: 8000, level: 0.2 } };

function loadProcessor() {
  let Proc = null;
  class AudioWorkletProcessor { constructor() { this.port = { onmessage: null, postMessage() {} }; } }
  const ctx = vm.createContext({ sampleRate: SR, AudioWorkletProcessor, currentTime: 0, registerProcessor: (n, c) => { Proc = c; }, Math, Float32Array, Float64Array, Number });
  vm.runInContext(fs.readFileSync(WORKLET, 'utf8'), ctx, { filename: WORKLET });
  if (!Proc) throw new Error('engineworklet.js registreerde geen processor');
  return { Proc, ctx };
}

// The drive: start, idle, pull away through the gears, cruise at ~100 km/u, coast down. Returns the engine and road
// parameters at time t (s), like audio.js sends them every frame.
export function driveAt(t, { kind = 0, wet = 0 } = {}) {
  const sp = SPECS[kind] || SPECS[0];
  const low = sp.idle + 0.35 * (sp.red - sp.idle);
  let speed, rpm, load;
  if (t < 4) { speed = 0; rpm = sp.idle; load = 0.25; }
  else if (t < 14) {
    const a = (t - 4) / 10;                       // 0 -> 28 m/s in 10 s, four gears
    speed = 28 * a;
    const g = Math.min(3, Math.floor(a * 4)), f = a * 4 - g;
    const from = g === 0 ? sp.idle : low;
    rpm = from + f * (0.85 * sp.red - from);
    load = f < 0.04 && g > 0 ? 0.3 : 0.9;         // the short shift dip
  } else if (t < 20) { speed = 28; rpm = sp.idle + 0.45 * (sp.red - sp.idle); load = 0.4; }
  else { const c = Math.min(1, (t - 20) / 6); speed = 28 * (1 - c); rpm = sp.idle + (1 - c) * 0.45 * (sp.red - sp.idle); load = 0.15; }
  const small = kind === 3;
  const road = { speed, surface: 0, small: small ? 1 : 0, wet, water: 0, wind: small ? 1 : 0.4, free: 0, gain: Math.min(1, speed / 1.2) * (small ? 0.3 : 0.32) };
  return { engine: { i: 0, kind, rpm, load, gain: sp.level, pitch: 1, muffle: 16000 }, road };
}

// Renders `seconds` of the drive; returns { L, R } Float32Arrays (engine stereo plus the mono road layer on both sides).
export function renderDrive({ seconds = 28, kind = 0, wet = 0, roadOnly = false } = {}) {
  const { Proc, ctx } = loadProcessor();
  const proc = new Proc({ processorOptions: { voices: 1, road: true, stereo: true } });
  if (!roadOnly) proc.onMsg({ type: 'start', i: 0, kind, at: 0 });
  const n = Math.ceil(seconds * SR / BLOCK) * BLOCK;
  const L = new Float32Array(n), R = new Float32Array(n);
  const eL = new Float32Array(BLOCK), eR = new Float32Array(BLOCK), rd = new Float32Array(BLOCK);
  for (let o = 0; o < n; o += BLOCK) {
    ctx.currentTime = o / SR;
    const p = driveAt(o / SR, { kind, wet });
    proc.onMsg({ type: 'p', v: roadOnly ? [] : [p.engine], road: p.road });
    eL.fill(0); eR.fill(0); rd.fill(0);
    proc.process([], [[eL, eR], [rd]]);
    for (let i = 0; i < BLOCK; i++) { L[o + i] = (roadOnly ? 0 : eL[i]) + rd[i]; R[o + i] = (roadOnly ? 0 : eR[i]) + rd[i]; }
  }
  return { L, R };
}

export function wav16(L, R, gain = 1) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const s = (v) => Math.max(-32768, Math.min(32767, Math.round(v * gain * 32767)));
  for (let i = 0; i < n; i++) { buf.writeInt16LE(s(L[i]), 44 + i * 4); buf.writeInt16LE(s(R[i]), 46 + i * 4); }
  return buf;
}

export const peakOf = ({ L, R }) => { let p = 0; for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); return p; };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!out) { console.error('gebruik: node scripts/audio/motor_render.mjs uit.wav [--kind=0] [--nat] [--alleenweg]'); process.exit(2); }
  const kindArg = process.argv.find((a) => a.startsWith('--kind='));
  const r = renderDrive({ kind: kindArg ? +kindArg.slice(7) : 0, wet: process.argv.includes('--nat') ? 1 : 0, roadOnly: process.argv.includes('--alleenweg') });
  const pk = peakOf(r);
  fs.writeFileSync(out, wav16(r.L, r.R, pk > 0.7 ? 0.7 / pk : 1));
  console.log(`${out}: ${(r.L.length / SR).toFixed(1)} s, piek ${pk.toFixed(3)}`);
}
