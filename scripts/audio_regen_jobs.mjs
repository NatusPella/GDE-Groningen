// The recordings that editing cannot save, as jobs for tts_lines.py (same voice, style and spoken text as logged).
// This only writes lists; it records nothing and reads no key.
//   node scripts/audio_regen_jobs.mjs <scan.json of audio_quality.mjs --out>
// To record: delete the listed files (git keeps them), then
//   python scripts/tts_lines.py --jobs scripts/tts_jobs_audio_ruis.json --budget 1
// and check with node scripts/audio_quality.mjs --write-baseline and node scripts/audio_quality_test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO } from './audio_quality_lib.mjs';

const scan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// only faults that stay audible: a lone click or a slow but clean delivery is for a listener to judge
const REGEN = new Set(['ruisknal', 'blips', 'brabbel', 'afgekapt', 'ruisstoot', 'gil', 'leeg']);
const jobs = [],
  others = [];
for (const clip of scan.filter((c) => c.flags.some((f) => REGEN.has(f.code)))) {
  const [root, bank, ...rest] = clip.file.split('/');
  const src = rest.join('/');
  const logFile = path.join(AUDIO, root, bank ?? '', 'tts.json');
  const log = root === 'voicelines' && fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : {};
  const [key, entry] = Object.entries(log).find(([, e]) => e.src === src) ?? [];
  if (!entry?.voice) {
    others.push(clip);
    continue;
  }
  const at = key.indexOf('|');
  const speaker = key.slice(0, at),
    text = key.slice(at + 1);
  const own = entry.lang === 'own' || entry.lang === 'nl';
  jobs.push({
    key,
    speaker,
    text,
    out: bank,
    file: src,
    lang: entry.lang,
    voice: entry.voice,
    style: entry.style,
    tag: '',
    ...(own && entry.input !== text ? { say: entry.input } : {}),
  });
}
fs.writeFileSync(path.resolve(import.meta.dirname, 'tts_jobs_audio_ruis.json'), JSON.stringify(jobs, null, 1) + '\n');
const chars = jobs.reduce((s, j) => s + j.text.length, 0);
console.log(`${jobs.length} opnamen voor tts_lines.py (${chars} tekens), ${others.length} zonder logregel`);
for (const c of others) console.log(`  zonder logregel: ${c.file} (${c.flags.map((f) => f.code).join(', ')})`);
