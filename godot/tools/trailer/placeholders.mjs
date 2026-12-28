// Stand-in clips (a labelled colour per shot) to test the edit before the shots are recorded.
// Usage: node placeholders.mjs <clips dir>. Never overwrites a recorded clip.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groups } from './shots.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] ?? 'clips');
mkdirSync(out, { recursive: true });
const font = relative(
  out,
  join(here, '..', '..', 'src', 'Gde.Game', 'fonts', 'BarlowCondensed-ExtraBold.ttf'),
).replaceAll('\\', '/');
const colours = {
  city: '0x3A6EA5',
  province: '0x4F7F52',
  films: '0x8A5A44',
  road: '0x6A5A8C',
  work: '0x8C7A2E',
  samen: '0x2E8C86',
};

for (const [group, shots] of Object.entries(groups)) {
  for (const shot of shots) {
    const file = join(out, `${shot.id}.mp4`);
    if (existsSync(file)) continue;
    writeFileSync(join(out, 'label.txt'), `OPNAME VOLGT: ${shot.id}`);
    const run = spawnSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-n',
        '-f',
        'lavfi',
        '-i',
        `color=c=${colours[group]}:s=1920x1080:r=60:d=${shot.seconds}`,
        '-f',
        'lavfi',
        '-i',
        'anullsrc=r=48000:cl=stereo',
        '-vf',
        `drawtext=fontfile=${font}:textfile=label.txt:fontsize=90:fontcolor=white@0.8:x=(w-text_w)/2:y=(h-text_h)/2`,
        '-t',
        `${shot.seconds}`,
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        file,
      ],
      { cwd: out, encoding: 'utf8' },
    );
    if (run.status !== 0) throw new Error(run.stderr);
  }
}
rmSync(join(out, 'label.txt'), { force: true });
console.log(`placeholders in ${out}`);
