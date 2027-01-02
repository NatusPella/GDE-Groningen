// The title cards of the trailer as transparent 1920x1080 PNGs, in the house style of the Godot game (cream plate,
// ink edge, green words on a red offset, yellow tag). Usage: node cards.mjs <out dir>
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const game = resolve(here, '..', '..', 'src', 'Gde.Game');
const out = resolve(process.argv[2] ?? 'cards');
mkdirSync(out, { recursive: true });

const CREAM = '0xF3EAD3',
  INK = '0x1D1B17',
  GREEN = '0x0E6B3C',
  RED = '0xE8505B',
  YELLOW = '0xF9C712';
// ffmpeg's filter syntax cannot take a drive letter: paths relative to the out dir
const rel = (path) => relative(out, path).replaceAll('\\', '/');
const font = rel(join(game, 'fonts', 'BarlowCondensed-ExtraBold.ttf'));

let files = 0;
function text(words, { size, color, x, y, box, pad = 0, shadow, shift = 0 }) {
  const file = `t${files++}.txt`;
  writeFileSync(join(out, file), words);
  const parts = [
    `fontfile=${font}`,
    `textfile=${file}`,
    `fontsize=${size}`,
    `fontcolor=${color}`,
    `x=${x}+${shift}`,
    `y=${y}+${shift}`,
    'y_align=font',
  ];
  if (box) parts.push('box=1', `boxcolor=${box}`, `boxborderw=${pad}`);
  if (shadow) parts.push(`shadowcolor=${shadow[0]}`, `shadowx=${shadow[1]}`, `shadowy=${shadow[1]}`);
  return `drawtext=${parts.join(':')}`;
}

// a plate with words: drop shadow, ink edge, fill
function plate(words, { size, color, fill, x, y, pad, edge = 6, shadow }) {
  const common = { size, x, y };
  return [
    text(words, { ...common, color: `${INK}@0`, box: INK, pad: pad + edge, shift: 10 }),
    text(words, { ...common, color: `${INK}@0`, box: INK, pad: pad + edge }),
    text(words, { ...common, color, box: fill, pad, shadow }),
  ];
}

function render(name, filters) {
  const run = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=black@0.0:s=1920x1080,format=rgba',
      '-vf',
      filters.join(','),
      '-frames:v',
      '1',
      '-update',
      '1',
      `${name}.png`,
    ],
    { cwd: out, encoding: 'utf8' },
  );
  if (run.status !== 0) throw new Error(`${name}: ${run.stderr}`);
}

// lower left: a yellow tag above a cream plate
function title(name, big, tag, size = 118) {
  const y = 1080 - 120 - size;
  render(name, [
    ...plate(big, { size, color: GREEN, fill: CREAM, x: 132, y, pad: 26, shadow: [RED, 6] }),
    ...(tag ? plate(tag, { size: 62, color: INK, fill: YELLOW, x: 150, y: y - 108, pad: 14, edge: 5 }) : []),
  ]);
}

title('hook', 'ZOMER VOL MISDAAD', null, 150);
title('grunn', 'GRONINGEN.', 'AUGUSTUS', 150);
title('vrienden', 'TWEE VRIENDEN. NUL BANEN.', 'TAMMO EN TESSA');
title('rijd', 'RIJD.', 'AUTO · BUS · MOTOR', 150);
title('boer', 'BOER.', 'HET OMMELAND', 150);
title('vaar', 'VAAR.', 'GRACHTEN EN MEREN', 150);
title('vlieg', 'VLIEG.', 'BOVEN DE STAD', 150);
title('weer', 'WEER OF GEEN WEER.', 'ALTIJD ZOMER');
title('samen', 'SAMEN SPELEN.', 'TOT 16 SPELERS', 132);
title('provincie', 'HEEL GRONINGEN.', 'VAN STAD TOT WAD', 132);

// the end card: the logo plate of the game on the dark green of its screens
const center = '(w-text_w)/2';
const logo = rel(join(game, 'branding', 'splash.png'));
const words = [
  text('Zomer vol misdaad', { size: 96, color: CREAM, x: center, y: 618, shadow: [INK, 6] }),
  ...plate('Een zomer in Grunn. Kon minder.', {
    size: 54,
    color: INK,
    fill: YELLOW,
    x: center,
    y: 768,
    pad: 18,
    edge: 5,
  }),
  text('GRATIS · NEDERLANDS GESPROKEN', { size: 52, color: CREAM, x: center, y: 872 }),
  ...plate('natuspella.github.io/GDE-Groningen', { size: 52, color: GREEN, fill: CREAM, x: center, y: 950, pad: 12, edge: 4 }),
  text('Een game van NatusPella', { size: 40, color: `${CREAM}@0.8`, x: 'w-text_w-96', y: 1000 }),
  text('18+', { size: 40, color: CREAM, x: 96, y: 980, box: RED, pad: 12 }),
];
const end = spawnSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=black@0.0:s=1920x1080,format=rgba',
    '-i',
    logo,
    '-filter_complex',
    `[1]scale=470:470:flags=lanczos[l];[0][l]overlay=(W-w)/2:96:format=auto,${words.join(',')}`,
    '-frames:v',
    '1',
    '-update',
    '1',
    'einde.png',
  ],
  { cwd: out, encoding: 'utf8' },
);
if (end.status !== 0) throw new Error(end.stderr);
console.log(`cards in ${out}`);

// the wash under the end card
const wash = spawnSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=0x0C2416@0.55:s=1920x1080,format=rgba',
    '-frames:v',
    '1',
    '-update',
    '1',
    'wash.png',
  ],
  { cwd: out, encoding: 'utf8' },
);
if (wash.status !== 0) throw new Error(wash.stderr);
