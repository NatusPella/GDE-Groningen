// No noisy or damaged recording comes back unnoticed (docs/GODOT-AUDIO-RUIS.md).
//   node scripts/audio_quality_test.mjs
// Part 1: made signals, each fault is recognised and a clean clip is not.
// Part 2: every shipped clip whose content differs from the baseline (new or changed) is measured and may have no flags.
// Unchanged clips keep what the baseline says about them; only a repair or a new take may rewrite the baseline
// (node scripts/audio_quality.mjs --write-baseline).
import fs from 'node:fs';
import {
  BASELINE,
  hasFfmpeg,
  judge,
  measure,
  measureSound,
  measureSpeech,
  sha,
  shippedClips,
  voiceTexts,
} from './audio_quality_lib.mjs';

let failed = 0;
const ok = (condition, name, extra = '') => {
  if (!condition) {
    failed++;
    console.log('FAIL', name, extra);
  }
};

const RATE = 24000;
let seed = 7;
const random = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return (seed / 0x7fffffff) * 2 - 1;
};
const silence = (s) => new Float32Array(Math.round(s * RATE));
const noise = (s, amp) => Float32Array.from(silence(s), () => random() * amp);
// a voice-like tone with a soft start and end
const voice = (s, amp = 0.2) =>
  Float32Array.from(silence(s), (_, i) => {
    const env = Math.min(1, i / 500, (s * RATE - i) / 2400);
    const t = i / RATE;
    return amp * env * (Math.sin(2 * Math.PI * 180 * t) + 0.4 * Math.sin(2 * Math.PI * 360 * t));
  });
const join = (...parts) => {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const codes = (x) => judge('voicelines/x.mp3', measureSpeech(x)).map((f) => f.code);
const has = (x, code) => ok(codes(x).includes(code), `${code} wordt herkend`, codes(x).join());

const clean = join(silence(0.04), voice(1), silence(0.12));
ok(codes(clean).length === 0, 'schone clip zonder melding', codes(clean).join());
has(join(voice(0.8), noise(0.3, 0.012), silence(0.12)), 'staartruis');
has(join(voice(0.8), silence(0.2), noise(0.25, 0.6), silence(0.1)), 'ruisknal');
has(join(noise(0.05, 0.4), silence(0.4), noise(0.05, 0.4), silence(0.4), voice(0.9), silence(0.12)), 'blips');
const loud = voice(1, 2);
for (let i = 0; i < loud.length; i++) loud[i] = Math.max(-1, Math.min(1, loud[i]));
has(join(loud, silence(0.1)), 'clipping');
has(
  join(
    voice(1).map((v) => v + 0.03),
    silence(0.1),
  ),
  'dc',
);
ok(
  judge('sfx/x.ogg', measureSound(new Float32Array(44100))).some((f) => f.code === 'leeg'),
  'leeg wordt herkend',
);

const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
const changed = shippedClips().filter((f) => baseline[f]?.[0] !== sha(f));
if (changed.length && !hasFfmpeg()) {
  ok(false, `ffmpeg ontbreekt en ${changed.length} opnamen zijn nieuw of gewijzigd`, changed.slice(0, 5).join(' '));
} else {
  const texts = voiceTexts();
  let k = 0;
  const bad = [];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (k < changed.length) {
        const file = changed[k++];
        const flags = judge(file, await measure(file, texts));
        if (flags.length) bad.push(`${file}: ${flags.map((f) => f.text).join('; ')}`);
      }
    }),
  );
  ok(
    !bad.length,
    `${bad.length} nieuwe of gewijzigde opnamen met ruis of schade`,
    '\n  ' + bad.sort().slice(0, 20).join('\n  '),
  );
}
// the known ones may only get fewer
const known = Object.values(baseline).filter((e) => e.length > 1).length;
const LIMIT = 25;
ok(known <= LIMIT, `de basislijn telt ${known} opnamen met een melding, hooguit ${LIMIT}`);

console.log(failed ? `${failed} controles mislukt` : `audiokwaliteit ok (${changed.length} gemeten)`);
process.exit(failed ? 1 : 0);
