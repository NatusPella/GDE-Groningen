// What audio_repair.mjs recognises, on Int16 samples at 24 kHz mono. Pure.
const RATE = 24000;
const FRAME = 240; // 10 ms

function levels(y) {
  const out = new Float64Array(Math.floor(y.length / FRAME));
  for (let f = 0; f < out.length; f++) {
    let e = 0;
    for (let i = f * FRAME; i < (f + 1) * FRAME; i++) e += y[i] * y[i];
    out[f] = e ? 10 * Math.log10(e / FRAME / 32768 ** 2) : -120;
  }
  return out;
}

export function fade(y, end, length) {
  const n = Math.min(Math.round(length), end);
  for (let i = 0; i < n; i++) y[end - 1 - i] = Math.round(y[end - 1 - i] * (0.5 - 0.5 * Math.cos((Math.PI * i) / n)));
}

/** Takes a constant offset out (a high-pass at 19 Hz); digital silence stays silent. */
export function blockDc(y) {
  let from = 0,
    to = 0;
  for (let i = 0; i < y.length; i++) {
    const x = y[i];
    to = x - from + 0.995 * to;
    from = x;
    y[i] = x === 0 && Math.abs(to) < 40 ? 0 : Math.max(-32768, Math.min(32767, Math.round(to)));
  }
  fade(y, y.length, RATE * 0.01);
}

/**
 * A noise blast at the end of a clip: at least 80 ms of loud, flat and bright sound with no voice after it. Returns null,
 * or { cut } where cut is the sample index in the pause in front of it, or null when there is no such pause and cutting
 * would take part of a word. spectrum comes from tts_staart_lib.
 */
export function findBlast(y, spectrum) {
  const lv = levels(y);
  const loud = [];
  let voicedAt = -1;
  for (let f = Math.max(0, lv.length - 90); f < lv.length; f++) {
    if (lv[f] <= -30) continue;
    const s = spectrum(y, f * FRAME, f * FRAME + 512);
    if (s.flat < 0.08) voicedAt = f;
    else if (lv[f] > -22 && s.flat > 0.16 && s.hf > 0.2) loud.push(f);
  }
  const block = loud.filter((f) => f > voicedAt);
  // eight frames of it, four of them in a row
  if (block.length < 8 || !block.some((f, i) => block[i + 3] === f + 3)) return null;
  // as loud as -16 dB and this flat is no consonant: then any dip in front of it will do
  const certain = block.map((f) => lv[f]).sort((a, b) => a - b)[block.length >> 1] > -16;
  // walk back to the pause: 90 ms under -35 dB, longer than the closure of a t or k
  const need = certain ? 3 : 9;
  const under = certain ? -28 : -35;
  let quiet = 0;
  for (let f = block[0]; f > 0 && f > block[0] - 40; f--) {
    quiet = lv[f] < under ? quiet + 1 : 0;
    if (quiet === need) return { cut: (f + Math.min(6, need - 1)) * FRAME };
  }
  return { cut: certain ? (block[0] - 3) * FRAME : null };
}

/**
 * The train of short blips some takes have before, between or after the words: at least two beside the speech on one
 * side, or three in one pause. A phrase is sound above -36 dB with gaps under 200 ms; speech takes 450 ms or more, a
 * blip 200 ms at most. Returns the part to keep and the stretches to silence, or null.
 */
export function findBlips(y) {
  const found = findPhraseBlips(y) ?? findTrain(y);
  return found && !takesAWord(y, found) ? found : null;
}

/** A cut or mute may only take blips: a sound of 250 ms or longer can be a word. */
function takesAWord(y, { from, to, mute }) {
  const sounds = [];
  levels(y).forEach((level, f) => {
    if (level <= -36) return;
    const last = sounds.at(-1);
    if (last && f - last[1] <= 8) last[1] = f;
    else sounds.push([f, f]);
  });
  return sounds.some(([a, b]) => {
    const middle = ((a + b + 1) / 2) * FRAME;
    return b - a >= 24 && (middle < from || middle >= to || mute.some(([m, n]) => middle >= m && middle < n));
  });
}

/**
 * The faster kind of train: three or more sounds of 130 ms at most, at least 100 ms apart, at the start, the end or in a
 * long pause. Same answer as findBlips.
 */
function findTrain(y) {
  const parts = [];
  levels(y).forEach((level, f) => {
    if (level <= -36) return;
    const last = parts.at(-1);
    if (last && f - last[1] <= 8) last[1] = f;
    else parts.push([f, f]);
  });
  const blip = ([a, b]) => b - a < 13;
  let from = 0,
    to = y.length;
  const mute = [];
  for (let i = 0; i < parts.length; ) {
    let j = i;
    while (j < parts.length && blip(parts[j])) j++;
    if (j - i >= 3) {
      // one longer sound at the very edge (a blip with a tail) belongs to the train
      if (i <= 1 && j < parts.length) from = Math.max(0, parts[j][0] - 8, parts[j - 1][1] + 3) * FRAME;
      else if (j >= parts.length - 1 && i > 0)
        to = Math.min(y.length, Math.min(parts[i - 1][1] + 15, parts[i][0] - 3) * FRAME);
      else for (const [a, b] of parts.slice(i, j)) mute.push([Math.max(0, a - 3) * FRAME, (b + 6) * FRAME]);
    }
    i = j + 1;
  }
  if (from === 0 && to === y.length && !mute.length) return null;
  // there must be speech left
  if (!parts.some(([a, b]) => b - a >= 20 && a * FRAME >= from && b * FRAME < to)) return null;
  return { from, to, mute, seconds: (to - from) / RATE };
}

function findPhraseBlips(y) {
  const lv = levels(y);
  const phrases = [];
  for (let f = 0; f < lv.length; f++) {
    if (lv[f] <= -36) continue;
    const last = phrases.at(-1);
    if (last && f - last[1] <= 20) last[1] = f;
    else phrases.push([f, f]);
  }
  const long = phrases.map(([a, b], i) => (b - a >= 44 ? i : -1)).filter((i) => i >= 0);
  if (!long.length) return null;
  const short = ([a, b]) => b - a < 20;
  const first = long[0],
    last = long.at(-1);
  const head = phrases.slice(0, first),
    tail = phrases.slice(last + 1);
  let from = 0,
    to = y.length;
  const mute = [];
  if (head.filter(short).length >= 2) from = Math.max(0, Math.max(phrases[first][0] - 15, head.at(-1)[1] + 8) * FRAME);
  if (tail.filter(short).length >= 2) to = Math.min(y.length, Math.min(phrases[last][1] + 20, tail[0][0] - 3) * FRAME);
  for (let k = 0; k + 1 < long.length; k++) {
    const between = phrases.slice(long[k] + 1, long[k + 1]).filter(short);
    if (between.length >= 3) for (const [a, b] of between) mute.push([Math.max(0, a - 3) * FRAME, (b + 8) * FRAME]);
  }
  if (from === 0 && to === y.length && !mute.length) return null;
  return { from, to, mute, seconds: (to - from) / RATE };
}
