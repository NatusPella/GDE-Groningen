// node _qa/blad.mjs <uit.jpg> <kol> <breedte> <bestand...>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ALIAS = { 'V/': 'C:/Users/abuis/gde-hertest-22-11/hertest-run/beelden/', 'B/': 'hl-scenesB/shots-h', 'A/': 'hl-scenesA/jpg/h', 'R/': 'regressie-24-11/' };
// P:<id> = ref, nieuw en diff van één regressiepunt
const uitP = (a) => a.startsWith('P:') ? ['ref', 'nieuw', 'diff'].map((k) => `R/${k}/${a.slice(2)}.png`) : [a];
const [uit, kol, br, ...ruw] = process.argv.slice(2);
const files = ruw.flatMap(uitP).map((f) => { for (const [k, v] of Object.entries(ALIAS)) if (f.startsWith(k)) return v + f.slice(k.length); return f; });
const tmp = path.join(path.dirname(uit), '_blad' + process.pid);
fs.mkdirSync(tmp, { recursive: true });
let i = 0;
for (const f of files) {
  if (!fs.existsSync(f)) { console.log('ontbreekt', f); continue; }
  const rr = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', f, '-vf', 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2', path.join(tmp, String(i).padStart(3, '0') + '.png')]);
  if (rr.status !== 0) console.log('ffmpeg', f, String(rr.stderr).slice(0, 300));
  i++;
}
const rij = Math.ceil(i / Number(kol));
spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(tmp, '%03d.png'), '-vf', `scale=${br}:-1,tile=${kol}x${rij}`, '-frames:v', '1', '-q:v', '4', uit]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(uit, i);
