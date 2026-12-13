// #1021: meet of een muzieklus bij het omslagpunt klikt (sprong tussen het laatste en het eerste sample).
// Alle scenario-loops (game/audio/scenario/*_loop.mp3) worden met ffmpeg naar mono 44,1 kHz gedecodeerd. Een sprong telt als
// klik als hij groter is dan 6 keer de gewone sample-tot-sample-stap (RMS) van het stuk en groter dan 0,03 (volle schaal 1).
// Geen luistertest: dit meet alleen het naadpunt. Vereist ffmpeg.
//   node scripts/audio_lusklik.mjs            rapport, exitcode 1 bij een klik
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'audio', 'scenario');
const SPRONG_VOUD = 6, SPRONG_MIN = 0.03;

export function decodeer(f) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
}

// Sprong aan het omslagpunt in verhouding tot de gewone stap.
export function naadmeting(x) {
  let s2 = 0;
  for (let i = 1; i < x.length; i++) { const d = x[i] - x[i - 1]; s2 += d * d; }
  const rms = Math.sqrt(s2 / Math.max(1, x.length - 1));
  const sprong = Math.abs(x[0] - x[x.length - 1]);
  return { rms, sprong, verhouding: rms > 0 ? sprong / rms : 0, klik: sprong > SPRONG_MIN && sprong > SPRONG_VOUD * rms };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = fs.readdirSync(DIR).filter((f) => /_loop\.mp3$/.test(f)).sort();
  let klikken = 0;
  for (const f of files) {
    const m = naadmeting(decodeer(path.join(DIR, f)));
    if (m.klik) klikken++;
    console.log(`${m.klik ? 'KLIK ' : 'ok   '} ${f}: sprong ${m.sprong.toFixed(4)}, gewone stap ${m.rms.toFixed(4)}, verhouding ${m.verhouding.toFixed(1)}`);
  }
  console.log(`${files.length} loops, ${klikken} met een hoorbare naadklik`);
  process.exit(klikken ? 1 : 0);
}
