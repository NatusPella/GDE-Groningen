// Noise and damage measurement for every recording the game ships (voices, radio, effects, ambience, music).
// Decoding is ffmpeg; the analysis is plain PCM. Nobody listens: a flag means "check this", calibrated on known clips
// (see docs/GODOT-AUDIO-RUIS.md). The tail measurement is the one of tts_staart_lib.mjs (#1434).
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { findBlast, findBlips } from './audio_repair_lib.mjs';
import { analyseClip, beoordeel, spectrum, SR } from './tts_staart_lib.mjs';

export const AUDIO = path.resolve(import.meta.dirname, '../game/audio');
export const BASELINE = path.resolve(import.meta.dirname, 'audio_quality_baseline.json');

export function hasFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/** Every recording under game/audio that a package holds (lines/kind is left out by package.sh). */
export function shippedClips() {
  return fs
    .readdirSync(AUDIO, { recursive: true })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => /\.(mp3|ogg|wav)$/i.test(f) && !f.startsWith('voicelines/lines/kind/'))
    .sort();
}

export const sha = (file) =>
  createHash('sha1')
    .update(fs.readFileSync(path.join(AUDIO, file)))
    .digest('hex')
    .slice(0, 16);

export const isSpeech = (file) => /^(voicelines|npc|police|nieuws)\//.test(file);

/** Speaker and text per clip, from the manifests of the voice banks. */
export function voiceTexts() {
  const map = new Map();
  for (const f of fs.readdirSync(AUDIO, { recursive: true })) {
    const rel = f.replaceAll('\\', '/');
    if (!rel.endsWith('manifest.json')) continue;
    const bank = path.posix.dirname(rel);
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node)) {
        if (value && typeof value.src === 'string' && key.includes('|')) {
          const at = key.indexOf('|');
          map.set(`${bank}/${value.src}`, { speaker: key.slice(0, at), text: key.slice(at + 1) });
        } else walk(value);
      }
    };
    walk(JSON.parse(fs.readFileSync(path.join(AUDIO, rel), 'utf8')));
  }
  return map;
}

export async function decode(file, rate, channels) {
  // Windows now and then refuses a spawn while thousands are running after each other: try again
  for (let attempt = 0; ; attempt++) {
    try {
      return await decodeOnce(file, rate, channels);
    } catch (e) {
      if (attempt >= 4) throw e;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
}

function decodeOnce(file, rate, channels) {
  return new Promise((resolve, reject) => {
    const args = [
      '-v',
      'error',
      '-i',
      path.join(AUDIO, file),
      '-f',
      'f32le',
      '-ac',
      String(channels),
      '-ar',
      String(rate),
      '-',
    ];
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    p.stdout.on('data', (d) => chunks.push(d));
    p.on('error', reject);
    p.on('close', () => {
      const b = Buffer.concat(chunks);
      resolve(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))));
    });
  });
}

const db = (power) => (power > 0 ? 10 * Math.log10(power) : -99);

function levels(x, size) {
  const out = new Float64Array(Math.floor(x.length / size));
  for (let f = 0; f < out.length; f++) {
    let e = 0;
    for (let i = f * size; i < (f + 1) * size; i++) e += x[i] * x[i];
    out[f] = db(e / size);
  }
  return out;
}

/** Longest run of frames for which test(frame) holds, as [first, length]. */
function longest(n, test) {
  let best = 0,
    at = 0,
    run = 0;
  for (let f = 0; f < n; f++) {
    run = test(f) ? run + 1 : 0;
    if (run > best) [best, at] = [run, f - run + 1];
  }
  return [at, best];
}

/** Peak, DC and runs of samples stuck at full scale, over interleaved channels. */
function damage(x, channels) {
  let peak = 0,
    sum = 0,
    runs = 0,
    clipped = 0;
  for (let c = 0; c < channels; c++) {
    let run = 0,
      sign = 0;
    for (let i = c; i < x.length; i += channels) {
      const v = x[i],
        a = Math.abs(v);
      sum += v;
      if (a > peak) peak = a;
      if (a >= 0.999 && Math.sign(v) === sign) run++;
      else run = a >= 0.999 ? 1 : 0;
      sign = Math.sign(v);
      if (run === 4) runs++;
      if (run >= 4) clipped++;
    }
  }
  return { peak, dc: x.length ? sum / x.length : 0, runs, clipped };
}

const BLOCK = 480; // 20 ms at 24 kHz

/** Numbers of one spoken clip (mono float at 24 kHz). */
export function measureSpeech(x, text) {
  const pcm = Int16Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))));
  const tail = analyseClip(pcm);
  const m = { dur: +(x.length / SR).toFixed(3), ...damage(x, 1) };
  if (tail.leeg) return { ...m, empty: true };
  m.tail = beoordeel(tail);
  m.endAmp = tail.endAmp;
  m.burstAfterSilence = tail.burstFrames * 10;
  const lv = levels(x, BLOCK);
  const flat = new Float64Array(lv.length).fill(0),
    hf = new Float64Array(lv.length).fill(0);
  for (let f = 0; f < lv.length; f++) {
    if (lv[f] < -55) continue;
    const s = spectrum(pcm, f * BLOCK, f * BLOCK + 512);
    flat[f] = s.flat;
    hf[f] = s.hf;
  }
  // broadband static: loud, flat and long. A fricative is shorter than 300 ms.
  const [, noisy] = longest(lv.length, (f) => lv[f] > -35 && flat[f] > 0.4);
  m.staticMs = noisy * 20;
  if (findBlast(pcm, spectrum)) m.blast = true;
  if (findBlips(pcm)) m.blips = true;
  // screech: loud and nearly all of it above 5 kHz
  const [, shrill] = longest(lv.length, (f) => lv[f] > -28 && hf[f] > 0.75);
  m.screechMs = shrill * 20;
  // noise floor inside the speech: the 5th percentile of the frames between the first and the last word
  const loud = [...lv.keys()].filter((f) => lv[f] > -30);
  if (loud.length) {
    const inner = Array.from(lv.slice(loud[0], loud.at(-1) + 1)).sort((a, b) => a - b);
    m.floorDb = +inner[Math.floor(inner.length * 0.05)].toFixed(1);
    m.speechDb = +Array.from(lv)
      .sort((a, b) => a - b)
      [Math.floor(lv.length * 0.9)].toFixed(1);
    m.spanMs = inner.length * 20;
    // how noise-like the quietest frames are: voiced speech is not flat, a noise floor is
    const quiet = [...lv.keys()]
      .slice(loud[0], loud.at(-1) + 1)
      .filter((f) => lv[f] > -55 && lv[f] <= inner[Math.floor(inner.length * 0.15)]);
    m.floorFlat = quiet.length
      ? +quiet
          .map((f) => flat[f])
          .sort((a, b) => a - b)
          [quiet.length >> 1].toFixed(2)
      : 0;
    // the quiet frames between words that are hiss: audible, flat
    const hiss = [...lv.keys()].filter(
      (f) => f > loud[0] && f < loud.at(-1) && lv[f] > -48 && lv[f] < -32 && flat[f] > 0.35,
    );
    m.hissInsideMs = hiss.length * 20;
  }
  // a hard start: the recording begins in the middle of a sound
  let head = 0;
  for (let i = 0; i < Math.min(48, x.length); i++) head = Math.max(head, Math.abs(x[i]));
  m.startAmp = head;
  // a click: one sample jumping away from both neighbours, far above what is around it
  let clicks = 0;
  for (let i = 241; i < x.length - 241; i++) {
    const d = Math.abs(x[i] - (x[i - 1] + x[i + 1]) / 2);
    if (d < 0.25) continue;
    let around = 0;
    for (let k = i - 240; k < i + 240; k++) if (Math.abs(k - i) > 3) around += (x[k] - x[k - 1]) ** 2;
    if (d > 12 * Math.sqrt(around / 473)) {
      clicks++;
      i += 240;
    }
  }
  m.clicks = clicks;
  if (text) {
    const letters = text.replace(/[^\p{L}\p{N}]/gu, '').length;
    const spoken = Math.max(0.1, (tail.speechEnd ?? m.dur) - 0.04);
    m.letters = letters;
    m.cps = +(letters / spoken).toFixed(1);
  }
  return m;
}

/** Numbers of an effect, bed or piece of music (stereo float at 44.1 kHz). Noise itself can be the sound. */
export function measureSound(x) {
  const mono = new Float32Array(x.length >> 1);
  for (let i = 0; i < mono.length; i++) mono[i] = (x[2 * i] + x[2 * i + 1]) / 2;
  const m = { dur: +(mono.length / 44100).toFixed(3), ...damage(x, 2) };
  if (m.peak < 0.001) return { ...m, empty: true };
  const lv = levels(mono, 882);
  const sorted = Array.from(lv).sort((a, b) => a - b);
  m.floorDb = +sorted[Math.floor(sorted.length * 0.05)].toFixed(1);
  m.speechDb = +sorted[Math.floor(sorted.length * 0.9)].toFixed(1);
  const edge = (from) => {
    let a = 0;
    for (let i = from; i < from + 44; i++) a = Math.max(a, Math.abs(mono[i] ?? 0));
    return a;
  };
  m.startAmp = edge(0);
  m.endAmp = edge(Math.max(0, mono.length - 44));
  // the seam of a loop: the step from the last sample to the first, against the steps around it
  let around = 1e-9,
    n = 0;
  for (let i = 1; i < Math.min(2000, mono.length); i++, n += 2)
    around += (mono[i] - mono[i - 1]) ** 2 + (mono[mono.length - i] - mono[mono.length - i - 1]) ** 2;
  m.seam = +(Math.abs(mono[0] - mono.at(-1)) / Math.sqrt(around / Math.max(1, n))).toFixed(1);
  return m;
}

/** The reasons a clip is flagged, each [code, severity, Dutch description]. */
export function judge(file, m) {
  const out = [];
  const add = (code, severity, text) => out.push({ code, severity, text });
  if (m.empty) return [{ code: 'leeg', severity: 100, text: 'leeg of onleesbaar' }];
  if (m.runs >= 3) add('clipping', 3 + Math.min(20, m.runs / 5), `clipping: ${m.runs} stukken op vol niveau`);
  if (Math.abs(m.dc) > 0.01) add('dc', 2, `gelijkspanning ${(m.dc * 100).toFixed(1)}%`);
  if (isSpeech(file)) {
    for (const reden of m.tail.redenen) {
      if (reden.startsWith('ruis')) add('staartruis', m.tail.score, reden);
      else if (reden.startsWith('stoot')) add('stoot', 6, reden);
      else if (reden.startsWith('hard')) add('hard-einde', Math.min(8, 1 + m.endAmp * 100), reden);
    }
    if (m.staticMs >= 300) add('ruisstoot', 5 + m.staticMs / 100, `${m.staticMs} ms harde breedbandruis`);
    if (m.blast) add('ruisknal', 14, 'luide ruisknal aan het einde');
    if (m.blips) add('blips', 9, 'reeks korte stootjes rond of tussen de woorden');
    if (m.screechMs >= 400) add('gil', 5 + m.screechMs / 100, `${m.screechMs} ms schelle hoge toon`);
    if (m.floorDb > -40 && m.floorFlat > 0.25 && m.spanMs > 1200)
      add('ruisvloer', 4 + (m.floorDb + 38), `ruisvloer ${m.floorDb} dBFS tussen de woorden`);
    if (m.hissInsideMs >= 500) add('sis', 2 + m.hissInsideMs / 250, `${m.hissInsideMs} ms sis tussen de woorden`);
    if (m.startAmp > 0.1)
      add('harde-start', 2, `begint middenin een klank (${(m.startAmp * 100).toFixed(0)}% van vol)`);
    if (m.letters >= 12 && m.cps < 5.5)
      add('brabbel', 3 + (5.5 - m.cps) * 2, `veel te lang voor de tekst (${m.cps} tekens/s, ${m.dur} s)`);
    if (m.letters >= 12 && m.cps > 27)
      add('afgekapt', 3 + (m.cps - 27) / 3, `veel te kort voor de tekst (${m.cps} tekens/s, ${m.dur} s)`);
  } else if (/^sfx\//.test(file)) {
    if (m.endAmp > 0.1 && m.seam > 8) add('lusklik', 3, `sprong van einde naar begin (${m.seam}x de omgeving)`);
  }
  return out;
}

export async function measure(file, texts) {
  if (isSpeech(file)) return measureSpeech(await decode(file, SR, 1), texts.get(file)?.text);
  return measureSound(await decode(file, 44100, 2));
}
