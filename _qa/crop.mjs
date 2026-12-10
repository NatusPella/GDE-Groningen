// node crop.mjs <uit.jpg> <x> <y> <w> <h> <bestand...>: dezelfde uitsnede van elk bestand naast elkaar
import { spawnSync } from 'node:child_process';
const [uit, x, y, w, h, ...files] = process.argv.slice(2);
const ins = files.flatMap((f) => ['-i', f]);
const parts = files.map((_, i) => `[${i}:v]crop=${w}:${h}:${x}:${y},format=rgb24[c${i}]`).join(';');
const stack = files.map((_, i) => `[c${i}]`).join('') + `hstack=inputs=${files.length}`;
const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...ins, '-filter_complex', `${parts};${stack}`, '-frames:v', '1', '-q:v', '3', uit], { encoding: 'utf8' });
console.log(uit, r.status, r.stderr.slice(0, 200));
