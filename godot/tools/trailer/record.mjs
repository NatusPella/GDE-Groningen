// Records a group of shots of shots.mjs with the game under Movie Maker and leaves one mp4 per shot.
// Usage: node record.mjs --out=<dir> --godot=<exe> --data=<baked world> <group|shot id>...
// Opens one game window: on a shared machine start it through the slot script there (`slot.sh game node record.mjs ...`).
// The raw film is removed afterwards. Nothing is uploaded.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groups } from './shots.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, '..', '..', 'src', 'Gde.Game');
const opt = (name, fallback) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const wanted = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const out = resolve(opt('out', 'reports/trailer'));
const godot = opt('godot', process.env.GODOT);
const data = opt('data', process.env.GDE_DATA);
const fps = 60;
// --film: offline film quality (never a player setting); --shutter=N records N frames per picture and blends them
const film = process.argv.includes('--film');
const shutter = Number(opt('shutter', '1'));
// the frames are drawn at the size of the film: a smaller window is only stretched by Movie Maker
const [width, height] = [1920, 1080];
if (!godot || !data) throw new Error('--godot and --data are needed');

const all = Object.values(groups).flat();
const shots = wanted.flatMap((w) => groups[w] ?? all.filter((s) => s.id === w));
if (!shots.length) throw new Error(`no shots: ${wanted.join(' ')}`);
mkdirSync(join(out, 'clips'), { recursive: true });
const name = wanted.join('-');
const plan = join(out, `plan-${name}.json`);
writeFileSync(plan, JSON.stringify({ fps: fps * shutter, warmup: film ? 4 : 3, shots }, null, 1));

const raw = join(out, `raw-${name}.avi`),
  report = join(out, `report-${name}.json`),
  trimmed = join(out, `film-${name}.avi`),
  override = join(project, 'override.cfg');
const run = (program, args, options = {}) =>
  spawnSync(program, args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 1 << 28, ...options });
try {
  rmSync(report, { force: true });
  // without a border Windows does not shrink a window as large as the screen
  writeFileSync(
    override,
    `[editor]\n\nmovie_writer/mjpeg_quality=${film ? 0.98 : 0.93}\n\n[display]\n\nwindow/size/borderless=true\n`,
  );
  console.log(`recording ${shots.map((s) => s.id).join(' ')}`);
  const game = run(
    godot,
    [
      '--path',
      project,
      '--write-movie',
      raw,
      '--fixed-fps',
      `${fps * shutter}`,
      '--resolution',
      `${width}x${height}`,
      '--position',
      '0,0',
      '--audio-driver',
      'Dummy',
      '--',
      `--data=${data}`,
      `--world=${data}`,
      '--quality=ultra',
      '--edges=extra',
      '--no-error-log',
      '--cheats',
      `--trailer=${plan}`,
      `--trailer-report=${report}`,
      ...(film ? ['--film'] : []),
    ],
    { timeout: (film ? 180 : 40) * 60000 },
  );
  const log = `${game.stdout}\n${game.stderr}`;
  writeFileSync(join(out, `log-${name}.txt`), log);
  console.log(
    log
      .split('\n')
      .filter((l) => /^trailer:|ERROR|Exception/.test(l))
      .slice(0, 40)
      .join('\n'),
  );
} finally {
  rmSync(override, { force: true });
}
if (!existsSync(report)) throw new Error('the recording did not finish');
const { picture } = JSON.parse(readFileSync(report, 'utf8'));
console.log(`picture ${JSON.stringify(picture)}`);
if (!picture || picture.width < width || picture.height < height)
  throw new Error(`the frames were not drawn at ${width}x${height}; the raw film is kept: ${raw}`);
const trim = run(process.execPath, [join(here, 'trim.mjs'), raw, report, trimmed]);
console.log(trim.stdout || trim.stderr);
console.log(`raw ${(statSync(raw).size / 1e9).toFixed(2)} GB`);
if (!process.argv.includes('--keep-raw')) rmSync(raw, { force: true });
let from = 0;
for (const shot of shots) {
  const frames = Math.round(shot.seconds * fps);
  const clip = join(out, 'clips', `${shot.id}.mp4`);
  const cut = run('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-ss',
    (from / fps).toFixed(5),
    '-i',
    trimmed,
    '-frames:v',
    `${frames}`,
    '-t',
    (frames / fps).toFixed(5),
    '-vf',
    (shutter > 1 ? `tmix=frames=${shutter},framestep=${shutter},` : '') +
      `scale=${width}:${height}:in_range=full:out_range=tv,format=yuv420p`,
    '-c:v',
    'libx264',
    '-preset',
    film ? 'slow' : 'medium',
    '-crf',
    film ? '12' : '15',
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    clip,
  ]);
  if (cut.status !== 0) console.log(cut.stderr);
  // what edit.mjs checks before it takes the clip
  else writeFileSync(join(out, 'clips', `${shot.id}.json`), JSON.stringify(picture));
  from += frames;
}
rmSync(trimmed, { force: true });
console.log(`done: ${join(out, 'clips')}`);
