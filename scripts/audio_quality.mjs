// Measures every shipped recording and ranks the flagged ones.
//   node scripts/audio_quality.mjs [--out=<file.json>] [--write-baseline]
// --write-baseline records the content hash of every clip with the codes it is flagged with now; the test
// (audio_quality_test.mjs) measures only clips whose content changed since.
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BASELINE, judge, measure, sha, shippedClips, voiceTexts } from './audio_quality_lib.mjs';

export async function scan(files) {
  const n = Math.min(os.availableParallelism(), 12, Math.max(1, Math.ceil(files.length / 50)));
  const parts = await Promise.all(
    Array.from(
      { length: n },
      (_, i) =>
        new Promise((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), { workerData: files.filter((_, k) => k % n === i) });
          w.on('message', resolve);
          w.on('error', reject);
        }),
    ),
  );
  return parts.flat().sort((a, b) => a.file.localeCompare(b.file));
}

if (!isMainThread) {
  const texts = voiceTexts(),
    out = [];
  for (const file of workerData) {
    const m = await measure(file, texts);
    out.push({ file, hash: sha(file), ...texts.get(file), m, flags: judge(file, m) });
  }
  parentPort.postMessage(out);
} else if (process.argv[1]?.endsWith('audio_quality.mjs')) {
  const all = await scan(shippedClips());
  const flagged = all.filter((c) => c.flags.length);
  const score = (c) => c.flags.reduce((s, f) => s + f.severity, 0);
  flagged.sort((a, b) => score(b) - score(a));
  const count = {};
  for (const c of flagged) for (const f of c.flags) count[f.code] = (count[f.code] ?? 0) + 1;
  console.log(`${all.length} clips, ${flagged.length} gemarkeerd`, count);
  const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
  if (out) fs.writeFileSync(out, JSON.stringify(all));
  if (process.argv.includes('--write-baseline')) {
    const lines = all.map(
      (c) => `  ${JSON.stringify(c.file)}: ${JSON.stringify([c.hash, ...new Set(c.flags.map((f) => f.code))])}`,
    );
    fs.writeFileSync(BASELINE, `{\n${lines.join(',\n')}\n}\n`);
  }
}
