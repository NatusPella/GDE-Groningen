// Beeldblad van opgenomen clips: per clip een rij van 6 beelden (gelijk verdeeld), zodat je ze in één keer kunt nakijken.
//   node scripts/trailer/clipsheet.mjs --clips=<map> --out=<bestand.jpg> [--w=320] clip1 clip2 ...
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ffmpegPath, ffprobePath, fontFile } from './lib/tools.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const clips = path.resolve(opt('clips', '.'));
const outFile = path.resolve(opt('out', 'blad.jpg'));
const W = Number(opt('w', 320)), H = Math.round(W * 9 / 16), N = Number(opt('n', 6));
const names = args.filter((a) => !a.startsWith('--'));
const tmp = path.join(path.dirname(outFile), '_sheet');
fs.mkdirSync(tmp, { recursive: true });
const rows = [];
for (const n of names) {
  const f = path.join(clips, n + '.mp4');
  if (!fs.existsSync(f)) { console.error('ontbreekt: ' + n); continue; }
  const d = parseFloat(spawnSync(ffprobePath(), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout) || 1;
  const row = path.join(tmp, n + '.png');
  const r = spawnSync(ffmpegPath(), ['-v', 'error', '-y', '-i', f, '-vf', `fps=${(N / d).toFixed(4)},scale=${W}:${H},tile=${N}x1:padding=0`, '-frames:v', '1', row], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(n, r.stderr.slice(-200)); continue; }
  rows.push({ n, row, d });
}
if (rows.length === 1) rows.push(rows[0]); // vstack wil minstens twee ingangen
const inputs = rows.flatMap((r) => ['-i', r.row]);
const lab = rows.map((r, i) => `[${i}:v]drawtext=fontfile='${fontFile()}':text='${r.n} ${r.d.toFixed(1)}s':x=4:y=4:fontsize=15:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=3[v${i}]`).join(';');
const fc = `${lab};${rows.map((_, i) => `[v${i}]`).join('')}vstack=inputs=${rows.length}[o]`;
const r = spawnSync(ffmpegPath(), ['-v', 'error', '-y', ...inputs, '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', '-q:v', '3', outFile], { encoding: 'utf8' });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
console.log(outFile);
