// #1644: makes the music of a packaged copy smaller. Godot plays no Opus (the diet of the JavaScript desktop app,
// scripts/lib/opusstep.mjs, does not carry over), so MP3 above 112 kbit/s is encoded again at 96 kbit/s. Voices and
// effects are Vorbis around 45-70 kbit/s already and stay as they are. Never run this on game/audio itself.
//   node godot/scripts/audio_diet.mjs <package>/game/audio
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(dir)) throw new Error('gebruik: node audio_diet.mjs <pakket>/game/audio');
if (dir === path.resolve(import.meta.dirname, '../../game/audio')) throw new Error('niet op de bronbestanden');

let before = 0;
let after = 0;
for (const name of fs.readdirSync(dir, { recursive: true })) {
  const file = path.join(dir, name);
  if (!file.endsWith('.mp3')) continue;
  const rate = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=bit_rate', '-of', 'csv=p=0', file], {
      encoding: 'utf8',
    }),
  );
  if (!(rate > 112_000)) continue;
  const small = `${file}.small.mp3`;
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    file,
    '-map',
    '0:a:0',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '96k',
    small,
  ]);
  const old = fs.statSync(file).size;
  const now = fs.statSync(small).size;
  before += old;
  if (now > 0 && now < old) {
    fs.renameSync(small, file);
    after += now;
  } else {
    fs.unlinkSync(small);
    after += old;
  }
}
console.log(`geluid: muziek van ${(before / 1e6).toFixed(0)} naar ${(after / 1e6).toFixed(0)} MB`);
