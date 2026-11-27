// Procedural UI, story and alert sounds extracted from audio.js: clues, text mumbles,
// radio jingles, endcard stings, low-health heartbeat/breathing, glass clinks, pigeon whistle and phone ring.
// WebAudio graph nodes and synth primitives are injected via setStingFxHost() to keep cycles at 0.
import { uiFx } from '../sfx/ui.js';

let host = null;

/** Binds audio graph accessors and synthesis helpers from audio.js. */
export function setStingFxHost(h) { host = h; }

function stingReady() { return !!(host && host.ready() && host.stingBus()); }
function uiReady() { return !!(host && host.ready() && host.uiBus()); }

/** Soft rising sting under a story clue. */
export function playClueSting() {
  if (!stingReady()) return;
  const stingBus = host.stingBus();
  [[659.25, 0, 0.9], [987.77, 0.11, 0.9], [1318.5, 0.22, 1.2]].forEach(([freq, delay, duration]) =>
    host.playTone({ freq, type: 'sine', duration, gain: 0.05, delay, bus: stingBus, prio: 2 }));
  host.playTone({ freq: 329.6, type: 'triangle', duration: 1.4, gain: 0.035, bus: stingBus, prio: 2 });
}

/** Soft syllable mumble under text-only story or radio lines. */
export function playTextMumble(who = '', text = '', dur = 2.5) {
  if (!stingReady()) return;
  const stingBus = host.stingBus();
  const n = Math.max(3, Math.min(14, Math.round(String(text).length / 4)));
  const base = who === 'A' ? 235 : who === 'T' ? 118 : who === 'V' ? 160 : who === 'R' ? 205 : 150;
  const step = Math.min(0.32, Math.max(0.12, (dur * 0.85) / n));
  for (let i = 0; i < n; i++) {
    const f = base * (0.9 + ((i * 7 + text.length) % 5) * 0.06);
    host.playTone({ freq: f, freqEnd: f * 0.93, type: 'triangle', duration: step * 0.8, gain: 0.018, delay: i * step + (i % 4 === 3 ? 0.08 : 0), filterFreq: 900 + ((i * 3) % 4) * 220, bus: stingBus, prio: 2 });
  }
}

/** Short jingle before, between or after radio adverts. */
export function playRadioJingle(kind = 'start') {
  if (!stingReady()) return;
  const stingBus = host.stingBus();
  const notes = kind === 'end' ? [[784, 0], [659.25, 0.12], [523.25, 0.24]]
    : kind === 'tussen' ? [[659.25, 0], [880, 0.1]]
      : [[523.25, 0], [659.25, 0.1], [783.99, 0.2], [1046.5, 0.3], [783.99, 0.46], [1046.5, 0.56]];
  for (const [f, d] of notes) {
    host.playTone({ freq: f, type: 'square', duration: 0.16, gain: 0.028, delay: d, filterFreq: 2400, bus: stingBus, prio: 2 });
    host.playTone({ freq: f * 2, type: 'sine', duration: 0.12, gain: 0.016, delay: d, bus: stingBus, prio: 2 });
  }
}

/** Procedural impact sounds for the mission/job endcard. */
export function playEndcardSound(kind, i = 0) {
  if (!stingReady()) return;
  const stingBus = host.stingBus();
  const uiBus = host.uiBus();
  const sting = { bus: stingBus, prio: 2 };
  switch (kind) {
    case 'whoosh':
      if (uiFx('ui_endcard_whoosh')) break;
      host.playNoiseBurst({ duration: 0.24, freq: 500, freqEnd: 2600, q: 0.8, gain: 0.07, type: 'bandpass', ...sting });
      break;
    case 'inslag':
      host.playTone({ freq: 110, freqEnd: 38, type: 'sine', duration: 0.38, gain: 0.3, ...sting });
      host.playNoiseBurst({ duration: 0.12, freq: 900, freqEnd: 150, q: 0.6, gain: 0.12, type: 'lowpass', ...sting });
      break;
    case 'dof':
      host.playTone({ freq: 90, freqEnd: 45, type: 'sine', duration: 0.3, gain: 0.2, ...sting });
      break;
    case 'tik':
      host.playTone({ freq: 700 + Math.min(7, i) * 95, type: 'triangle', duration: 0.05, gain: 0.035, bus: uiBus || stingBus, prio: 2 });
      break;
    case 'munt':
      [1318.5, 1760].forEach((f, k) => host.playTone({ freq: f, type: 'sine', duration: 0.16, gain: 0.06, delay: k * 0.06, ...sting }));
      break;
    case 'ster':
      host.playTone({ freq: 520 + Math.min(4, i) * 110, type: 'triangle', duration: 0.12, gain: 0.05, ...sting });
      host.playTone({ freq: 140, freqEnd: 70, type: 'sine', duration: 0.1, gain: 0.12, ...sting });
      break;
    case 'stempel':
      [523.25, 783.99, 1046.5].forEach((f) => host.playTone({ freq: f, type: 'square', duration: 0.3, gain: 0.025, filterFreq: 2600, ...sting }));
      host.playTone({ freq: 98, freqEnd: 55, type: 'sine', duration: 0.25, gain: 0.18, ...sting });
      break;
    default: break;
  }
}

/** Low-health heartbeat pulse. */
export function playHeartbeat(strength = 0.5) {
  if (!uiReady()) return;
  const uiBus = host.uiBus();
  const g = 0.06 + 0.1 * Math.max(0, Math.min(1, strength));
  host.playTone({ freq: 62, freqEnd: 42, type: 'sine', duration: 0.16, gain: g, bus: uiBus, prio: 2 });
  host.playTone({ freq: 54, freqEnd: 38, type: 'sine', duration: 0.14, gain: g * 0.75, delay: 0.19, bus: uiBus, prio: 2 });
}

/** Low-health breathing burst. */
export function playHeavyBreath(strength = 0.5) {
  if (!uiReady()) return;
  const uiBus = host.uiBus();
  const s = Math.max(0, Math.min(1, strength));
  host.playNoiseBurst({ duration: 0.5, freq: 520, freqEnd: 900, q: 0.7, gain: 0.035 + 0.05 * s, bus: uiBus, prio: 2 });
  host.playNoiseBurst({ duration: 0.55, freq: 820, freqEnd: 420, q: 0.7, gain: 0.03 + 0.04 * s, delay: 0.62, bus: uiBus, prio: 2 });
}

/** Two glasses clinking for story toasts. */
export function playGlassClink(small = false) {
  if (!stingReady()) return;
  const stingBus = host.stingBus();
  const base = small ? 3300 : 2480;
  for (const [f, g, d] of [[1, 0.045, 0.45], [1.51, 0.022, 0.3], [2.76, 0.012, 0.18]]) {
    host.playTone({ freq: base * f, type: 'sine', duration: d, gain: g, bus: stingBus, prio: 2 });
  }
  host.playTone({ freq: base * 1.04, type: 'sine', duration: 0.25, gain: 0.018, delay: 0.07, bus: stingBus, prio: 2 });
}

/** Two-note pigeon call whistle. */
export function playWhistle() {
  if (!uiReady()) return;
  const uiBus = host.uiBus();
  host.playTone({ freq: 1250, freqEnd: 1500, type: 'sine', duration: 0.2, gain: 0.05, bus: uiBus, prio: 2 });
  host.playTone({ freq: 1700, freqEnd: 2350, type: 'sine', duration: 0.3, gain: 0.05, delay: 0.26, bus: uiBus, prio: 2 });
}

/** Incoming phone call double ringtone. */
export function playPhoneRing(rings = 2) {
  if (!uiReady()) return;
  const uiBus = host.uiBus();
  for (let k = 0; k < rings; k++) {
    for (const [d, f] of [[0, 1318.5], [0.16, 1174.7]]) {
      host.playTone({ freq: f, type: 'square', duration: 0.12, gain: 0.03, delay: k * 1.1 + d, filterFreq: 2600, bus: uiBus, prio: 2 });
      host.playTone({ freq: f * 2, type: 'sine', duration: 0.1, gain: 0.02, delay: k * 1.1 + d + 0.01, bus: uiBus, prio: 2 });
    }
  }
}
